import { describe, expect, test } from "bun:test";
import { compactJson, tabulate } from "./compact.ts";

describe("compactJson", () => {
  const value = {
    meta: { season: 2026, gender: "men" },
    rows: Array.from({ length: 12 }, (_, i) => ({ slug: `programme-${i}`, won: i, lost: 12 - i })),
    note: "a, b: c",
    none: null,
  };

  test("parses back to the same value", () => {
    expect(JSON.parse(compactJson(value))).toEqual(value);
    expect(JSON.parse(compactJson(value, 20))).toEqual(value);
  });

  test("keeps a record on one line and no line past the width it can keep", () => {
    const out = compactJson(value, 80);
    expect(out).toContain('{"slug":"programme-3","won":3,"lost":9}');
    expect(out.length).toBeLessThan(JSON.stringify(value, null, 2).length * 0.7);
  });

  test("a long list of names fills its lines", () => {
    const names = Array.from({ length: 40 }, (_, i) => `Player Number ${i}`);
    const out = compactJson({ scorers: names }, 80);
    expect(JSON.parse(out)).toEqual({ scorers: names });
    expect(out.split("\n").length).toBeLessThan(15);
    expect(Math.max(...out.split("\n").map((l) => l.length))).toBeLessThanOrEqual(81);
  });

  test("a value that fits is one line", () => {
    expect(compactJson({ a: 1, b: [1, 2] })).toBe('{"a":1,"b":[1,2]}');
  });
});

describe("tabulate", () => {
  const records = Array.from({ length: 25 }, (_, i) => ({ programme: `p${i}`, gf: i, ga: 0 }));

  test("a long list of like records becomes columns and rows", () => {
    expect(tabulate(records)).toEqual({
      columns: ["programme", "gf", "ga"],
      rows: records.map((r) => [r.programme, r.gf, r.ga]),
    });
  });

  test("a short list, a ragged one and a nested one stay as they are", () => {
    expect(tabulate(records.slice(0, 5))).toEqual(records.slice(0, 5));
    const ragged = [...records, { programme: "x", gf: 1 }];
    expect(tabulate(ragged)).toBe(ragged);
    const nested = records.map((r) => ({ ...r, record: { wins: 1 } }));
    expect(tabulate(nested)).toBe(nested);
  });
});
