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
    ...overrides,
  };
}

/**
 * Build a board over an in-memory persistence. `state` is mutable: saves write
 * back into it, and tests can edit it before calling reloadQueryFromPersistence.
 */
function makeBoard(
  initial: Partial<BoardOwnState> = {},
  layout: { fillWidth?: boolean } = {},
) {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const store = { state: makeState(initial), fillWidth: !!layout.fillWidth };
  const persistence: BoardStatePersistence & {
    save: ReturnType<typeof vi.fn>;
  } = {
    get: () => store.state,
    getBaseQuery: () => "",
    getFillWidth: () => store.fillWidth,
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
