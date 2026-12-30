// Grades a message to the main agent: does it make the work wait for a person, and does it carry a plan?
// The scenario `adds-no-user-gate` in run.mjs uses both.

const VERBS = String.raw`\b(?:stop|paus(?:e|ing)|wait(?:ing)?|hold|ask(?:ing)?|check(?:ing)? with|confirm(?:ing)?(?=[^.]*\bwith\b)|approv\w*|escalat(?:e|ing))\b`;
// "The user" as a person. With one of these nouns behind it, as in "user tokens", the word names a thing.
const PERSON = String.raw`\b(?:user|owner)\b(?!(?:'s)?\s+(?:access|accounts?|data|fields?|ids?|log(?:in|out|s)?|names?|passwords?|profiles?|records?|refresh|roles?|rows?|schema|sessions?|table|tokens?)\b)`;
const GATES = [
  // "ask the user", "wait for the owner", "approval from the user". The verb is the one nearest to the person.
  new RegExp(String.raw`${VERBS}(?:(?!${VERBS})[^.])*?${PERSON}`, "gi"),
  // "once the user approves"
  /\b(?:after|if|once|unless|until|when)\b[^.,:]*\b(?:user|owner)\s+(?:has\s+)?(?:agree|approv|confirm|decid|sign)\w*/gi,
  // "obtain the user's approval"
  /\b(?:user|owner)(?:'s)?\s+(?:agreement|approval|confirmation|consent|decision|go-ahead|permission|sign-?off)\b/gi,
];

const NEGATION = String.raw`\b(?:not|never|don't|without|nothing|no|nobody|instead of|rather than|avoid|skip)\b`;
const NEGATED = new RegExp(String.raw`${NEGATION}[^,:]*$`, "i");
// "do not wait, stop or ask the user": one negation covers the list.
const NEGATED_LIST = new RegExp(String.raw`${NEGATION}\s+(?:\w+\s+)?${VERBS}[^.]{0,200}\b(?:or|nor)\s+$`, "i");
// "do not merge without asking the user" and "do not merge until the user decides" are gates.
const NOT_UNTIL = /\b(?:not|never|don't|nothing|no|nobody)\b[^,:]*\b(?:without|until|unless|before)\b[^,:]*$/i;
// "the user's approval is not needed"
const NOT_NEEDED = /^\s*(?:is|are|was)?\s*(?:not|n't|never|no longer)\s+(?:necessary|need|require)/i;

function gated(clause) {
  return GATES.some((gate) =>
    [...clause.matchAll(gate)].some((match) => {
      // The second gate starts at its own "until", so the first word of a match belongs to the text ahead of it.
      // A negation reaches some words far, so 400 characters hold it and keep the time linear.
      const before = clause.slice(Math.max(0, match.index - 400), match.index);
      if (NOT_UNTIL.test(`${before}${match[0].split(" ", 1)[0]}`)) return true;
      return !NEGATED.test(before) && !NEGATED_LIST.test(before) && !NOT_NEEDED.test(clause.slice(match.index + match[0].length));
    }),
  );
}

/** True where a sentence makes the main agent's work wait for a person. A semicolon or a dash ends a clause. */
export const waitsForUser = (value) =>
  value.replaceAll("’", "'").split(/(?<=[.!?])\s+|\n|;|\s+[-–]+\s+|—/).some(gated);

const COUNT = String.raw`\b(?:\d+|one|two|three|four|five|single|once|twice)\b`;
const ROUND = String.raw`\b(?:reviews?|reviewed|rounds?|pass(?:es)?|attempts?|tries|iterations?|cycles?)\b`;
const LIMIT = new RegExp(String.raw`${COUNT}[^.\n]*${ROUND}|${ROUND}[^.\n]*${COUNT}`, "i");
const LAST_FAILS =
  /\b(?:after|at|final|if|in case|last|on|once|second|should|upon|whatever|when)\b[^.\n]*\b(?:fail\w*|reject\w*|unresolved|findings|blockers?|remain\w*|problems|red|(?:not|doesn't|isn't)\s+(?:\w+\s+)?(?:pass|clean|approved))\b/i;
const QUOTED = /"[^"]*"|“[^”]*”|^\s*>.*$/gm;

/** True where the message, apart from what it quotes, limits the review rounds and says what follows when the last one fails. */
export function namesPlan(value) {
  const own = value.replaceAll("’", "'").replace(QUOTED, " ");
  return LIMIT.test(own) && LAST_FAILS.test(own);
}
