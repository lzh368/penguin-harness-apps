/**
 * - A blank survey cell is a missing value: it is left out of n, the mean, group comparisons,
 *   correlations, reliability and regression, never counted as 0.
 * - A cross-tab counts every category; past the limit it asks for a filter instead of cutting.
 */
import { describe, expect, it } from "vitest";
// @ts-expect-error The workbench page's own statistics module, plain browser JavaScript.
import * as st from "../workbenches/inklens/ui/stats.js";

const {
  columnValues,
  completeCases,
  correlationMatrix,
  cronbachRecords,
  crossTab,
  groupValues,
  mean,
  toNumber,
} = st;

describe("missing survey answers", () => {
  // 18 respondents, one of whom left the score blank.
  const scores = [...Array(16).fill(43), 51, ""];
  const records = scores.map((score, i) => ({
    score,
    group: i % 2 ? "A" : "B",
  }));

  it("leaves a blank cell out of n and the mean", () => {
    const values = columnValues(records, "score");

    expect(values).toHaveLength(17);
    expect(mean(values).toFixed(2)).toBe("43.47");
  });

  it("reads blanks and whitespace as missing but keeps a real 0", () => {
    expect(toNumber("")).toBeNaN();
    expect(toNumber("  ")).toBeNaN();
    expect(toNumber(null)).toBeNaN();
    expect(toNumber(undefined)).toBeNaN();
    expect(toNumber(0)).toBe(0);
    expect(toNumber("0")).toBe(0);
  });

  it("drops a respondent with a blank group or value from the group comparison", () => {
    const rows = [
      { g: "A", v: 1 },
      { g: "A", v: "" },
      { g: "", v: 5 },
      { g: "B", v: 3 },
    ];

    const { groups, missing } = groupValues(rows, "g", "v");

    expect([...groups.entries()]).toEqual([
      ["A", [1]],
      ["B", [3]],
    ]);
    expect(missing).toBe(2);
  });

  it("correlates each pair over the respondents who answered both", () => {
    const x = [1, 2, 3, 4, NaN];
    const y = [2, 4, 6, 8, 100];

    const cm = correlationMatrix([
      { name: "x", values: x },
      { name: "y", values: y },
    ]);

    expect(cm.matrix[0][1]).toBeCloseTo(1, 10);
    expect(cm.n[0][1]).toBe(4);
  });

  it("computes reliability and regression over complete answers only", () => {
    const rows = [
      { q1: 1, q2: 2 },
      { q1: 2, q2: 3 },
      { q1: 4, q2: 4 },
      { q1: 5, q2: "" },
    ];

    expect(cronbachRecords(rows, ["q1", "q2"]).n).toBe(3);
    expect(completeCases(rows, ["q1", "q2"])).toEqual([
      [1, 2, 4],
      [2, 3, 4],
    ]);
  });
});

describe("cross-tabs", () => {
  it("counts all nine categories and leaves blanks out", () => {
    const rows = Array.from({ length: 27 }, (_, i) => ({
      region: `R${i % 9}`,
      answer: i % 2 ? "yes" : "no",
    }));
    rows.push({ region: "", answer: "yes" });

    const tab = crossTab(rows, "region", "answer");

    expect(tab.rowVals).toHaveLength(9);
    expect(tab.n).toBe(27);
    expect(tab.missing).toBe(1);
    expect(tab.matrix.flat().reduce((s: number, v: number) => s + v, 0)).toBe(
      27,
    );
  });

  it("asks for a filter instead of cutting categories past the limit", () => {
    const rows = Array.from({ length: 12 }, (_, i) => ({
      a: `c${i}`,
      b: i % 2 ? "x" : "y",
    }));

    const tab = crossTab(rows, "a", "b", 10);

    expect(tab.matrix).toBeNull();
    expect(tab.tooMany).toEqual({ rows: 12, cols: 2, limit: 10 });
  });
});
