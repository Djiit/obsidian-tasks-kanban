import { describe, it, expect } from "vitest";
import {
  clampColumnWidth,
  MAX_COLUMN_WIDTH,
  MIN_COLUMN_WIDTH,
} from "../src/utils/columnLayout";

describe("clampColumnWidth", () => {
  it("rounds to whole pixels", () => {
    expect(clampColumnWidth(312.6)).toBe(313);
  });

  it("clamps to the minimum and maximum width", () => {
    expect(clampColumnWidth(10)).toBe(MIN_COLUMN_WIDTH);
    expect(clampColumnWidth(99999)).toBe(MAX_COLUMN_WIDTH);
  });
});
