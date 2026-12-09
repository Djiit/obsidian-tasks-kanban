import { describe, it, expect, vi } from "vitest";
import { KanbanBoard } from "../src/components/KanbanBoard";
import type { StatusInfo } from "../src/services/TasksIntegration";
import type {
  BoardOwnState,
  BoardStatePersistence,
} from "../src/types/persistence";

const STATUSES: StatusInfo[] = [
  { symbol: " ", name: "Todo", type: "TODO", nextStatusSymbol: "x" },
  {
    symbol: "/",
    name: "In Progress",
    type: "IN_PROGRESS",
    nextStatusSymbol: "x",
  },
  { symbol: "x", name: "Done", type: "DONE", nextStatusSymbol: " " },
] as StatusInfo[];

function makeState(overrides: Partial<BoardOwnState> = {}): BoardOwnState {
  return {
    query: "",
    collapsedColumns: [],
    collapsedGroups: [],
    columns: [],
    columnWidths: {},
    columnOrder: [],
    ...overrides,
  };
}

/**
 * Build a board over an in-memory persistence. `state` is mutable: saves write
 * back into it, and tests can edit it before calling reloadQueryFromPersistence.
 */
function makeBoard(
  initial: Partial<BoardOwnState> = {},
  layout: { fillWidth?: boolean; minColumnWidth?: number } = {},
) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const store = {
    state: makeState(initial),
    fillWidth: !!layout.fillWidth,
    minColumnWidth: layout.minColumnWidth ?? 250,
  };
  const persistence: BoardStatePersistence & {
    save: ReturnType<typeof vi.fn>;
  } = {
    get: () => store.state,
    getBaseQuery: () => "",
    getFillWidth: () => store.fillWidth,
    getMinColumnWidth: () => store.minColumnWidth,
    save: vi.fn((state: BoardOwnState) => {
      store.state = state;
    }),
  };
  const tasksIntegration = {
    getStatuses: () => STATUSES,
    getTasks: () => [],
    taskUpdater: { updateTaskStatus: vi.fn() },
  };
  const board = new KanbanBoard(
    container,
    {} as never,
    tasksIntegration as never,
    persistence,
  );
  board.updateTasks([]);
  const boardEl = () =>
    container.querySelector<HTMLElement>(".tasks-kanban-board")!;
  return { board, container, store, persistence, boardEl };
}

describe("KanbanBoard layout: fill available width", () => {
  it("does not fill by default", () => {
    const { boardEl } = makeBoard();

    expect(boardEl().classList.contains("tasks-kanban-board-fill")).toBe(false);
  });

  it("marks the board as filling when the setting is on", () => {
    const { boardEl } = makeBoard({}, { fillWidth: true });

    expect(boardEl().classList.contains("tasks-kanban-board-fill")).toBe(true);
  });

  it("picks up a changed setting on reload", () => {
    const { board, store, boardEl } = makeBoard();

    store.fillWidth = true;
    board.reloadQueryFromPersistence();

    expect(boardEl().classList.contains("tasks-kanban-board-fill")).toBe(true);
  });
});

describe("KanbanBoard layout: column widths", () => {
  function pointer(type: string, clientX: number): MouseEvent {
    return new MouseEvent(type, { bubbles: true, cancelable: true, clientX });
  }

  function column(container: HTMLElement, id: string): HTMLElement {
    return container.querySelector<HTMLElement>(
      `.tasks-kanban-column[data-column-id="${id}"]`,
    )!;
  }

  it("applies persisted widths to their columns", () => {
    const { container } = makeBoard({ columnWidths: { todo: 340 } });

    expect(
      column(container, "todo").style.getPropertyValue(
        "--tasks-kanban-column-width",
      ),
    ).toBe("340px");
    expect(
      column(container, "done").classList.contains("tasks-kanban-column-sized"),
    ).toBe(false);
  });

  it("saves a dragged width only when the drag ends", () => {
    const { container, persistence } = makeBoard();
    const todo = column(container, "todo");
    todo.getBoundingClientRect = () => ({ width: 250 }) as DOMRect;
    const handle = todo.querySelector<HTMLElement>(
      ".tasks-kanban-column-resizer",
    )!;

    handle.dispatchEvent(pointer("pointerdown", 0));
    document.dispatchEvent(pointer("pointermove", 50));
    expect(persistence.save).not.toHaveBeenCalled();

    document.dispatchEvent(pointer("pointerup", 50));
    expect(persistence.save).toHaveBeenCalledTimes(1);
    expect(persistence.save.mock.calls[0][0].columnWidths).toEqual({
      todo: 300,
    });
  });

  it("forgets a width when the column is reset", () => {
    const { container, persistence } = makeBoard({
      columnWidths: { todo: 340, done: 200 },
    });
    const handle = column(container, "todo").querySelector<HTMLElement>(
      ".tasks-kanban-column-resizer",
    )!;

    handle.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));

    expect(persistence.save.mock.calls[0][0].columnWidths).toEqual({
      done: 200,
    });
  });

  it("picks up widths changed elsewhere on reload", () => {
    const { board, container, store } = makeBoard();

    store.state = { ...store.state, columnWidths: { done: 410 } };
    board.reloadQueryFromPersistence();

    expect(
      column(container, "done").style.getPropertyValue(
        "--tasks-kanban-column-width",
      ),
    ).toBe("410px");
  });
});

describe("KanbanBoard layout: column order", () => {
  const COLUMN_TYPE = "application/x-tasks-kanban-column";

  function order(container: HTMLElement): string[] {
    return [
      ...container.querySelectorAll<HTMLElement>(".tasks-kanban-column"),
    ].map((el) => el.dataset.columnId!);
  }

  /** Drop column `movedId` onto column `targetId`'s left half. */
  function dropBefore(
    container: HTMLElement,
    movedId: string,
    targetId: string,
  ) {
    const target = container.querySelector<HTMLElement>(
      `.tasks-kanban-column[data-column-id="${targetId}"]`,
    )!;
    target.getBoundingClientRect = () =>
      ({ left: 0, width: 200, right: 200 }) as DOMRect;
    const ev = new Event("drop", { bubbles: true, cancelable: true });
    const data = new Map([[COLUMN_TYPE, movedId]]);
    Object.defineProperty(ev, "dataTransfer", {
      value: {
        types: [...data.keys()],
        getData: (t: string) => data.get(t) ?? "",
      },
    });
    Object.defineProperty(ev, "clientX", { value: 10 });
    target.dispatchEvent(ev);
  }

  it("renders default columns in the saved order", () => {
    const { container } = makeBoard({ columnOrder: ["done", "todo"] });

    expect(order(container)).toEqual(["done", "todo", "in-progress"]);
  });

  it("saves a new order for default columns and re-renders", () => {
    const { container, persistence } = makeBoard();

    dropBefore(container, "done", "todo");

    expect(order(container)).toEqual(["done", "todo", "in-progress"]);
    expect(persistence.save.mock.calls[0][0].columnOrder).toEqual([
      "done",
      "todo",
      "in-progress",
    ]);
    expect(persistence.save.mock.calls[0][0].columns).toEqual([]);
  });

  it("reorders custom columns in place, keeping settings in sync", () => {
    const columns = [
      { id: "a", title: "A", symbols: [" "] },
      { id: "b", title: "B", symbols: ["/"] },
      { id: "c", title: "C", symbols: ["x"] },
    ];
    const { container, persistence } = makeBoard({ columns });

    dropBefore(container, "c", "a");

    expect(order(container)).toEqual(["c", "a", "b"]);
    const saved = persistence.save.mock.calls[0][0];
    expect(saved.columns.map((c: { id: string }) => c.id)).toEqual([
      "c",
      "a",
      "b",
    ]);
    expect(saved.columnOrder).toEqual([]);
  });
});

describe("KanbanBoard layout: minimum column width", () => {
  const minVar = (el: HTMLElement) =>
    el.style.getPropertyValue("--tasks-kanban-column-min-width");

  it("exposes the minimum width to the stylesheet", () => {
    const { boardEl } = makeBoard({}, { minColumnWidth: 200 });

    expect(minVar(boardEl())).toBe("200px");
  });

  it("picks up a changed minimum on reload", () => {
    const { board, store, boardEl } = makeBoard();

    store.minColumnWidth = 320;
    board.reloadQueryFromPersistence();

    expect(minVar(boardEl())).toBe("320px");
  });

  it("clamps dragged widths to the current minimum", () => {
    const { container, store, persistence } = makeBoard(
      {},
      { minColumnWidth: 200 },
    );
    store.minColumnWidth = 300;
    const todo = container.querySelector<HTMLElement>(
      '.tasks-kanban-column[data-column-id="todo"]',
    )!;
    todo.getBoundingClientRect = () => ({ width: 250 }) as DOMRect;
    const handle = todo.querySelector<HTMLElement>(
      ".tasks-kanban-column-resizer",
    )!;
    const pointer = (type: string, clientX: number) =>
      new MouseEvent(type, { bubbles: true, cancelable: true, clientX });

    handle.dispatchEvent(pointer("pointerdown", 100));
    document.dispatchEvent(pointer("pointerup", 0));

    expect(persistence.save.mock.calls[0][0].columnWidths).toEqual({
      todo: 300,
    });
  });
});
