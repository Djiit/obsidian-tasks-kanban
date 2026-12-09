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
