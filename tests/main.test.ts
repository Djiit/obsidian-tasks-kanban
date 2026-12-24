import { describe, it, expect, vi } from "vitest";
import TasksKanbanPlugin from "../src/main";
import { TasksKanbanSettingsTab } from "../src/settings/SettingsTab";
import { BoardPickerModal } from "../src/components/BoardPickerModal";

/**
 * Minimal App double: enough for TasksKanbanPlugin.onload() and
 * createAndOpenBlankBoard() to run under the obsidian mock.
 */
function makeApp() {
  return {
    plugins: {
      getPlugin: (id: string) =>
        id === "obsidian-tasks-plugin" ? { settings: {} } : null,
    },
    workspace: {
      on: vi.fn(() => ({})),
      offref: vi.fn(),
      trigger: vi.fn(),
      getLeavesOfType: vi.fn(() => []),
      getLeaf: vi.fn(() => ({
        setViewState: vi.fn(async () => {}),
        view: null,
      })),
      setActiveLeaf: vi.fn(),
    },
    vault: {
      configDir: ".obsidian",
      adapter: {
        read: vi.fn(async () => {
          throw new Error("ENOENT");
        }),
      },
    },
  } as never;
}

/**
 * Instantiate the plugin with the lifecycle methods the obsidian mock's Plugin
 * base class doesn't provide stubbed out, capturing the registered settings tab.
 */
function makePlugin(app: ReturnType<typeof makeApp>) {
  const plugin = new TasksKanbanPlugin(app, {} as never);
  let settingsTab: TasksKanbanSettingsTab | null = null;
  Object.assign(plugin, {
    app,
    loadData: vi.fn(async () => null),
    saveData: vi.fn(async () => {}),
    addSettingTab: vi.fn((tab: TasksKanbanSettingsTab) => {
      settingsTab = tab;
    }),
    registerView: vi.fn(),
    addCommand: vi.fn(),
    addRibbonIcon: vi.fn(),
  });
  return {
    plugin,
    getSettingsTab: () => settingsTab as TasksKanbanSettingsTab | null,
  };
}

describe("TasksKanbanPlugin", () => {
  it("registers the settings tab on load", async () => {
    const { plugin, getSettingsTab } = makePlugin(makeApp());

    await plugin.onload();

    expect(getSettingsTab()).toBeInstanceOf(TasksKanbanSettingsTab);
  });

  it("re-renders the settings tab when a blank board is created from a command", async () => {
    const { plugin, getSettingsTab } = makePlugin(makeApp());
    await plugin.onload();
    const tab = getSettingsTab();
    expect(tab).not.toBeNull();
    const refreshSpy = vi.spyOn(tab as TasksKanbanSettingsTab, "refresh");

    const id = await plugin.createAndOpenBlankBoard();

    expect(refreshSpy).toHaveBeenCalled();
    expect(plugin.getPluginData().savedBoards.map((b) => b.id)).toContain(id);
  });

  it("adds a ribbon button that opens the saved-board picker", async () => {
    const { plugin } = makePlugin(makeApp());
    const openSpy = vi
      .spyOn(BoardPickerModal.prototype, "open")
      .mockImplementation(() => {});

    await plugin.onload();

    const addRibbonIcon = plugin.addRibbonIcon as unknown as ReturnType<
      typeof vi.fn
    >;
    expect(addRibbonIcon).toHaveBeenCalledTimes(1);
    const [icon, title, callback] = addRibbonIcon.mock.calls[0] as [
      string,
      string,
      () => void,
    ];
    expect(icon).toBe("columns");
    expect(title).toBe("Open saved board");

    callback();

    expect(openSpy).toHaveBeenCalledTimes(1);
    const modal = openSpy.mock.contexts[0] as BoardPickerModal;
    expect(modal.getItems()).toEqual(plugin.getBoards());
    openSpy.mockRestore();
  });

  it("does not add the ribbon button when the Tasks plugin is missing", async () => {
    const app = makeApp() as unknown as {
      plugins: { getPlugin: () => null };
    };
    app.plugins.getPlugin = () => null;
    const { plugin } = makePlugin(app as never);

    await plugin.onload();

    expect(plugin.addRibbonIcon).not.toHaveBeenCalled();
  });
});
