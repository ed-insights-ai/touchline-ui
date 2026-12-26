// The postseason ties no schedule page labels.
//
// A fixture carries a stage only where a schedule page groups its rows under
// a tournament header. Most Division II and III pages do. Many Division I
// pages do not: in 2026 neither Marshall's nor Oregon State's page labels the
// NCAA final they played, so the final was missing from the bracket, the
// semifinal before it was read as the last tie, and its winner was crowned.
//
// The calendar settles what those pages leave out, from facts the files do
// publish. Every rule needs a labelled NCAA tie to stand on, and none touches
// a record whose page names another body's tournament (NCCAA, USCAA) or
// contradicts a label:
//
// - A label on one record of a match speaks for its other records.
// - NCAA: two of the division's programmes meet on or after the day of its
//   first labelled NCAA tie. Every other competition is over by then.
// - Conference: two members meet in the run-in to that day and either their
//   schedule says the match is not a conference game, or their conference's
//   tournament has already begun, or both have already played a full
//   conference schedule.
//
// Two sides do not meet twice in two days: a second row a day either side of a
// tie is the same match under another date (Rhode Island v Davidson, 2026), and
// it is left out rather than drawn twice.
//
// Only a played, scored match is read this way, and the reading is made in
// memory: the data home is never written.

import { matchIdentity } from "./derive.ts";
import { type Fixture, type FixtureStage, type FixturesFile, isPlayed } from "./model.ts";

/** Conference tournaments are played inside this many days before the first
 *  NCAA tie. The earliest 2026 round opens sixteen days before it. */
const RUN_IN_DAYS = 16;
/** The NCAA final is played inside this many days of the first tie; spring
 *  friendlies on the same schedule page fall far outside it. */
const NCAA_DAYS = 35;

const dayOf = (date: string): number => Math.round(Date.parse(date) / 86_400_000);

const scored = (f: Fixture): boolean =>
  isPlayed(f) &&
  f.match_type !== "exhibition" &&
  typeof f.home_score === "number" &&
  typeof f.away_score === "number";

/** A record that says nothing about the competition: no stage, or an unknown
 *  one with no header behind it. */
const silent = (f: Fixture): boolean =>
  !f.stage || (f.stage.phase === "unknown" && !f.stage.source);

const labelled = (f: Fixture): FixtureStage | null =>
  f.stage?.phase === "postseason" && f.stage.competition ? f.stage : null;

/** The stage of every match whose records leave it out, by match identity. */
export function impliedStages(files: readonly FixturesFile[]): Map<string, FixtureStage> {
  const out = new Map<string, FixtureStage>();
  const conferenceOf = new Map<string, string>();
  for (const file of files) {
    for (const p of file.programmes) conferenceOf.set(p.slug, file.conference);
  }
  const matches = new Map<string, Fixture[]>();
  for (const file of files) {
    for (const f of file.fixtures) {
      const id = matchIdentity(f);
      const records = matches.get(id);
      if (records) records.push(f);
      else matches.set(id, [f]);
    }
  }

  const ncaaDays = [...matches.values()]
    .flat()
    .filter((f) => labelled(f)?.competition === "ncaa" && scored(f))
    .map((f) => dayOf(f.date));
  const opens = ncaaDays.length > 0 ? Math.min(...ncaaDays) : null;

  /** Each pair of sides and the day they met in a tie, labelled or implied. */
  const ties = new Set<string>();
  const tieDay = (f: Fixture, day: number): string => `${[f.home, f.away].sort().join("|")}|${day}`;
  for (const f of [...matches.values()].flat()) {
    if (labelled(f)) ties.add(tieDay(f, dayOf(f.date)));
  }
  const imply = (id: string, f: Fixture, competition: "ncaa" | "conference"): boolean => {
    const day = dayOf(f.date);
    if (ties.has(tieDay(f, day - 1)) || ties.has(tieDay(f, day + 1))) return false;
    ties.add(tieDay(f, day));
    out.set(id, { phase: "postseason", competition });
    return true;
  };

  /** Same-conference matches in the run-in with no label, by conference. */
  const open = new Map<string, { id: string; records: Fixture[] }[]>();
  const begun = new Map<string, number>();
  const begin = (code: string, day: number): void => {
    begun.set(code, Math.min(begun.get(code) ?? day, day));
  };

  for (const [id, records] of matches) {
    const label = records.map(labelled).find((s) => s !== null);
    const f = records[0] as Fixture;
    const day = dayOf(f.date);
    const home = conferenceOf.get(f.home);
    const away = conferenceOf.get(f.away);
    if (label) {
      if (label.competition === "conference" && home && home === away) begin(home, day);
      if (records.some(silent)) out.set(id, { ...label });
      continue;
    }
    if (opens === null || !home || !away || !records.some(scored)) continue;
    if (day >= opens) {
      if (day <= opens + NCAA_DAYS && records.every(silent)) {
        imply(id, f, "ncaa");
      }
      continue;
    }
    if (home !== away || day < opens - RUN_IN_DAYS) continue;
    // "regular" is not a label: the collector dates it from the page's first
    // labelled row, so a page that labels only its NCAA ties calls its
    // conference tournament regular. The page's own word on the match wins.
    const outside = records.some((r) => r.conference_game === false);
    if (outside && records.every((r) => silent(r) || r.stage?.phase === "regular")) {
      if (imply(id, f, "conference")) begin(home, day);
    } else if (records.every(silent)) {
      open.set(home, [...(open.get(home) ?? []), { id, records }]);
    }
  }

  for (const file of files) {
    const rest = open.get(file.conference);
    if (!rest) continue;
    const league = leagueGames(file);
    const full = fullSchedule(league);
    const start = begun.get(file.conference);
    for (const { id, records } of rest) {
      const f = records[0] as Fixture;
      const played = (slug: string): number =>
        league.filter((g) => g.date < f.date && (g.home === slug || g.away === slug)).length;
      const after = start !== undefined && dayOf(f.date) >= start;
      if (after || (full > 0 && played(f.home) >= full && played(f.away) >= full)) {
        imply(id, f, "conference");
      }
    }
  }
  return out;
}

/** The matches between members a file counts as conference games. */
function leagueGames(file: FixturesFile): Fixture[] {
  const members = new Set(file.programmes.map((p) => p.slug));
  return file.fixtures.filter(
    (f) =>
      scored(f) &&
      f.conference_game !== false &&
      !labelled(f) &&
      members.has(f.home) &&
      members.has(f.away),
  );
}

/** The number of conference games most members played. */
function fullSchedule(league: readonly Fixture[]): number {
  const played = new Map<string, number>();
  for (const f of league) {
    for (const slug of [f.home, f.away]) played.set(slug, (played.get(slug) ?? 0) + 1);
  }
  const tally = new Map<number, number>();
  for (const n of played.values()) tally.set(n, (tally.get(n) ?? 0) + 1);
  return [...tally].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? 0;
}

/** The file with each implied stage on the records that lack one; the file
 *  itself when it holds none. */
export function withStages(
  file: FixturesFile,
  stages: ReadonlyMap<string, FixtureStage>,
): FixturesFile {
  let changed = false;
  const fixtures = file.fixtures.map((f) => {
    const stage = labelled(f) ? undefined : stages.get(matchIdentity(f));
    if (!stage || (f.stage?.source && f.stage.phase !== "regular")) return f;
    changed = true;
    return { ...f, stage };
  });
  return changed ? { ...file, fixtures } : file;
}
