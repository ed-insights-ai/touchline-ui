/**
 * The table before conference play opens ranks every countable match a member
 * has played, against anyone, and says so; the conference table is untouched
 * by it. Owner's ruling 2026-09-01: a table has a top and a bottom to read.
 */
import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { dataRoot } from "./data.ts";
import { computeOverallTable, computeTable, type FixturesFile } from "./model.ts";

const file: FixturesFile = {
  schema: "touchline.fixtures/2",
  season: 2026,
  gender: "men",
  conference: "tst",
  collected_at: "2026-09-01T00:00:00Z",
  programmes: [
    { slug: "alpha", name: "Alpha", conference: "tst" },
    { slug: "bravo", name: "Bravo", conference: "tst" },
    { slug: "charlie", name: "Charlie", conference: "tst" },
  ],
  fixtures: [
    // A win against a non-member: counts for the member alone.
    {
      id: "1",
      date: "2026-08-20",
      home: "alpha",
      away: "xray",
      status: "final",
      home_score: 2,
      away_score: 0,
      conference_game: false,
    },
    // A narrower win: the same points, a worse goal difference.
    {
      id: "2",
      date: "2026-08-21",
      home: "yankee",
      away: "charlie",
      status: "final",
      home_score: 0,
      away_score: 1,
      conference_game: false,
    },
    // A draw.
    {
      id: "3",
      date: "2026-08-22",
      home: "bravo",
      away: "xray",
      status: "final",
      home_score: 1,
      away_score: 1,
      conference_game: false,
    },
    // A friendly counts nowhere, however lopsided.
    {
      id: "4",
      date: "2026-08-23",
      home: "bravo",
      away: "xray",
      status: "final",
      home_score: 9,
      away_score: 0,
      conference_game: false,
      match_type: "exhibition",
    },
    // A score gap rests on nothing.
    {
      id: "5",
      date: "2026-08-24",
      home: "bravo",
      away: "zulu",
      status: "final",
      conference_game: false,
    },
    // The conference opener, still to come.
    {
      id: "6",
      date: "2026-09-23",
      home: "alpha",
      away: "bravo",
      status: "scheduled",
      conference_game: true,
    },
  ],
};

describe("the table before conference play opens", () => {
  const rows = computeOverallTable(file);

  test("ranks members on every countable match, points then goal difference", () => {
    expect(rows.map((r) => r.slug)).toEqual(["alpha", "charlie", "bravo"]);
    expect(rows[0]).toMatchObject({
      won: 1,
      drawn: 0,
      lost: 0,
      goalsFor: 2,
      goalsAgainst: 0,
      points: 3,
    });
    expect(rows[1]).toMatchObject({ won: 1, drawn: 0, lost: 0, goalDiff: 1, points: 3 });
    expect(rows[2]).toMatchObject({ won: 0, drawn: 1, lost: 0, played: 1, points: 1 });
  });

  test("a non-member never gets a row, and a friendly or a score gap counts nowhere", () => {
    expect(rows.some((r) => r.slug === "xray" || r.slug === "yankee" || r.slug === "zulu")).toBe(
      false,
    );
    const bravo = rows.find((r) => r.slug === "bravo");
    expect(bravo?.goalsFor).toBe(1);
    expect(bravo?.played).toBe(1);
  });

  test("the conference table is untouched: all zeros until a conference result", () => {
    for (const r of computeTable(file)) expect(r).toMatchObject({ played: 0, points: 0 });
  });
});

describe("the season page's middle, by the numbers", () => {
  const root = join(import.meta.dir, "..");
  const page = readFileSync(join(root, "pages/[conference]/index.astro"), "utf8");
  const table = readFileSync(join(root, "components/ConferenceTable.astro"), "utf8");

  test("the section is BY THE NUMBERS and wears no evidence chips", () => {
    expect(page).toContain("BY THE NUMBERS");
    expect(page).not.toContain("THE PATTERN");
    expect(page).not.toContain("EvidenceChip");
    expect(page).not.toContain("pat-key");
  });

  test("every line still opens on its figures, marked by a caret", () => {
    expect(page).toContain('<i class="caret" aria-hidden="true"></i>');
    expect(page).toContain('<details class="disclosure finding">');
    expect(page).toContain('<details class="disclosure chart-basis">');
  });

  test("once conference play opens, the loud line is conference record and points, the dim line all matches", () => {
    expect(table).toContain(
      'class:list={["trow", "trow-live", "hoverable", { "trow-cut": frozen && i === cutAt, "trow-crowned": titles.national === r.slug }]}',
    );
    expect(table).toContain('class="tdim"');
    expect(table).toContain("all matches {record(o)}");
    // The dim line carries the form, so the loud line holds four short cells.
    expect(table).toMatch(/\.trow-live \{ grid-template-columns: 20px 1fr \d+px \d+px; \}/);
  });

  test("once the conference tournament begins, the table is final and says whose it is", () => {
    expect(table).toContain('{frozen && <span class="tscope num">FINAL · REGULAR SEASON</span>}');
    // The titles won ride on the row as a ribbon or a trophy and their words
    // (lib/titles.ts), in place of the old TOURNAMENT CHAMPION label.
    expect(table).toContain('<TitleMark kind={t.kind} /><span aria-hidden="true">{t.short}</span>');
    expect(table).not.toContain("TOURNAMENT CHAMPION");
  });

  test("the table ranks all matches until conference play opens, and says so", () => {
    expect(page).toContain("live ? table(season) : overallTable(season)");
    // Two words on the head rule until conference play opens; nothing after,
    // since the dim line's own words say ALL MATCHES then. No points footnote.
    expect(table).toContain('{!live && <span class="tscope num">ALL MATCHES</span>}');
    expect(table).not.toContain("UNTIL CONFERENCE PLAY OPENS");
    expect(table).not.toContain("3–1–0 POINTS");
    expect(table).not.toContain("table-label");
    expect(table).not.toContain("table-state");
    expect(table).not.toContain("statement");
  });

  test("the season story is retired; its week count rides on the spine's TODAY flag", () => {
    expect(page).not.toContain("SEASON STORY");
    expect(page).not.toContain("story-dots");
    expect(page).not.toContain("seasonWindow");
    const spine = readFileSync(join(root, "components/SeasonSpine.astro"), "utf8");
    // biome-ignore lint/suspicious/noTemplateCurlyInString: matches the component's source text
    expect(spine).toContain("`TODAY · WEEK ${window.weekIndex} OF ${window.weekCount}`");
    expect(spine).toContain(">{todayFlag}</div>");
    // Two flags take two rows, so a long TODAY never overprints LEAGUE OPENS.
    expect(spine).toContain(".sp-plot-two .sp-flag-today { top: 14px; }");
    expect(spine).not.toContain(".sp-flag-league { display: none; }");
  });

  test("the now band follows the season line: the two cards, then the week, then the analysis", () => {
    const spine = page.indexOf("<SeasonSpine");
    const featured = page.indexOf('<section class="featured">');
    const week = page.indexOf("<TheWeek");
    const split = page.indexOf('<section class="split">');
    expect(spine).toBeGreaterThan(0);
    expect(featured).toBeGreaterThan(spine);
    expect(week).toBeGreaterThan(featured);
    expect(split).toBeGreaterThan(week);
    const docket = readFileSync(join(root, "components/TheWeek.astro"), "utf8");
    expect(docket).toContain("THIS WEEK");
    expect(docket).not.toContain("THE WEEK —");
    expect(docket).toContain('<i class="caret" aria-hidden="true"></i>');
    expect(docket).toContain('class="wk-all"');
  });

  test("a league match in the docket wears the league colour, and the strip counts them", () => {
    const docket = readFileSync(join(root, "components/TheWeek.astro"), "utf8");
    expect(docket).toContain(
      'f.conference_game ? "wk-row wk-league hoverable" : "wk-row hoverable"',
    );
    expect(docket).toContain(".wk-league::before");
    expect(docket).toContain("background: var(--accent);");
    // biome-ignore lint/suspicious/noTemplateCurlyInString: matches the component's source text
    expect(docket).toContain("` · ${week.leagueMatches} LEAGUE`");
    expect(docket).toContain('<span class="vh">League match. </span>');
  });

  test("the matches page carries its figures as a strip and its rail as an index", () => {
    const matches = readFileSync(join(root, "pages/[conference]/matches.astro"), "utf8");
    expect(matches).toContain('<div class="mx-strip num">');
    expect(matches).toContain("PLAYING ${c.dates === 1");
    expect(matches).toContain('<nav class="mx-index" aria-label="Jump to a month">');
    expect(matches).toContain('href="#today"');
    expect(matches).toContain(".mx-league::before");
    expect(matches).toContain('<span class="vh">League match. </span>');
    expect(matches).not.toContain("WHAT THIS PAGE HOLDS");
    expect(matches).not.toContain("WHAT STANDS UNRESOLVED");
    expect(matches).not.toContain("Kickoff times are the home");
  });

  test("no reader surface prints an evidence chip any more", () => {
    for (const rel of ["pages/[conference]/team/[slug].astro", "components/PlayerSheet.astro"]) {
      const src = readFileSync(join(root, rel), "utf8");
      expect(src, rel).not.toContain("EvidenceChip");
      expect(src, rel).not.toContain("chip-observed");
    }
  });

  // The championship page and its tie sheets print OBSERVED and DERIVED
  // chips (2026-11), and a reader meeting them is owed a key. About keys
  // exactly the grades some reader page prints and no others: the retired
  // glossary of five, most of them marks nobody met, does not come back.
  test("About keys only the evidence chips another page prints", () => {
    const about = readFileSync(join(root, "pages/about.astro"), "utf8");
    expect(about).not.toContain("EvidenceChip");
    const printed = new Set(
      ["pages/championship.astro", "components/TieSheet.astro", "components/TieBox.astro"].flatMap(
        (rel) =>
          [
            ...readFileSync(join(root, rel), "utf8").matchAll(
              /chip-(observed|derived|signal|projected)/g,
            ),
          ].map((m) => m[1]),
      ),
    );
    const keyed = [...about.matchAll(/chip-(observed|derived|signal|projected)/g)].map((m) => m[1]);
    for (const grade of keyed) expect(printed.has(grade), grade).toBe(true);
  });
});

describe("a finished season's table, on the 2025 Lone Star files", () => {
  const path = join(dataRoot(), "fixtures", "2025-men-lsc.json");
  const present = existsSync(path);

  test.skipIf(!present)("every side's all-matches record contains its conference record", () => {
    const file = JSON.parse(readFileSync(path, "utf8")) as FixturesFile;
    const conference = computeTable(file);
    const overall = new Map(computeOverallTable(file).map((r) => [r.slug, r]));
    expect(conference.length).toBeGreaterThan(0);
    for (const c of conference) {
      const o = overall.get(c.slug);
      expect(o, c.slug).toBeDefined();
      if (!o) continue;
      expect(o.played, c.slug).toBeGreaterThanOrEqual(c.played);
      expect(o.won, c.slug).toBeGreaterThanOrEqual(c.won);
      expect(o.points, c.slug).toBeGreaterThanOrEqual(c.points);
      // A full conference season, not a handful: the row has to hold it.
      expect(c.played, c.slug).toBeGreaterThanOrEqual(8);
    }
    // Ranked: points never rise down the table.
    for (let i = 1; i < conference.length; i++) {
      expect(conference[i - 1]?.points ?? 0).toBeGreaterThanOrEqual(conference[i]?.points ?? 0);
    }
  });
});
