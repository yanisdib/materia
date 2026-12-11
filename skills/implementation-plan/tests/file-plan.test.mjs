import test, { after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { detectRemote, fillTrackerColumn, labelsFor, orderTasks, parseArgs, renderBody } from "../scripts/file-plan.mjs";

const SCRIPT = new URL("../scripts/file-plan.mjs", import.meta.url).pathname;

// ---- the plan fixture: the template's two examples, with T01 and T02 derived from T03 (as in check-plan.test.mjs)
const TEMPLATE = fs.readFileSync(new URL("../references/ticket-template.md", import.meta.url), "utf8");
const example = (heading) => TEMPLATE.split(heading)[1].match(/````markdown\n([\s\S]*?)\n````/)[1];
const PLAN = example("## Filled plan\n");
const T03 = example("## Filled task\n");

function rep(text, from, to) {
  assert.ok(text.includes(from), `fixture drifted: ${JSON.stringify(from)} not found`);
  return text.replace(from, to);
}
function withFiles(text, rows) {
  const start = text.indexOf("\n## Files\n") + 1;
  const end = text.indexOf("\n## ", start + 4);
  const table = rows.map(([p, c, w]) => `| \`${p}\` | ${c} | ${w} |`).join("\n");
  return `${text.slice(0, start)}## Files\n\n| Path | Change | What |\n|---|---|---|\n${table}\n${text.slice(end)}`;
}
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
  [["src/auth/session-store.ts", "new", "the store"], ["src/auth/session-store.test.ts", "new", "tests"]],
);
const T02 = withFiles(
  [
    ["ticket: T03", "ticket: T02"],
    ["title: Password change revokes every session", "title: Login issues tokens, middleware dual-reads"],
    ["size: S", "size: M"],
    ["branch: feat/004-t03-revoke-on-password-change", "branch: feat/004-t02-login-and-middleware"],
    ["# T03 — Password change revokes every session", "# T02 — Login issues tokens, middleware dual-reads"],
  ].reduce((acc, [a, b]) => rep(acc, a, b), T03),
  [["src/auth/middleware.ts", "changed", "dual-read"], ["src/http/routes/login.ts", "changed", "issue a token"]],
);
const NAMES = { T01: "T01-session-store.md", T02: "T02-login-and-middleware.md", T03: "T03-revoke-on-password-change.md" };
const EXISTING = ["CHANGELOG.md", "src/account/password.ts", "src/account/errors.ts", "src/account/password.test.ts", "src/auth/middleware.ts", "src/http/routes/login.ts"];

const BASE = fs.mkdtempSync(path.join(os.tmpdir(), "file-plan-test-"));
after(() => fs.rmSync(BASE, { recursive: true, force: true }));
let counter = 0;

// A repo with plans/004-revocable-sessions, a stub gh and glab on PATH, and the files the stubs write.
function setup(mut = {}) {
  const root = path.join(BASE, `case-${counter++}`);
  const dir = path.join(root, "plans", "004-revocable-sessions");
  const bin = path.join(root, "bin");
  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync(bin, { recursive: true });
  for (const p of EXISTING) {
    fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true });
    fs.writeFileSync(path.join(root, p), "");
  }
  const id = (s) => s;
  fs.writeFileSync(path.join(dir, "plan.md"), (mut.plan ?? id)(PLAN));
  for (const [key, text] of [["T01", T01], ["T02", T02], ["T03", T03]]) fs.writeFileSync(path.join(dir, NAMES[key]), (mut[key] ?? id)(text));
  for (const kind of ["gh", "glab"]) {
    fs.writeFileSync(path.join(bin, kind), stub(kind), { mode: 0o755 });
  }
  const log = path.join(root, "stub-log.jsonl");
  const countFile = path.join(root, "stub-counter");
  const all = () => (fs.existsSync(log) ? fs.readFileSync(log, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
  const read = (name) => fs.readFileSync(path.join(dir, name), "utf8");
  return {
    root,
    dir,
    bin,
    read,
    log,
    // Every client call except the --help probes, which helps() returns.
    calls: () => all().filter((c) => !c.argv.includes("--help")),
    helps: () => all().filter((c) => c.argv.includes("--help")),
    // --execute needs an explicit --tracker; the helper adds the plan's own unless a test passes noTracker.
    run(args, env = {}, { path: pathEnv, noTracker } = {}) {
      if (args.includes("--execute") && !noTracker && !args.some((a) => a === "--tracker" || a.startsWith("--tracker="))) {
        args = ["--tracker", read("plan.md").match(/^tracker_kind: (\w+)/m)[1], ...args];
      }
      const r = spawnSync(process.execPath, [SCRIPT, ...args], {
        cwd: root,
        encoding: "utf8",
        env: { ...process.env, PATH: pathEnv ?? `${bin}${path.delimiter}${process.env.PATH}`, STUB_LOG: log, STUB_COUNTER: countFile, ...env },
      });
      return { code: r.status, out: `${r.stdout}${r.stderr}` };
    },
  };
}

// A stand-in for gh or glab. It logs every call (with the body files it was given), prints help that lists
// the flags the real clients list, and numbers every issue it creates. STUB_* variables change what it does.
function stub(kind) {
  return `#!${process.execPath}
const fs = require("node:fs");
const KIND = ${JSON.stringify(kind)};
const env = process.env;
const argv = process.argv.slice(2);
const entry = { cmd: KIND, argv };
for (const flag of ["--body-file", "--description-file"]) {
  const i = argv.indexOf(flag);
  if (i >= 0 && fs.existsSync(argv[i + 1])) entry.body = fs.readFileSync(argv[i + 1], "utf8");
}
if (env.STUB_LOG) fs.appendFileSync(env.STUB_LOG, JSON.stringify(entry) + "\\n");
const out = (s) => process.stdout.write(s + "\\n");
const fail = (s) => { process.stderr.write(s + "\\n"); process.exit(1); };
if (argv[0] === "--version") { out(KIND + " version 0 (stub)"); process.exit(0); }
if (argv[0] === "auth") { if (env.STUB_NOAUTH) fail("not logged in"); out("Logged in"); process.exit(0); }
const words = argv.filter((a) => a !== "--help");
const key = words.slice(0, 2).join(" ");
if (argv.includes("--help")) {
  const flags = {
    gh: {
      "issue create": ["--title", "--body-file", "--label", "--milestone", env.STUB_NO_PARENT ? "" : "--parent", env.STUB_NO_BLOCKED ? "" : "--blocked-by", "--repo"],
      "issue edit": ["--body-file", "--add-blocked-by", "--parent", "--repo"],
      "label create": ["--color", "--description", "--force", "--repo"],
    },
    glab: {
      "issue create": ["--title", "--description", "--description-file", "--label", "--milestone", "--linked-issues", "--link-type", "--yes", "--no-editor", "--repo"],
      "work-items create": env.STUB_NO_WORKITEMS ? null : ["--type", "--parent", "--title", "--description", "--description-file", "--repo", env.STUB_NO_ITERATION ? "" : "--iteration", env.STUB_WI_OUTPUT ? "--output" : ""],
      "issue update": ["--description", "--description-file", "--label", "--unlabel", "--milestone", "--weight", "--repo"],
      "label create": ["--name", "--color", "--description", "--repo"],
    },
  }[KIND][key];
  if (!flags) fail("unknown command " + key);
  out("USAGE\\n  " + KIND + " " + key + " [flags]\\n\\nFLAGS");
  for (const f of flags.filter(Boolean)) out("      " + f + " string   what it does");
  process.exit(0);
}
if (key === "issue create" || key === "work-items create") {
  const n = (fs.existsSync(env.STUB_COUNTER) ? Number(fs.readFileSync(env.STUB_COUNTER, "utf8")) : 0) + 1;
  if (Number(env.STUB_FAIL_AT) === n) fail("HTTP 502 from the tracker");
  fs.writeFileSync(env.STUB_COUNTER, String(n));
  const url = KIND === "gh" ? "https://github.com/owner/repo/issues/" + n
    : key === "work-items create" ? "https://gitlab.com/group/app/-/work_items/" + n
    : "https://gitlab.com/group/app/-/issues/" + n;
  if (argv.includes("--output")) out(JSON.stringify({ iid: n, web_url: url }));
  else out("Created " + url);
  process.exit(0);
}
if (key === "label list") {
  if (env.STUB_LIST_FAIL) fail("could not list labels");
  const names = (env.STUB_LABELS || "").split(",").filter(Boolean);
  if (KIND === "gh") out(JSON.stringify(names.map((name) => ({ name }))));
  else { out("Showing label 1 - " + names.length + " of " + names.length + " on group/app"); for (const n of names) out("1  " + n + "  some description  #ededed"); }
  process.exit(0);
}
if (key === "label create" && env.STUB_LABEL_EXISTS) fail(KIND === "gh" ? 'label with name "x" already exists; use --force to update' : "label already exists");
if (key === "issue update" && env.STUB_UPDATE_FAIL && argv.includes(env.STUB_UPDATE_FAIL)) fail("403 Forbidden: cannot set that\\nsecond line");
if (argv[0] === "api") {
  if (argv.includes("POST")) {
    if (env.STUB_API_FAIL) fail(env.STUB_API_FAIL === "1" ? "403 blocking links need a Premium plan" : env.STUB_API_FAIL);
  } else {
    if (env.STUB_PROJECT_FAIL) fail("404 Project Not Found");
    out(JSON.stringify({ id: 77, path_with_namespace: "group/app" }));
  }
  process.exit(0);
}
process.exit(0);
`;
}

const repoFlag = ["--repo", "owner/repo"];
const creates = (calls) => calls.filter((c) => c.argv[0] === "issue" && c.argv[1] === "create");
const flagValues = (argv, flag) => argv.flatMap((a, i) => (a === flag ? [argv[i + 1]] : []));
const flagValue = (argv, flag) => flagValues(argv, flag)[0];
const gitlabPlan = (s) => rep(s, "tracker_kind: github", "tracker_kind: gitlab");

// -------------------------------------------------------------------- units

test("parseArgs reads both flag spellings and the plan directory", () => {
  const { files, opts } = parseArgs(["--tracker", "glab", "--repo=group/app", "--root", "/r", "--execute", "--sync", "plans/004-x"]);
  assert.deepEqual(files, ["plans/004-x"]);
  assert.equal(opts.tracker, "glab");
  assert.equal(opts.repo, "group/app");
  assert.equal(opts.root, "/r");
  assert.equal(opts.execute, true);
  assert.equal(opts.sync, true);
  assert.equal(parseArgs(["x"]).opts.execute, false);
  assert.throws(() => parseArgs(["--wat"]), /unknown flag --wat/);
});

test("detectRemote maps a remote URL to a tracker and a slug", () => {
  assert.deepEqual(detectRemote("git@github.com:owner/repo.git"), { tracker: "gh", repo: "owner/repo", host: "github.com" });
  assert.deepEqual(detectRemote("https://gitlab.example.com/group/sub/app.git"), { tracker: "glab", repo: "group/sub/app", host: "gitlab.example.com" });
  assert.deepEqual(detectRemote(""), {});
});

test("labelsFor builds the plan and task labels, skips a family already labelled, and dedupes", () => {
  assert.deepEqual(labelsFor({ labels: ["plan", "auth"] }, "plan"), ["plan", "auth"]);
  const task = { size: "S", priority: "P1", risk: "high", route: "implementer/high", labels: ["task", "auth"] };
  assert.deepEqual(labelsFor(task, "task"), ["task", "size:S", "priority:P1", "risk:high", "auth", "agent-ready"]);
  assert.deepEqual(labelsFor({ ...task, route: "human" }, "task"), ["task", "size:S", "priority:P1", "risk:high", "auth"]);
  assert.deepEqual(labelsFor({ ...task, labels: ["Priority-High", "SIZE/s"] }, "task"), ["task", "risk:high", "Priority-High", "SIZE/s", "agent-ready"]);
  assert.deepEqual(labelsFor({ ...task, labels: [] }, "task").slice(0, 1), ["task"]);
  // A label only starts with the letters of a family: it is not that family.
  assert.deepEqual(labelsFor({ ...task, labels: ["sizeable", "risky", "priority"] }, "task"), ["task", "size:S", "priority:P1", "risk:high", "sizeable", "risky", "priority", "agent-ready"]);
  assert.deepEqual(labelsFor({ ...task, labels: ["size: big"] }, "task").includes("size:S"), false);
});

test("orderTasks sorts by wave, then id", () => {
  const tasks = [
    { id: "T03", deps: ["T01"] },
    { id: "T04", deps: ["T02", "T03"] },
    { id: "T02", deps: ["T01"] },
    { id: "T01", deps: [] },
  ];
  assert.deepEqual(orderTasks(tasks).map((t) => t.id), ["T01", "T02", "T03", "T04"]);
  const fm = (id, deps) => ({ id, fm: { ticket: id, depends_on: deps }, deps });
  assert.deepEqual(orderTasks([fm("T01", ["T02"]), fm("T02", [])]).map((t) => t.id), ["T02", "T01"]);
});

test("renderBody puts a card from the frontmatter above the file, without its frontmatter", () => {
  const fm = { ticket: "T03", plan: "004", depends_on: ["T01"], size: "S", priority: "P1", risk: "high", route: "implementer/high", branch: "feat/004-t03-x", pr_title: "feat(auth): x" };
  const body = renderBody({ kind: "task", fm, body: "# T03 — X\n\n**Goal.** y\n", rel: "plans/004-x/T03-y.md", wave: 2 });
  const [card, offline, blank, title] = body.split("\n");
  assert.equal(card, "> **T03** · plan 004 · depends on T01 · wave 2 · size S · P1 · risk high · route implementer/high · branch `feat/004-t03-x` · PR title `feat(auth): x`");
  assert.equal(offline, "> Offline copy: `plans/004-x/T03-y.md`");
  assert.equal(blank, "");
  assert.equal(title, "# T03 — X");
  assert.ok(!renderBody({ kind: "task", fm: { ...fm, depends_on: [] }, body: "b", rel: "r", wave: 1 }).includes("depends on"));
  const plan = renderBody({ kind: "plan", fm: { plan: "004", milestone: "Auth v2" }, body: "# Plan 004 — X", rel: "plans/004-x/plan.md", taskCount: 3, waveCount: 2 });
  assert.equal(plan.split("\n")[0], "> **Plan 004** · milestone Auth v2 · 3 tasks in 2 waves");
  assert.equal(plan.split("\n")[1], "> Offline copy: `plans/004-x/plan.md`");
});

test("fillTrackerColumn writes #n into the Tracker cells and leaves the rest alone", () => {
  const out = fillTrackerColumn(PLAN, new Map([["T01", "#12"], ["T03", "#14"]]));
  assert.match(out, /\| T01 \| Session store over Redis \| none \| 1 \| M \| P1 \| medium \| implementer\/medium \| #12 \|/);
  assert.match(out, /\| T02 \| .* \| implementer\/high \| \|/, "an unfiled task keeps an empty cell");
  assert.match(out, /\| T03 \| .* \| implementer\/high \| #14 \|/);
  assert.equal(fillTrackerColumn(out, new Map([["T01", "#12"], ["T03", "#14"]])), out, "idempotent");
});

// ------------------------------------------------------------------ dry run

test("a dry run prints the steps in order and makes no client call", () => {
  const s = setup();
  const before = s.read("plan.md");
  const r = s.run(["--root", s.root, ...repoFlag, s.dir]);
  assert.equal(r.code, 0, r.out);
  assert.deepEqual(s.calls(), [], "no gh or glab call");
  const at = (re) => r.out.search(re);
  assert.ok(at(/ensure label plan/) >= 0 && at(/ensure label plan/) < at(/create plan: \[004\] Revocable sessions/));
  assert.ok(at(/create plan:/) < at(/create T01:/) && at(/create T01:/) < at(/create T02:/) && at(/create T02:/) < at(/create T03:/));
  assert.ok(at(/create T03:/) < at(/update the plan body/));
  assert.match(r.out, /gh issue create --title "\[004\/T02\] Login issues tokens, middleware dual-reads" --body-file <body of T02> .*--parent <number of plan> --blocked-by <number of T01> -R owner\/repo/);
  assert.match(r.out, /gh label create size:M --color c5def5 --description "Expected diff size" -R owner\/repo/);
  assert.ok(!r.out.includes("--force"), "an existing label is never overwritten");
  assert.match(r.out, /ensure label plan \(created only if missing\)/);
  assert.match(r.out, /Nothing filed\. Re-run with --execute once the user approves this plan\./);
  assert.equal(s.read("plan.md"), before, "the files are untouched");
  assert.ok(s.read("T01-session-store.md").includes("status: draft"));
});

test("--tracker accepts the gh alias, and a mismatch with tracker_kind is an error", () => {
  const s = setup();
  assert.equal(s.run(["--tracker", "gh", "--root", s.root, ...repoFlag, s.dir]).code, 0);
  const bad = s.run(["--tracker", "gitlab", "--root", s.root, ...repoFlag, s.dir]);
  assert.equal(bad.code, 2);
  assert.match(bad.out, /disagrees with tracker_kind/);
  assert.equal(s.run(["--tracker", "jira", "--root", s.root, s.dir]).code, 2);
  assert.equal(s.run([]).code, 2);
});

// ------------------------------------------------------------- refusals

test("it refuses on an ERROR and files nothing", () => {
  const s = setup({ T03: (t) => rep(t, "## Boundaries", "## Guardrails") });
  const r = s.run(["--execute", "--root", s.root, ...repoFlag, s.dir]);
  assert.equal(r.code, 1);
  assert.match(r.out, /ERROR IP03/);
  assert.match(r.out, /Nothing was filed/);
  assert.deepEqual(s.calls(), []);
});

test("it refuses while an open question remains", () => {
  const s = setup({ plan: (t) => rep(t, "## Open questions\n\nNone.", "## Open questions\n\n- Which TTL? Product answers.") });
  const r = s.run(["--execute", "--root", s.root, ...repoFlag, s.dir]);
  assert.equal(r.code, 1);
  assert.match(r.out, /IP16/);
  assert.deepEqual(s.calls(), []);
});

test("a missing client stops with the install and sign-in commands, filing nothing", () => {
  const s = setup();
  const empty = path.join(s.root, "empty-bin");
  fs.mkdirSync(empty);
  const r = s.run(["--execute", "--root", s.root, ...repoFlag, s.dir], {}, { path: empty });
  assert.equal(r.code, 2);
  assert.match(r.out, /gh is not installed/);
  assert.match(r.out, /brew install gh/);
  assert.match(r.out, /winget install --id GitHub\.cli/);
  assert.match(r.out, /gh auth login/);
  assert.ok(s.read("plan.md").includes("status: draft"));
  assert.deepEqual(s.calls(), []);
});

test("a client that is not signed in stops before the first label", () => {
  const s = setup();
  const r = s.run(["--execute", "--root", s.root, ...repoFlag, s.dir], { STUB_NOAUTH: "1" });
  assert.equal(r.code, 2);
  assert.match(r.out, /not signed in/);
  assert.match(r.out, /gh auth login/);
  assert.deepEqual(s.calls().map((c) => c.argv[0]), ["--version", "auth"]);
});

// ------------------------------------------------------------------- GitHub

test("--execute on GitHub files the plan first, then the tasks with parent and blocked-by, and writes everything back", () => {
  const s = setup();
  const r = s.run(["--execute", "--root", s.root, ...repoFlag, s.dir]);
  assert.equal(r.code, 0, r.out);
  const calls = s.calls();
  assert.deepEqual(calls.slice(0, 2).map((c) => c.argv[0]), ["--version", "auth"], "preflight first");

  const labels = calls.filter((c) => c.argv[0] === "label" && c.argv[1] === "create");
  assert.equal(calls.filter((c) => c.argv[0] === "label" && c.argv[1] === "list").length, 1, "the labels are listed once");
  const names = labels.map((c) => c.argv[2]);
  for (const n of ["plan", "task", "size:M", "size:S", "priority:P1", "risk:medium", "risk:high", "agent-ready", "auth"]) assert.ok(names.includes(n), `label ${n}`);
  assert.equal(new Set(names).size, names.length, "each label once");
  assert.ok(labels.every((c) => c.argv.includes("--color") && !c.argv.includes("--force") && flagValue(c.argv, "--repo") === undefined && c.argv.at(-2) === "-R" && c.argv.at(-1) === "owner/repo"));

  const made = creates(calls);
  assert.deepEqual(made.map((c) => flagValue(c.argv, "--title")), [
    "[004] Revocable sessions",
    "[004/T01] Session store over Redis",
    "[004/T02] Login issues tokens, middleware dual-reads",
    "[004/T03] Password change revokes every session",
  ]);
  const [plan, t01, t02, t03] = made.map((c) => c.argv);
  assert.deepEqual(flagValues(plan, "--label"), ["plan", "auth"]);
  assert.equal(flagValue(plan, "--milestone"), "Auth v2");
  assert.ok(!plan.includes("--parent") && !plan.includes("--blocked-by"));
  assert.deepEqual(flagValues(t03, "--label"), ["task", "size:S", "priority:P1", "risk:high", "auth", "agent-ready"]);
  assert.equal(flagValue(t01, "--parent"), "1");
  assert.ok(!t01.includes("--blocked-by"));
  assert.equal(flagValue(t02, "--parent"), "1");
  assert.equal(flagValue(t02, "--blocked-by"), "2");
  assert.equal(flagValue(t03, "--blocked-by"), "2");
  assert.equal(flagValue(t03, "--milestone"), "Auth v2");
  assert.ok(!t03.includes("--iteration"));
  assert.ok(made.every((c) => c.argv.at(-2) === "-R" && c.argv.at(-1) === "owner/repo"));
  assert.match(made[3].body, /^> \*\*T03\*\* · plan 004 · depends on T01 · wave 2 · size S · P1 · risk high · route implementer\/high · branch `feat\/004-t03-revoke-on-password-change` · PR title `feat\(auth\): revoke every session on password change`\n> Offline copy: `plans\/004-revocable-sessions\/T03-revoke-on-password-change\.md`\n\n# T03 — /);
  assert.ok(!made[3].body.includes("ticket: T03"), "the frontmatter is not in the body");

  // Written back to the local files.
  assert.match(s.read("plan.md"), /^status: filed\ntracker: https:\/\/github\.com\/owner\/repo\/issues\/1$/m);
  assert.match(s.read(NAMES.T01), /^status: filed\ntracker: https:\/\/github\.com\/owner\/repo\/issues\/2$/m);
  assert.match(s.read(NAMES.T02), /^tracker: https:\/\/github\.com\/owner\/repo\/issues\/3$/m);
  assert.match(s.read(NAMES.T03), /^tracker: https:\/\/github\.com\/owner\/repo\/issues\/4$/m);
  assert.ok(s.read(NAMES.T03).startsWith("---\nticket: T03"), "the rest of the frontmatter is intact");
  const planText = s.read("plan.md");
  assert.match(planText, /\| T01 \| .* \| #2 \|/);
  assert.match(planText, /\| T02 \| .* \| #3 \|/);
  assert.match(planText, /\| T03 \| .* \| #4 \|/);

  // The plan body is updated last, with the Tracker column filled.
  const edit = calls.at(-1);
  assert.deepEqual(edit.argv.slice(0, 3), ["issue", "edit", "1"]);
  assert.match(edit.body, /^> \*\*Plan 004\*\* · milestone Auth v2 · 3 tasks in 2 waves\n> Offline copy: `plans\/004-revocable-sessions\/plan\.md`/);
  assert.match(edit.body, /\| T03 \| .* \| #4 \|/);

  assert.match(r.out, /plan 004 {2}https:\/\/github\.com\/owner\/repo\/issues\/1/);
  assert.match(r.out, /T03 {2}https:\/\/github\.com\/owner\/repo\/issues\/4/);
  assert.match(r.out, /Local copies kept in /);
  assert.ok(fs.existsSync(path.join(s.dir, NAMES.T01)), "local files are never removed");

  // The check still passes on the filed plan, so a re-run is accepted.
  const again = s.run(["--execute", "--root", s.root, ...repoFlag, s.dir]);
  assert.equal(again.code, 0, again.out);
  assert.match(again.out, /Nothing to file/);
  assert.equal(s.calls().length, calls.length, "a re-run files nothing and calls nothing");
});

test("--sync updates the body of every filed ticket from its local file", () => {
  const s = setup();
  assert.equal(s.run(["--execute", "--root", s.root, ...repoFlag, s.dir]).code, 0);
  const n = s.calls().length;
  fs.writeFileSync(path.join(s.dir, NAMES.T02), s.read(NAMES.T02).replace("dual-read", "dual-read twice"));
  const r = s.run(["--execute", "--sync", "--root", s.root, ...repoFlag, s.dir]);
  assert.equal(r.code, 0, r.out);
  const after = s.calls().slice(n);
  assert.equal(creates(after).length, 0);
  const edits = after.filter((c) => c.argv[0] === "issue" && c.argv[1] === "edit");
  assert.deepEqual(edits.map((c) => c.argv[2]).sort(), ["1", "2", "3", "4"]);
  assert.match(edits.find((c) => c.argv[2] === "3").body, /^> \*\*T02\*\* /);
  assert.ok(edits.every((c) => c.argv.includes("--body-file")));
});

test("a failing step stops, says what was filed and what remains, and a re-run resumes", () => {
  const s = setup();
  const r = s.run(["--execute", "--root", s.root, ...repoFlag, s.dir], { STUB_FAIL_AT: "3" });
  assert.equal(r.code, 1);
  assert.match(r.out, /ERROR step \d+ \(create T02/);
  assert.match(r.out, /Filed so far: plan https:\/\/github\.com\/owner\/repo\/issues\/1, T01 https:\/\/github\.com\/owner\/repo\/issues\/2/);
  assert.match(r.out, /Remaining: create T02.*create T03.*update the plan body/);
  assert.ok(s.read("plan.md").includes("status: filed"));
  assert.ok(s.read(NAMES.T01).includes("status: filed"));
  assert.ok(s.read(NAMES.T02).includes("status: draft"));
  assert.ok(s.read(NAMES.T03).includes("status: draft"));
  const before = creates(s.calls()).length;

  const resumed = s.run(["--execute", "--root", s.root, ...repoFlag, s.dir]);
  assert.equal(resumed.code, 0, resumed.out);
  const made = creates(s.calls()).slice(before);
  assert.deepEqual(made.map((c) => flagValue(c.argv, "--title").slice(0, 10)), ["[004/T02] ", "[004/T03] "], "only the unfiled tasks are created");
  assert.equal(flagValue(made[0].argv, "--blocked-by"), "2", "T01 keeps the number it was filed under");
  assert.match(s.read("plan.md"), /\| T01 \| .* \| #2 \|/);
  assert.match(s.read("plan.md"), /\| T03 \| .* \| #4 \|/);
});

test("filing adds exactly one line to a ticket: it replaces an empty tracker key rather than adding a second", () => {
  const lines = (text) => text.replace(/\n$/, "").split("\n").length;
  const withKey = setup({ T03: (t) => rep(t, "status: draft\n", "status: draft\ntracker:\n") });
  const noKey = setup();
  for (const s of [withKey, noKey]) {
    const before = { plan: lines(s.read("plan.md")), t03: lines(s.read(NAMES.T03)) };
    assert.equal(s.run(["--execute", "--root", s.root, ...repoFlag, s.dir]).code, 0);
    assert.equal(lines(s.read(NAMES.T03)) - before.t03, s === withKey ? 0 : 1);
    assert.equal(lines(s.read("plan.md")) - before.plan, 1);
    assert.equal(s.read(NAMES.T03).match(/^tracker:/gm).length, 1);
  }
});

test("--execute needs an explicit --tracker; a dry run may default to tracker_kind", () => {
  const s = setup();
  const r = s.run(["--execute", "--root", s.root, ...repoFlag, s.dir], {}, { noTracker: true });
  assert.equal(r.code, 2);
  assert.match(r.out, /pass --tracker github\|gitlab: filing needs the user's explicit choice/);
  const sync = s.run(["--execute", "--sync", "--root", s.root, ...repoFlag, s.dir], {}, { noTracker: true });
  assert.equal(sync.code, 2);
  assert.deepEqual(s.calls(), []);
  assert.equal(s.run(["--root", s.root, ...repoFlag, s.dir]).code, 0, "dry run without --tracker");
});

test("without --repo the remote must exist and be on the chosen tracker's host", () => {
  const git = (s, args) => spawnSync("git", ["-C", s.root, ...args], { encoding: "utf8" });
  const none = setup();
  const r0 = none.run(["--root", none.root, none.dir]);
  assert.equal(r0.code, 2, r0.out);
  assert.match(r0.out, /no git remote named origin and no --repo; pass --repo <project> for github/);

  const wrong = setup();
  git(wrong, ["init", "-q"]);
  git(wrong, ["remote", "add", "origin", "git@gitlab.example.com:group/app.git"]);
  const r1 = wrong.run(["--root", wrong.root, wrong.dir]);
  assert.equal(r1.code, 2, r1.out);
  assert.match(r1.out, /the remote is on gitlab\.example\.com; pass --repo <project> for github/);
  assert.equal(wrong.run(["--root", wrong.root, ...repoFlag, wrong.dir]).code, 0, "--repo overrides the guard");

  const reverse = setup({ plan: gitlabPlan });
  git(reverse, ["init", "-q"]);
  git(reverse, ["remote", "add", "origin", "git@github.com:o/r.git"]);
  const r2 = reverse.run(["--root", reverse.root, reverse.dir]);
  assert.equal(r2.code, 2, r2.out);
  assert.match(r2.out, /the remote is on github\.com; pass --repo <project> for gitlab/);

  const ok = setup();
  git(ok, ["init", "-q"]);
  git(ok, ["remote", "add", "origin", "git@github.com:o/r.git"]);
  const r3 = ok.run(["--root", ok.root, ok.dir]);
  assert.equal(r3.code, 0, r3.out);
  assert.match(r3.out, /project: o\/r/);
  assert.match(r3.out, /-R o\/r/);
});

test("labels are listed once and only the missing ones are created, without --force", () => {
  const s = setup();
  const r = s.run(["--execute", "--root", s.root, ...repoFlag, s.dir], { STUB_LABELS: "plan,Auth,size:M" });
  assert.equal(r.code, 0, r.out);
  const created = s.calls().filter((c) => c.argv[0] === "label" && c.argv[1] === "create").map((c) => c.argv[2]);
  assert.ok(!created.includes("plan") && !created.includes("auth") && !created.includes("size:M"), "existing labels, in any case, are left alone");
  assert.ok(created.includes("task") && created.includes("risk:high"));
  assert.ok(s.calls().every((c) => !c.argv.includes("--force")));
});

test("when listing labels fails, every label is created and 'already exists' counts as success", () => {
  const s = setup();
  const r = s.run(["--execute", "--root", s.root, ...repoFlag, s.dir], { STUB_LIST_FAIL: "1", STUB_LABEL_EXISTS: "1" });
  assert.equal(r.code, 0, r.out);
  assert.ok(s.calls().filter((c) => c.argv[0] === "label" && c.argv[1] === "create").length >= 8);
  assert.ok(s.read(NAMES.T03).includes("status: filed"));
  const gl = setup({ plan: gitlabPlan });
  const r2 = gl.run(["--execute", "--root", gl.root, ...glRepo, gl.dir], { STUB_LABELS: "plan,task,auth", STUB_LABEL_EXISTS: "1" });
  assert.equal(r2.code, 0, r2.out);
  const made = gl.calls().filter((c) => c.argv[0] === "label" && c.argv[1] === "create").map((c) => flagValue(c.argv, "--name"));
  assert.ok(!made.includes("plan") && !made.includes("task") && made.includes("risk:high"), "glab's listing is parsed too");
});

test("filing keeps CRLF line endings", () => {
  const s = setup({ T01: (t) => t.replace(/\n/g, "\r\n") });
  const r = s.run(["--execute", "--root", s.root, ...repoFlag, s.dir]);
  assert.equal(r.code, 0, r.out);
  const text = s.read(NAMES.T01);
  assert.match(text, /status: filed\r\ntracker: https:\/\/github\.com\/owner\/repo\/issues\/2\r\n/);
  assert.ok(!/[^\r]\n/.test(text), "no bare LF was introduced");
  assert.ok(!s.read(NAMES.T02).includes("\r"), "an LF file stays LF");
});

test("a gh without --parent or --blocked-by omits them and reports the commands left to the user", () => {
  const s = setup();
  const r = s.run(["--execute", "--root", s.root, ...repoFlag, s.dir], { STUB_NO_PARENT: "1", STUB_NO_BLOCKED: "1" });
  assert.equal(r.code, 0, r.out);
  for (const c of creates(s.calls())) {
    assert.ok(!c.argv.includes("--parent") && !c.argv.includes("--blocked-by"));
  }
  assert.match(r.out, /Left to the user/);
  assert.match(r.out, /gh issue edit 2 --parent 1 -R owner\/repo/);
  assert.match(r.out, /gh issue edit 3 --parent 1 -R owner\/repo/);
  assert.match(r.out, /gh issue edit 3 --add-blocked-by 2 -R owner\/repo/);
  assert.match(r.out, /gh issue edit 4 --add-blocked-by 2 -R owner\/repo/);
  const only = setup();
  const r2 = only.run(["--execute", "--root", only.root, ...repoFlag, only.dir], { STUB_NO_PARENT: "1" });
  assert.ok(creates(only.calls()).some((c) => c.argv.includes("--blocked-by")), "--blocked-by is still passed when listed");
  assert.match(r2.out, /gh issue edit 4 --parent 1/);
});

test("on GitHub an iteration is never passed; the report tells the user to set it in Projects", () => {
  const s = setup({ plan: (t) => rep(t, "labels: [plan, auth]", "labels: [plan, auth]\niteration: 42") });
  const dry = s.run(["--root", s.root, ...repoFlag, s.dir]);
  assert.equal(dry.code, 0, dry.out);
  assert.match(dry.out, /iteration 42 not set: GitHub keeps iterations in Projects/);
  const r = s.run(["--execute", "--root", s.root, ...repoFlag, s.dir]);
  assert.equal(r.code, 0, r.out);
  assert.ok(s.calls().every((c) => !c.argv.includes("--iteration")));
  assert.match(r.out, /set it on the board by hand/);
});

// ------------------------------------------------------------------- GitLab

const glRepo = ["--repo", "group/app"];

test("--execute on GitLab files tasks as work items under the plan, sets what create cannot, and links blockers", () => {
  const s = setup({ plan: (t) => rep(gitlabPlan(t), "labels: [plan, auth]", "labels: [plan, auth]\niteration: 42") });
  const r = s.run(["--execute", "--root", s.root, ...glRepo, s.dir]);
  assert.equal(r.code, 0, r.out);
  const calls = s.calls();

  const labels = calls.filter((c) => c.argv[0] === "label" && c.argv[1] === "create");
  assert.ok(labels.length >= 8);
  assert.ok(labels.every((c) => c.argv.includes("--name") && /^#[0-9a-f]{6}$/.test(flagValue(c.argv, "--color")) && c.argv.at(-1) === "group/app"));

  const planCreate = calls.find((c) => c.argv[0] === "issue" && c.argv[1] === "create");
  assert.equal(flagValue(planCreate.argv, "--title"), "[004] Revocable sessions");
  assert.equal(flagValue(planCreate.argv, "--label"), "plan,auth");
  assert.equal(flagValue(planCreate.argv, "--milestone"), "Auth v2");
  assert.ok(planCreate.argv.includes("--yes") && planCreate.argv.includes("--no-editor") && planCreate.argv.includes("--description-file"));
  assert.match(planCreate.body, /^> \*\*Plan 004\*\*/);
  assert.equal(creates(calls).length, 1, "only the plan goes through issue create");

  const items = calls.filter((c) => c.argv[0] === "work-items" && c.argv[1] === "create");
  assert.equal(items.length, 3);
  const t01 = items[0].argv;
  assert.equal(flagValue(t01, "--type"), "task");
  assert.equal(flagValue(t01, "--parent"), "https://gitlab.com/group/app/-/issues/1");
  assert.equal(flagValue(t01, "--title"), "[004/T01] Session store over Redis");
  assert.equal(flagValue(t01, "--iteration"), "42");
  assert.ok(!t01.includes("--label") && !t01.includes("--milestone"), "work-items create lists neither");
  assert.ok(t01.includes("--description-file"));
  assert.ok(!t01.includes("--output"), "the stub lists no --output");

  const updates = calls.filter((c) => c.argv[0] === "issue" && c.argv[1] === "update");
  const t01Update = updates.find((c) => c.argv[2] === "2");
  assert.equal(flagValue(t01Update.argv, "--label"), "task,size:M,priority:P1,risk:medium,auth,agent-ready");
  assert.equal(flagValue(t01Update.argv, "--milestone"), "Auth v2");
  assert.equal(flagValue(t01Update.argv, "--weight"), "3");
  assert.equal(flagValue(updates.find((c) => c.argv[2] === "4").argv, "--weight"), "1", "size S weighs 1");

  const lookups = calls.filter((c) => c.argv[0] === "api" && !c.argv.includes("POST"));
  assert.deepEqual(lookups.map((c) => c.argv), [["api", "projects/group%2Fapp"]], "the numeric project id is resolved once");
  const links = calls.filter((c) => c.argv[0] === "api" && c.argv.includes("POST"));
  assert.equal(links.length, 2, "T02 and T03 are each blocked by T01");
  assert.deepEqual(links[0].argv, [
    "api", "--method", "POST", "projects/group%2Fapp/issues/3/links",
    "-f", "target_project_id=77", "-f", "target_issue_iid=2", "-f", "link_type=is_blocked_by",
  ]);
  assert.equal(links[1].argv[3], "projects/group%2Fapp/issues/4/links");

  assert.match(s.read(NAMES.T01), /^status: filed\ntracker: https:\/\/gitlab\.com\/group\/app\/-\/work_items\/2$/m);
  assert.match(s.read("plan.md"), /\| T03 \| .* \| #4 \|/);
  const last = calls.at(-1);
  assert.deepEqual(last.argv.slice(0, 3), ["issue", "update", "1"]);
  assert.ok(last.argv.includes("--description-file"));
  assert.match(last.body, /\| T03 \| .* \| #4 \|/);
  assert.doesNotMatch(r.out, /Left to the user/);
});

test("on GitLab, --output json is used when listed and its web_url is parsed", () => {
  const s = setup({ plan: gitlabPlan });
  const r = s.run(["--execute", "--root", s.root, ...glRepo, s.dir], { STUB_WI_OUTPUT: "1" });
  assert.equal(r.code, 0, r.out);
  const item = s.calls().find((c) => c.argv[0] === "work-items");
  assert.deepEqual(item.argv.slice(item.argv.indexOf("--output")), ["--output", "json", "-R", "group/app"]);
  assert.match(s.read(NAMES.T02), /^tracker: https:\/\/gitlab\.com\/group\/app\/-\/work_items\/3$/m);
});

test("a glab without work-items falls back to issue create linked to the plan, and says the parent is not set", () => {
  const s = setup({ plan: (t) => rep(gitlabPlan(t), "labels: [plan, auth]", "labels: [plan, auth]\niteration: 42") });
  const r = s.run(["--execute", "--root", s.root, ...glRepo, s.dir], { STUB_NO_WORKITEMS: "1" });
  assert.equal(r.code, 0, r.out);
  const calls = s.calls();
  assert.ok(!calls.some((c) => c.argv[0] === "work-items"), "only its help was probed");
  assert.ok(s.helps().some((c) => c.argv[0] === "work-items"));
  const made = creates(calls);
  assert.equal(made.length, 4);
  const t03 = made[3].argv;
  assert.equal(flagValue(t03, "--linked-issues"), "1");
  assert.equal(flagValue(t03, "--link-type"), "relates_to");
  assert.equal(flagValue(t03, "--label"), "task,size:S,priority:P1,risk:high,auth,agent-ready");
  assert.equal(flagValue(t03, "--milestone"), "Auth v2");
  assert.ok(t03.includes("--yes") && t03.includes("--no-editor"));
  assert.ok(!t03.includes("--iteration"));
  const update = calls.find((c) => c.argv[0] === "issue" && c.argv[1] === "update" && c.argv[2] === "4");
  assert.deepEqual(update.argv, ["issue", "update", "4", "--weight", "1", "-R", "group/app"], "label and milestone went in at create");
  assert.match(r.out, /parent not set on T01/);
  assert.match(r.out, /parent not set on T03/);
  assert.match(r.out, /iteration not set on T02/);
  assert.match(s.read(NAMES.T03), /^tracker: https:\/\/gitlab\.com\/group\/app\/-\/issues\/4$/m);
});

test("a glab work-items create without --iteration reports it as not set", () => {
  const s = setup({ plan: (t) => rep(gitlabPlan(t), "labels: [plan, auth]", "labels: [plan, auth]\niteration: 42") });
  const r = s.run(["--execute", "--root", s.root, ...glRepo, s.dir], { STUB_NO_ITERATION: "1" });
  assert.equal(r.code, 0, r.out);
  assert.ok(s.calls().every((c) => !c.argv.includes("--iteration")));
  assert.match(r.out, /iteration not set on T01/);
});

test("a refused blocking link is reported with the client's first error line; Premium is named only for a license error", () => {
  const s = setup({ plan: gitlabPlan });
  const r = s.run(["--execute", "--root", s.root, ...glRepo, s.dir], { STUB_API_FAIL: "1", STUB_LABEL_EXISTS: "1" });
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /T02 filed at https:\/\/gitlab\.com\/group\/app\/-\/work_items\/3, but the blocking link to T01 was not set: 403 blocking links need a Premium plan \(blocking links need GitLab Premium\); the dependency stays in the ticket body/);
  assert.match(r.out, /T03 filed at .*, but the blocking link to T01 was not set/);
  assert.ok(s.read(NAMES.T03).includes("status: filed"));

  const other = setup({ plan: gitlabPlan });
  const r2 = other.run(["--execute", "--root", other.root, ...glRepo, other.dir], { STUB_API_FAIL: "500 internal error" });
  assert.equal(r2.code, 0, r2.out);
  assert.match(r2.out, /but the blocking link to T01 was not set: 500 internal error\n/);
  assert.doesNotMatch(r2.out, /Premium/);

  const noProject = setup({ plan: gitlabPlan });
  const r3 = noProject.run(["--execute", "--root", noProject.root, ...glRepo, noProject.dir], { STUB_PROJECT_FAIL: "1" });
  assert.equal(r3.code, 0, r3.out);
  assert.match(r3.out, /but the blocking link to T01 was not set: 404 Project Not Found \(blocking links need GitLab Premium\)/);
  assert.ok(!noProject.calls().some((c) => c.argv.includes("POST")), "no link call without a project id");
});

test("on GitLab a failing follow-up update is reported, the task stays marked filed, and a re-run creates nothing", () => {
  const s = setup({ plan: gitlabPlan });
  const r = s.run(["--execute", "--root", s.root, ...glRepo, s.dir], { STUB_UPDATE_FAIL: "--weight" });
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /T01 filed at https:\/\/gitlab\.com\/group\/app\/-\/work_items\/2, but labels, milestone, weight was not set: 403 Forbidden: cannot set that\n/);
  for (const n of ["T01", "T02", "T03"]) assert.match(s.read(NAMES[n]), /^status: filed\ntracker: https:\/\/gitlab\.com\//m);
  const before = s.calls().length;
  const again = s.run(["--execute", "--root", s.root, ...glRepo, s.dir]);
  assert.equal(again.code, 0, again.out);
  assert.equal(s.calls().length, before, "nothing is created again");
});

test("on GitLab, --sync updates the filed tickets with issue update and a description file", () => {
  const s = setup({ plan: gitlabPlan });
  assert.equal(s.run(["--execute", "--root", s.root, ...glRepo, s.dir]).code, 0);
  const n = s.calls().length;
  const r = s.run(["--execute", "--sync", "--root", s.root, ...glRepo, s.dir]);
  assert.equal(r.code, 0, r.out);
  const after = s.calls().slice(n).filter((c) => c.argv[0] === "issue" && c.argv[1] === "update");
  assert.deepEqual(after.map((c) => c.argv[2]).sort(), ["1", "2", "3", "4"]);
  assert.ok(after.every((c) => c.argv.includes("--description-file") && c.body));
});
