import { describe, it, expect } from "vitest";
import {
  applyGlobalFilter,
  removeFilterAsWord,
} from "../src/utils/globalFilter";

describe("removeFilterAsWord", () => {
  it("returns the description unchanged when the filter is empty", () => {
    expect(removeFilterAsWord("TODO something", "")).toBe("TODO something");
  });

  it("removes the filter at the start of the description", () => {
    expect(removeFilterAsWord("TODO Review merge request", "TODO")).toBe(
      "Review merge request",
    );
  });

  it("removes the filter at the end of the description", () => {
    expect(removeFilterAsWord("Review merge request TODO", "TODO")).toBe(
      "Review merge request",
    );
  });

  it("removes the filter in the middle and collapses the gap", () => {
    expect(removeFilterAsWord("Review TODO merge request", "TODO")).toBe(
      "Review merge request",
    );
  });

  it("removes every occurrence of the filter", () => {
    expect(removeFilterAsWord("TODO a TODO b", "TODO")).toBe("a b");
  });

  it("keeps nested tags that start with the filter", () => {
    expect(removeFilterAsWord("#task/sub thing", "#task")).toBe(
      "#task/sub thing",
    );
  });

  it("keeps longer words that contain the filter", () => {
    expect(removeFilterAsWord("TODOS something", "TODO")).toBe(
      "TODOS something",
    );
  });

  it("treats regex characters in the filter as literals", () => {
    expect(removeFilterAsWord("a.b c", "a.b")).toBe("c");
    expect(removeFilterAsWord("axb c", "a.b")).toBe("axb c");
  });

  it("matches case-sensitively, like Tasks", () => {
    expect(removeFilterAsWord("todo something", "TODO")).toBe("todo something");
  });
});

describe("applyGlobalFilter", () => {
  it("strips the filter when Tasks removes it from descriptions", () => {
    expect(
      applyGlobalFilter("TODO Review merge request", {
        globalFilter: "TODO",
        removeGlobalFilter: true,
      }),
    ).toBe("Review merge request");
  });

  it("keeps the description when Tasks shows the filter", () => {
    expect(
      applyGlobalFilter("TODO Review merge request", {
        globalFilter: "TODO",
        removeGlobalFilter: false,
      }),
    ).toBe("TODO Review merge request");
  });
});
