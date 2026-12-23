import type { App, EventRef } from "obsidian";
import { TaskUpdater } from "./TaskUpdater";
import type { GlobalFilterSettings } from "../utils/globalFilter";
import { type TaskFormat, resolveTaskFormat } from "../utils/taskFormat";

/**
 * Interface representing a Task from the Tasks plugin
 * This matches the Task class structure from obsidian-tasks
 */
export interface Task {
  status: {
    symbol: string;
    name: string;
    type: string;
  };
  description: string;
  tags: string[];
  priority: number | null;
  dueDate: string | null;
  startDate: string | null;
  scheduledDate: string | null;
  doneDate: string | null;
  createdDate: string | null;
  cancelledDate: string | null;
  recurrence: Record<string, unknown> | null;
  id: string;
  // ⛔ "depends on" — the ids of tasks this one is blocked by. obsidian-tasks'
  // docs vocabulary maps ⛔ to "depends on", so `dependsOn` is the expected
  // cache field; `blockedBy` is a defensive fallback as the runtime payload
  // shape is unverified (see getDependencyChips, which reads either).
  dependsOn: string[];
  blockedBy?: string[];
  taskLocation: {
    path: string;
    lineNumber: number;
  };
  originalMarkdown: string;
}

/**
 * Interface for status information
 */
export interface StatusInfo {
  symbol: string;
  name: string;
  type: string;
  nextStatusSymbol?: string;
}

/**
 * Shape of a single status as persisted by the Tasks plugin
 */
interface TasksPluginStatus {
  symbol: string;
  name: string;
  type: string;
  nextStatusSymbol?: string;
}

/**
 * Shape of the Tasks plugin's statusSettings
 */
interface TasksStatusSettings {
  coreStatuses?: TasksPluginStatus[];
  customStatuses?: TasksPluginStatus[];
}

/**
 * Default statuses used when the Tasks plugin config can't be read
 */
const DEFAULT_STATUSES: StatusInfo[] = [
  { symbol: " ", name: "Todo", type: "TODO" },
  { symbol: "/", name: "In Progress", type: "IN_PROGRESS" },
  { symbol: "x", name: "Done", type: "DONE" },
];

/** Shallow equality over the fields loadStatuses() maps onto StatusInfo. */
function sameStatuses(a: StatusInfo[], b: StatusInfo[]): boolean {
  return (
    a.length === b.length &&
    a.every(
      (s, i) =>
        s.symbol === b[i].symbol &&
        s.name === b[i].name &&
        s.type === b[i].type &&
        s.nextStatusSymbol === b[i].nextStatusSymbol,
    )
  );
}

/**
 * Data received from Tasks cache update event
 */
export interface TasksCacheUpdateData {
  tasks: Task[];
  state: string;
}

/**
 * The part of the Tasks plugin's public API (`apiV1`) the board uses.
 * `editTaskLineModal` exists since Tasks 7.21.0.
 */
interface TasksApiV1 {
  editTaskLineModal?: (taskLine: string) => Promise<string>;
  executeToggleTaskDoneCommand?: (line: string, path: string) => string;
}

/**
 * Tasks plugin settings relevant to writing done/cancelled dates
 */
export interface WriteSettings {
  setDoneDate: boolean;
  setCancelledDate: boolean;
  taskFormat: TaskFormat;
}

/**
 * Service for integrating with the Tasks plugin via Obsidian events
 */
export class TasksIntegration {
  public readonly app: App;
  public readonly taskUpdater: TaskUpdater;
  private tasks: Task[] = [];
  private statuses: StatusInfo[] = [];
  private globalFilterSettings: GlobalFilterSettings = {
    globalFilter: "",
    removeGlobalFilter: false,
  };
  private eventRefs: EventRef[] = [];
  private subscribers: ((tasks: Task[]) => void)[] = [];
  private statusSubscribers: (() => void)[] = [];

  constructor(app: App) {
    this.app = app;
    this.taskUpdater = new TaskUpdater(app, this);
    this.setupEventListeners();
  }

  /**
   * Set up event listeners for Tasks plugin
   */
  private setupEventListeners() {
    // Listen for cache updates from Tasks
    const cacheUpdateRef = this.app.workspace.on(
      "obsidian-tasks-plugin:cache-update",
      (data: TasksCacheUpdateData) => {
        this.tasks = data.tasks || [];
        // Tasks 8 keeps its settings in module singletons and persists them
        // only to data.json, which fires no vault event (config files are
        // excluded), so the cache update is the refresh trigger.
        void this.refreshGlobalFilterSettings();
        this.notifySubscribers();
      },
    );
    this.eventRefs.push(cacheUpdateRef);

    // Request initial cache update
    this.requestCacheUpdate();
  }

  /**
   * Request a cache update from Tasks
   */
  private requestCacheUpdate() {
    // Trigger the request cache update event
    this.app.workspace.trigger(
      "obsidian-tasks-plugin:request-cache-update",
      (cacheData: TasksCacheUpdateData) => {
        this.tasks = cacheData.tasks || [];
        this.notifySubscribers();
      },
    );
  }

  /**
   * Subscribe to tasks updates
   */
  subscribe(callback: (tasks: Task[]) => void): () => void {
    this.subscribers.push(callback);
    // Immediately call with current tasks
    callback(this.tasks);
    return () => {
      this.subscribers = this.subscribers.filter((sub) => sub !== callback);
    };
  }

  /**
   * Notify all subscribers of tasks update
   */
  private notifySubscribers() {
    for (const subscriber of this.subscribers) {
      subscriber(this.tasks);
    }
  }

  /**
   * Get current tasks
   */
  getTasks(): Task[] {
    return this.tasks;
  }

  /**
   * Get tasks matching a filter string
   * Basic implementation - filters by status symbol
   */
  getTasksByStatus(statusSymbol: string): Task[] {
    return this.tasks.filter((task) => task.status.symbol === statusSymbol);
  }

  /**
   * Load the status configuration from the Tasks plugin.
   *
   * Reads the in-memory plugin settings first (reflects unsaved changes),
   * then falls back to the persisted data.json. On any failure the cached
   * statuses are left untouched and getStatuses() returns the defaults.
   */
  async loadStatuses(): Promise<void> {
    const settings =
      this.readStatusSettings() ?? (await this.readStatusSettingsFromFile());
    if (!settings) {
      return;
    }

    const flattened = [
      ...(settings.coreStatuses ?? []),
      ...(settings.customStatuses ?? []),
    ]
      .filter(
        (s): s is TasksPluginStatus =>
          Boolean(s) && typeof s.symbol === "string",
      )
      .map((s) => ({
        symbol: s.symbol,
        name: s.name,
        type: s.type,
        nextStatusSymbol: s.nextStatusSymbol,
      }));

    if (flattened.length > 0 && !sameStatuses(flattened, this.statuses)) {
      this.statuses = flattened;
      for (const subscriber of this.statusSubscribers) {
        subscriber();
      }
    }
  }

  /**
   * Subscribe to status-list changes (e.g. after loadStatuses() picks up a
   * different configuration). Returns an unsubscribe function.
   */
  onStatusesChanged(callback: () => void): () => void {
    this.statusSubscribers.push(callback);
    return () => {
      this.statusSubscribers = this.statusSubscribers.filter(
        (sub) => sub !== callback,
      );
    };
  }

  /**
   * Read statusSettings from the Tasks plugin's in-memory settings, if exposed
   */
  private readStatusSettings(): TasksStatusSettings | null {
    const plugin = this.app.plugins.getPlugin("obsidian-tasks-plugin") as {
      settings?: { statusSettings?: TasksStatusSettings };
    } | null;
    return plugin?.settings?.statusSettings ?? null;
  }

  /**
   * Read statusSettings from the Tasks plugin's persisted data.json
   */
  private async readStatusSettingsFromFile(): Promise<TasksStatusSettings | null> {
    const parsed = await this.readTasksDataFile();
    return (parsed?.statusSettings as TasksStatusSettings | undefined) ?? null;
  }

  /**
   * Get available statuses from Tasks (loaded config, or defaults)
   */
  getStatuses(): StatusInfo[] {
    if (this.statuses.length > 0) {
      return this.statuses;
    }
    return DEFAULT_STATUSES;
  }

  /**
   * Get status by symbol
   */
  getStatusBySymbol(symbol: string): StatusInfo | undefined {
    return this.getStatuses().find((s) => s.symbol === symbol);
  }

  /**
   * Get the Tasks plugin's "Create or edit task" modal for an existing task
   * line, or null when the installed Tasks version doesn't offer it. The
   * modal resolves to the edited line(s), or to "" when it is cancelled.
   */
  getEditTaskLineModal(): ((taskLine: string) => Promise<string>) | null {
    const plugin = this.app.plugins.getPlugin("obsidian-tasks-plugin") as {
      apiV1?: TasksApiV1;
    } | null;
    return plugin?.apiV1?.editTaskLineModal ?? null;
  }

  /**
   * Get the Tasks plugin's "toggle task done" line transform, or null when the
   * installed Tasks version doesn't offer it. The returned function maps a task
   * line to its toggled form — two lines when a recurring task is completed.
   */
  getToggleTaskDoneCommand(): ((line: string, path: string) => string) | null {
    const plugin = this.app.plugins.getPlugin("obsidian-tasks-plugin") as {
      apiV1?: TasksApiV1;
    } | null;
    return (
      plugin?.apiV1?.executeToggleTaskDoneCommand?.bind(plugin.apiV1) ?? null
    );
  }

  /**
   * The cached global filter settings, for card rendering. Refreshed from
   * the Tasks plugin's data.json at load, on cache updates, and when Tasks
   * saves its settings; defaults to no filter, which keeps the current
   * card text.
   */
  getGlobalFilterSettings(): GlobalFilterSettings {
    return this.globalFilterSettings;
  }

  /**
   * Load the global filter settings from the Tasks plugin's data.json.
   * Tasks 8 exposes no settings object on its plugin instance, so the
   * persisted file is the readable source. Already-open boards are
   * notified when the loaded settings differ from the cached ones.
   */
  async loadGlobalFilterSettings(): Promise<void> {
    await this.refreshGlobalFilterSettings();
  }

  private async refreshGlobalFilterSettings(): Promise<void> {
    const data = await this.readTasksDataFile();
    // Leave the cached settings untouched when the file can't be read
    // (transient I/O error, or a read while Tasks rewrites it).
    if (!data || typeof data !== "object") {
      return;
    }
    const next: GlobalFilterSettings = {
      globalFilter:
        typeof data.globalFilter === "string" ? data.globalFilter : "",
      removeGlobalFilter: data.removeGlobalFilter === true,
    };
    if (
      next.globalFilter === this.globalFilterSettings.globalFilter &&
      next.removeGlobalFilter === this.globalFilterSettings.removeGlobalFilter
    ) {
      return;
    }
    this.globalFilterSettings = next;
    // Re-render open boards so a changed setting shows without a reload.
    this.notifySubscribers();
  }

  /**
   * Read and parse the Tasks plugin's persisted data.json, or null when it
   * can't be read.
   */
  private async readTasksDataFile(): Promise<Record<string, unknown> | null> {
    try {
      const path = `${this.app.vault.configDir}/plugins/obsidian-tasks-plugin/data.json`;
      const raw = await this.app.vault.adapter.read(path);
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  /**
   * Get the Tasks plugin's write-relevant settings (setDoneDate,
   * setCancelledDate, taskFormat).
   * Reads from in-memory settings first, then falls back to persisted data.json
   */
  async getWriteSettings(): Promise<WriteSettings> {
    // Try in-memory settings first
    const plugin = this.app.plugins.getPlugin("obsidian-tasks-plugin") as {
      settings?: {
        setDoneDate?: boolean;
        setCancelledDate?: boolean;
        taskFormat?: string;
      };
    } | null;

    if (plugin?.settings) {
      return {
        setDoneDate: plugin.settings.setDoneDate ?? false,
        setCancelledDate: plugin.settings.setCancelledDate ?? false,
        taskFormat: resolveTaskFormat(plugin.settings.taskFormat),
      };
    }

    // Fall back to persisted settings
    return this.readWriteSettingsFromFile();
  }

  /**
   * Read write settings from the Tasks plugin's persisted data.json
   */
  private async readWriteSettingsFromFile(): Promise<WriteSettings> {
    const parsed = await this.readTasksDataFile();
    return {
      setDoneDate: (parsed?.setDoneDate as boolean | undefined) ?? false,
      setCancelledDate:
        (parsed?.setCancelledDate as boolean | undefined) ?? false,
      taskFormat: resolveTaskFormat(parsed?.taskFormat),
    };
  }

  /**
   * Clean up event listeners
   */
  unload() {
    for (const ref of this.eventRefs) {
      this.app.workspace.offref(ref);
    }
    this.eventRefs = [];
    this.subscribers = [];
    this.statusSubscribers = [];
  }
}
