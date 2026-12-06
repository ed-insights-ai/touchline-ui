// The national final, read for the surfaces that crown it: the home page's
// champion card, the team page's title line and run, the conference page's
// last-match card and the table's marks.
//
// Nothing here decides more than the postseason fold already has
// (lib/postseason.ts). The champion is the NCAA tournament's champion, named
// only where a record says who won (the score, or a collected shootout); the
// runner-up is the other side of that same final, and is named only beside a
// champion. A disputed final crowns no one. The road is the side's own NCAA
// ties in date order, each as its records fold it; the goals are the box
// score's scoring plays, kept only when they add up to the final's score.

import { hasScore, matchDetailOf } from "./derive.ts";
import { matchMinute } from "./format.ts";
import type { Advance, Tie, Tournament } from "./postseason.ts";

/** A decided national final that names its champion. */
export interface NationalFinal {
  tie: Tie;
  champion: string;
  runnerUp: string;
  /** How the champion is known: the score, or a collected shootout. */
  by: Advance["by"];
}

/** The NCAA tournament's final, when it is decided, undisputed and names a
 *  champion; otherwise null, and no surface crowns anyone. */
export function nationalFinal(ncaa: Tournament): NationalFinal | null {
  const tie = ncaa.final;
  const champion = ncaa.champion;
  if (!ncaa.decided || tie === null || champion === null || tie.disputed) return null;
  const f = tie.fixture;
  if (champion.slug !== f.home && champion.slug !== f.away) return null;
  return {
    tie,
    champion: champion.slug,
    runnerUp: champion.slug === f.home ? f.away : f.home,
    by: champion.by,
  };
}

/** The side a slug holds in a national final, if any. */
export const finalistRole = (
  final: NationalFinal | null,
  slug: string,
): "champion" | "runner-up" | null =>
  final === null
    ? null
    : final.champion === slug
      ? "champion"
      : final.runnerUp === slug
        ? "runner-up"
        : null;

/** One of a side's NCAA ties, from that side's point of view. */
export interface RoadStep {
  tie: Tie;
  /** The round's short label ("R2", "QF", "FINAL"); empty when unplaced. */
  label: string;
  opponent: string;
  for: number;
  against: number;
  result: "W" | "D" | "L";
  /** The shootout's count from the side's point of view, when one was
   *  collected: the match itself stays a draw. */
  pens: { for: number; against: number } | null;
}

/** A side's scored, undisputed NCAA ties in date order. */
export function roadOf(ncaa: Tournament, slug: string): RoadStep[] {
  return ncaa.ties
    .filter(
      (t) =>
        !t.disputed && hasScore(t.fixture) && (t.fixture.home === slug || t.fixture.away === slug),
    )
    .sort((a, b) => a.fixture.date.localeCompare(b.fixture.date))
    .map((t) => {
      const f = t.fixture;
      const home = f.home === slug;
      const own = (home ? f.home_score : f.away_score) as number;
      const other = (home ? f.away_score : f.home_score) as number;
      const s = t.shootout;
      return {
        tie: t,
        label: t.label,
        opponent: home ? f.away : f.home,
        for: own,
        against: other,
        result: own > other ? "W" : own < other ? "L" : "D",
        pens: s ? { for: home ? s.home : s.away, against: home ? s.away : s.home } : null,
      };
    });
}

/** One goal of the final, as the box score printed it. */
export interface FinalGoal {
  /** The scoring side's slug. */
  side: string;
  scorer: string;
  /** The match minute, from the published clock; null when none printed. */
  minute: number | null;
}

/** The final's goals from the first record whose box score attributes every
 *  goal to a side and adds up to the fixture's score; null when no record's
 *  does, and the surface prints no scorer rather than a partial list. */
export function finalGoals(tie: Tie): FinalGoal[] | null {
  for (const s of tie.match.sightings) {
    const detail = matchDetailOf(s.season, s.fixture.id);
    const scoring = detail?.scoring;
    const homeIndex = detail?.home_index;
    if (!scoring || scoring.length === 0 || homeIndex === undefined) continue;
    const f = s.fixture;
    if (!hasScore(f)) continue;
    const goals: FinalGoal[] = [];
    let attributed = true;
    for (const g of scoring) {
      if (g.team !== 0 && g.team !== 1) {
        attributed = false;
        break;
      }
      goals.push({
        side: g.team === homeIndex ? f.home : f.away,
        scorer: g.scorer,
        minute: matchMinute(g.time),
      });
    }
    if (!attributed) continue;
    const count = (slug: string) => goals.filter((g) => g.side === slug).length;
    if (count(f.home) === f.home_score && count(f.away) === f.away_score) return goals;
  }
  return null;
}

/** The final's venue and attendance, from the first box score that prints
 *  them, else the fixture's own venue line. */
export function finalPlace(tie: Tie): { venue: string | null; attendance: number | null } {
  let venue: string | null = null;
  let attendance: number | null = null;
  for (const s of tie.match.sightings) {
    const detail = matchDetailOf(s.season, s.fixture.id);
    attendance ??= detail?.attendance ?? null;
  }
  for (const s of tie.match.sightings) venue ??= s.fixture.venue ?? null;
  return { venue, attendance };
}
