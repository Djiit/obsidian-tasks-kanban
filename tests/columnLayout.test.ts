import { describe, it, expect } from "vitest";
import {
  applyColumnOrder,
  clampColumnWidth,
  moveColumnId,
  MAX_COLUMN_WIDTH,
  DEFAULT_MIN_COLUMN_WIDTH,
} from "../src/utils/columnLayout";

describe("clampColumnWidth", () => {
  it("rounds to whole pixels", () => {
    expect(clampColumnWidth(312.6)).toBe(313);
  });

  it("clamps to the minimum and maximum width", () => {
    expect(clampColumnWidth(10)).toBe(DEFAULT_MIN_COLUMN_WIDTH);
    expect(clampColumnWidth(99999)).toBe(MAX_COLUMN_WIDTH);
  });

  it("clamps to a configured minimum", () => {
    expect(clampColumnWidth(10, 180)).toBe(180);
    expect(clampColumnWidth(200, 180)).toBe(200);
  });
});

describe("moveColumnId", () => {
  const ids = ["a", "b", "c", "d"];

  it("moves a column before the target", () => {
    expect(moveColumnId(ids, "d", "b", "before")).toEqual(["a", "d", "b", "c"]);
  });

  it("moves a column after the target", () => {
    expect(moveColumnId(ids, "a", "c", "after")).toEqual(["b", "c", "a", "d"]);
  });

  it("returns the input for no-op or unknown moves", () => {
    expect(moveColumnId(ids, "b", "b", "before")).toBe(ids);
    expect(moveColumnId(ids, "x", "b", "before")).toBe(ids);
    expect(moveColumnId(ids, "a", "x", "before")).toBe(ids);
  });
});

describe("applyColumnOrder", () => {
  const columns = [{ id: "todo" }, { id: "doing" }, { id: "done" }];

  it("sorts columns by the saved order", () => {
    expect(
      applyColumnOrder(columns, ["done", "todo", "doing"]).map((c) => c.id),
    ).toEqual(["done", "todo", "doing"]);
  });

  it("keeps columns missing from the order at the end, in their own order", () => {
    expect(applyColumnOrder(columns, ["done"]).map((c) => c.id)).toEqual([
      "done",
      "todo",
      "doing",
    ]);
  });

  it("ignores ids that no longer exist", () => {
    expect(
      applyColumnOrder(columns, ["gone", "doing"]).map((c) => c.id),
    ).toEqual(["doing", "todo", "done"]);
  });

  it("returns the columns unchanged with no saved order", () => {
    expect(applyColumnOrder(columns, [])).toBe(columns);
  });
});
