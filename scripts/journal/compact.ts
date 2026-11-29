// How the prompts print data. A model is billed for every indent and line
// break, and a pretty-printed record of seven keys is nine lines. This prints
// the same JSON with any value that fits on one line kept on one line, and a
// long list of like records as a table: the fields named once, then one row
// per record. Nothing is left out; only the white space and the repeated keys go.

type Scalar = string | number | boolean | null;

const isScalar = (v: unknown): v is Scalar =>
  v === null || typeof v === "string" || typeof v === "number" || typeof v === "boolean";

/** JSON, one line per value that fits within `width`, one-space indents. A
 *  single string longer than the width keeps its line. */
export function compactJson(value: unknown, width = 110, indent = ""): string {
  const flat = JSON.stringify(value);
  if (flat === undefined) return "null";
  if (value === null || typeof value !== "object" || indent.length + flat.length <= width) {
    return flat;
  }
  const inner = `${indent} `;
  if (Array.isArray(value)) {
    if (value.every(isScalar)) {
      // A list of names or numbers fills each line rather than taking one apiece.
      const rows: string[] = [];
      let row = inner;
      for (const v of value) {
        const item = JSON.stringify(v);
        if (row.length > inner.length && row.length + item.length + 1 > width) {
          rows.push(row);
          row = inner;
        }
        row += row.length > inner.length ? `,${item}` : item;
      }
      rows.push(row);
      return `[\n${rows.join(",\n")}\n${indent}]`;
    }
    const items = value.map((v) => `${inner}${compactJson(v, width, inner)}`);
    return `[\n${items.join(",\n")}\n${indent}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `${inner}${JSON.stringify(k)}:${compactJson(v, width, inner)}`);
  return `{\n${entries.join(",\n")}\n${indent}}`;
}

export interface Table {
  columns: string[];
  rows: Scalar[][];
}

export const TABLE_MIN_ROWS = 20;

/** A list of records with the same scalar fields in the same order, as a
 *  table; any other list, and a short one, unchanged. */
export function tabulate<T>(list: readonly T[], minRows = TABLE_MIN_ROWS): readonly T[] | Table {
  if (list.length < minRows) return list;
  const first = list[0];
  if (first === null || typeof first !== "object" || Array.isArray(first)) return list;
  const columns = Object.keys(first);
  const rows: Scalar[][] = [];
  for (const item of list) {
    if (item === null || typeof item !== "object" || Array.isArray(item)) return list;
    const keys = Object.keys(item);
    if (keys.length !== columns.length || keys.some((k, i) => k !== columns[i])) return list;
    const row = Object.values(item);
    if (!row.every(isScalar)) return list;
    rows.push(row);
  }
  return { columns, rows };
}
