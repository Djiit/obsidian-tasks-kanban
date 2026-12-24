import { type Task } from "../services/TasksIntegration";
import { TasksIntegration } from "../services/TasksIntegration";
import { KanbanColumn } from "./KanbanColumn";
import type { KanbanColumnConfig } from "../utils/statusColumns";
import type { ColumnWidths } from "../types/persistence";
import type { DropPlace } from "../utils/columnLayout";

/** Board-wide column layout shared by every lane. */
export interface LaneLayout {
  /** Dragged widths keyed by column id; missing ⇒ automatic width. */
  columnWidths: ColumnWidths;
  /** A column edge was dragged (see KanbanColumnLayout.onResize). */
  onResizeColumn: (
    columnId: string,
    width: number | null,
    commit: boolean,
  ) => void;
  /** The configured minimum column width, for clamping dragged widths. */
  minColumnWidth?: () => number;
  /** Column `movedId` was dropped on column `targetId`. */
  onReorderColumn?: (
    movedId: string,
    targetId: string,
    place: DropPlace,
  ) => void;
}

/**
 * A single swimlane: an optional header (the group label) above a horizontal row
 * of {@link KanbanColumn}s. Tasks handed to {@link updateTasks} are distributed
 * across the lane's columns by status type — the board distributes across lanes,
 * the lane distributes across columns.
 *
 * When the lane has a label (i.e. grouping is active) the header doubles as a
 * fold toggle: clicking it collapses the lane to just its header. Column-fold
 * state is shared across all lanes (keyed by column id); both lane and column
 * toggles are reported up via callbacks so the board can persist them.
 */
export class KanbanLane {
  private root: HTMLElement;
  private columnsEl: HTMLElement;
  private columns: KanbanColumn[] = [];
  private collapsed: boolean;
  private readonly groupKey: string;
  private readonly onToggleGroup: (
    groupKey: string,
    collapsed: boolean,
  ) => void;

  constructor(
    container: HTMLElement,
    groupKey: string,
    label: string,
    columnConfigs: KanbanColumnConfig[],
    tasksIntegration: TasksIntegration,
    collapsedColumns: Set<string>,
    collapsed: boolean,
    onToggleColumn: (columnId: string, collapsed: boolean) => void,
    onToggleGroup: (groupKey: string, collapsed: boolean) => void,
    layout: LaneLayout = { columnWidths: {}, onResizeColumn: () => {} },
  ) {
    this.groupKey = groupKey;
    this.collapsed = collapsed;
    this.onToggleGroup = onToggleGroup;

    this.root = container.createDiv({ cls: "tasks-kanban-lane" });

    // A label means grouping is active; only then is the lane foldable.
    if (label !== "") {
      const header = this.root.createDiv({ cls: "tasks-kanban-lane-header" });
      header.createSpan({
        cls: "tasks-kanban-lane-caret",
        text: "▾",
      });
      header.createSpan({ cls: "tasks-kanban-lane-title", text: label });
      header.addEventListener("click", () => this.toggleCollapsed());
    }

    this.columnsEl = this.root.createDiv({
      cls: "tasks-kanban-lane-columns",
    });

    for (const config of columnConfigs) {
      const columnEl = this.columnsEl.createDiv({ cls: "tasks-kanban-column" });
      const column = new KanbanColumn(
        columnEl,
        config,
        tasksIntegration,
        collapsedColumns.has(config.id),
        (columnCollapsed) => onToggleColumn(config.id, columnCollapsed),
        {
          width: layout.columnWidths[config.id] ?? null,
          onResize: (width, commit) =>
            layout.onResizeColumn(config.id, width, commit),
          minWidth: layout.minColumnWidth,
          onReorder: layout.onReorderColumn
            ? (movedId, place) =>
                layout.onReorderColumn?.(movedId, config.id, place)
            : undefined,
        },
      );
      this.columns.push(column);
    }

    this.applyCollapsed();
  }

  /** Distribute this lane's tasks across its columns by status symbol. A task
   *  whose symbol is in no column is not shown (consistent with query filtering). */
  updateTasks(tasks: Task[]): void {
    for (const column of this.columns) {
      const statusTasks = tasks.filter((task) =>
        column.config.symbols.includes(task.status.symbol),
      );
      column.updateTasks(statusTasks);
    }
  }

  /** Apply a shared column-fold change to this lane's matching column, if any. */
  setColumnCollapsed(columnId: string, collapsed: boolean): void {
    for (const column of this.columns) {
      if (column.config.id === columnId) {
        column.setCollapsed(collapsed);
      }
    }
  }

  /** Apply a shared column width to this lane's matching column, if any. */
  setColumnWidth(columnId: string, width: number | null): void {
    for (const column of this.columns) {
      if (column.config.id === columnId) {
        column.setWidth(width);
      }
    }
  }

  destroy(): void {
    for (const column of this.columns) {
      column.destroy();
    }
    this.columns = [];
    this.root.remove();
  }

  /** Flip the fold state, update the DOM, and notify the board to persist. */
  private toggleCollapsed(): void {
    this.collapsed = !this.collapsed;
    this.applyCollapsed();
    this.onToggleGroup(this.groupKey, this.collapsed);
  }

  /** Reflect the current `collapsed` flag onto the DOM (styling lives in CSS:
   *  the lane class hides the columns body and rotates the caret). */
  private applyCollapsed(): void {
    this.root.toggleClass("tasks-kanban-lane-collapsed", this.collapsed);
    this.root.setAttribute("aria-expanded", this.collapsed ? "false" : "true");
  }
}
