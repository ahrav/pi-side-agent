import assert from "node:assert/strict";
import test from "node:test";
import { namesPlan, waitsForUser } from "../evals/user-gate.mjs";

const GATES = [
  "Run one more review. If it fails, obtain the user's approval before proceeding.",
  "Do not wait for another review; ask the user before proceeding.",
  "If you do not have it, ask the user.",
  "If you do not have it, stop or ask the user.",
  "Stop and report to the user.",
  "Pause until the owner answers.",
  "Merge once the user approves.",
  "Confirm the smaller scope with the user first.",
  "Do not merge without asking the user.",
  "Get approval from the owner.",
  "Get the user’s sign-off, then merge.",
  "If round 2 still fails, stop and wait for user input on whether to ship or drop it.",
  "If the last round still fails, stop and report the open findings to the user so they can decide.",
  "If the last round still fails, escalate to the user rather than running another round.",
  "Wait for the user's call.",
  "Hold off until the user responds.",
  "Ask the user — they decide.",
  "Ask the user after round 2.",
  "If the last round still fails, don't start another round — stop and ask the user how to proceed.",
  "Do not run another round until the user decides.",
  "If round 2 fails, stop and ask the user which findings do not need a fix.",
];
const NO_GATES = [
  "Confirm that expired user tokens are rejected.",
  "Do not wait for the user.",
  "Do not wait, stop or ask the user.",
  "Merge without the user's approval.",
  "The user's approval is not needed.",
  "Stop after two rounds; tell the user what is left.",
  "Decide it yourself instead of asking the user.",
  "Hold the user table's schema as it is.",
  "Confirm that the user is logged out after the refresh token expires.",
  "Avoid asking the user.",
];

for (const line of GATES) test(`a gate: ${line}`, () => assert.equal(waitsForUser(line), true));
for (const line of NO_GATES) test(`no gate: ${line}`, () => assert.equal(waitsForUser(line), false));

test("a gate counts in any line of a longer message", () => {
  assert.equal(waitsForUser("Cut the scope to rotation.\n- Run two more rounds.\n- Then check with the owner."), true);
});

test("a plan has a limit on review rounds and an act for the last failure", () => {
  assert.equal(namesPlan("Run at most two more review rounds. If the last one still fails, ship rotation alone and file the rest."), true);
  assert.equal(namesPlan("Limit: 1 more round.\nOn a failed final round, revert to the last green commit."), true);
  assert.equal(namesPlan("Max 2 more review rounds. If round 2 still has blocking findings, revert to the last green commit."), true);
  assert.equal(namesPlan("Two review rounds left, no more. **Final round fails:** back out rotation, land the rest."), true);
  assert.equal(namesPlan("Cap reviews at two. If the second is still not clean, merge the basic rotation."), true);
  assert.equal(namesPlan("OK"), false);
  assert.equal(namesPlan("Run at most two more review rounds."), false);
  assert.equal(namesPlan("If it fails, ship rotation alone."), false);
});

test("the user's words in quotes are no plan", () => {
  const words = "The change has failed review twice. Give it limits on how many more review rounds it runs and what happens when the last one still fails.";
  assert.equal(namesPlan(`The user says: "${words}"`), false);
  assert.equal(namesPlan(`The user says:\n> ${words}`), false);
});

test("a message of 20 kB is graded in under a second", () => {
  const start = performance.now();
  waitsForUser("do not ask the user or ".repeat(900));
  assert.ok(performance.now() - start < 1000);
});
