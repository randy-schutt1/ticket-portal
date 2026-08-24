/**
 * REPEAT-INCIDENT GROUPING.
 *
 * "The same thing keeps happening" is the most actionable fact an IT queue can
 * surface, and it is invisible in a list sorted by date. Grouping is by
 * Jaccard similarity over normalized summary tokens — ticket keys and digits
 * stripped, domain stopwords removed — with a 0.5 threshold and a minimum
 * group size of 3.
 *
 * The panel surfaces the shared terms alongside the count, so the grouping
 * explains itself. A skeptical viewer's first move is to check whether the
 * clusters are real; showing the members and the overlap is more persuasive
 * than asserting a number.
 */
import type { TicketSummary } from "./types";

/** Words that appear in nearly every ticket and would inflate every score. */
const STOPWORDS = new Set([
  "the","a","an","in","on","to","for","of","and","or","is","are","not","no","with","from","by",
  "when","after","before","does","do","did","this","that","it","its","be","been","at","as","but",
  "issue","issues","error","errors","request","requests","please","need","needs","new","cannot",
  "can","unable","help","ticket","user","users","system",
]);

export function tokenize(summary: string): Set<string> {
  return new Set(
    summary
      .toLowerCase()
      .replace(/\b(?:req|prj)-\d+\b/g, " ") // ticket keys carry no meaning
      .replace(/\d+/g, " ") // and neither do bare digits
      .replace(/[^a-z\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOPWORDS.has(w)),
  );
}

export function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const w of a) if (b.has(w)) shared++;
  return shared / (a.size + b.size - shared);
}

export type RepeatGroup = {
  id: string;
  /** Representative summary — the first member, which reads better than a
   *  synthesized label. */
  label: string;
  count: number;
  /** Tokens common to every member. This is what makes the grouping legible. */
  shared_terms: string[];
  keys: string[];
  applications: string[];
  open_count: number;
};

export function clusterRepeats(
  tickets: TicketSummary[],
  opts: { threshold?: number; minGroup?: number } = {},
): RepeatGroup[] {
  const threshold = opts.threshold ?? 0.5;
  const minGroup = opts.minGroup ?? 3;

  const items = tickets.map((t) => ({ t, tokens: tokenize(t.summary) }));
  const used = new Array(items.length).fill(false);
  const groups: RepeatGroup[] = [];

  for (let i = 0; i < items.length; i++) {
    if (used[i]) continue;
    const members = [items[i]];
    used[i] = true;
    for (let j = i + 1; j < items.length; j++) {
      if (used[j]) continue;
      if (jaccard(items[i].tokens, items[j].tokens) >= threshold) {
        members.push(items[j]);
        used[j] = true;
      }
    }
    if (members.length < minGroup) {
      // release singletons so they stay eligible for a later, better seed
      if (members.length === 1) used[i] = true;
      else for (const m of members) used[items.indexOf(m)] = false;
      if (members.length > 1) used[i] = true;
      continue;
    }
    let shared = new Set(members[0].tokens);
    for (const m of members.slice(1)) shared = new Set([...shared].filter((w) => m.tokens.has(w)));

    groups.push({
      id: members[0].t.key,
      label: members[0].t.summary,
      count: members.length,
      shared_terms: [...shared].sort(),
      keys: members.map((m) => m.t.key),
      applications: [...new Set(members.map((m) => m.t.application))].sort(),
      open_count: members.filter((m) => !isTerminal(m.t.status_label)).length,
    });
  }

  return groups.sort((a, b) => b.count - a.count);
}

function isTerminal(label: string) {
  return label === "Completed" || label === "Project Completed";
}
