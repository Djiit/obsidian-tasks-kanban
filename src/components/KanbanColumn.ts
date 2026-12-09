import type { Task } from "../services/TasksIntegration";
import { TasksIntegration } from "../services/TasksIntegration";
import { KanbanCard } from "./KanbanCard";
import type { KanbanColumnConfig } from "../utils/statusColumns";
import { clampColumnWidth, type DropPlace } from "../utils/columnLayout";

/** Drag data type carrying a column id; distinct from card drags. */
export const COLUMN_DRAG_TYPE = "application/x-tasks-kanban-column";

/** Whether a drag event carries a column (being reordered) rather than a card. */
function isColumnDrag(e: DragEvent): boolean {
  return Array.from(e.dataTransfer?.types ?? []).includes(COLUMN_DRAG_TYPE);
}

/** Optional layout hooks for a column: its width and how resizes are reported. */
export interface KanbanColumnLayout {
  /** Width in pixels set by dragging; null ⇒ automatic width. */
  width?: number | null;
  /**
   * Called while the right edge is dragged (`commit` false, every move) and
   * when the drag ends (`commit` true). `null` means the width was reset.
   */
  onResize?: (width: number | null, commit: boolean) => void;
  /**
   * Another column (`movedId`) was dropped on this one, to land before or
   * after it. Enables dragging this column's header to reorder.
   */
  onReorder?: (movedId: string, place: DropPlace) => void;
  /** The narrowest a drag may make the column; read when each drag moves. */
  minWidth?: () => number;
}

/**
 * The Kanban column component
 */
export class KanbanColumn {
  private container: HTMLElement;
  readonly config: KanbanColumnConfig;
  private tasksIntegration: TasksIntegration;
  private cards: KanbanCard[] = [];
  private dragOverHandler: ((e: DragEvent) => void) | null = null;
  private dragLeaveHandler: ((e: DragEvent) => void) | null = null;
  private dropHandler: ((e: DragEvent) => void) | null = null;
  private dragEnterHandler: ((e: DragEvent) => void) | null = null;
  private collapsed: boolean;
  private onToggleCollapse?: (collapsed: boolean) => void;
  private headerClickHandler: ((e: MouseEvent) => void) | null = null;
  private readonly onResize?: (width: number | null, commit: boolean) => void;
  private readonly onReorder?: (movedId: string, place: DropPlace) => void;
  private readonly minWidth?: () => number;
  /** Ends an in-progress edge drag; set only while dragging. */
  private stopResizing: (() => void) | null = null;

  constructor(
    container: HTMLElement,
    config: KanbanColumnConfig,
    tasksIntegration: TasksIntegration,
    collapsed = false,
    onToggleCollapse?: (collapsed: boolean) => void,
    layout: KanbanColumnLayout = {},
  ) {
    this.container = container;
    this.config = config;
    this.tasksIntegration = tasksIntegration;
    this.collapsed = collapsed;
    this.onToggleCollapse = onToggleCollapse;
    this.onResize = layout.onResize;
    this.onReorder = layout.onReorder;
    this.minWidth = layout.minWidth;

    this.init();
    this.setWidth(layout.width ?? null);
    this.setupResizeHandle();
    this.setupDragAndDrop();
    this.setupReorder();
  }

  /**
   * Fix the column to `width` pixels, or return it to automatic width with
   * `null`. Does not report the change (used for persisted widths and for
   * syncing the same column across lanes). Sizing styles live in CSS.
   */
  setWidth(width: number | null) {
    this.container.toggleClass("tasks-kanban-column-sized", width !== null);
    this.container.setCssProps({
      "--tasks-kanban-column-width": width === null ? "" : `${width}px`,
    });
  }

  /**
   * Make the header draggable and the whole column a drop target for other
   * columns. Card drags are left to the card handlers (they ignore column
   * drags, which then bubble up to the column element handled here).
   */
  private setupReorder() {
    const onReorder = this.onReorder;
    const header = this.container.querySelector<HTMLElement>(
      ".tasks-kanban-column-header",
    );
    if (!onReorder || !header) {
      return;
    }
    header.setAttribute("draggable", "true");
    header.addEventListener("dragstart", (e: DragEvent) => {
      e.dataTransfer?.setData(COLUMN_DRAG_TYPE, this.config.id);
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = "move";
      }
      this.container.addClass("tasks-kanban-column-dragging");
    });
    header.addEventListener("dragend", () => {
      this.container.removeClass("tasks-kanban-column-dragging");
    });

    const placeFor = (e: DragEvent): DropPlace => {
      const rect = this.container.getBoundingClientRect();
      return e.clientX < rect.left + rect.width / 2 ? "before" : "after";
    };
    const clearIndicator = () => {
      this.container.removeClass("tasks-kanban-column-drop-before");
      this.container.removeClass("tasks-kanban-column-drop-after");
    };

    this.container.addEventListener("dragover", (e: DragEvent) => {
      if (!isColumnDrag(e)) {
        return;
      }
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = "move";
      }
      const place = placeFor(e);
      this.container.toggleClass(
        "tasks-kanban-column-drop-before",
        place === "before",
      );
      this.container.toggleClass(
        "tasks-kanban-column-drop-after",
        place === "after",
      );
    });
    this.container.addEventListener("dragleave", (e: DragEvent) => {
      if (isColumnDrag(e)) {
        clearIndicator();
      }
    });
    this.container.addEventListener("drop", (e: DragEvent) => {
      if (!isColumnDrag(e)) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      clearIndicator();
      const movedId = e.dataTransfer?.getData(COLUMN_DRAG_TYPE);
      if (movedId && movedId !== this.config.id) {
        onReorder(movedId, placeFor(e));
      }
    });
  }

  /**
   * Add the drag handle on the column's right edge. Dragging reports live
   * widths and a final one on release; double-clicking resets to automatic.
   */
  private setupResizeHandle() {
    const handle = this.container.createDiv({
      cls: "tasks-kanban-column-resizer",
    });
    handle.setAttribute("role", "separator");
    handle.setAttribute("aria-label", "Resize column");
    // The handle sits over the header's edge: never let it fold the column.
    handle.addEventListener("click", (e) => e.stopPropagation());
    handle.addEventListener("dblclick", (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.setWidth(null);
      this.onResize?.(null, true);
    });
    handle.addEventListener("pointerdown", (e: PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      this.stopResizing?.();
      const startX = e.clientX;
      const startWidth = this.container.getBoundingClientRect().width;
      const widthAt = (ev: PointerEvent) =>
        clampColumnWidth(startWidth + ev.clientX - startX, this.minWidth?.());
      const onMove = (ev: PointerEvent) => {
        const width = widthAt(ev);
        this.setWidth(width);
        this.onResize?.(width, false);
      };
      const onUp = (ev: PointerEvent) => {
        this.stopResizing?.();
        const width = widthAt(ev);
        this.setWidth(width);
        this.onResize?.(width, true);
      };
      this.stopResizing = () => {
        activeDocument.removeEventListener("pointermove", onMove);
        activeDocument.removeEventListener("pointerup", onUp);
        this.container.removeClass("tasks-kanban-column-resizing");
        this.stopResizing = null;
      };
      activeDocument.addEventListener("pointermove", onMove);
      activeDocument.addEventListener("pointerup", onUp);
      this.container.addClass("tasks-kanban-column-resizing");
    });
  }

  /**
   * Initialize the column
   */
  private init() {
    this.container.empty();
    this.container.addClass("tasks-kanban-column");

    // Create header. Clicking it folds/unfolds the column.
    const header = this.container.createDiv({
      cls: "tasks-kanban-column-header",
    });

    // Fold caret (rotates via CSS depending on collapsed state)
    header.createSpan({
      cls: "tasks-kanban-column-caret",
      text: "▾",
    });

    header.createSpan({
      cls: "tasks-kanban-column-title",
      text: this.config.title,
    });

    // Create count badge
    const countBadge = header.createSpan({
      cls: "tasks-kanban-column-count",
    });
    countBadge.setText("0");

    // Create cards container
    this.container.createDiv({
      cls: "tasks-kanban-column-cards",
    });

    // Store references
    this.container.setAttribute("data-column-id", this.config.id);

    // Apply the initial fold state and make the header a toggle.
    this.applyCollapsed();
    this.headerClickHandler = () => this.toggleCollapsed();
    header.addEventListener("click", this.headerClickHandler);
  }

  /**
   * Reflect the current `collapsed` flag onto the DOM. The narrow-strip
   * styling and the rotated title live entirely in CSS, keyed off this class.
   */
  private applyCollapsed() {
    this.container.toggleClass("tasks-kanban-column-collapsed", this.collapsed);
    this.container.setAttribute(
      "aria-expanded",
      this.collapsed ? "false" : "true",
    );
  }

  /** Flip the fold state, update the DOM, and notify the board to persist. */
  private toggleCollapsed() {
    this.collapsed = !this.collapsed;
    this.applyCollapsed();
    this.onToggleCollapse?.(this.collapsed);
  }

  /**
   * Set the fold state from outside (e.g. the board syncing every lane after one
   * column is toggled) without firing the toggle callback — avoids feedback loops.
   */
  setCollapsed(collapsed: boolean) {
    if (this.collapsed === collapsed) {
      return;
    }
    this.collapsed = collapsed;
    this.applyCollapsed();
  }

  /**
   * Update tasks in this column
   */
  updateTasks(tasks: Task[]) {
    // Clear existing cards
    for (const card of this.cards) {
      card.destroy();
    }
    this.cards = [];

    // Update count
    const countBadge = this.container.querySelector(
      ".tasks-kanban-column-count",
    );
    if (countBadge) {
      countBadge.setText(String(tasks.length));
    }

    // Create new cards
    const cardsContainer = this.container.querySelector<HTMLElement>(
      ".tasks-kanban-column-cards",
    );
    if (!cardsContainer) return;

    for (const task of tasks) {
      const cardEl = cardsContainer.createDiv({
        cls: "tasks-kanban-card",
      });
      const card = new KanbanCard(cardEl, task, this.tasksIntegration);
      this.cards.push(card);
      card.render();
    }
  }

  /**
   * Set up drag and drop for the column
   */
  private setupDragAndDrop() {
    const cardsContainer = this.container.querySelector<HTMLElement>(
      ".tasks-kanban-column-cards",
    );

    // Drag over - add visual feedback
    this.dragOverHandler = (e: DragEvent) => {
      if (isColumnDrag(e)) return;
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer!.dropEffect = "move";
      this.container.addClass("tasks-kanban-column-drag-over");
    };

    // Drag enter
    this.dragEnterHandler = (e: DragEvent) => {
      if (isColumnDrag(e)) return;
      e.preventDefault();
      e.stopPropagation();
      this.container.addClass("tasks-kanban-column-drag-over");
    };

    // Drag leave
    this.dragLeaveHandler = (e: DragEvent) => {
      if (isColumnDrag(e)) return;
      e.preventDefault();
      e.stopPropagation();
      this.container.removeClass("tasks-kanban-column-drag-over");
    };

    // Drop - handle the task status change
    this.dropHandler = (e: DragEvent) => {
      if (isColumnDrag(e)) return;
      e.preventDefault();
      e.stopPropagation();
      this.container.removeClass("tasks-kanban-column-drag-over");

      const taskPath = e.dataTransfer?.getData("application/task-path");
      const taskLine = e.dataTransfer?.getData("application/task-line");

      if (!taskPath || !taskLine) {
        return;
      }

      const lineNumber = Number(taskLine);
      const allTasks = this.tasksIntegration.getTasks();
      const task = allTasks.find(
        (t) =>
          t.taskLocation?.path === taskPath &&
          t.taskLocation?.lineNumber === lineNumber,
      );

      if (!task || this.config.symbols.includes(task.status.symbol)) {
        // Dropped into the column it already belongs to (its symbol is one this
        // column collects) — no-op. Otherwise write the column's drop symbol,
        // which may change the task within a status type (e.g. '/' → 'A').
        return;
      }

      void this.tasksIntegration.taskUpdater.updateTaskStatus(
        task,
        this.config.dropSymbol,
      );
    };

    // Attach handlers to cards container (receives events when expanded)
    if (cardsContainer) {
      cardsContainer.addEventListener("dragover", this.dragOverHandler);
      cardsContainer.addEventListener("dragenter", this.dragEnterHandler);
      cardsContainer.addEventListener("dragleave", this.dragLeaveHandler);
      cardsContainer.addEventListener("drop", this.dropHandler);
    }

    // Also attach to header so collapsed columns still accept drops.
    // When the column is collapsed the cards container is display:none and
    // cannot receive pointer/drag events, so the header becomes the drop zone.
    const header = this.container.querySelector<HTMLElement>(
      ".tasks-kanban-column-header",
    );
    if (header) {
      header.addEventListener("dragover", this.dragOverHandler);
      header.addEventListener("dragenter", this.dragEnterHandler);
      header.addEventListener("dragleave", this.dragLeaveHandler);
      header.addEventListener("drop", this.dropHandler);
    }
  }

  /**
   * Clean up the column
   */
  destroy() {
    this.stopResizing?.();
    const removeFromTargets = (handler: (e: DragEvent) => void) => {
      const cardsContainer = this.container.querySelector<HTMLElement>(
        ".tasks-kanban-column-cards",
      );
      if (cardsContainer) {
        cardsContainer.removeEventListener("dragover", handler);
        cardsContainer.removeEventListener("dragenter", handler);
        cardsContainer.removeEventListener("dragleave", handler);
        cardsContainer.removeEventListener("drop", handler);
      }
      const header = this.container.querySelector<HTMLElement>(
        ".tasks-kanban-column-header",
      );
      if (header) {
        header.removeEventListener("dragover", handler);
        header.removeEventListener("dragenter", handler);
        header.removeEventListener("dragleave", handler);
        header.removeEventListener("drop", handler);
      }
    };

    if (this.dragOverHandler) {
      removeFromTargets(this.dragOverHandler);
      this.dragOverHandler = null;
    }

    if (this.dragEnterHandler) {
      removeFromTargets(this.dragEnterHandler);
      this.dragEnterHandler = null;
    }

    if (this.dragLeaveHandler) {
      removeFromTargets(this.dragLeaveHandler);
      this.dragLeaveHandler = null;
    }

    if (this.dropHandler) {
      removeFromTargets(this.dropHandler);
      this.dropHandler = null;
    }

    if (this.headerClickHandler) {
      const header = this.container.querySelector<HTMLElement>(
        ".tasks-kanban-column-header",
      );
      if (header) {
        header.removeEventListener("click", this.headerClickHandler);
      }
      this.headerClickHandler = null;
    }

    for (const card of this.cards) {
      card.destroy();
    }
    this.cards = [];
  }
}
