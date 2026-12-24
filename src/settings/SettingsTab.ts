import {
  App,
  type ButtonComponent,
  PluginSettingTab,
  Setting,
  type SettingDefinitionItem,
  type SettingGroupItem,
} from "obsidian";

import { parseQuery } from "../query/boardQuery";
import { createSavedBoard } from "../query/savedBoards";
import { moveColumn } from "../utils/statusColumns";
import { MIN_COLUMN_WIDTH_SETTING } from "../utils/columnLayout";
import type { ColumnConfig, SavedBoard } from "../types/persistence";
import type { StatusInfo } from "../services/TasksIntegration";
import type TasksKanbanPlugin from "../main";

const DOCS_URL =
  "https://github.com/Djiit/obsidian-tasks-kanban/blob/main/docs/query-syntax.md";

// Literal query syntax shown as an example placeholder; intentionally verbatim.
const QUERY_PLACEHOLDER = [
  "tag includes #work",
  "description includes write tests",
  "sort by due reverse",
  "group by priority",
].join("\n");

/** A unique id generator for new custom columns. */
function newColumnId(): string {
  return crypto.randomUUID();
}

/**
 * Settings tab for the Tasks Kanban plugin.
 *
 * Edits the shared base query + columns plus a list of saved boards (each with
 * its own query and columns). All edits are kept in working copies and committed
 * together via Save; the Save button is disabled while any query has parse errors.
 */
export class TasksKanbanSettingsTab extends PluginSettingTab {
  private plugin: TasksKanbanPlugin;

  // Working copies, committed on Save.
  private baseQuery = "";
  private baseColumns: ColumnConfig[] = [];
  private savedBoards: SavedBoard[] = [];

  // Parse-error state, keyed by field ("base" or a saved-board id).
  private errors = new Map<string, string[]>();
  private saveButton: ButtonComponent | null = null;

  constructor(app: App, plugin: TasksKanbanPlugin) {
    super(app, plugin);
    this.plugin = plugin;
    // Re-render when the status list loads or changes (e.g. at plugin start,
    // before any board was opened), so the column editor never shows stale
    // defaults.
    plugin.onStatusesChanged(() => this.refreshDefinitions());
  }

  getSettingDefinitions(): SettingDefinitionItem[] {
    // Pick up the current Tasks status configuration on every render; if it
    // changed, the onStatusesChanged subscription above re-renders the tab.
    void this.plugin.loadStatuses();
    const data = this.plugin.getPluginData();

    return [
      {
        type: "group",
        heading: "Layout",
        items: [
          {
            name: "Fill available width",
            desc: "Open columns grow to share the board's free width, including space left by collapsed columns.",
            aliases: ["columns", "width", "layout", "stretch"],
            control: { type: "toggle", key: "fillColumnWidth" },
          },
          {
            name: "Minimum column width",
            desc: "Open columns never get narrower than this, whether sized automatically, filling the width, or dragged.",
            aliases: ["columns", "width", "layout", "narrow"],
            control: {
              type: "slider",
              key: "minColumnWidth",
              ...MIN_COLUMN_WIDTH_SETTING,
              displayFormat: (value: number) => `${value} px`,
            },
          },
        ],
      },
      {
        type: "group",
        heading: "Base board",
        items: [
          {
            name: "Base query",
            desc: "The query is applied on top of every board; saved boards are merged with it. One instruction per line.",
            aliases: data.baseQuery.split("\n").filter((l) => l.trim()),
            control: {
              type: "textarea",
              key: "baseQuery",
              placeholder: QUERY_PLACEHOLDER,
            },
          },
          ...this.baseColumnDefinitions(),
        ],
      },
      {
        type: "group",
        heading: "Saved boards",
        items: [
          ...data.savedBoards.flatMap((board): SettingGroupItem[] => [
            this.boardNameDefinition(board),
            {
              name: "Query",
              desc: "One instruction per line. This query is merged with the base query.",
              aliases: board.query
                ? board.query.split("\n").filter((l) => l.trim())
                : [],
              control: {
                type: "textarea",
                key: `savedBoardQuery-${board.id}`,
                placeholder: QUERY_PLACEHOLDER,
              },
            },
            ...this.boardColumnDefinitions(board),
          ]),
          {
            name: "Add saved board",
            desc: "Create a new saved board.",
            action: () => {
              void this.saveSavedBoards([
                ...this.plugin.getPluginData().savedBoards,
                createSavedBoard("New board"),
              ]);
            },
          },
        ],
      },
    ];
  }

  /**
   * One saved board's name row: a text input to rename the board and a trash
   * button to delete it. Rendered imperatively because a control-based row
   * cannot carry the extra delete button.
   */
  private boardNameDefinition(board: SavedBoard): SettingGroupItem {
    return {
      name: board.name,
      desc: "Board name",
      aliases: ["board", "view"],
      render: (setting: Setting) => {
        setting
          .addText((text) => {
            text
              .setPlaceholder("Board name")
              .setValue(board.name)
              .onChange((value) => {
                void this.saveSavedBoards(
                  this.plugin
                    .getPluginData()
                    .savedBoards.map((b) =>
                      b.id === board.id ? { ...b, name: value } : b,
                    ),
                  false,
                );
              });
          })
          .addExtraButton((button) => {
            button
              .setIcon("trash")
              .setTooltip("Delete saved board")
              .onClick(() => {
                void this.saveSavedBoards(
                  this.plugin
                    .getPluginData()
                    .savedBoards.filter((b) => b.id !== board.id),
                );
              });
          });
      },
    };
  }

  /**
   * Persist the saved-board list and re-render the definitions UI. In-place
   * edits (rename) skip the re-render so the input being typed in keeps focus.
   */
  private async saveSavedBoards(
    savedBoards: SavedBoard[],
    rerender = true,
  ): Promise<void> {
    const data = this.plugin.getPluginData();
    await this.plugin.saveSettings(
      data.baseQuery,
      data.baseColumns,
      savedBoards,
    );
    if (rerender) {
      this.refreshDefinitions();
    }
  }

  /**
   * Custom-column definitions for the base board: a toggle, one editor row per
   * column, and an Add column action. Obsidian 1.13+ renders settings from
   * these definitions; without them the column editor is unreachable.
   */
  private baseColumnDefinitions(): SettingGroupItem[] {
    const data = this.plugin.getPluginData();
    return [
      this.columnsToggleDefinition("baseColumnsEnabled"),
      ...data.baseColumns.map((column) =>
        this.columnEditorDefinition(
          column,
          data.baseColumns,
          (next) => void this.saveBaseColumns(next, true),
          () => void this.saveBaseColumns(data.baseColumns, false),
          () =>
            void this.saveBaseColumns(
              data.baseColumns.filter((c) => c.id !== column.id),
              true,
            ),
        ),
      ),
      {
        name: "Add column",
        action: () => {
          void this.saveBaseColumns(
            [
              ...data.baseColumns,
              { id: newColumnId(), title: "", symbols: [] },
            ],
            true,
          );
        },
        visible: () => this.plugin.getPluginData().baseColumns.length > 0,
      },
    ];
  }

  /** Custom-column definitions for one saved board (see {@link baseColumnDefinitions}). */
  private boardColumnDefinitions(board: SavedBoard): SettingGroupItem[] {
    return [
      this.columnsToggleDefinition(`savedBoardColumnsEnabled-${board.id}`),
      ...(board.columns ?? []).map((column) =>
        this.columnEditorDefinition(
          column,
          board.columns ?? [],
          (next) => void this.saveBoardColumns(board.id, next, true),
          () =>
            void this.saveBoardColumns(board.id, board.columns ?? [], false),
          () =>
            void this.saveBoardColumns(
              board.id,
              (board.columns ?? []).filter((c) => c.id !== column.id),
              true,
            ),
        ),
      ),
      {
        name: "Add column",
        action: () => {
          void this.saveBoardColumns(
            board.id,
            [
              ...(board.columns ?? []),
              { id: newColumnId(), title: "", symbols: [] },
            ],
            true,
          );
        },
        visible: () =>
          (this.plugin
            .getPluginData()
            .savedBoards.find((b) => b.id === board.id)?.columns?.length ?? 0) >
          0,
      },
    ];
  }

  /** The on/off toggle that switches a board between default and custom columns. */
  private columnsToggleDefinition(key: string): SettingGroupItem {
    return {
      name: "Custom columns",
      desc: "Off: one column per status type. On: define columns as status-symbol partitions.",
      aliases: ["columns", "statuses", "status symbols", "board"],
      control: {
        type: "toggle",
        key,
      },
    };
  }

  /** One custom-column editor row, rendered imperatively via the shared controls. */
  private columnEditorDefinition(
    column: ColumnConfig,
    columns: ColumnConfig[],
    onReorder: (next: ColumnConfig[]) => void,
    onEdit: () => void,
    onDelete: () => void,
  ): SettingGroupItem {
    return {
      name: column.title || "Column",
      desc: "Pick the status symbols this column collects. The first selected symbol is written when a card is dropped into it.",
      aliases: [column.title, ...column.symbols].filter(Boolean),
      render: (setting: Setting) => {
        this.attachColumnControls(setting, column, this.plugin.getStatuses(), {
          onEdit,
          onDelete,
          onMove: (offset) => onReorder(moveColumn(columns, column.id, offset)),
          canMoveUp: columns.findIndex((c) => c.id === column.id) > 0,
          canMoveDown:
            columns.findIndex((c) => c.id === column.id) < columns.length - 1,
        });
      },
    };
  }

  getControlValue(key: string): unknown {
    const data = this.plugin.getPluginData();
    if (key === "fillColumnWidth") {
      return data.fillColumnWidth;
    }
    if (key === "minColumnWidth") {
      return data.minColumnWidth;
    }
    if (key === "baseQuery") {
      return data.baseQuery;
    }
    if (key === "baseColumnsEnabled") {
      return data.baseColumns.length > 0;
    }
    if (key.startsWith("savedBoardColumnsEnabled-")) {
      const boardId = key.replace("savedBoardColumnsEnabled-", "");
      const board = data.savedBoards.find((b) => b.id === boardId);
      return (board?.columns?.length ?? 0) > 0;
    }
    if (key.startsWith("savedBoardQuery-")) {
      const boardId = key.replace("savedBoardQuery-", "");
      const board = data.savedBoards.find((b) => b.id === boardId);
      return board?.query ?? "";
    }
    return undefined;
  }

  async setControlValue(key: string, value: unknown): Promise<void> {
    const data = this.plugin.getPluginData();
    if (key === "fillColumnWidth") {
      await this.plugin.setFillColumnWidth(value as boolean);
      return;
    }
    if (key === "minColumnWidth") {
      await this.plugin.setMinColumnWidth(value as number);
      return;
    }
    if (key === "baseQuery") {
      await this.plugin.saveSettings(
        value as string,
        data.baseColumns,
        data.savedBoards,
      );
      return;
    }
    if (key === "baseColumnsEnabled") {
      const enabled = value as boolean;
      const newColumns = enabled
        ? [{ id: newColumnId(), title: "", symbols: [] }]
        : [];
      await this.saveBaseColumns(newColumns, true);
      return;
    }
    if (key.startsWith("savedBoardColumnsEnabled-")) {
      const boardId = key.replace("savedBoardColumnsEnabled-", "");
      const enabled = value as boolean;
      const newColumns = enabled
        ? [{ id: newColumnId(), title: "", symbols: [] }]
        : [];
      await this.saveBoardColumns(boardId, newColumns, true);
      return;
    }
    if (key.startsWith("savedBoardQuery-")) {
      const boardId = key.replace("savedBoardQuery-", "");
      const savedBoards = data.savedBoards.map((b) =>
        b.id === boardId ? { ...b, query: value as string } : b,
      );
      await this.plugin.saveSettings(
        data.baseQuery,
        data.baseColumns,
        savedBoards,
      );
      return;
    }
  }

  /**
   * Re-render the settings UI. On 1.13+ the definitions path rebuilds from
   * getSettingDefinitions() via update(); older versions fall back to the
   * imperative render() path.
   */
  private refreshDefinitions(): void {
    const updatable = this as unknown as { update?: () => void };
    if (updatable.update) {
      updatable.update();
    } else {
      this.render();
    }
  }

  /**
   * Re-render the tab from the plugin's current data. Called by the plugin
   * after data changes that happen outside the tab (e.g. "Open new blank
   * board"): Obsidian caches the rendered definitions between visits, so
   * without this the change stays invisible until a manual re-render.
   */
  refresh(): void {
    const updatable = this as unknown as { update?: () => void };
    if (updatable.update) {
      updatable.update();
    } else {
      // Legacy path: re-seed the working copies from plugin data, then render.
      this.seedWorkingCopies();
      this.render();
    }
  }

  /**
   * Persist the base board's column slice. `rerender` rebuilds the settings UI
   * after structural changes (toggle/add/delete); in-place edits skip it so the
   * control being typed in keeps focus.
   */
  private async saveBaseColumns(
    columns: ColumnConfig[],
    rerender: boolean,
  ): Promise<void> {
    const data = this.plugin.getPluginData();
    await this.plugin.saveSettings(data.baseQuery, columns, data.savedBoards);
    if (rerender) {
      this.refreshDefinitions();
    }
  }

  /** Same as {@link saveBaseColumns}, for one saved board's column slice. */
  private async saveBoardColumns(
    boardId: string,
    columns: ColumnConfig[],
    rerender: boolean,
  ): Promise<void> {
    const data = this.plugin.getPluginData();
    const savedBoards = data.savedBoards.map((b) =>
      b.id === boardId ? { ...b, columns } : b,
    );
    await this.plugin.saveSettings(
      data.baseQuery,
      data.baseColumns,
      savedBoards,
    );
    if (rerender) {
      this.refreshDefinitions();
    }
  }

  display(): void {
    // Legacy render path (Obsidian < 1.13): load the status list first so the
    // column editor doesn't render the default fallback statuses.
    void this.plugin.loadStatuses().then(() => {
      this.seedWorkingCopies();
      this.render();
    });
  }

  /** Copy the plugin's current data into the tab's working copies. */
  private seedWorkingCopies(): void {
    const data = this.plugin.getPluginData();
    this.baseQuery = data.baseQuery;
    this.baseColumns = data.baseColumns.map((c) => ({
      ...c,
      symbols: [...c.symbols],
    }));
    this.savedBoards = data.savedBoards.map((b) => ({
      ...b,
      columns: (b.columns ?? []).map((c) => ({
        ...c,
        symbols: [...c.symbols],
      })),
    }));
    this.errors.clear();
  }

  /** (Re)build the whole settings pane from the working copies. */
  private render(): void {
    const { containerEl } = this;
    containerEl.empty();
    this.saveButton = null;

    new Setting(containerEl).setName("Layout").setHeading();
    new Setting(containerEl)
      .setName("Fill available width")
      .setDesc(
        "Open columns grow to share the board's free width, including space left by collapsed columns.",
      )
      .addToggle((toggle) => {
        toggle
          .setValue(this.plugin.getPluginData().fillColumnWidth)
          .onChange((value) => {
            void this.plugin.setFillColumnWidth(value);
          });
      });
    new Setting(containerEl)
      .setName("Minimum column width")
      .setDesc(
        "Open columns never get narrower than this, whether sized automatically, filling the width, or dragged.",
      )
      .addSlider((slider) => {
        slider
          .setLimits(
            MIN_COLUMN_WIDTH_SETTING.min,
            MIN_COLUMN_WIDTH_SETTING.max,
            MIN_COLUMN_WIDTH_SETTING.step,
          )
          .setValue(this.plugin.getPluginData().minColumnWidth)
          .onChange((value) => {
            void this.plugin.setMinColumnWidth(value);
          });
      });

    new Setting(containerEl).setName("Base board").setHeading();

    containerEl.createEl("p", {
      cls: "tasks-kanban-settings-help",
      text: "The query is applied on top of every board; saved boards are merged with it. Columns apply to the default board.",
    });

    this.renderQueryField(containerEl, "base", this.baseQuery, (value) => {
      this.baseQuery = value;
    });
    this.renderColumnsSection(containerEl, this.baseColumns, (next) => {
      this.baseColumns = next;
    });

    new Setting(containerEl).setName("Saved boards").setHeading();

    for (const board of this.savedBoards) {
      this.renderSavedBoard(containerEl, board);
    }

    new Setting(containerEl).addButton((button) => {
      button.setButtonText("Add saved board").onClick(() => {
        this.savedBoards.push(createSavedBoard("New board"));
        this.render();
      });
    });

    const saveSetting = new Setting(containerEl).addButton((button) => {
      this.saveButton = button;
      button
        .setButtonText("Save")
        .setCta()
        .setDisabled(this.hasErrors())
        .onClick(() => {
          void this.save();
        });
    });
    saveSetting.settingEl.addClass("tasks-kanban-settings-save");
  }

  /** Render a saved board's name, query, columns, and delete button. */
  private renderSavedBoard(containerEl: HTMLElement, board: SavedBoard): void {
    new Setting(containerEl)
      .setName("Name")
      .addText((text) => {
        text.setValue(board.name).onChange((value) => {
          board.name = value;
        });
      })
      .addExtraButton((button) => {
        button
          .setIcon("trash")
          .setTooltip("Delete saved board")
          .onClick(() => {
            this.savedBoards = this.savedBoards.filter(
              (b) => b.id !== board.id,
            );
            this.errors.delete(board.id);
            this.render();
          });
      });

    this.renderQueryField(containerEl, board.id, board.query, (value) => {
      board.query = value;
    });
    this.renderColumnsSection(containerEl, board.columns ?? [], (next) => {
      board.columns = next;
    });
  }

  /**
   * Render the custom-columns editor for one board's column slice.
   *
   * A toggle switches between default status columns (`columns` empty) and a
   * custom set. When custom, each column has a name, a status-symbol multi-select
   * (the first checked symbol is the drop target), and a delete button, plus an
   * "Add column" button. Structural edits (toggle/add/delete) re-render the pane;
   * `onChange` hands the updated array back so the caller's working copy stays in
   * sync (the base slice is a field, a board's is a property).
   */
  private renderColumnsSection(
    containerEl: HTMLElement,
    columns: ColumnConfig[],
    onChange: (columns: ColumnConfig[]) => void,
  ): void {
    const custom = columns.length > 0;

    new Setting(containerEl)
      .setName("Custom columns")
      .setDesc(
        "Off: one column per status type. On: define columns as status-symbol partitions.",
      )
      .addToggle((toggle) => {
        toggle.setValue(custom).onChange((value) => {
          // Turning on seeds one empty column; turning off clears the set.
          onChange(
            value ? [{ id: newColumnId(), title: "", symbols: [] }] : [],
          );
          this.render();
        });
      });

    if (!custom) {
      return;
    }

    const statuses = this.plugin.getStatuses();
    for (const column of columns) {
      this.renderColumnRow(containerEl, column, columns, onChange, statuses);
    }

    new Setting(containerEl).addButton((button) => {
      button.setButtonText("Add column").onClick(() => {
        onChange([...columns, { id: newColumnId(), title: "", symbols: [] }]);
        this.render();
      });
    });
  }

  /** Render one custom-column row: name, status checkboxes, reorder, delete. */
  private renderColumnRow(
    containerEl: HTMLElement,
    column: ColumnConfig,
    columns: ColumnConfig[],
    onChange: (columns: ColumnConfig[]) => void,
    statuses: StatusInfo[],
  ): void {
    const index = columns.findIndex((c) => c.id === column.id);
    this.attachColumnControls(new Setting(containerEl), column, statuses, {
      onDelete: () => {
        onChange(columns.filter((c) => c.id !== column.id));
        this.render();
      },
      onMove: (offset) => {
        onChange(moveColumn(columns, column.id, offset));
        this.render();
      },
      canMoveUp: index > 0,
      canMoveDown: index < columns.length - 1,
    });
  }

  /**
   * Attach the shared column editor to `setting`: a name input, a status-symbol
   * checkbox list (the first checked symbol is the drop target), reorder buttons,
   * and a delete button. Edits mutate `column` in place and call `onEdit` so the
   * caller can persist them; deletion and reordering are left to `onDelete` and
   * `onMove`.
   */
  private attachColumnControls(
    setting: Setting,
    column: ColumnConfig,
    statuses: StatusInfo[],
    handlers: {
      onEdit?: () => void;
      onDelete: () => void;
      onMove?: (offset: number) => void;
      canMoveUp?: boolean;
      canMoveDown?: boolean;
    },
  ): void {
    setting
      .setClass("tasks-kanban-setting-column")
      .addText((text) => {
        text
          .setPlaceholder("Column name")
          .setValue(column.title)
          .onChange((value) => {
            column.title = value;
            handlers.onEdit?.();
          });
      })
      .addExtraButton((button) => {
        button
          .setIcon("up-chevron-glyph")
          .setTooltip("Move column up")
          .setDisabled(!handlers.canMoveUp)
          .onClick(() => handlers.onMove?.(-1));
      })
      .addExtraButton((button) => {
        button
          .setIcon("down-chevron-glyph")
          .setTooltip("Move column down")
          .setDisabled(!handlers.canMoveDown)
          .onClick(() => handlers.onMove?.(1));
      })
      .addExtraButton((button) => {
        button
          .setIcon("trash")
          .setTooltip("Delete column")
          .onClick(() => handlers.onDelete());
      });

    // Status-symbol checkbox list. The first checked symbol (in status order) is
    // the drop target; we keep `symbols` ordered to match the status list so the
    // drop symbol is predictable.
    const list = setting.controlEl.createDiv({
      cls: "tasks-kanban-column-symbols",
    });
    for (const status of statuses) {
      const label = list.createEl("label", {
        cls: "tasks-kanban-column-symbol",
      });
      const checkbox = label.createEl("input", { type: "checkbox" });
      checkbox.checked = column.symbols.includes(status.symbol);
      checkbox.addEventListener("change", () => {
        const checkedSymbols = statuses
          .map((s) => s.symbol)
          .filter((symbol) =>
            symbol === status.symbol
              ? checkbox.checked
              : column.symbols.includes(symbol),
          );
        column.symbols = checkedSymbols;
        this.refreshColumnHint(setting.controlEl, column, statuses);
        handlers.onEdit?.();
      });
      label.createSpan({
        cls: "tasks-kanban-column-symbol-text",
        text: `${describeSymbol(status.symbol)} ${status.name}`,
      });
    }

    const hint = setting.controlEl.createDiv({
      cls: "tasks-kanban-column-hint",
    });
    this.renderColumnHint(hint, column, statuses);
  }

  /** Re-render the drop-symbol hint for a column after a checkbox toggles. */
  private refreshColumnHint(
    controlEl: HTMLElement,
    column: ColumnConfig,
    statuses: StatusInfo[],
  ): void {
    const hint = controlEl.querySelector<HTMLElement>(
      ".tasks-kanban-column-hint",
    );
    if (hint) {
      this.renderColumnHint(hint, column, statuses);
    }
  }

  /** Show which symbol a drop writes (the first selected), or a prompt if none. */
  private renderColumnHint(
    hint: HTMLElement,
    column: ColumnConfig,
    statuses: StatusInfo[],
  ): void {
    hint.empty();
    if (column.symbols.length === 0) {
      hint.setText("Select at least one status.");
      return;
    }
    const drop = column.symbols[0];
    const name = statuses.find((s) => s.symbol === drop)?.name ?? drop;
    hint.setText(`Dropped cards become: ${describeSymbol(drop)} ${name}`);
  }

  /**
   * Render a query textarea bound to `key`, validating on every change. Errors
   * render into a sibling div and toggle the Save button — without re-rendering
   * the pane (which would blur the textarea the user is typing in).
   */
  private renderQueryField(
    containerEl: HTMLElement,
    key: string,
    initialValue: string,
    onChange: (value: string) => void,
  ): void {
    const querySetting = new Setting(containerEl)
      .setName("Query")
      .setClass("tasks-kanban-setting-query")
      .setDesc("One instruction per line.")
      .addTextArea((textArea) => {
        textArea.inputEl.rows = 8;
        textArea.inputEl.spellcheck = false;
        textArea.inputEl.placeholder = QUERY_PLACEHOLDER;
        textArea.setValue(initialValue);
        textArea.onChange((value) => {
          onChange(value);
          this.validateField(key, value, errorEl);
        });
      });

    querySetting.descEl.createEl("br");
    querySetting.descEl.createEl("a", {
      text: "See the documentation.",
      href: DOCS_URL,
    });

    const errorEl = containerEl.createDiv({
      cls: "tasks-kanban-settings-errors",
    });

    // Seed initial error state.
    this.validateField(key, initialValue, errorEl);
  }

  /**
   * Parse `value`, store its errors under `key`, render them into `errorEl`, and
   * keep the Save button's disabled state in sync.
   */
  private validateField(
    key: string,
    value: string,
    errorEl: HTMLElement,
  ): void {
    const { errors } = parseQuery(value);

    if (errors.length === 0) {
      this.errors.delete(key);
    } else {
      this.errors.set(key, errors);
    }

    errorEl.empty();
    for (const error of errors) {
      errorEl.createDiv({ cls: "tasks-kanban-settings-error", text: error });
    }

    this.saveButton?.setDisabled(this.hasErrors());
  }

  private hasErrors(): boolean {
    return this.errors.size > 0;
  }

  private async save(): Promise<void> {
    if (this.hasErrors()) {
      return;
    }
    // Drop columns left without a name or any symbols — they can't render.
    const clean = (columns: ColumnConfig[] | undefined): ColumnConfig[] =>
      (columns ?? []).filter((c) => c.symbols.length > 0);

    await this.plugin.saveSettings(
      this.baseQuery,
      clean(this.baseColumns),
      this.savedBoards.map((b) => ({ ...b, columns: clean(b.columns) })),
    );
  }
}

/** Render a status symbol for display, making whitespace visible. */
function describeSymbol(symbol: string): string {
  if (symbol === " ") {
    return "[ ]";
  }
  return `[${symbol}]`;
}
