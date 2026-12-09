import { describe, it, expect, vi } from "vitest";
import TasksKanbanPlugin from "../src/main";
import { TasksKanbanSettingsTab } from "../src/settings/SettingsTab";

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

  it("defaults fill-width to off and exposes it to boards", async () => {
    const { plugin } = makePlugin(makeApp());
    await plugin.onload();

    expect(plugin.getPluginData().fillColumnWidth).toBe(false);
    expect(plugin.createPersistence("__base__").getFillWidth()).toBe(false);
  });

  it("persists the fill-width setting and refreshes open boards", async () => {
    const { plugin } = makePlugin(makeApp());
    await plugin.onload();
    const refreshSpy = vi.spyOn(plugin, "refreshOpenBoards");

    await plugin.setFillColumnWidth(true);

    expect(plugin.getPluginData().fillColumnWidth).toBe(true);
    expect(plugin.createPersistence("__base__").getFillWidth()).toBe(true);
    expect(plugin.saveData).toHaveBeenCalledWith(
      expect.objectContaining({ fillColumnWidth: true }),
    );
    expect(refreshSpy).toHaveBeenCalled();
  });

  it("persists column widths per board", async () => {
    const { plugin } = makePlugin(makeApp());
    await plugin.onload();
    const id = await plugin.createAndOpenBlankBoard();
    const base = plugin.createPersistence("__base__");
    const saved = plugin.createPersistence(id);

    await base.save({ ...base.get(), columnWidths: { todo: 300 } });
    await saved.save({ ...saved.get(), columnWidths: { done: 420 } });

    expect(base.get().columnWidths).toEqual({ todo: 300 });
    expect(saved.get().columnWidths).toEqual({ done: 420 });
    expect(plugin.getPluginData().baseColumnWidths).toEqual({ todo: 300 });
  });

  it("defaults column widths to none for older data", async () => {
    const { plugin } = makePlugin(makeApp());
    await plugin.onload();

    expect(plugin.createPersistence("__base__").get().columnWidths).toEqual({});
  });

  it("persists column order per board", async () => {
    const { plugin } = makePlugin(makeApp());
    await plugin.onload();
    const id = await plugin.createAndOpenBlankBoard();
    const base = plugin.createPersistence("__base__");
    const saved = plugin.createPersistence(id);

    expect(base.get().columnOrder).toEqual([]);
    await base.save({ ...base.get(), columnOrder: ["done", "todo"] });
    await saved.save({ ...saved.get(), columnOrder: ["cancelled"] });

    expect(base.get().columnOrder).toEqual(["done", "todo"]);
    expect(saved.get().columnOrder).toEqual(["cancelled"]);
    expect(plugin.getPluginData().baseColumnOrder).toEqual(["done", "todo"]);
  });

  it("refreshes the settings tab when a board's columns are reordered", async () => {
    const { plugin, getSettingsTab } = makePlugin(makeApp());
    await plugin.onload();
    const refreshSpy = vi.spyOn(getSettingsTab()!, "refresh");
    const base = plugin.createPersistence("__base__");
    const a = { id: "a", title: "A", symbols: [" "] };
    const b = { id: "b", title: "B", symbols: ["x"] };
    await base.save({ ...base.get(), columns: [a, b] });
    refreshSpy.mockClear();

    await base.save({ ...base.get(), query: "sort by due" });
    expect(refreshSpy).not.toHaveBeenCalled();

    await base.save({ ...base.get(), columns: [b, a] });
    expect(refreshSpy).toHaveBeenCalledTimes(1);
  });

  it("defaults the minimum column width to 250px", async () => {
    const { plugin } = makePlugin(makeApp());
    await plugin.onload();

    expect(plugin.getPluginData().minColumnWidth).toBe(250);
    expect(plugin.createPersistence("__base__").getMinColumnWidth()).toBe(250);
  });

  it("persists the minimum column width and refreshes open boards", async () => {
    const { plugin } = makePlugin(makeApp());
    await plugin.onload();
    const refreshSpy = vi.spyOn(plugin, "refreshOpenBoards");

    await plugin.setMinColumnWidth(320);

    expect(plugin.createPersistence("__base__").getMinColumnWidth()).toBe(320);
    expect(plugin.saveData).toHaveBeenCalledWith(
      expect.objectContaining({ minColumnWidth: 320 }),
    );
    expect(refreshSpy).toHaveBeenCalled();
  });
});
