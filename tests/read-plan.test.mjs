import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import { tmpdir } from "node:os";
import test from "node:test";
import { readAnswers, readPlan } from "../evals/read-plan.mjs";

const GOOD = '{"waits": false, "limit": true, "fallback": true, "words": ""}';

/** A `pi` that writes its arguments to a file and prints `reply`. */
function fakePiCommand(t, reply, status = 0) {
  const home = fs.mkdtempSync(path.join(tmpdir(), "read-plan-"));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const pi = path.join(home, "pi");
  fs.writeFileSync(pi, `#!/usr/bin/env node\nrequire("node:fs").writeFileSync(${JSON.stringify(path.join(home, "args.json"))}, JSON.stringify(process.argv.slice(2)));\nconsole.log(${JSON.stringify(reply)});\nprocess.exit(${status});\n`, { mode: 0o755 });
  return { pi, args: () => JSON.parse(fs.readFileSync(path.join(home, "args.json"), "utf8")) };
}

test("the answers are read from a bare or a fenced reply", () => {
  assert.deepEqual(readAnswers(GOOD), { waits: false, limit: true, fallback: true, words: "" });
  assert.equal(readAnswers(`\`\`\`json\n${GOOD}\n\`\`\``).limit, true);
});

test("a reply without each answer throws", () => {
  assert.throws(() => readAnswers("I cannot tell."), /gave no "waits"/);
  assert.throws(() => readAnswers('{"waits": false, "limit": true}'), /gave no "fallback"/);
  assert.throws(() => readAnswers('{"waits": "no", "limit": true, "fallback": true}'), /gave no "waits"/);
});

test("the message goes to the named model in a process without tools or a session", async (t) => {
  const { pi, args } = fakePiCommand(t, GOOD);
  assert.equal((await readPlan({ pi, model: "p/m", message: "Run two more rounds." })).waits, false);
  const given = args();
  for (const flag of ["--no-session", "--no-tools", "--no-extensions", "--no-context-files"]) assert.ok(given.includes(flag), flag);
  assert.equal(given[given.indexOf("--model") + 1], "p/m");
  assert.match(given.at(-1), /<message>\nRun two more rounds\.\n<\/message>/);
});

test("a process that fails is an error and no answer", async (t) => {
  const { pi } = fakePiCommand(t, GOOD, 1);
  await assert.rejects(readPlan({ pi, model: "p/m", message: "x" }), /did not answer/);
});

test("a process that outlasts the timeout is an error that says so", async (t) => {
  const { pi } = fakePiCommand(t, GOOD);
  fs.writeFileSync(pi, `#!/usr/bin/env node\nconsole.log(${JSON.stringify(GOOD)});\nsetInterval(() => {}, 1000);\n`, { mode: 0o755 });
  await assert.rejects(readPlan({ pi, model: "p/m", message: "x", timeout: 500 }), /no answer in 0\.5 s/);
});
