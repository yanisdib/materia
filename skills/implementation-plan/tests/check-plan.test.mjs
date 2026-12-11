import test, { after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { checkPlan, computeWaves, loadPlan, main, parseFrontmatter } from "../scripts/check-plan.mjs";

// The two filled examples in the template are the fixtures: if the template drifts, these tests fail.
const TEMPLATE = fs.readFileSync(new URL("../references/ticket-template.md", import.meta.url), "utf8");
const example = (heading) => TEMPLATE.split(heading)[1].match(/````markdown\n([\s\S]*?)\n````/)[1];
const PLAN = example("## Filled plan\n");
const T03 = example("## Filled task\n");

const BASE = fs.mkdtempSync(path.join(os.tmpdir(), "check-plan-test-"));
after(() => fs.rmSync(BASE, { recursive: true, force: true }));

function rep(text, from, to) {
  assert.ok(text.includes(from), `fixture drifted: ${JSON.stringify(from)} not found`);
  return text.replace(from, to);
}

// Rewrites one `## name` section (heading line included).
function editSection(text, name, fn) {
  const start = text.indexOf(`\n## ${name}\n`);
  assert.ok(start >= 0, `no section ${name}`);
  const next = text.indexOf("\n## ", start + 4);
  const end = next === -1 ? text.length : next;
  return text.slice(0, start + 1) + fn(text.slice(start + 1, end)) + text.slice(end);
}

const filesTable = (rows) => `| Path | Change | What |\n|---|---|---|\n${rows.map(([p, c, w]) => `| \`${p}\` | ${c} | ${w} |`).join("\n")}\n`;
const withFiles = (text, rows) => editSection(text, "Files", (s) => `## Files\n\n${filesTable(rows)}`.replace(/\n$/, "") + (s.endsWith("\n") ? "\n" : ""));

// T01 and T02 are T03 with other ids, values that match the plan's Tasks table, and files of their own.
const T01 = withFiles(
  [
    ["ticket: T03", "ticket: T01"],
    ["depends_on: [T01]", "depends_on: []"],
    ["title: Password change revokes every session", "title: Session store over Redis"],
    ["size: S", "size: M"],
    ["risk: high", "risk: medium"],
    ["route: implementer/high", "route: implementer/medium"],
    ["branch: feat/004-t03-revoke-on-password-change", "branch: feat/004-t01-session-store"],
    ["# T03 — Password change revokes every session", "# T01 — Session store over Redis"],
  ].reduce((acc, [a, b]) => rep(acc, a, b), T03),
  [
    ["src/auth/session-store.ts", "new", "the SessionStore over Redis"],
    ["src/auth/session-store.test.ts", "new", "one test per criterion"],
  ],
);
const T02 = withFiles(
  [
    ["ticket: T03", "ticket: T02"],
    ["title: Password change revokes every session", "title: Login issues tokens, middleware dual-reads"],
    ["size: S", "size: M"],
    ["branch: feat/004-t03-revoke-on-password-change", "branch: feat/004-t02-login-and-middleware"],
    ["# T03 — Password change revokes every session", "# T02 — Login issues tokens, middleware dual-reads"],
  ].reduce((acc, [a, b]) => rep(acc, a, b), T03),
  [
    ["src/auth/middleware.ts", "changed", "dual-read the token"],
    ["src/http/routes/login.ts", "changed", "issue a session token"],
  ],
);

const NAMES = { T01: "T01-session-store.md", T02: "T02-login-and-middleware.md", T03: "T03-revoke-on-password-change.md" };
const EXISTING = ["CHANGELOG.md", "src/account/password.ts", "src/account/errors.ts", "src/account/password.test.ts", "src/auth/middleware.ts", "src/http/routes/login.ts"];
let counter = 0;

// A plan directory in a fresh temp tree. Each mutator maps the original text of one file to a new text.
function build(mut = {}) {
  const root = path.join(BASE, `case-${counter++}`);
  const dir = path.join(root, "plans", mut.dirName ?? "004-revocable-sessions");
  fs.mkdirSync(dir, { recursive: true });
  if (!mut.noRepoFiles) {
    for (const p of EXISTING) {
      fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true });
      fs.writeFileSync(path.join(root, p), "");
    }
  }
  const id = (s) => s;
  fs.writeFileSync(path.join(dir, "plan.md"), (mut.plan ?? id)(PLAN));
  for (const [key, text] of [["T01", T01], ["T02", T02], ["T03", T03]]) {
    if (mut.omit?.includes(key)) continue;
    fs.writeFileSync(path.join(dir, mut.names?.[key] ?? NAMES[key]), (mut[key] ?? id)(text));
  }
  return { root, dir };
}

const check = (mut) => {
  const { root, dir } = build(mut);
  return checkPlan(dir, { root });
};
const has = (findings, id, level = "ERROR") => findings.some((f) => f.id === id && f.level === level);
const ids = (findings, level = "ERROR") => [...new Set(findings.filter((f) => f.level === level).map((f) => f.id))];

test("the template's filled plan and task, with T01 and T02 derived, pass with no finding at all", () => {
  assert.deepEqual(check(), []);
});

test("the template's filled examples stay under the 200-line cap, with the tracker line to come", () => {
  assert.ok(PLAN.split("\n").length + 1 <= 199);
  assert.ok(T03.split("\n").length + 1 <= 199);
});

test("the template documents every rule the check reports", () => {
  for (let i = 1; i <= 19; i++) assert.ok(TEMPLATE.includes(`| IP${String(i).padStart(2, "0")} |`), `IP${i} is not in the template`);
});

test("parseFrontmatter keeps strings, reads both list forms, quotes and comments", () => {
  const fm = parseFrontmatter('---\nplan: 004   # three digits\ntitle: A # b\npr_title: "feat(x): a # not a comment"\nlabels: [plan, "a, b"]\nsources:\n  - one.md   # why\n  - "two.md"\ndepends_on: []\ntracker:\n---\nbody');
  assert.equal(fm.fields.plan, "004");
  assert.equal(fm.fields.title, "A");
  assert.equal(fm.fields.pr_title, "feat(x): a # not a comment");
  assert.deepEqual(fm.fields.labels, ["plan", "a, b"]);
  assert.deepEqual(fm.fields.sources, ["one.md", "two.md"]);
  assert.deepEqual(fm.fields.depends_on, []);
  assert.equal(fm.fields.tracker, "");
  assert.equal(parseFrontmatter("no frontmatter"), null);
});

test("loadPlan reads plan.md and the T<nn> files, ignores the rest, accepts a file path", () => {
  const { dir } = build();
  fs.writeFileSync(path.join(dir, "notes.md"), "ignored");
  fs.writeFileSync(path.join(dir, "T1-bad.md"), "ignored");
  const plan = loadPlan(path.join(dir, "plan.md"));
  assert.equal(plan.plan.fm.plan, "004");
  assert.deepEqual(plan.tasks.map((t) => t.id), ["T01", "T02", "T03"]);
  assert.ok(plan.tasks[2].lines.length > 100);
});

test("computeWaves: 1 with no dependencies, else 1 + the highest wave of the dependencies", () => {
  const w = computeWaves([
    { id: "T04", deps: ["T02", "T03"] },
    { id: "T01", deps: [] },
    { id: "T02", deps: ["T01"] },
    { id: "T03", deps: ["T01", "T02"] },
  ]);
  assert.deepEqual([...w], [["T01", 1], ["T02", 2], ["T03", 3], ["T04", 4]]);
  assert.equal(computeWaves([{ id: "T01", deps: ["T02"] }, { id: "T02", deps: ["T01"] }]).size >= 0, true, "a cycle does not loop");
});

test("IP01 wants the frontmatter keys", () => {
  assert.ok(has(check({ T03: (s) => rep(s, "branch: feat/004-t03-revoke-on-password-change\n", "") }), "IP01"));
  assert.ok(has(check({ plan: (s) => rep(s, "tracker_kind: github\n", "") }), "IP01"));
  assert.ok(has(check({ plan: (s) => s.replace(/^---[\s\S]*?\n---\n/, "") }), "IP01"));
  assert.ok(has(check({ T02: (s) => rep(s, "sources:\n  - specs/filed/016-password-revocation.md\n  - docs/adr/0007-session-tokens.md\n", "") }), "IP01"));
  assert.ok(!has(check({ T01: (s) => rep(s, "depends_on: []", "depends_on: []") }), "IP01"), "an empty depends_on is a value");
});

test("IP01 reports a missing plan.md", () => {
  const { dir } = build({ plan: () => "" });
  fs.rmSync(path.join(dir, "plan.md"));
  assert.ok(has(checkPlan(dir), "IP01"));
});

test("IP02 checks values, the filed/tracker pairing, the plan number and the file name", () => {
  assert.ok(has(check({ T03: (s) => rep(s, "status: draft", "status: pending") }), "IP02"));
  assert.ok(has(check({ T03: (s) => rep(s, "size: S", "size: XL") }), "IP02"));
  assert.ok(has(check({ T03: (s) => rep(s, "priority: P1", "priority: P9") }), "IP02"));
  assert.ok(has(check({ T03: (s) => rep(s, "risk: high", "risk: severe") }), "IP02"));
  assert.ok(has(check({ T03: (s) => rep(s, "route: implementer/high", "route: robot") }), "IP02"));
  assert.ok(has(check({ plan: (s) => rep(s, "tracker_kind: github", "tracker_kind: jira") }), "IP02"));
  assert.ok(has(check({ plan: (s) => rep(s, "plan: 004", "plan: 4") }), "IP02"));
  assert.ok(has(check({ T03: (s) => rep(s, "status: draft", "status: filed") }), "IP02"), "filed without a tracker");
  assert.ok(has(check({ T03: (s) => rep(s, "status: draft", "status: draft\ntracker: https://x.test/issues/1") }), "IP02"), "tracker on a draft");
  assert.ok(has(check({ T03: (s) => rep(s, "status: draft", "status: filed\ntracker: not-a-url") }), "IP02"));
  assert.ok(has(check({ T03: (s) => rep(s, "plan: 004", "plan: 005") }), "IP02"), "task plan differs from plan.md");
  assert.ok(has(check({ T03: (s) => s, names: { T03: "T04-revoke.md" } }), "IP02"), "file name prefix differs from ticket");
  assert.ok(has(check({ T03: (s) => rep(s, "ticket: T03", "ticket: T01") }), "IP02"), "duplicate ticket id");
  const ok = check({ T03: (s) => rep(s, "status: draft", "status: filed\ntracker: https://github.com/o/r/issues/5") });
  assert.ok(!has(ok, "IP02"));
});

test("IP02 warns when the directory does not start with the plan number, and checks a Files change value", () => {
  assert.ok(has(check({ dirName: "revocable-sessions" }), "IP02", "WARN"));
  assert.ok(has(check({ T03: (s) => rep(s, "| changed | wrap", "| modified | wrap") }), "IP02"));
  assert.ok(has(check({ T03: (s) => rep(s, "| Path | Change | What |", "| Path | Kind | What |") }), "IP02"));
});

test("IP02 checks iteration: a positive integer, and a warning on GitHub", () => {
  const gitlab = (extra) => (s) => rep(rep(s, "tracker_kind: github", "tracker_kind: gitlab"), "labels: [plan, auth]", `labels: [plan, auth]\n${extra}`);
  assert.ok(has(check({ plan: gitlab("iteration: abc") }), "IP02"));
  assert.ok(has(check({ plan: gitlab("iteration: 0") }), "IP02"));
  assert.deepEqual(ids(check({ plan: gitlab("iteration: 42") })), []);
  assert.deepEqual(check({ plan: gitlab("iteration: 42") }).filter((f) => f.id === "IP02"), []);
  const onGithub = check({ plan: (s) => rep(s, "labels: [plan, auth]", "labels: [plan, auth]\niteration: 42") });
  assert.ok(has(onGithub, "IP02", "WARN"));
  assert.deepEqual(ids(onGithub), []);
});

test("IP03 checks the title, the Goal and Outcome line, and the headings once each in order", () => {
  assert.ok(has(check({ T03: (s) => rep(s, "## Decisions", "## Choices") }), "IP03"));
  assert.ok(has(check({ plan: (s) => rep(s, "## Coverage", "## Cover") }), "IP03"));
  assert.ok(has(check({ T03: (s) => rep(s, "## Sources\n\n- `specs", "## Sources\n\n- x\n\n## Sources\n\n- `specs") }), "IP03"), "duplicate");
  assert.ok(has(check({ T03: (s) => rep(s, "# T03 — Password change revokes every session", "Password change") }), "IP03"), "no title");
  assert.ok(has(check({ T03: (s) => rep(s, "# T03 —", "# T02 —") }), "IP03"), "title names another ticket");
  assert.ok(has(check({ T03: (s) => rep(s, "**Goal.** ", "") }), "IP03"));
  assert.ok(has(check({ plan: (s) => rep(s, "**Outcome.** ", "") }), "IP03"));
  const swapped = (s) => rep(rep(rep(s, "## Files", "## X-TMP"), "## Tests", "## Files"), "## X-TMP", "## Tests");
  assert.ok(has(check({ T03: swapped }), "IP03"), "out of order");
  const rrLate = (s) => {
    const rr = s.match(/## Risk and rollback\n[\s\S]*?\n(?=## Definition of Done)/)[0];
    return rep(rep(s, rr, ""), "## Boundaries", `${rr}## Boundaries`);
  };
  assert.ok(has(check({ T03: rrLate }), "IP03"), "Risk and rollback must sit before Definition of Done");
  assert.ok(!has(check({ T03: (s) => rep(s, "# T03 — Password", "# T03 - Password") }), "IP03"), "a plain hyphen is accepted");
  assert.ok(!has(check({ T03: (s) => rep(s, "```sh\ndocker", "```sh\n## Not a heading\ndocker") }), "IP03"), "a ## line inside a fence is not a heading");
});

test("IP04 caps a file at 200 lines, frontmatter included", () => {
  const long = (s) => rep(s, "## Context\n", `## Context\n\n${"- filler\n".repeat(60)}`);
  const f = check({ T03: long });
  assert.ok(has(f, "IP04"));
  assert.ok(f.find((x) => x.id === "IP04").message.includes("lines"));
  assert.ok(!has(check({ T03: (s) => s }), "IP04"));
});

// Pads a ticket with filler lines so the file has exactly n lines as wc -l counts them (a final newline).
function padTo(text, n) {
  const have = text.replace(/\n$/, "").split("\n").length;
  assert.ok(have < n);
  return `${rep(text.replace(/\n$/, ""), "## Context\n", `## Context\n\n${"- filler\n".repeat(n - have - 1)}`)}\n`;
}
const withTracker = (s) => rep(s, "status: draft\n", "status: draft\ntracker:\n");
const lineCount = (text) => text.replace(/\n$/, "").split("\n").length;

test("IP04 counts lines like wc -l: a 199-line file with a final newline is not 200", () => {
  const exact = padTo(withTracker(T03), 199);
  assert.equal(lineCount(exact), 199);
  assert.ok(!has(check({ T03: () => exact }), "IP04"));
  assert.ok(has(check({ T03: () => padTo(withTracker(T03), 200) }), "IP04"));
});

test("IP04 caps a file below 200 lines and reserves the tracker line that filing adds when the key is absent", () => {
  const noKey = padTo(T03, 199);
  assert.ok(!noKey.includes("\ntracker:"));
  const f = check({ T03: () => noKey }).find((x) => x.id === "IP04");
  assert.ok(f && f.level === "ERROR");
  assert.match(f.message, /^199 lines, plus the tracker line filing adds; the cap is fewer than 200 lines, frontmatter included\. Split the task at a seam in its feature map\./);
  assert.ok(!has(check({ T03: () => padTo(T03, 198) }), "IP04"), "198 lines without a tracker key fit");
  assert.ok(!has(check({ T03: () => padTo(withTracker(T03), 199) }), "IP04"), "an empty tracker key counts as-is");
  const filed = (n) => padTo(rep(T03, "status: draft\n", "status: filed\ntracker: https://github.com/o/r/issues/5\n"), n);
  assert.ok(!has(check({ T03: () => filed(199) }), "IP04"), "a filed file counts as-is");
  assert.ok(has(check({ T03: () => filed(200) }), "IP04"));
  const plan = check({ plan: (s) => padTo(s, 199) }).find((x) => x.id === "IP04");
  assert.ok(plan, "the plan reserves the line too");
  assert.match(plan.message, /Split the plan into two plans, the second depending on the first\./);
});

test("IP05 catches placeholders outside code, and exempts code and Open questions", () => {
  assert.ok(has(check({ T03: (s) => rep(s, "## Context\n", "## Context\n\nTODO write this.\n") }), "IP05"));
  assert.ok(has(check({ T03: (s) => rep(s, "## Context\n", "## Context\n\nNeeds <version> here.\n") }), "IP05"));
  assert.ok(has(check({ T03: (s) => rep(s, "## Context\n", "## Context\n\nIt is ???.\n") }), "IP05"));
  assert.ok(has(check({ plan: (s) => rep(s, "## Context\n", "## Context\n\nNEEDS CLARIFICATION on this.\n") }), "IP05"));
  assert.ok(has(check({ plan: (s) => rep(s, "## Sources\n", "## Sources\n\nTBD\n") }), "IP05"));
  assert.ok(!has(check({ T03: (s) => rep(s, "## Context\n", "## Context\n\nUse `<version>` and `TODO`.\n") }), "IP05"));
  const markup = "Line one<br>two<br/>three<br />four, <sub>a</sub> <kbd>Esc</kbd> <details><summary>x</summary></details> <b>b</b> <i>i</i> <em>e</em> <sup>2</sup>; returns Promise<void> or Map<string, List<String>>.";
  assert.ok(!has(check({ T03: (s) => rep(s, "## Context\n", `## Context\n\n${markup}\n`) }), "IP05"), "HTML tags and generics are not placeholders");
  assert.ok(has(check({ T03: (s) => rep(s, "## Context\n", "## Context\n\nA <div> and a <name> here.\n") }), "IP05"), "other tags still are");
  assert.ok(has(check({ T03: (s) => rep(s, "## Context\n", "## Context\n\nReturns a <type> value.\n") }), "IP05"), "a bracket after a space is a placeholder");
  assert.ok(!has(check({ T03: (s) => rep(s, "```sh\ndocker", "```sh\n# TODO <x> ???\ndocker") }), "IP05"));
  const open = check({ plan: (s) => rep(s, "## Open questions\n\nNone.", "## Open questions\n\n- TBD: who owns the TTL? <name>") });
  assert.ok(!has(open, "IP05"));
  assert.ok(has(open, "IP16", "WARN"));
});

test("IP06 wants a Mermaid block with a known diagram keyword", () => {
  assert.ok(has(check({ T03: (s) => rep(s, "flowchart LR\n  R[", "flowchat LR\n  R[") }), "IP06"));
  assert.ok(has(check({ T03: (s) => rep(s, "```mermaid\nsequenceDiagram", "```\nsequenceDiagram") }), "IP06"));
  assert.ok(has(check({ plan: (s) => rep(s, "flowchart LR\n  subgraph W1", "sequenceDiagram\n  subgraph W1") }), "IP06"), "the dependency graph must be a flowchart");
  assert.ok(has(check({ plan: (s) => rep(s, "flowchart LR\n  L[", "unknown LR\n  L[") }), "IP06"));
  assert.ok(!has(check({ plan: (s) => rep(s, "flowchart LR\n  subgraph W1", "graph LR\n  subgraph W1") }), "IP06"));
});

test("IP07 wants two or more numbered, verifiable criteria in EARS or Given/When/Then form", () => {
  const only = (n) => (s) => editSection(s, "Acceptance criteria", (sec) => sec.split("\n").filter((l) => !/^AC\d/.test(l) || Number(l.match(/^AC(\d)/)[1]) <= n).join("\n"));
  assert.ok(has(check({ T03: only(1) }), "IP07"), "one criterion");
  assert.ok(!has(check({ T03: only(2) }), "IP07"), "two are enough");
  assert.ok(has(check({ T03: (s) => rep(s, "AC4.", "AC5.") }), "IP07"), "a gap");
  assert.ok(has(check({ T03: (s) => rep(s, "Then the response is 204", "Then it works properly and the response is 204") }), "IP07"), "vague word");
  assert.ok(has(check({ T03: (s) => rep(s, "AC4. WHEN a password change succeeds, THE SYSTEM SHALL log", "AC4. The system logs") }), "IP07"), "neither EARS nor GWT");
  const withAc = (line) => (s) => rep(s, /AC4\..*\n/.exec(s)[0], `${line}\n`);
  assert.ok(!has(check({ T03: withAc("AC4. THE SessionStore SHALL return 401 for a revoked token.") }), "IP07"), "ubiquitous EARS form");
  assert.ok(!has(check({ T03: withAc("AC4. WHEN a branch is merged, THE SYSTEM SHALL fast-forward main.") }), "IP07"), "fast-forward is not vague");
  assert.ok(has(check({ T03: withAc("AC4. WHEN a branch is merged, THE SYSTEM SHALL respond fast.") }), "IP07"), "fast alone is");
  assert.ok(!has(check({ T03: withAc("AC4. WHEN the cache is cold, THE SYSTEM SHALL clean the temp directory.") }), "IP07"), "clean is a verb too");
  const plain = (s) => editSection(s, "Acceptance criteria", (sec) => sec.replace(/```\n?/g, ""));
  assert.ok(!has(check({ T03: plain }), "IP07"), "criteria outside a fence count too");
});

test("IP08 wants a test per criterion, named with its AC id", () => {
  assert.ok(has(check({ T03: (s) => rep(s, "| AC4 | `src/account/password.test.ts` | `AC4 logs the count and no token` |\n", "") }), "IP08"));
  assert.ok(has(check({ T03: (s) => rep(s, "`AC2 wrong current", "`wrong current") }), "IP08"));
  assert.ok(has(check({ T03: (s) => rep(s, "`AC2 wrong current", "`AC3 wrong current") }), "IP08"), "named for another criterion");
  assert.ok(has(check({ T03: (s) => rep(s, "| AC | File | Test name |", "| AC | Path | Name |") }), "IP08"));
  assert.ok(!has(check({ T03: (s) => rep(s, "`AC2 wrong current", "AC2 wrong current") }), "IP08"), "backticks are optional");
});

test("IP09 wants fenced blocks in Verification, Interfaces and the plan's Definition of Done", () => {
  const unfence = (name) => (s) => editSection(s, name, (sec) => sec.replace(/```\w*\n/g, ""));
  assert.ok(has(check({ T03: unfence("Verification") }), "IP09"));
  assert.ok(has(check({ T03: unfence("Interfaces") }), "IP09"));
  assert.ok(has(check({ plan: unfence("Definition of Done") }), "IP09"));
});

test("IP10 wants the seven tagged Definition of Done items", () => {
  for (const tag of ["Tests pass", "No weakened tests", "Lint and types", "AC traced", "CI and review", "Docs", "Scope"]) {
    const f = check({ T03: (s) => editSection(s, "Definition of Done", (sec) => sec.replace(new RegExp(`- \\[ \\] \\*\\*${tag}\\*\\*.*\\n`), "")) });
    assert.ok(f.some((x) => x.id === "IP10" && x.message.includes(tag)), tag);
  }
  assert.ok(!has(check({ T03: (s) => rep(s, "- [ ] **Docs**", "- [x] **Docs**") }), "IP10"), "a ticked item counts");
  const docs = "- [ ] **Docs**: `CHANGELOG.md` gets one line under Unreleased; no other doc describes this flow.\n";
  const scope = "- [ ] **Scope**: only the files in ## Files changed.\n";
  const swapped = check({ T03: (s) => rep(rep(rep(s, docs, "@@D"), scope, docs), "@@D", scope) });
  assert.ok(swapped.some((f) => f.id === "IP10" && f.level === "ERROR" && f.message.includes("out of order")), "Docs and Scope swapped");
});

test("IP11 wants Always, Ask first and Never in Boundaries", () => {
  assert.ok(has(check({ T03: (s) => rep(s, /- Never: .*\n/.exec(s)[0], "") }), "IP11"));
  assert.ok(has(check({ T03: (s) => rep(s, "- Ask first:", "- Maybe:") }), "IP11"));
});

test("IP12 wants Risk and rollback when risk is medium or high", () => {
  const drop = (s) => editSection(s, "Risk and rollback", () => "");
  assert.ok(has(check({ T03: drop }), "IP12"));
  assert.ok(has(check({ T03: (s) => rep(drop(s), "risk: high", "risk: medium") }), "IP12"));
  assert.ok(!has(check({ T03: (s) => rep(drop(s), "risk: high", "risk: low") }), "IP12"), "optional when risk is low");
});

test("IP13 wants known dependencies, no self-dependency and no cycle", () => {
  assert.ok(has(check({ T03: (s) => rep(s, "depends_on: [T01]", "depends_on: [T09]") }), "IP13"));
  assert.ok(has(check({ T03: (s) => rep(s, "depends_on: [T01]", "depends_on: [T03]") }), "IP13"));
  const cycle = check({ T01: (s) => rep(s, "depends_on: []", "depends_on: [T03]") });
  assert.ok(cycle.some((f) => f.id === "IP13" && f.message.includes("cycle")));
});

test("IP14 keeps the plan and its tasks in agreement", () => {
  const row = "| T03 | Password change revokes every session | T01 | 2 | S | P1 | high | implementer/high | |";
  const edit = (to) => ({ plan: (s) => rep(s, row, to) });
  assert.ok(has(check(edit(row.replace("| 2 |", "| 3 |"))), "IP14"), "wave");
  assert.ok(has(check(edit(row.replace("| S |", "| L |"))), "IP14"), "size");
  assert.ok(has(check(edit(row.replace("| P1 |", "| P2 |"))), "IP14"), "priority");
  assert.ok(has(check(edit(row.replace("| high |", "| low |"))), "IP14"), "risk");
  assert.ok(has(check(edit(row.replace("implementer/high", "scout/low"))), "IP14"), "route");
  assert.ok(has(check(edit(row.replace("| T01 |", "| T02 |"))), "IP14"), "depends on");
  assert.ok(has(check(edit(row.replace("| T01 |", "| none |"))), "IP14"), "depends on none");
  assert.ok(has(check(edit("")), "IP14"), "row missing");
  assert.ok(has(check(edit(`${row}\n| T07 | Ghost | none | 1 | S | P1 | low | human | |`)), "IP14"), "row without a file");
  assert.ok(has(check(edit(row.replace("| |", "| nope |"))), "IP14"), "tracker format");
  assert.ok(has(check({ plan: (s) => rep(s, "| Tracker |", "| Link |") }), "IP14"), "column names");
  assert.ok(!has(check(edit(row.replace("| |", "| #12 |"))), "IP14"), "#n is a valid tracker cell");
  assert.ok(!has(check(edit(row.replace("| |", "| https://github.com/o/r/issues/12 |"))), "IP14"), "a URL is a valid tracker cell");
});

test("IP14 compares the graph's edges and subgraphs with depends_on and the computed waves", () => {
  assert.ok(has(check({ plan: (s) => rep(s, "  T01 --> T03\n", "") }), "IP14"), "missing edge");
  assert.ok(has(check({ plan: (s) => rep(s, "  T01 --> T03\n", "  T01 --> T03\n  T02 --> T03\n") }), "IP14"), "extra edge");
  assert.ok(has(check({ plan: (s) => rep(s, "  T01 --> T02\n  T01 --> T03\n", "  T01 --> T02 --> T03\n") }), "IP14"), "a chain adds T02 --> T03");
  assert.ok(!has(check({ plan: (s) => rep(s, "  T01 --> T02\n  T01 --> T03\n", "  T01 --> T02 & T03\n") }), "IP14"), "fan-out is parsed");
  assert.ok(!has(check({ plan: (s) => rep(s, "  T01 --> T02\n", "  %% T03 --> T01 is a comment\n  T01 --> T02\n") }), "IP14"), "a Mermaid comment is ignored");
  assert.ok(has(check({ plan: (s) => rep(s, 'subgraph W2["Wave 2 · parallel"]', 'subgraph W3["Wave 3"]') }), "IP14"), "wrong wave subgraph");
  assert.ok(has(check({ plan: (s) => rep(s, '    T03["T03 Revoke on password change<br/>S · implementer/high"]\n', "") }), "IP14"), "node missing");
});

test("IP14 warns when a filed task's tracker differs from the plan's Tracker cell", () => {
  const filed = (s) => rep(s, "status: draft", "status: filed\ntracker: https://github.com/o/r/issues/5");
  const row = "| T03 | Password change revokes every session | T01 | 2 | S | P1 | high | implementer/high | |";
  assert.ok(has(check({ T03: filed }), "IP14", "WARN"), "empty cell");
  assert.ok(has(check({ T03: filed, plan: (s) => rep(s, row, row.replace("| |", "| #9 |")) }), "IP14", "WARN"));
  assert.deepEqual(check({ T03: filed, plan: (s) => rep(s, row, row.replace("| |", "| #5 |")) }), []);
});

test("IP15 wants coverage rows that name existing tasks and cover every task", () => {
  assert.ok(has(check({ plan: (s) => editSection(s, "Coverage", (sec) => sec.split("\n").slice(0, 4).join("\n") + "\n") }), "IP15"), "no rows");
  assert.ok(has(check({ plan: (s) => rep(s, "AC3 to AC5 | T01 |", "AC3 to AC5 | T09 |") }), "IP15"), "unknown task");
  assert.ok(has(check({ plan: (s) => editSection(s, "Coverage", (sec) => sec.replace(/\bT03\b/g, "T02")) }), "IP15"), "T03 uncovered");
  assert.ok(has(check({ plan: (s) => rep(s, "| Requirement | Source | Tasks |", "| Requirement | Source | Who |") }), "IP15"));
  assert.ok(has(check({ plan: (s) => rep(s, "| docs/adr/0007-session-tokens.md | T01 |", "| docs/adr/0007-session-tokens.md | nobody |") }), "IP15"), "a row naming no task");
});

test("IP16 warns while an open question remains", () => {
  const f = check({ plan: (s) => rep(s, "## Open questions\n\nNone.", "## Open questions\n\n- Which TTL? Product answers; blocks T01.") });
  assert.ok(has(f, "IP16", "WARN"));
  assert.deepEqual(ids(f), []);
});

test("IP17 warns on a changed path that does not exist, unless a dependency creates it", () => {
  const missing = check({ noRepoFiles: true });
  assert.ok(has(missing, "IP17", "WARN"));
  assert.ok(missing.filter((f) => f.id === "IP17").some((f) => f.message.includes("src/account/password.ts")));
  const deletes = check({ T03: (s) => rep(s, "| changed | add `RevocationFailedError` |", "| deleted | add `RevocationFailedError` |"), noRepoFiles: true });
  assert.ok(deletes.some((f) => f.id === "IP17" && f.message.includes("errors.ts")));
  // T02 changes a file that T01, which T02 depends on, creates.
  const exempt = check({ T02: (s) => withFiles(s, [["src/auth/session-store.ts", "changed", "wire the store"]]) });
  assert.ok(!exempt.some((f) => f.id === "IP17"));
  const notExempt = check({ T03: (s) => rep(s, "| `src/account/errors.ts` | changed", "| `src/auth/other.ts` | changed") });
  assert.ok(notExempt.some((f) => f.id === "IP17" && f.message.includes("other.ts")));
  const transitive = check({ T03: (s) => rep(rep(s, "depends_on: [T01]", "depends_on: [T02]"), "| `src/account/errors.ts` | changed", "| `src/http/routes/login.ts` | new") });
  assert.ok(!transitive.some((f) => f.id === "IP17"));
});

test("IP18 warns on both tasks that list one file in the same wave", () => {
  const f = check({ T02: (s) => withFiles(s, [["src/account/password.ts", "changed", "also touched here"]]) });
  const hits = f.filter((x) => x.id === "IP18");
  assert.equal(hits.length, 2);
  assert.deepEqual(new Set(hits.map((h) => path.basename(h.file))), new Set([NAMES.T02, NAMES.T03]));
  assert.ok(hits.every((h) => h.level === "WARN"));
  // The same path in different waves is fine.
  const other = check({ T02: (s) => withFiles(s, [["src/auth/session-store.ts", "changed", "wire the store"]]) });
  assert.ok(!other.some((x) => x.id === "IP18"));
});

test("the changelog counts toward neither IP18 nor IP19", () => {
  const both = (s) => rep(s, "| `src/auth/middleware.ts` | changed | dual-read the token |", "| `src/auth/middleware.ts` | changed | dual-read the token |\n| `CHANGELOG.md` | changed | one line |");
  const f = check({ T02: both });
  assert.deepEqual(f, [], "T02 and T03 both list CHANGELOG.md in wave 2, and T03 has it as a fourth row");
  for (const name of ["CHANGES", "HISTORY.rst", "news.md", "docs/CHANGELOG.md"]) {
    const g = check({ T02: (s) => withFiles(s, [[name, "changed", "x"]]), T03: (s) => rep(s, "`CHANGELOG.md`", `\`${name}\``) });
    assert.ok(!g.some((x) => x.id === "IP18"), name);
  }
  assert.ok(check({ T02: (s) => withFiles(s, [["src/changelog-helper.ts", "new", "x"]]), T03: (s) => rep(s, "`CHANGELOG.md`", "`src/changelog-helper.ts`") }).some((x) => x.id === "IP18"), "not every name containing changelog is exempt");
});

test("IP19 warns when Files has more rows than the size allows", () => {
  const extra = (s) => rep(s, "| `src/account/password.test.ts` | changed | one test per criterion |", "| `src/account/password.test.ts` | changed | one test per criterion |\n| `src/account/extra.ts` | new | one more |");
  const f = check({ T03: extra });
  assert.ok(has(f, "IP19", "WARN"));
  assert.deepEqual(ids(f), []);
  assert.ok(!has(check({ T03: (s) => rep(extra(s), "size: S", "size: M") }), "IP19", "WARN"));
});

test("main prints findings, a summary line, and exits 1 only on an ERROR", () => {
  const good = build();
  const lines = [];
  assert.equal(main(["--root", good.root, good.dir], (l) => lines.push(l)), 0);
  assert.deepEqual(lines, ["0 error(s), 0 warning(s)"]);

  const warn = build({ noRepoFiles: true });
  const w = [];
  assert.equal(main(["--root", warn.root, warn.dir], (l) => w.push(l)), 0);
  assert.match(w[0], /^WARN IP17 .*T0\d-.*\.md:\d+ /);
  assert.match(w.at(-1), /^0 error\(s\), \d+ warning\(s\)$/);

  const bad = build({ T03: (s) => rep(s, "## Boundaries", "## Guardrails") });
  const b = [];
  assert.equal(main(["--root", bad.root, path.join(bad.dir, "T03-revoke-on-password-change.md")], (l) => b.push(l)), 1, "a file path means its directory");
  assert.ok(b.some((l) => l.startsWith("ERROR IP03 ")));
  assert.match(b.at(-1), /^[1-9]\d* error\(s\), \d+ warning\(s\)$/);

  assert.equal(main([], () => {}), 2);
});

test("check-plan runs as a command", async () => {
  const { execFileSync } = await import("node:child_process");
  const { root, dir } = build();
  const script = new URL("../scripts/check-plan.mjs", import.meta.url).pathname;
  const out = execFileSync(process.execPath, [script, "--root", root, dir], { encoding: "utf8" });
  assert.equal(out.trim(), "0 error(s), 0 warning(s)");
});
