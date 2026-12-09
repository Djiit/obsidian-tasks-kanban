import { Plugin, type WorkspaceLeaf, Notice } from "obsidian";

import { TasksBoardView } from "./views/TasksBoardView";
import { TasksIntegration, type StatusInfo } from "./services/TasksIntegration";
import { TasksKanbanSettingsTab } from "./settings/SettingsTab";
import { BoardPickerModal } from "./components/BoardPickerModal";
import {
  BASE_BOARD_ID,
  DEFAULT_PLUGIN_DATA,
  type BoardOwnState,
  type BoardStatePersistence,
  type ColumnConfig,
  type LegacyBoardState,
  type PluginData,
  type SavedBoard,
} from "./types/persistence";
import {
  createSavedBoard,
  findSavedBoard,
  upsertSavedBoard,
} from "./query/savedBoards";
import {
  EMPTY_QUERY,
  serializeQuery,
  withSort,
  withTags,
} from "./query/boardQuery";

const VIEW_TYPE = "tasks-board";

/**
 * Build a canonical query string from pre-query persisted fields
 * (`selectedTags`, `sortState`). Returns "" when there is nothing to migrate.
 */
function migrateLegacyQuery(data: LegacyBoardState | null): string {
  if (!data) {
    return "";
  }
  let query = withTags(EMPTY_QUERY, data.selectedTags ?? []);
  if (data.sortState) {
    query = withSort(query, data.sortState);
  }
  return serializeQuery(query);
}

/** Whether two custom-column lists are identical (ids, titles, symbols, order). */
function sameColumns(a: ColumnConfig[], b: ColumnConfig[]): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export default class TasksKanbanPlugin extends Plugin {
  private tasksIntegration: TasksIntegration | null = null;
  private settingsTab: TasksKanbanSettingsTab | null = null;
  private data: PluginData = DEFAULT_PLUGIN_DATA;

  /** The base query string and saved boards, for the settings tab. */
  getPluginData(): PluginData {
    return this.data;
  }

  /** The vault's configured Tasks statuses, for the settings column editor. */
  getStatuses(): StatusInfo[] {
    return this.tasksIntegration?.getStatuses() ?? [];
  }

  /**
   * Reload the Tasks status configuration. Called at plugin load so the
   * settings tab sees the real statuses before any board is opened, and by
   * the settings tab each time it renders.
   */
  async loadStatuses(): Promise<void> {
    await this.tasksIntegration?.loadStatuses();
  }

  /**
   * Subscribe to status-list changes (loadStatuses() picking up a different
   * configuration). Used by the settings tab to re-render its column editor.
   */
  onStatusesChanged(callback: () => void): () => void {
    return this.tasksIntegration?.onStatusesChanged(callback) ?? (() => {});
  }

  /** The list of openable boards: the base board plus each saved board. */
  getBoards(): { id: string; name: string }[] {
    return [
      { id: BASE_BOARD_ID, name: "Board" },
      ...this.data.savedBoards.map((b) => ({ id: b.id, name: b.name })),
    ];
  }

  /** Display name for a board id (falls back to "Board" for unknown ids). */
  getBoardName(id: string): string {
    if (id === BASE_BOARD_ID) {
      return "Board";
    }
    return findSavedBoard(this.data.savedBoards, id)?.name ?? "Board";
  }

  /**
   * Build a persistence accessor scoped to a single board. Reads/writes the base
   * record when `id === BASE_BOARD_ID`, otherwise the matching saved board. The
   * base prefix is always exposed via getBaseQuery and never written from a board.
   */
  createPersistence(id: string): BoardStatePersistence {
    const getBaseQuery = () => this.data.baseQuery;
    const getFillWidth = () => this.data.fillColumnWidth;
    const getMinColumnWidth = () => this.data.minColumnWidth;
    if (id === BASE_BOARD_ID) {
      return {
        getBaseQuery,
        getFillWidth,
        getMinColumnWidth,
        get: () => ({
          query: this.data.baseQuery,
          collapsedColumns: this.data.baseCollapsedColumns,
          collapsedGroups: this.data.baseCollapsedGroups,
          columns: this.data.baseColumns,
          columnWidths: this.data.baseColumnWidths,
          columnOrder: this.data.baseColumnOrder,
        }),
        save: (state: BoardOwnState) => {
          const columnsChanged = !sameColumns(
            state.columns,
            this.data.baseColumns,
          );
          this.data = {
            ...this.data,
            baseQuery: state.query,
            baseCollapsedColumns: state.collapsedColumns,
            baseCollapsedGroups: state.collapsedGroups,
            baseColumns: state.columns,
            baseColumnWidths: state.columnWidths,
            baseColumnOrder: state.columnOrder,
          };
          // Columns reordered on the board: keep the settings editor in step.
          if (columnsChanged) {
            this.settingsTab?.refresh();
          }
          return this.saveData(this.data);
        },
      };
    }
    return {
      getBaseQuery,
      getFillWidth,
      getMinColumnWidth,
      get: () => {
        const saved = findSavedBoard(this.data.savedBoards, id);
        return {
          query: saved?.query ?? "",
          collapsedColumns: saved?.collapsedColumns ?? [],
          collapsedGroups: saved?.collapsedGroups ?? [],
          columns: saved?.columns ?? [],
          columnWidths: saved?.columnWidths ?? {},
          columnOrder: saved?.columnOrder ?? [],
        };
      },
      save: (state: BoardOwnState) => {
        const saved = findSavedBoard(this.data.savedBoards, id);
        if (!saved) {
          return;
        }
        const columnsChanged = !sameColumns(state.columns, saved.columns ?? []);
        this.data = {
          ...this.data,
          savedBoards: upsertSavedBoard(this.data.savedBoards, {
            ...saved,
            query: state.query,
            collapsedColumns: state.collapsedColumns,
            collapsedGroups: state.collapsedGroups,
            columns: state.columns,
            columnWidths: state.columnWidths,
            columnOrder: state.columnOrder,
          }),
        };
        if (columnsChanged) {
          this.settingsTab?.refresh();
        }
        return this.saveData(this.data);
      },
    };
  }

  /**
   * Persist the base query and the saved-board list (from the settings tab), then
   * refresh open boards and close any whose saved board was deleted.
   */
  async saveSettings(
    baseQuery: string,
    baseColumns: ColumnConfig[],
    savedBoards: SavedBoard[],
  ) {
    this.data = { ...this.data, baseQuery, baseColumns, savedBoards };
    await this.saveData(this.data);

    const validIds = new Set([BASE_BOARD_ID, ...savedBoards.map((b) => b.id)]);
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) {
      const view = leaf.view;
      if (!(view instanceof TasksBoardView)) {
        continue;
      }
      if (!validIds.has(view.getQueryId())) {
        leaf.detach();
      } else {
        view.refresh();
      }
    }
  }

  /** Persist the plugin-wide fill-width setting and re-render open boards. */
  async setFillColumnWidth(fillColumnWidth: boolean): Promise<void> {
    this.data = { ...this.data, fillColumnWidth };
    await this.saveData(this.data);
    this.refreshOpenBoards();
  }

  /** Persist the plugin-wide minimum column width and re-render open boards. */
  async setMinColumnWidth(minColumnWidth: number): Promise<void> {
    this.data = { ...this.data, minColumnWidth };
    await this.saveData(this.data);
    this.refreshOpenBoards();
  }

  /** Re-render every open board from the current plugin data. */
  refreshOpenBoards(): void {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) {
      if (leaf.view instanceof TasksBoardView) {
        leaf.view.refresh();
      }
    }
  }

  /**
   * Create a fresh blank saved board, persist it, and open it — a scratch view
   * the user can customize via the bars/modal, then rename or delete in
   * settings. Returns the new board's id.
   */
  async createAndOpenBlankBoard(): Promise<string> {
    const board = createSavedBoard("Untitled board");
    this.data = {
      ...this.data,
      savedBoards: upsertSavedBoard(this.data.savedBoards, board),
    };
    await this.saveData(this.data);
    // The settings modal caches the tab's rendered definitions, so poke the
    // tab to re-render; otherwise the new board stays invisible there.
    this.settingsTab?.refresh();
    await this.activateView(board.id);
    return board.id;
  }

  async onload() {
    const tasksPlugin = this.app.plugins.getPlugin("obsidian-tasks-plugin");
    if (!tasksPlugin) {
      new Notice(
        "Tasks kanban requires the tasks plugin. Install it from community plugins.",
      );
      return;
    }

    await this.loadPluginData();

    this.tasksIntegration = new TasksIntegration(this.app);

    // Load the vault's status configuration at startup so the settings tab's
    // column editor offers every configured status before a board is opened.
    void this.tasksIntegration.loadStatuses();

    this.settingsTab = new TasksKanbanSettingsTab(this.app, this);
    this.addSettingTab(this.settingsTab);

    const tasksIntegration = this.tasksIntegration;
    this.registerView(VIEW_TYPE, (leaf: WorkspaceLeaf) => {
      return new TasksBoardView(leaf, tasksIntegration, {
        createPersistence: (id) => this.createPersistence(id),
        getBoardName: (id) => this.getBoardName(id),
      });
    });

    this.addCommand({
      id: "open-board",
      name: "Open board",
      callback: () => this.activateView(),
    });

    this.addCommand({
      id: "open-saved-query",
      name: "Open saved query…",
      callback: () => {
        new BoardPickerModal(this.app, this.getBoards(), (id) => {
          void this.activateView(id);
        }).open();
      },
    });

    this.addCommand({
      id: "open-blank-board",
      name: "Open new blank board",
      callback: () => {
        void this.createAndOpenBlankBoard();
      },
    });
  }

  onunload() {
    if (this.tasksIntegration) {
      this.tasksIntegration.unload();
      this.tasksIntegration = null;
    }
    this.settingsTab = null;
  }

  /**
   * Load persisted plugin data, merged over defaults so older installs and
   * partial data both yield a complete {@link PluginData}.
   *
   * Migration: data files written before multiple saved queries only carry a
   * single `query`/`collapsedColumns` (or, older still, `selectedTags`/
   * `sortState`). We fold those into the base query so existing boards keep
   * their filters and sort.
   */
  private async loadPluginData() {
    const data = (await this.loadData()) as
      (Partial<PluginData> & LegacyBoardState) | null;
    this.data = {
      baseQuery: data?.baseQuery ?? data?.query ?? migrateLegacyQuery(data),
      baseCollapsedColumns:
        data?.baseCollapsedColumns ??
        data?.collapsedColumns ??
        DEFAULT_PLUGIN_DATA.baseCollapsedColumns,
      baseCollapsedGroups:
        data?.baseCollapsedGroups ?? DEFAULT_PLUGIN_DATA.baseCollapsedGroups,
      baseColumns: data?.baseColumns ?? DEFAULT_PLUGIN_DATA.baseColumns,
      baseColumnWidths:
        data?.baseColumnWidths ?? DEFAULT_PLUGIN_DATA.baseColumnWidths,
      baseColumnOrder:
        data?.baseColumnOrder ?? DEFAULT_PLUGIN_DATA.baseColumnOrder,
      // `savedQueries` is the pre-rename key; same element shape, so read it as
      // a fallback to migrate existing data files to `savedBoards`.
      savedBoards:
        data?.savedBoards ??
        data?.savedQueries ??
        DEFAULT_PLUGIN_DATA.savedBoards,
      fillColumnWidth:
        data?.fillColumnWidth ?? DEFAULT_PLUGIN_DATA.fillColumnWidth,
      minColumnWidth:
        data?.minColumnWidth ?? DEFAULT_PLUGIN_DATA.minColumnWidth,
    };
  }

  /**
   * Open the board for `id`, or focus it if already open (one board per id).
   */
  async activateView(id: string = BASE_BOARD_ID) {
    const existing = this.app.workspace
      .getLeavesOfType(VIEW_TYPE)
      .find(
        (leaf) =>
          leaf.view instanceof TasksBoardView && leaf.view.getQueryId() === id,
      );
    if (existing) {
      this.app.workspace.setActiveLeaf(existing);
      return;
    }

    const leaf = this.app.workspace.getLeaf(true);
    await leaf.setViewState({
      type: VIEW_TYPE,
      state: { queryId: id },
      active: true,
    });
    this.app.workspace.setActiveLeaf(leaf);
  }
}
