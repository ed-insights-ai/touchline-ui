/**
 * The numeral audit.
 *
 * Two rounds of wrong figures reached the published site through prose no
 * checker could reach — "Twenty matches in" beside a page saying fifteen, and
 * "Seven matches carry no box-score link" when the honest count was one. Both
 * were spelled words, not digits, which is why nothing looking for numbers
 * had ever seen them.
 *
 * These tests hold the audit to the two things that make it worth reading: it
 * must catch a number nothing vouches for, and it must not cry wolf on one
 * that is accounted for.
 */

import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  boxScoreGaps,
  conferenceOpensOn,
  fixtureCount,
  goalsForByProgramme,
  loadSeason,
  matchIdentity,
  memberSlugs,
  programmeCounts,
  recordOf,
  scoredCount,
  unresolved,
} from "../../src/lib/derive.ts";
import { describeD2, readsD2 } from "../../src/lib/fixtures/facts.ts";
import { dayOfMonth, monLong } from "../../src/lib/format.ts";
import type { JournalFile } from "../../src/lib/journal.ts";
import { WIRE_MAX_CHARS } from "../../src/lib/prose.ts";
import { coverageSubject, restatementDrops, validateJournal } from "./validate.ts";

// The season's dateline is pinned. pageFacts() vouches for the date parts of
// asOf, collectedAt and the conference's opening day, and a live collect
// stamps both of the first two with today: on the 7th "Seven" was vouched for
// and the digits test failed, on the 20th "Twenty" would be. With the dateline
// held at 2026-08-30 the vouched set is 2026, 8, 30 and the opening day's 9
// and 17 — no number under test below may be one of those. The clock time is
// deliberately 21:07:31, which pageFacts() must ignore. The football is still
// read live: every derived expectation is computed from this same object.
const DATELINE = { asOf: "2026-08-30", collectedAt: "2026-08-30T21:07:31Z" };
// The GAC's files, as of the dateline these journals were written against.
// Every case below is a claim about those rows, so the file runs where the
// Division II home is read and nowhere else (fixtures/facts.ts).
const season = (readsD2() ? { ...loadSeason("gac"), ...DATELINE } : null) as ReturnType<
  typeof loadSeason
>;

/** A journal with only the fields under test filled in. */
function journal(over: Partial<JournalFile>): JournalFile {
  return {
    schema: "touchline.journal/1",
    season: 2026,
    gender: "men",
    conference: "GAC",
    generated_at: "2026-08-30T21:30:00Z",
    data_collected_at: DATELINE.collectedAt,
    headline: "A headline with no numbers in it at all.",
    findings: [],
    players_to_watch: [],
    ...over,
  } as JournalFile;
}

const paths = (j: JournalFile): string[] =>
  validateJournal(j, season, "test").report.review.map((r) => r.path);

const unbacked = (j: JournalFile, path: string): string[] =>
  validateJournal(j, season, "test").report.review.find((r) => r.path === path)?.unbacked ?? [];

describeD2("numbers a reader will believe", () => {
  test("a spelled number in the headline with no basis is flagged", () => {
    const j = journal({ headline: "Twenty matches in, the table is still empty." });
    expect(unbacked(j, "headline")).toContain("20");
  });

  test("the same number is not flagged once the lede basis vouches for it", () => {
    const j = journal({
      headline: "Twenty matches in, the table is still empty.",
      lede_basis: { matches_played: 20 },
    });
    expect(paths(j)).not.toContain("headline");
  });

  test("a hyphenated compound is one number, vouched for as one (tui-k17)", () => {
    const j = journal({
      headline: "Twenty-eight conceded across the conference.",
      lede_basis: { goals_against: 28 },
    });
    expect(paths(j)).not.toContain("headline");
    const k = journal({ headline: "Twenty-eight conceded across the conference." });
    expect(unbacked(k, "headline")).toEqual(["28"]);
  });

  test("digits are caught as well as words", () => {
    const j = journal({ headline: "Seven matches carry no box score." });
    expect(unbacked(j, "headline")).toContain("7");
    const k = journal({ headline: "7 matches carry no box score." });
    expect(unbacked(k, "headline")).toContain("7");
  });

  test("a figure inside a basis string counts, so records vouch for their parts", () => {
    const j = journal({
      headline: "Seven wins, no draws, five losses.",
      lede_basis: { record: "7-0-5" },
    });
    expect(paths(j)).not.toContain("headline");
  });

  test("the season's own dateline is not a claim", () => {
    // The kicker's date and the day conference play opens vary with no
    // author's involvement; flagging them would bury the numerals that matter.
    // The active division's own opening day: "September 17" for the men's
    // GAC, another date for the women's.
    const opensOn = conferenceOpensOn(season);
    expect(opensOn, "the GAC has no conference opening day").not.toBeNull();
    const opens = `${monLong(opensOn as string)} ${dayOfMonth(opensOn as string)}`;
    const j = journal({ headline: `Conference play opens on ${opens}.` });
    expect(paths(j)).not.toContain("headline");
  });

  test('"every one of them" is a pronoun, not a count', () => {
    const j = journal({ headline: "The silences are Lubbock Christian's, every one of them." });
    expect(paths(j)).not.toContain("headline");
  });

  test("a finding is audited against its own basis, not another claim's", () => {
    const j = journal({
      findings: [
        {
          label: "signal",
          text: "Ten of the eleven shots on target were saved.",
          basis: { saves: 10 },
        },
      ],
    });
    // 10 is vouched; the eleven the writer worked out is not.
    expect(unbacked(j, "findings[0].text")).toEqual(["11"]);
  });

  test("a claim whose every number is vouched produces no line at all", () => {
    // Read from the data home, not pinned: a stale basis is CONTRADICTED and
    // the claim is dropped, which also produces no review line — so this
    // would keep passing while testing nothing.
    const u = unresolved(season);
    const j = journal({
      findings: [
        {
          label: "observed",
          text: `${u.finalsWithoutScore.length} matches are marked final with no score.`,
          basis: {
            source: "fixtures",
            finals_without_score: u.finalsWithoutScore.length,
            past_date_no_result: u.pastDateNoResult.length,
          },
        },
      ],
    });
    expect(validateJournal(j, season, "test").report.totals.dropped).toBe(0);
    expect(paths(j)).toEqual([]);
  });
});

/** A one-finding journal, for the checkers that judge a single basis. */
function finding(label: string, text: string, basis: Record<string, unknown>): JournalFile {
  return journal({ findings: [{ label, text, basis }] } as Partial<JournalFile>);
}

const claimOf = (j: JournalFile) =>
  validateJournal(j, season, "test").report.claims.find((c) => c.path === "findings[0]");

// The data home is re-collected daily and these tests read it live. Every
// expectation below is computed from the same collect the checker reads, or is
// true by construction whatever the collect holds — never pinned to a snapshot.
describeD2("comparative claims", () => {
  const rows = goalsForByProgramme(season);
  const top = rows[0];
  const bottom = rows[rows.length - 1];
  if (!top || !bottom) throw new Error("the conference has no programmes to compare");

  test("greater_than_each is held to the ranked data, beside the plain figures", () => {
    const j = finding("derived", `${top.slug} outscore ${bottom.slug}.`, {
      comparative: "greater_than_each",
      metric: "gf",
      programme: top.slug,
      of: [bottom.slug],
      gf: top.goals,
      [`${bottom.slug}_gf`]: bottom.goals,
    });
    const c = claimOf(j);
    expect(c?.checker).toContain("comparative");
    // The figure checkers ride along on the same basis.
    expect(c?.checker).toContain("team_goals");
    expect(c?.verdict).toBe(top.goals > bottom.goals ? "verified" : "contradicted");
  });

  test("the sum no collect can satisfy contradicts, and the claim drops", () => {
    // The weakest reading can never exceed the strongest two others together:
    // each of them holds at least its value. True whatever the data says.
    const j = finding("derived", "A claim the ranked data must refuse.", {
      comparative: "greater_than_sum",
      metric: "gf",
      programme: bottom.slug,
      of_any: 2,
    });
    const { journal: out, report } = validateJournal(j, season, "test");
    const c = report.claims.find((x) => x.path === "findings[0]");
    expect(c?.verdict).toBe("contradicted");
    expect(c?.dropped).toBe(true);
    expect(out.findings).toHaveLength(0);
  });

  test('"any two others" is held against the strongest two, and the note names them', () => {
    const others = rows.filter((r) => r.slug !== top.slug);
    const strongest = (others[0]?.goals ?? 0) + (others[1]?.goals ?? 0);
    const j = finding("derived", "More than any two other programmes together.", {
      comparative: "greater_than_sum",
      metric: "gf",
      programme: top.slug,
      of_any: 2,
    });
    const c = claimOf(j);
    expect(c?.verdict).toBe(top.goals > strongest ? "verified" : "contradicted");
    expect(c?.note).toContain(others[0]?.slug ?? "");
  });

  test('"played" ranges over finals with a published score, the vocabulary\'s reading', () => {
    const [a, b] = [...memberSlugs(season)].sort();
    if (!a || !b) throw new Error("the conference has fewer than two members");
    const own = programmeCounts(season, a).played;
    const theirs = programmeCounts(season, b).played;
    const j = finding("derived", `${a} have played more than ${b}.`, {
      comparative: "greater_than_each",
      metric: "played",
      programme: a,
      of: [b],
    });
    expect(claimOf(j)?.verdict).toBe(own > theirs ? "verified" : "contradicted");
  });

  test("an unknown relation is named, never guessed at", () => {
    const j = finding("derived", "A relation nothing defines.", {
      comparative: "at_least_sum",
      metric: "gf",
      programme: top.slug,
      of_any: 2,
    });
    const c = claimOf(j);
    expect(c?.verdict).toBe("contradicted");
    expect(c?.mismatches.join(" ")).toContain("not a relation");
  });
});

describeD2("fixture counts read the basis's scope", () => {
  // The 2026-09-05 cadence dropped three true findings (LSC Midwestern State,
  // NE10 Saint Anselm and Saint Michael's) because a basis naming a programme
  // had its "played: 3" held against the conference's 26 scored finals. The
  // team checkers on the same basis had already passed.
  const member = [...memberSlugs(season)]
    .sort()
    .find((slug) => programmeCounts(season, slug).played > 0);
  if (!member) throw new Error("no member has a scored final to test against");
  const own = programmeCounts(season, member);
  const rec = recordOf(season, member);
  const teamBasis = {
    source: "fixtures",
    programme: member,
    ga: rec.goalsAgainst,
    wins: rec.won,
    draws: rec.drawn,
    losses: rec.lost,
    played: own.played,
  };

  test("a basis that names a programme is held to that programme's played count", () => {
    const j = finding("derived", `${member} have conceded in ${own.played} matches.`, teamBasis);
    const c = claimOf(j);
    expect(c?.checker).toContain("team_record");
    expect(c?.checker).toContain("fixture_counts");
    expect(c?.verdict).toBe("verified");
    expect(c?.dropped).toBe(false);
  });

  test("and a wrong team count is contradicted with the team's figure, not the season's", () => {
    const j = finding("derived", "A played count one too many.", {
      ...teamBasis,
      played: own.played + 1,
    });
    const c = claimOf(j);
    expect(c?.verdict).toBe("contradicted");
    expect(c?.mismatches).toContain(`played: claimed ${own.played + 1}, data holds ${own.played}`);
  });

  test("wins and losses beside draws are the team's record, not the keeper's", () => {
    // The 2026-09-10 GLVC finding: a keeper's saves and his side's record on
    // one basis. The keeper sat out the one defeat, so his row's losses and
    // the team's disagree, and only the team's is what the sentence claims.
    const team = Object.entries(season.stats?.teams ?? {}).find(([, t]) => t.keepers.length > 0);
    if (!team) throw new Error("the conference has no keeper lines");
    const [slug, t] = team;
    const keeper = t.keepers[0];
    if (!keeper) throw new Error("unreachable");
    const rec = recordOf(season, slug);
    const j = finding("derived", `${keeper.name} has made saves for a side with a record.`, {
      player: keeper.name,
      programme: slug,
      saves: keeper.saves,
      wins: rec.won,
      draws: rec.drawn,
      losses: rec.lost,
    });
    const c = claimOf(j);
    expect(c?.checker).toContain("player_stat");
    expect(c?.checker).toContain("team_record");
    expect(c?.verdict).toBe("verified");
  });

  test("a basis naming no programme is still the conference's count", () => {
    const wide = scoredCount(season);
    const ok = finding("observed", `${wide} matches have a published score.`, {
      source: "fixtures",
      played: wide,
    });
    expect(claimOf(ok)?.verdict).toBe("verified");
    const off = finding("observed", "A season count one too many.", {
      source: "fixtures",
      played: wide + 1,
    });
    const c = claimOf(off);
    expect(c?.verdict).toBe("contradicted");
    expect(c?.mismatches).toContain(`played: claimed ${wide + 1}, data holds ${wide}`);
  });
});

describeD2("set claims", () => {
  const u = unresolved(season);
  const silences = [...u.finalsWithoutScore, ...u.pastDateNoResult];

  test("the set's count is recomputed, not trusted", () => {
    const good = finding("observed", "The silences, counted.", {
      set: "silences",
      count: silences.length,
    });
    expect(claimOf(good)?.verdict).toBe("verified");
    const bad = finding("observed", "The silences, miscounted.", {
      set: "silences",
      count: silences.length + 1,
    });
    const c = claimOf(bad);
    expect(c?.verdict).toBe("contradicted");
    expect(c?.dropped).toBe(true);
  });

  test("all_of checks every member of the set, not the count alone", () => {
    // Whichever followed programme the first silence involves: the claim that
    // ALL of them are that programme's is exactly as true as the data makes it
    // today. The other side may be an opponent the site does not follow, and
    // the validator rightly refuses a slug it cannot resolve.
    const members = memberSlugs(season);
    const first = silences[0];
    const candidate =
      (first && [first.home, first.away].find((slug) => members.has(slug))) ?? [...members][0];
    if (!candidate) throw new Error("no programme to test against");
    const holds =
      silences.length > 0 && silences.every((f) => f.home === candidate || f.away === candidate);
    const j = finding("observed", `All are ${candidate}'s.`, {
      set: "silences",
      all_of: candidate,
      count: silences.length,
    });
    expect(claimOf(j)?.verdict).toBe(holds ? "verified" : "contradicted");
  });

  test("a programme outside every silence contradicts an all_of", () => {
    // If the set is empty the claim is vacuous and contradicts too — a reader
    // told "all of them are X's" about nothing has still been misled.
    const involved = new Set(silences.flatMap((f) => [f.home, f.away]));
    const outsider = [...memberSlugs(season)].find((s) => !involved.has(s));
    if (!outsider) throw new Error("every member is in a silence — pick a different conference");
    const j = finding("observed", `All are ${outsider}'s.`, {
      set: "silences",
      all_of: outsider,
    });
    expect(claimOf(j)?.verdict).toBe("contradicted");
  });

  test("box-score gaps are a set the validator can enumerate", () => {
    const j = finding("observed", "The gaps, counted.", {
      set: "box_score_gaps",
      count: boxScoreGaps(season).length,
    });
    expect(claimOf(j)?.verdict).toBe("verified");
  });

  test("a set nothing enumerates is named, never guessed at", () => {
    const j = finding("observed", "A set nothing defines.", {
      set: "postponements",
      count: 2,
    });
    const c = claimOf(j);
    expect(c?.verdict).toBe("contradicted");
    expect(c?.mismatches.join(" ")).toContain("not a set");
  });
});

describeD2("the audit is advisory", () => {
  test("an unbacked numeral is never a reason to drop a claim", () => {
    // The basis is READ from the data home, not pinned to a snapshot of it.
    // A collect lands daily; this claim was written with the silences at 3
    // and 5, a collect moved them to 4 and 4, and the claim was then dropped
    // for being CONTRADICTED — leaving no prose for the audit to read and no
    // review line, so the test failed for the opposite of its own reason.
    const u = unresolved(season);
    const j = journal({
      findings: [
        {
          label: "observed",
          // 907 is the unbacked one: too large to be a date part, so no
          // collect can ever accidentally vouch for it.
          text: `${u.finalsWithoutScore.length} matches are marked final with no score, and 907 people watched the last of them.`,
          basis: {
            source: "fixtures",
            finals_without_score: u.finalsWithoutScore.length,
            past_date_no_result: u.pastDateNoResult.length,
          },
        },
      ],
    });
    const { journal: out, report } = validateJournal(j, season, "test");
    expect(report.totals.dropped).toBe(0);
    expect(out.findings).toHaveLength(1);
    expect(unbacked(j, "findings[0].text")).toContain("907");
  });
});

/**
 * The wire — the conference's one line on the national page's card.
 *
 * It is one sentence standing for a whole conference on a page that links to
 * three of them, so it is held exactly as a finding is: a basis is recomputed
 * and a contradicted one drops the line. The card then falls back to the
 * season headline it used to render, which is the same fallback an old journal
 * with no wire at all takes.
 */
describeD2("the wire is checked like a finding, and drops like one", () => {
  const wireOf = (j: JournalFile) => validateJournal(j, season, "test").journal.wire;

  test("a wire whose basis the data contradicts is dropped", () => {
    const j = journal({
      wire: {
        line: "Harding have scored more than anyone else in the conference.",
        basis: { programme: "harding", gf: 999, ga: 0 },
      },
    });
    expect(wireOf(j)).toBeUndefined();
  });

  test("a wire whose basis the data confirms survives", () => {
    const row = goalsForByProgramme(season)[0] as { slug: string; goals: number; conceded: number };
    const j = journal({
      wire: {
        line: "A line whose figures are the published ones.",
        basis: { programme: row.slug, gf: row.goals, ga: row.conceded },
      },
    });
    expect(wireOf(j)?.line).toBe("A line whose figures are the published ones.");
  });

  test("a wire with no basis is not dropped — it has no figure to be wrong about", () => {
    // The featured lines' lesson, applied deliberately rather than by omission:
    // an unverifiable claim is dropped, and a sentence carrying no number is
    // not an unverifiable claim. A wire naming a state or a run is allowed to
    // say so without inventing a basis to satisfy a checker.
    const j = journal({ wire: { line: "Nobody in the conference has kept a clean sheet yet." } });
    expect(wireOf(j)?.line).toBe("Nobody in the conference has kept a clean sheet yet.");
  });

  // The season's total is used rather than a literal because a figure the
  // dateline already vouches for is not unbacked — the conference opens on the
  // 17th, so a wire saying "seventeen" is not the audit's business.
  const total = fixtureCount(season);
  const line = `A conference of ${total} matches, and the table is still empty.`;

  test("but a number in it with nothing behind it is put up for review", () => {
    expect(unbacked(journal({ wire: { line } }), "wire")).toContain(String(total));
  });

  test("and the same number passes once the wire's own basis vouches for it", () => {
    const j = journal({ wire: { line, basis: { source: "fixtures", total } } });
    // The wire has to still be there for its silence to mean anything: a
    // dropped claim produces no review line either, and would pass this by
    // never taking part in it.
    expect(wireOf(j)?.line).toBe(line);
    expect(paths(j)).not.toContain("wire");
  });

  // The LSC wire of 2026-09-06, which the site gate refused at 161 characters
  // after this validator had passed it. It carries no basis and no digit, so
  // nothing else here has a word to say about it: only its length.
  const overCap =
    "Oklahoma Christian's unbeaten start is over after defeat at Northeastern State; " +
    "Midwestern State, Texas A&M International and UT Tyler are the sides yet to lose.";

  test("a wire over the cap is dropped, and the drop is a claim the CLI can ask about", () => {
    expect(overCap.length).toBe(161);
    const { journal: out, report } = validateJournal(
      journal({ wire: { line: overCap } }),
      season,
      "test",
    );
    expect(out.wire).toBeUndefined();
    expect(report.claims.find((c) => c.checker === "wire_length")).toMatchObject({
      path: "wire",
      text: overCap,
      verdict: "contradicted",
      dropped: true,
      mismatches: [`wire.line 161 characters, cap ${WIRE_MAX_CHARS}`],
    });
    expect(report.totals.dropped).toBe(1);
    // A dropped wire is not reviewed, and the drop reaches the regeneration.
    expect(report.review.some((r) => r.path === "wire")).toBe(false);
    expect(restatementDrops(report.claims)).toEqual([
      { path: "wire", why: `wire.line 161 characters, cap ${WIRE_MAX_CHARS}` },
    ]);
  });

  test("a wire exactly at the cap is kept", () => {
    const words =
      "Nobody in the conference has kept a clean sheet yet, and nobody is close to one ";
    const atCap = `${words.repeat(3).slice(0, WIRE_MAX_CHARS - 1)}.`;
    expect(atCap.length).toBe(WIRE_MAX_CHARS);
    const { journal: out, report } = validateJournal(
      journal({ wire: { line: atCap } }),
      season,
      "test",
    );
    expect(out.wire?.line).toBe(atCap);
    expect(report.claims.some((c) => c.checker === "wire_length")).toBe(false);
    expect(restatementDrops(report.claims)).toEqual([]);
  });

  test("a journal with no wire at all validates exactly as it did", () => {
    // The back-compatibility promise, held rather than asserted: every journal
    // on disk the day this landed had no wire, and none of them may change.
    const j = journal({ headline: "A headline with no numbers in it at all." });
    const result = validateJournal(j, season, "test");
    expect(result.journal.wire).toBeUndefined();
    expect(result.report.claims.some((c) => c.path === "wire")).toBe(false);
    expect(result.report.review.some((r) => r.path === "wire")).toBe(false);
  });
});

describeD2("a line that is another line with the words moved", () => {
  // The CACC dek and featured line of 2026-09-04, which the site gate flagged
  // at 0.90 and this validator had never looked at. The rule is the site's
  // own (src/lib/prose.ts) so the two cannot disagree about a sentence.
  const dek =
    "Georgian Court have won once and drawn twice, scoring seven and conceding four, and their " +
    "first win came at home to Staten Island after draws on the road at Bentley and Saint " +
    "Michael's. Bridgeport's record is the same shape, a win and two draws. Every other " +
    "programme in the CACC has already been beaten.";
  const featuredLine =
    "Georgian Court's first win, and their first match at home, after draws at Bentley and at Saint Michael's.";
  // A fixture that exists, so the featured card survives its own ref check.
  const fixture = season.fixtures.fixtures[0];
  const ref = fixture ? `${fixture.date} ${fixture.home} v ${fixture.away}` : "";

  test("the lower line of the pair is dropped and the drop is a claim", () => {
    const j = journal({
      dek,
      featured: { last_match: { fixture_ref: ref, line: featuredLine } },
    });
    const { journal: out, report } = validateJournal(j, season, "test");
    expect(out.dek).toBe(dek);
    expect(out.featured?.last_match?.fixture_ref).toBe(ref);
    expect(out.featured?.last_match?.line).toBeUndefined();
    const claim = report.claims.find((c) => c.checker === "words_moved");
    expect(claim).toMatchObject({
      path: "featured.last_match.line",
      label: "restatement",
      verdict: "contradicted",
      dropped: true,
      mismatches: ["featured.last_match.line restates dek (0.90)"],
    });
    expect(report.totals.dropped).toBe(1);
  });

  test("the headline is never dropped; a dek restating it goes instead", () => {
    const j = journal({
      headline: "Harding have scored more goals than any other side in the conference.",
      dek: "More goals than any other side in the conference: Harding have scored them.",
    });
    const { journal: out, report } = validateJournal(j, season, "test");
    expect(out.headline).toBe(j.headline);
    expect(out.dek).toBeUndefined();
    expect(report.claims.find((c) => c.checker === "words_moved")?.path).toBe("dek");
    expect(report.review.some((r) => r.path === "dek")).toBe(false);
  });

  test("a finding restating the dek is removed and the others keep their places", () => {
    const j = journal({
      dek,
      findings: [
        { label: "context", text: "Something else entirely about the goalkeepers.", basis: {} },
        { label: "context", text: featuredLine, basis: {} },
        { label: "context", text: "A third thing about the fixture list.", basis: {} },
      ],
    });
    const { journal: out, report } = validateJournal(j, season, "test");
    expect(out.findings.map((f) => f.text)).toEqual([
      "Something else entirely about the goalkeepers.",
      "A third thing about the fixture list.",
    ]);
    expect(report.claims.find((c) => c.checker === "words_moved")?.path).toBe("findings[1].text");
  });

  test("elaboration is not repetition, and a journal saying each thing once is untouched", () => {
    const j = journal({
      dek,
      featured: {
        last_match: {
          fixture_ref: ref,
          line: "Staten Island had not conceded before the second half at Georgian Court.",
        },
      },
    });
    const { journal: out, report } = validateJournal(j, season, "test");
    expect(out.featured?.last_match?.line).toBeDefined();
    expect(report.claims.some((c) => c.checker === "words_moved")).toBe(false);
  });
});

describeD2("a neutral-site match has no hosts", () => {
  // The GAC journal of 2026-12-06: the national final at CPKC Stadium, and a
  // featured line that gave it hosts.
  const base = season.fixtures.fixtures[0];
  const ref = base ? `${base.date} ${base.home} v ${base.away}` : "";
  const line =
    "The defeat snapped an unbeaten run; the hosts had not dropped a home decision since August.";
  const onNeutral = (neutral: boolean) =>
    ({
      ...season,
      fixtures: {
        ...season.fixtures,
        fixtures: season.fixtures.fixtures.map((f, i) => (i === 0 ? { ...f, neutral } : f)),
      },
    }) as typeof season;

  test("a featured line giving a neutral-site match a host is dropped, and says why", () => {
    const j = journal({ featured: { last_match: { fixture_ref: ref, line } } });
    const { journal: out, report } = validateJournal(j, onNeutral(true), "test");
    expect(out.featured?.last_match?.fixture_ref).toBe(ref);
    expect(out.featured?.last_match?.line).toBeUndefined();
    expect(report.claims.find((c) => c.checker === "neutral_site")).toMatchObject({
      path: "featured.last_match.line",
      verdict: "contradicted",
      dropped: true,
    });
  });

  test("the same line under a match with a home side stands", () => {
    const j = journal({ featured: { last_match: { fixture_ref: ref, line } } });
    const { journal: out, report } = validateJournal(j, onNeutral(false), "test");
    expect(out.featured?.last_match?.line).toBe(line);
    expect(report.claims.some((c) => c.checker === "neutral_site")).toBe(false);
  });
});

describeD2("a disputed score is never read as a fact", () => {
  // Two conference files printing different final scores for one match
  // (division.ts foldToMatches). The site shows the home programme's figure
  // with a mark and counts it nowhere; the validator has no figure it may
  // vouch for, so a featured line resting on the match is contradicted and
  // dropped, the nearest of the three verdicts to "nobody can say".
  const fixture = season.fixtures.fixtures.find((f) => f.status === "final");
  const ref = fixture ? `${fixture.date} ${fixture.home} v ${fixture.away}` : "";
  const disputed = { ...season, disputed: new Set(fixture ? [matchIdentity(fixture)] : []) };

  test("a featured line on a disputed match is contradicted, and says why", () => {
    const j = journal({ featured: { last_match: { fixture_ref: ref, line: "A line." } } });
    const { journal: out, report } = validateJournal(j, disputed, "test");
    const claim = report.claims.find((c) => c.path === "featured.last_match");
    expect(claim).toMatchObject({ checker: "fixture_ref", verdict: "contradicted", dropped: true });
    expect(claim?.mismatches[0]).toContain("sources disagree on the score");
    expect(out.featured?.last_match).toBeUndefined();
  });

  test("and the same ref on the undisputed season verifies", () => {
    const j = journal({ featured: { last_match: { fixture_ref: ref, line: "A line." } } });
    const { report } = validateJournal(j, season, "test");
    const claim = report.claims.find((c) => c.path === "featured.last_match");
    expect(claim?.verdict).toBe("verified");
  });
});

describeD2("a finding is about the football, not the collection", () => {
  // The two findings the GAC journal of 2026-09-06 opened with, verbatim.
  // Both verified — their figures were true — and both are the masthead's
  // coverage disclosure said again at finding altitude (UI review, 2026-09-06).
  const noScoreGap =
    "There is no score gap: every match marked final carries a score, and no match is past its date without a result.";
  const boxScores =
    "Every match with a published score also has a box score behind it. The collector reached the detail of each.";
  // And three that stand: the football, and a NAMED silence, which the prompt
  // asks for whenever the brief reports one.
  const football = [
    "Harding have lost all three of their matches, every one of them at home, scoring once and conceding five. Reik Barrack is their only scorer.",
    "Northeastern State's win over Oklahoma Christian was their first of the season, and their four goals have come from three different players.",
    "Harding's match at Southern Nazarene on Sep 2 is marked final with no score, the conference's one score gap.",
    "Two matches are past their date with no result, both of them Arkansas Tech's.",
  ];

  test("the tell reads the opening sentence and names the phrase", () => {
    expect(coverageSubject(noScoreGap)).toBe('"no score gap"');
    expect(coverageSubject(boxScores)).toBe('"box score behind"');
    expect(coverageSubject("Seven matches carry no box-score link.")).toBe('"box-score link"');
    expect(coverageSubject("Every page the collector reached was complete.")).toBe(
      '"the collector"',
    );
    for (const text of football) expect(coverageSubject(text)).toBeNull();
    // A coverage sentence AFTER a football one is not the finding's subject.
    expect(coverageSubject(`${football[0]} ${boxScores}`)).toBeNull();
  });

  // The football lines above are the men's GAC journal, and the coverage
  // lines are true of the men's collect only: under the women's division
  // the "no score gap" figure is false, so a numbers check drops it before
  // the coverage rule is ever reached.
  test.skipIf(!readsD2("men"))(
    "a coverage finding is dropped as a claim the CLI can ask about, and the football stands",
    () => {
      const j = journal({
        findings: [
          {
            label: "observed",
            text: noScoreGap,
            basis: { source: "fixtures", finals_without_score: 0, past_date_no_result: 0 },
          },
          { label: "observed", text: boxScores, basis: { source: "matches", box_score_gaps: 0 } },
          ...football.map((text) => ({ label: "context" as const, text, basis: {} })),
        ],
      });
      const { journal: out, report } = validateJournal(j, season, "test");
      expect(out.findings.map((f) => f.text)).toEqual(football);
      const dropped = report.claims.filter((c) => c.checker === "coverage_subject");
      expect(dropped.map((c) => c.path)).toEqual(["findings[0]", "findings[1]"]);
      expect(dropped.every((c) => c.dropped && c.verdict === "contradicted")).toBe(true);
      expect(dropped[0]?.mismatches[0]).toContain("belongs in the coverage disclosure");
      // The writer is asked once more, as for a restatement.
      expect(restatementDrops(report.claims).map((d) => d.path)).toEqual([
        "findings[0]",
        "findings[1]",
      ]);
    },
  );

  test("the live GAC journal leaves the validator with no coverage finding", () => {
    // Read-only: the file on disk is never regenerated or written by a test.
    // Whatever the cadence wrote today, nothing about the collection survives
    // to the page, and a finding that verified on its figures is no exception.
    const raw = JSON.parse(
      readFileSync(join(import.meta.dir, "../../journal/journal-2026-men-gac.json"), "utf8"),
    ) as JournalFile;
    const { journal: out } = validateJournal(raw, season, "gac");
    expect(out.findings.filter((f) => coverageSubject(f.text) !== null)).toEqual([]);
  });
});
