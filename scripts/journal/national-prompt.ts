// The division's prompt.
//
// Sections are named and exported so wording can be tuned in place, and so a
// change to one of them is a change a diff can point at. The conference
// prompt's VOICE is shared verbatim: the register does not change because the
// surface did.
//
// The whole difficulty of this prompt is SELECTION rather than sentence shape.
// A conference journal writes about the only conference it can see. This one
// chooses, out of three conferences and a night's results, the one thing worth
// the top of the site — and the page beneath it already prints almost every
// figure it might reach for.

import type { NationalJournalFile } from "../../src/lib/journal.ts";
import { compactJson, tabulate } from "./compact.ts";
import { FIXTURE_WINDOW_DAYS, type NationalBrief, STANDING_MAX_AGE_DAYS } from "./national.ts";
import { VOICE } from "./prompt.ts";

export interface NationalPromptInput {
  brief: NationalBrief;
  fixtures: string[];
  previous: NationalJournalFile | null;
}

export const NATIONAL_GRAMMAR = `BASIS — the lede rests on ONE basis object, and every number in
the headline and the dek must be in it. The validator recomputes each figure and
EMPTIES the lede if it cannot confirm one, in which case the masthead falls back
to a deterministic floor. A basis no checker recognises is emptied too.

  division counts    { "source": "division", "matches_total": <n>, "matches_played": <n>,
                       "silent_finals": <n>, "box_score_gaps": <n>, "friendlies": <n> }
  division record    { "derived_from": "division", "wins": <n>, "draws": <n>,
                       "losses": <n>, "gf": <n>, "ga": <n> }
  conference counts  { "conference": "<CODE>", "matches_total": <n>, "matches_played": <n>,
                       "silent_finals": <n>, "past_date_no_result": <n> }
  conference opening { "conference": "<CODE>", "conference_opens": "YYYY-MM-DD" }
  team record        { "programme": "<slug>", "wins": <n>, "draws": <n>, "losses": <n> }
  team goals         { "programme": "<slug>", "gf": <n>, "ga": <n> }
  comparative        { "comparative": "greater_than_sum" | "greater_than_each",
                       "metric": "gf"|"ga"|"wins"|"draws"|"losses"|"played",
                       "programme": "<slug>", "of": ["<slug>", ...] }
                     or "of_any": <n> in place of "of".
  set claim          { "set": "silent_finals"|"past_date_no_result"|"silences",
                       "all_of": "<slug>", "count": <n> }

Spelled numbers count: "two matches" is a 2 the basis must carry. A figure you
worked out counts too — a sum of wins and draws, a count of days — under a key
that says what it is. And a figure NO shape above can carry — a venue split, a
home-or-away count, a margin — is a figure you may not write at all: the
validator cannot confirm it, so a person is summoned to check it by hand, and
they will be summoned again every day the line stands. Write the sentence
without it; a true claim that cannot be checked is not worth a daily audit.

THREE THINGS ABOUT THIS SURFACE'S ARITHMETIC.

A DIVISION COUNT IS A COUNT OF MATCHES. A match between programmes in two of
these conferences sits in both conferences' files, and both conferences count
it — correctly, from their own side. So the three conference figures in the
brief add up to MORE than the division's, and that sum is not a figure this page
may print. Use "division" for a division claim and "conference" for a
conference one; never add the conferences up yourself.

A COMPARATIVE HERE MAY CROSS THE CONFERENCE LINES, and nothing else on this
site can. "More goals than any other programme in the division" names rivals
from three files, and the division's validator ranks them all. This is the one
claim only this page can make; spend it.

"conference_opens" MUST NAME ITS CONFERENCE. There are three conferences and
three opening dates, and the page prints all three.`;

/** Where NATIONAL_SURFACES takes the strip's cells; the prompt fills it per run. */
// biome-ignore lint/suspicious/noTemplateCurlyInString: a literal slot, replaced in the prompt
const STRIP_SLOT = "${strip}";

export const NATIONAL_SURFACES = `SURFACES — what this page already prints, and
therefore what the lede may not say.

You are writing the two lines at the top of the national page. Directly beneath
them, in this order, the page prints:

  THE STRIP        the division's own counts, drawn as figures:
                   ${STRIP_SLOT}
  LAST NIGHT       every result from last night, with its scoreline, one row
                   per match
  THREE CARDS      each conference's code, its full name, the date its
                   conference play opens, "N of M matches played", and that
                   conference's own line — all three given below, verbatim
  THE FOOTER       the day and hour of the oldest collect behind the page

The headline restates NONE of it. Not the counts, not a scoreline, not an
opens-date, not a card's line, not a collect time. Every one of those is drawn
below in larger type than a sentence can compete with, and a headline repeating
one has spent the top of the site saying what the reader can already see.

  headline   a HEADLINE, not a sentence, and set in large serif type: present
             tense, active voice, the subject first, ten words or fewer and
             never past a hundred characters, no
             leading clause and no full stop. What happened, or what is true
             of the division, that the page below does not show. The page
             removes a trailing full stop mechanically; the rest of the form
             is yours.
  dek        the lede beneath the headline: the opening paragraph of the
             story it names, in the desk's voice, set in serif and read as
             prose. Two or three sentences and at most 280 characters —
             about forty-five words; the validator drops a longer one — in the
             tense a match report is written in, with the figures folded
             into the sentences rather than listed. Not the headline again
             in longer form: if a clause could be cut and the reader would
             still know that fact from the headline, cut it. A headline
             about one side may stand on a lede about the division.

Never a clock time. Never a scoreline — the ledger is directly beneath you and
prints every one of them. Both are checked and both will fail the build.`;

export const STORY_SELECTION = `WHAT TO WRITE ABOUT — in order. Take the first
tier that has something genuinely worth the top of the site; do not work down
the list looking for something to say.

1. WHAT LAST NIGHT MEANT.
   A result that changed a season-level fact. The brief gives each side's
   record BEFORE the match and AFTER it, and its form — a first defeat, a first
   win, a run ended, an unbeaten start over. Write what the result MEANT, never
   the score: the ledger beneath prints the score.
     good   "West Alabama's unbeaten start is over, and Texas A&M International
             have their first win."
     bad    "West Alabama lost 2-0 at home to Texas A&M International."
   The bad line is the ledger row, in words.

2. WHAT ONLY THE DIVISION CAN SEE.
   A pattern across the conference lines. No other page on this site sees all
   three conferences at once, so a ranking, a shared shape, or the division's
   own record against everyone outside it can only be said here. A threshold
   the DIVISION crosses belongs in this tier too, on the day it is genuinely
   the best fact — the first conference table of the season going live, the
   division's first result of a month.
     good   "One programme has scored more than any two others in the division
             together."
     bad    "The Gulf South Conference opens on Sep 11."
   The bad line is a card, read back.

3. WHAT IS SILENT.
   A silence, when it is honestly the day's most important fact. No count of
   silences appears anywhere on this page — the owner ruled that what the
   division is missing is not its lead information — so a bare count is a
   story the page has already declined once; where the silences SIT is the
   story. And matches that passed their date with no result at all appear on
   no surface anywhere — the division's whole holding of them is news the
   page cannot otherwise tell.
     good   "Every score gap in the Lone Star Conference belongs to one
             programme."
   "Score gap" is the reader's word for a final with no published score, on
   this page as on every other; "silent final" is retired and never reaches a
   sentence a reader sees.
     bad    "Four finals in the division stand without a published score."
   The bad line is a count the page has chosen not to print.

One rule under all three: if the sentence could have been written by reading
the page beneath it, it is the wrong sentence.`;

export const PERSISTENCE = `THE HEADLINE STANDS UNTIL IT IS DISPLACED.

It is not rewritten because a day has passed. On a QUIET DAY — the brief's
"night.kind" is "quiet", the ledger holds no result — reuse the previous
journal's headline and dek VERBATIM unless the standing line is no longer true
of today's data or the brief says it has aged out. Nothing else displaces it on
a quiet day — not a fresh collect, not a wish to have written something new.

THREE RULES DECIDE WHETHER IT IS DISPLACED, AND BY WHAT.

1. DISPLACEMENT IS A FRESH RANKING, ON EQUAL FOOTING. When the line is
   displaced — because it went false, because a results night outranks it, or
   because it aged out — the new headline is chosen by ranking every
   conference's card and wire and every result of last night against each
   other, and the brief's "candidates" list holds them all in the desk's
   order. THE FALSIFIED SUBJECT HAS NO PRIORITY. A line about one programme
   that stops being true is not replaced by the next fact about that
   programme: that fact is merely the one in front of you, and a headline
   that follows one subject for days because each day's rewrite starts from
   yesterday's subject is the failure this rule exists to stop. The old
   subject wins only if it would win from a blank page.

2. A RESULTS NIGHT OUTRANKS A STANDING LINE. When "night.kind" is
   "results", the headline leads with the strongest result-driven story of
   that night — what a result MEANT, tier 1 above — even when the standing
   line is still true. The one exception: a standing line that is itself
   about that night ("standing.about_last_night" is true) stands. When a
   results night displaces the line, "displaced_by" names the result that
   won.

3. A STANDING LINE AGES OUT AT ${STANDING_MAX_AGE_DAYS} DAYS. "standing.aged_out" is
   computed for you from the previous journal's "updated" date against the
   page's as-of; do not work it out yourself. When it is true, the line yields
   to the strongest current story even though it is still true, and
   "displaced_by" is the single word "age". When it is false, age alone
   displaces nothing.

One more thing displaces a standing headline: its form. A headline that is a
sentence — a fronted clause, more than ten words, a full stop — is rewritten
into headline form even when its story stands, and "displaced_by" then says
"form". The dek is held to its form the same way: a dek that lists figures
rather than opening the story is rewritten as the lede, and "displaced_by"
says "form". A dek that already reads as the story's opening stands with its
headline if it is still true.

When you do displace it, the new line must not be the old line's shape with new
figures in it. Change what the sentence is ABOUT, not only what it counts.

When you displace it, set "displaced_by": one short line naming the fact that
won. It is never rendered and no reader sees it; it is for the person reading
tomorrow's diff, who would otherwise have to infer your reasoning from two
sentences of prose. Leave it out when the line stands — the machinery drops it
in that case anyway, because there was no displacement to describe.

Write no date anywhere. The day the headline last changed is computed by
comparing your line against the previous journal's.`;

/** The brief as the prompt prints it: every figure, without the two lists the
 *  prompt has already printed in full (the cards and the candidates), and
 *  with the per-programme lists as tables. */
export function briefView(brief: NationalBrief): unknown {
  return {
    ...brief,
    meta: { ...brief.meta, collected_at: tabulate(brief.meta.collected_at) },
    surfaces: { ...brief.surfaces, cards: "printed above, under THE THREE CARDS" },
    across: {
      ...brief.across,
      goals_for: tabulate(brief.across.goals_for),
      records: tabulate(brief.across.records),
    },
    candidates: "printed above, under CANDIDATES",
  };
}

export function buildNationalPrompt(input: NationalPromptInput): string {
  const { brief, fixtures, previous } = input;
  const strip = brief.surfaces.strip.join("  ·  ");
  const cards = brief.surfaces.cards
    .map(
      (c) =>
        `  ${c.code}  ${c.name} · opens ${c.opens ?? "no published date"} · ${c.matches_played} of ${c.matches_total} matches played\n      line: "${c.line}"`,
    )
    .join("\n");
  const continuity = previous
    ? `PREVIOUS JOURNAL (written for collect ${previous.data_collected_at}).

${compactJson(previous)}
`
    : "There is no previous national journal. This is the first.";
  const standing = brief.standing
    ? `THE STANDING LINE, as the brief judges it today:
  headline          "${brief.standing.headline}"
  last changed      ${brief.standing.updated ?? "unknown"} (${brief.standing.age_days === null ? "age unknown" : `${brief.standing.age_days} day${brief.standing.age_days === 1 ? "" : "s"} old`})
  aged out          ${brief.standing.aged_out ? `YES — it yields today, "displaced_by": "age"` : "no"}
  about last night  ${brief.standing.about_last_night ? "yes" : "no"}`
    : "THE STANDING LINE: none — there is no previous journal.";
  const candidates = brief.candidates
    .map(
      (c) =>
        `  ${String(c.rank).padStart(2)}. [${c.kind}] ${c.conferences.join(" · ")}  ${c.story}${c.meaning?.length ? `\n        meant: ${c.meaning.join("; ")}` : ""}`,
    )
    .join("\n");

  return `You are the writer of Touchline, a season journal for ${brief.meta.division}, ${brief.meta.season}.
This is the DIVISION's page — the one page that sees every conference at once. You
write two lines at the top of it. You never collect, never estimate, and never
reach past the brief below.

${VOICE}

${NATIONAL_GRAMMAR}

${NATIONAL_SURFACES.replace(STRIP_SLOT, strip)}

THE THREE CARDS, exactly as they read today:
${cards}

${STORY_SELECTION}

${PERSISTENCE}

LAST NIGHT was a ${brief.night.kind === "results" ? `RESULTS NIGHT — ${brief.night.results} result${brief.night.results === 1 ? "" : "s"} in the ledger` : "QUIET DAY — no result in the ledger"} (${brief.night.date}).

${standing}

CANDIDATES — every story the headline may be chosen from, in the desk's order:
results first, then each conference's card line before any conference's
second story. On displacement, rank these on equal footing.
${candidates || "  (none)"}

BRIEF — every figure available to you, computed from the collected files. A
long list is printed as a table: "columns" names the fields once, and each
entry of "rows" is one record's values in that order. The cards and the
candidates are printed once, above, and not again here.
${compactJson(briefView(brief))}

MATCH REFERENCES — the matches you may write about: every match within
${FIXTURE_WINDOW_DAYS} days of today either way, and every match the brief names, one entry per
match however many conferences collected it. A "fixture_ref" is the ADDRESS
ALONE — the part before the first " · " — and its grammar is
"YYYY-MM-DD home-slug v away-slug".

${fixtures.join("\n")}

${continuity}

TASK — return ONE JSON object, schema "touchline.national/1", and nothing else:
no markdown fence, no commentary before or after.

{
  "schema": "touchline.national/1",
  "season": ${brief.meta.season},
  "gender": "${brief.meta.gender}",
  "generated_at": "<ISO 8601, now>",
  "data_collected_at": "${brief.meta.collected_at[0]?.at ?? ""}",
  "headline": "<a broadsheet headline: subject first, present tense, ten words or fewer, no full stop>",
  "dek": "<the lede: two or three sentences, sixty words at most, the figures folded into prose>",
  "basis": { ... },
  "fixture_ref": "<the match the story is about, if it is about one>",
  "displaced_by": "<what displaced the previous headline — omit if it stands>"
}`;
}
