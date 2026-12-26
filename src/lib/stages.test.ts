import { describe, expect, test } from "bun:test";
import type { Fixture, FixtureStage, FixturesFile } from "./model.ts";
import { impliedStages, withStages } from "./stages.ts";

const NCAA: FixtureStage = { phase: "postseason", competition: "ncaa", source: "NCAA Tournament" };

let n = 0;
const game = (date: string, home: string, away: string, more: Partial<Fixture> = {}): Fixture =>
  ({
    id: `t:${++n}`,
    date,
    home,
    away,
    status: "final",
    home_score: 1,
    away_score: 0,
    source_url: "https://example.edu",
    ...more,
  }) as Fixture;

const file = (conference: string, members: string[], fixtures: Fixture[]): FixturesFile =>
  ({
    conference,
    programmes: members.map((slug) => ({ slug, conference })),
    fixtures,
  }) as unknown as FixturesFile;

const EAST = ["a", "b", "c", "d"];
const WEST = ["w", "x", "y", "z"];
const opener = () => game("2026-11-19", "a", "w", { stage: NCAA });
const read = (east: Fixture[], west: Fixture[] = []) => [
  ...impliedStages([file("EAST", EAST, [opener(), ...east]), file("WEST", WEST, west)]).values(),
];

describe("the ties no schedule page labels", () => {
  test("a match between two programmes after the NCAA opens is an NCAA tie", () => {
    expect(read([game("2026-12-14", "a", "x")])).toEqual([
      { phase: "postseason", competition: "ncaa" },
    ]);
  });

  test("so is one between two members of one conference", () => {
    expect(read([game("2026-11-30", "a", "b")])[0]?.competition).toBe("ncaa");
  });

  test("another body's tournament, a stranger, a friendly, spring and an unplayed row are not", () => {
    const other = { phase: "unknown", source: "NCCAA National Championship" } as FixtureStage;
    expect(
      read([
        game("2026-12-01", "a", "x", { stage: other }),
        game("2026-12-01", "b", "stranger"),
        game("2026-12-01", "c", "y", { match_type: "exhibition" }),
        game("2027-04-18", "d", "z"),
        game("2026-12-02", "d", "z", {
          status: "scheduled",
          home_score: undefined,
          away_score: undefined,
        }),
      ]),
    ).toEqual([]);
  });

  test("one record's label speaks for the other record of the match", () => {
    const stages = impliedStages([
      file("EAST", EAST, [opener()]),
      file("WEST", WEST, [game("2026-11-19", "a", "w")]),
    ]);
    expect([...stages.values()]).toEqual([NCAA]);
  });

  test("a non-conference match between members in the run-in is their tournament", () => {
    const outside = { conference_game: false };
    expect(read([game("2026-11-14", "a", "b", outside)])).toEqual([
      { phase: "postseason", competition: "conference" },
    ]);
    expect(read([game("2026-09-14", "a", "b", outside)])).toEqual([]);
  });

  test("once the tournament has begun, a match flagged a conference game is in it", () => {
    const late = game("2026-11-10", "c", "d", { conference_game: true });
    expect(read([late])).toEqual([]);
    expect(read([game("2026-11-08", "a", "b", { conference_game: false }), late])).toHaveLength(2);
  });

  test("so is a match between two sides whose conference schedule is complete", () => {
    const league = [
      game("2026-10-01", "a", "b"),
      game("2026-10-01", "c", "d"),
      game("2026-10-08", "a", "c"),
      game("2026-10-08", "b", "d"),
      game("2026-11-04", "a", "d"),
      game("2026-11-04", "b", "c"),
    ];
    expect(read(league)).toEqual([]);
    expect(read([...league, game("2026-11-07", "a", "b")])).toHaveLength(1);
  });

  test("a tie's second row under the next day's date is not a second tie", () => {
    const label: FixtureStage = { phase: "postseason", competition: "conference" };
    expect(
      read([
        game("2026-11-06", "a", "b", { stage: label }),
        game("2026-11-07", "b", "a", { conference_game: false }),
      ]),
    ).toEqual([]);
    expect(
      read([
        game("2026-11-06", "a", "b", { conference_game: false }),
        game("2026-11-07", "a", "b", { conference_game: false }),
      ]),
    ).toHaveLength(1);
  });

  test("nothing is read before a labelled NCAA tie is played", () => {
    const rows = [game("2026-12-14", "a", "x"), game("2026-11-14", "a", "b")];
    expect(impliedStages([file("EAST", EAST, rows), file("WEST", WEST, [])]).size).toBe(0);
  });
});

describe("withStages", () => {
  test("stamps only the records without a label, and leaves the file given alone", () => {
    const final = game("2026-12-14", "a", "x");
    const east = file("EAST", EAST, [opener(), final]);
    const read = withStages(east, impliedStages([east, file("WEST", WEST, [])]));
    expect(read.fixtures.map((f) => f.stage?.competition)).toEqual(["ncaa", "ncaa"]);
    expect(read.fixtures[0]?.stage).toEqual(NCAA);
    expect(final.stage).toBeUndefined();
    expect(withStages(east, new Map())).toBe(east);
  });
});
