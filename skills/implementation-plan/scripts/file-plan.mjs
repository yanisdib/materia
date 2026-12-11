#!/usr/bin/env node
// Files a plan directory as a parent issue with child tasks and blocked-by links, on GitHub or GitLab.
// Prints the steps by default; --execute files. The local files stay the offline copy and are never
// moved or deleted: each one gets `status: filed` and `tracker: <url>` the moment its issue exists,
// so a re-run resumes and never files a ticket twice. Zero dependencies, Node >= 18.
// Usage: file-plan.mjs [--tracker github|gitlab] [--repo <slug>] [--root <dir>] [--execute] [--sync] <plan-dir>
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { checkPlan, computeWaves, loadPlan } from "./check-plan.mjs";

const CLIENTS = { github: "gh", gitlab: "glab" };
const ALIASES = { gh: "github", github: "github", glab: "gitlab", gitlab: "gitlab" }; // what --tracker accepts
const INSTALL = {
  gh: "macOS: brew install gh | Windows: winget install --id GitHub.cli | Linux: see https://github.com/cli/cli/releases",
  glab: "macOS: brew install glab | Windows: winget install --id GLab.GLab | Linux: see https://gitlab.com/gitlab-org/cli/-/releases",
};
const WEIGHT = { S: 1, M: 3, L: 5 }; // GitLab weight per size, from the template's size row
// Fixed colors per label family, so a board reads the same in every project.
const LABEL_STYLES = [
  { family: "plan", test: (n) => n === "plan", color: "5319e7", description: "Plan ticket: the parent of a set of tasks" }, // purple: apart from the task family
  { family: "task", test: (n) => n === "task", color: "0e8a16", description: "Task ticket: one reviewable PR" }, // green: the unit of work
  { family: "size", test: (n) => n.startsWith("size:"), color: "c5def5", description: "Expected diff size" }, // pale blue: a neutral measure
  { family: "priority", test: (n) => n.startsWith("priority:"), color: "d93f0b", description: "Priority" }, // orange-red: draws the eye
  { family: "risk", test: (n) => n.startsWith("risk:"), color: "fbca04", description: "Risk of the change" }, // yellow: caution
  { family: "agent", test: (n) => n === "agent-ready", color: "1d76db", description: "An agent can take this task" }, // blue: automation
  { family: "other", test: () => true, color: "ededed", description: "Label from a plan's frontmatter" }, // grey: no meaning of its own
];
// Flags a dry run cannot verify, because the real client does not list them. A real run reads --help instead.
const DRY_UNSUPPORTED = { "work-items create": ["--label", "--milestone", "--output"] };

// ------------------------------------------------------------------- process

const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...opts });

function tryRun(cmd, args, opts = {}) {
  try {
    return { ok: true, out: run(cmd, args, opts) };
  } catch (e) {
    return { ok: false, out: `${e.stdout ?? ""}${e.stderr ?? ""}`.trim() || String(e.message) };
  }
}

// <body of T03> style placeholders stay bare so a dry run reads cleanly.
const shq = (a) => (/^[\w@%+=:,./#<>-]+$/.test(a) || /^<[^<>"]+>$/.test(a) ? a : JSON.stringify(a));

// ------------------------------------------------------------------ arguments

export function parseArgs(argv) {
  const files = [];
  const opts = { execute: false, sync: false, root: process.cwd() };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--execute") opts.execute = true;
    else if (a === "--sync") opts.sync = true;
    else if (a === "--tracker") opts.tracker = argv[++i];
    else if (a === "--repo") opts.repo = argv[++i];
    else if (a === "--root") opts.root = argv[++i];
    else if (a.startsWith("--tracker=")) opts.tracker = a.slice("--tracker=".length);
    else if (a.startsWith("--repo=")) opts.repo = a.slice("--repo=".length);
    else if (a.startsWith("--root=")) opts.root = a.slice("--root=".length);
    else if (a.startsWith("--")) throw new Error(`unknown flag ${a}; see the usage line at the top of this script`);
    else files.push(a);
  }
  return { files, opts };
}

// Reads the remote to guess the tracker and the project slug, so neither has to be typed.
export function detectRemote(url) {
  if (!url) return {};
  const m = url.trim().match(/^(?:git@|https?:\/\/)([^:/]+)[:/](.+?)(?:\.git)?$/);
  if (!m) return {};
  const [, host, slug] = m;
  return { tracker: host === "github.com" ? "gh" : "glab", repo: slug, host };
}

// ---------------------------------------------------------- tickets and bodies

const asList = (v) => (Array.isArray(v) ? v : v ? [v] : []);

export function labelsFor(fm, kind) {
  const own = asList(fm.labels).map(String);
  const out = [];
  if (kind === "plan") {
    out.push("plan", ...own);
  } else {
    out.push("task");
    // A family the plan already labelled by hand is left alone, whatever its spelling.
    for (const [family, value] of [["size", fm.size], ["priority", fm.priority], ["risk", fm.risk]]) {
      // Only a label shaped like the family counts ("size:S", "Priority-High"), not any label that starts with its letters.
      if (value && !own.some((l) => new RegExp(`^${family}[:/\\- ]`, "i").test(l))) out.push(`${family}:${value}`);
    }
    out.push(...own);
    if (fm.route !== "human") out.push("agent-ready");
  }
  return [...new Set(out.filter(Boolean))];
}

export const labelStyle = (name) => LABEL_STYLES.find((s) => s.test(name));

// Tasks in the order they can be filed: by wave, then by id, so every dependency exists before its dependents.
export function orderTasks(tasks, waves = computeWaves(tasks)) {
  return [...tasks].sort((a, b) => (waves.get(a.id) ?? 0) - (waves.get(b.id) ?? 0) || a.id.localeCompare(b.id));
}

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// The tracker body: a status card from the frontmatter, then the file without its frontmatter.
export function renderBody({ kind, fm, body, rel, wave, taskCount, waveCount }) {
  const card =
    kind === "plan"
      ? [`**Plan ${fm.plan}**`, fm.milestone ? `milestone ${fm.milestone}` : "", `${plural(taskCount, "task")} in ${plural(waveCount, "wave")}`]
      : [
          `**${fm.ticket}**`,
          `plan ${fm.plan}`,
          asList(fm.depends_on).length ? `depends on ${asList(fm.depends_on).join(", ")}` : "",
          `wave ${wave}`,
          `size ${fm.size}`,
          fm.priority,
          `risk ${fm.risk}`,
          `route ${fm.route}`,
          `branch \`${fm.branch}\``,
          `PR title \`${fm.pr_title}\``,
        ];
  return `> ${card.filter(Boolean).join(" · ")}\n> Offline copy: \`${rel}\`\n\n${body.trim()}\n`;
}

const titleOf = (t) => (t.kind === "plan" ? `[${t.fm.plan}] ${t.fm.title}` : `[${t.fm.plan}/${t.fm.ticket}] ${t.fm.title}`);

// Sets status: filed and tracker: <url> in the frontmatter, replacing the lines or inserting them after status.
// A file that uses CRLF keeps it.
function markFiled(file, url) {
  const text = fs.readFileSync(file, "utf8");
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const lines = text.split(/\r?\n/);
  const end = lines[0] === "---" ? lines.findIndex((l, i) => i > 0 && l.trimEnd() === "---") : -1;
  if (end < 0) throw new Error(`${file} has no frontmatter to mark as filed`);
  const inFm = (re) => lines.findIndex((l, i) => i > 0 && i < end && re.test(l));
  const s = inFm(/^status:/);
  if (s < 0) lines.splice(1, 0, "status: filed");
  else lines[s] = "status: filed";
  const at = s < 0 ? 1 : s;
  const t = lines.findIndex((l, i) => i > 0 && i < end + (s < 0 ? 1 : 0) && /^tracker:/.test(l));
  if (t >= 0) lines[t] = `tracker: ${url}`;
  else lines.splice(at + 1, 0, `tracker: ${url}`);
  fs.writeFileSync(file, lines.join(eol));
}

// Writes `#<n>` into the Tracker column of the plan's Tasks table. Returns the new text.
export function fillTrackerColumn(text, refs) {
  const lines = text.split("\n");
  const start = lines.findIndex((l) => /^##\s+Tasks\s*$/.test(l));
  if (start < 0) return text;
  let col = -1;
  for (let i = start + 1; i < lines.length && !/^##\s/.test(lines[i]); i++) {
    if (!/^\s*\|/.test(lines[i]) || /^\s*\|[\s|:-]+\|?\s*$/.test(lines[i])) continue;
    const parts = lines[i].split(/(?<!\\)\|/);
    if (col < 0) {
      col = parts.findIndex((p) => p.trim().toLowerCase() === "tracker");
      continue;
    }
    const ref = refs.get(parts[1]?.trim());
    if (ref && col > 0 && col < parts.length - 1 && parts[col].trim() !== ref) {
      parts[col] = ` ${ref} `;
      lines[i] = parts.join("|");
    }
  }
  return lines.join("\n");
}

// The number of an issue from its URL: /issues/N on GitHub, /-/issues/N or /-/work_items/N on GitLab.
const numberFrom = (tracker, url) => (String(url).match(tracker === "github" ? /\/issues\/(\d+)/ : /\/-\/(?:issues|work_items)\/(\d+)/) ?? [])[1] ?? "";

// Label names from `gh label list --json name`, or from glab's table or list: every cell of every line counts.
function parseLabelNames(out) {
  const names = new Set();
  try {
    const j = JSON.parse(out);
    if (Array.isArray(j)) {
      for (const x of j) names.add(String(x.name ?? x).toLowerCase());
      return names;
    }
  } catch {
    // not JSON: read it as text
  }
  for (const line of out.split(/\r?\n/)) {
    for (const cell of line.split(/\t| {2,}/)) {
      const c = cell.replace(/^\s*[-*•]\s*/, "").trim().toLowerCase();
      if (c) names.add(c);
    }
  }
  return names;
}

const firstLine = (s) => String(s).split(/\r?\n/).find((l) => l.trim())?.trim() ?? "";
const ALREADY = /already exist|has already been taken/i; // both trackers' answer to creating a label twice

// Creates the label only when the project lacks it, and never overwrites one that exists.
function ensureLabel(rt, name, argvFor) {
  if (rt.existingLabels()?.has(name.toLowerCase())) return;
  const r = rt.soft(argvFor(rt, name));
  if (!r.ok && !ALREADY.test(r.out)) throw new Error(`${rt.client} label create failed: ${firstLine(r.out)}`);
}

function parseCreated(tracker, out, baseUrl) {
  const re = tracker === "github" ? /https?:\/\/\S*?\/issues\/(\d+)/ : /https?:\/\/\S*?\/-\/(?:issues|work_items)\/(\d+)/;
  const m = out.match(re);
  if (m) return { url: m[0], number: m[1] };
  const brace = out.indexOf("{");
  if (tracker === "gitlab" && brace >= 0) {
    try {
      const j = JSON.parse(out.slice(brace));
      const hit = String(j.web_url ?? "").match(re);
      if (hit) return { url: hit[0], number: hit[1] };
      if (j.iid && baseUrl) return { url: `${baseUrl}/-/work_items/${j.iid}`, number: String(j.iid) };
    } catch {
      // fall through to the error below
    }
  }
  throw new Error(`the client printed no issue URL:\n${out.trim()}\nThe issue may or may not exist; check the project before re-running.`);
}

// ------------------------------------------------------------------- runtime

// One object carries what a step needs. In a dry run `call` records the command and runs nothing.
function makeRuntime({ dry, tracker, repo, root, tmp, milestone, iteration, refs }) {
  const client = CLIENTS[tracker];
  const helpCache = new Map();
  const rt = {
    dry,
    tracker,
    client,
    repo,
    root,
    milestone,
    iteration,
    refs,
    left: [],
    filed: [],
    recorded: [],
    notes: [],
    repoArgs: repo ? ["-R", repo] : [],
    call(argv) {
      if (dry) {
        rt.recorded.push([client, ...argv].map(shq).join(" "));
        return "";
      }
      try {
        return run(client, argv, { cwd: root });
      } catch (e) {
        throw new Error(`${client} ${argv.slice(0, 2).join(" ")} failed: ${`${e.stdout ?? ""}${e.stderr ?? ""}`.trim() || e.message}`);
      }
    },
    soft(argv) {
      if (dry) {
        rt.recorded.push([client, ...argv].map(shq).join(" "));
        return { ok: true, out: "" };
      }
      return tryRun(client, argv, { cwd: root });
    },
    // Does `<client> <words> --help` list the flag? Probed once per run. A dry run assumes yes, bar DRY_UNSUPPORTED.
    supports(words, flag) {
      const key = words.join(" ");
      if (dry) return !(DRY_UNSUPPORTED[key] ?? []).includes(flag);
      if (!helpCache.has(key)) {
        const r = tryRun(client, [...words, "--help"], { cwd: root });
        helpCache.set(key, r.ok ? r.out : "");
      }
      return new RegExp(`(?<![\\w-])${flag}(?![\\w-])`).test(helpCache.get(key));
    },
    bodyFile(t) {
      if (dry) return `<body of ${t.key}>`;
      const f = path.join(tmp, `${t.key}.md`);
      fs.writeFileSync(f, t.render());
      return f;
    },
    bodyText: (t) => (dry ? `<body of ${t.key}>` : t.render()),
    // --description-file when the client lists it, else the text itself.
    bodyArgs(words, t) {
      return rt.supports(words, "--description-file") ? ["--description-file", rt.bodyFile(t)] : ["--description", rt.bodyText(t)];
    },
    // The names of the labels the project already has, lowercased, listed once. null when listing is not
    // possible (a dry run, or a failing client): every label is then created, and "already exists" is fine.
    existingLabels() {
      if (dry) return null;
      if (rt.labelCache === undefined) {
        const argv = tracker === "github" ? ["label", "list", "--limit", "1000", "--json", "name", ...rt.repoArgs] : ["label", "list", "--per-page", "100", ...rt.repoArgs];
        const r = tryRun(client, argv, { cwd: root });
        rt.labelCache = r.ok ? parseLabelNames(r.out) : null;
      }
      return rt.labelCache;
    },
    numberOf: (id) => rt.refs.get(id)?.number ?? `<number of ${id}>`,
    created(out, t) {
      if (dry) return { url: `<url of ${t.key}>`, number: `<number of ${t.key}>` };
      const base = rt.refs.get("plan")?.url.replace(/\/-\/.*$/, "");
      return parseCreated(tracker, out, base);
    },
  };
  return rt;
}

// ------------------------------------------------------------------- GitHub

const github = {
  ensureLabel(rt, name) {
    ensureLabel(rt, name, (r, n) => {
      const style = labelStyle(n);
      const w = ["label", "create"];
      const args = [...w, n, "--color", style.color];
      if (r.supports(w, "--description")) args.push("--description", style.description);
      return [...args, ...r.repoArgs]; // no --force: an existing label keeps its color and description
    });
  },
  create(rt, t, { parent, blockers, onCreated }) {
    const w = ["issue", "create"];
    const args = [...w, "--title", titleOf(t), "--body-file", rt.bodyFile(t)];
    for (const l of t.labels) {
      if (rt.supports(w, "--label")) args.push("--label", l);
      else rt.left.push(`label ${l} not set on ${t.key}: this gh has no issue create --label`);
    }
    if (rt.milestone) {
      if (rt.supports(w, "--milestone")) args.push("--milestone", rt.milestone);
      else rt.left.push(`milestone not set on ${t.key}: this gh has no issue create --milestone`);
    }
    const manual = [];
    if (parent) {
      if (rt.supports(w, "--parent")) args.push("--parent", parent);
      else manual.push(["--parent", parent]);
    }
    if (blockers.length) {
      if (rt.supports(w, "--blocked-by")) args.push("--blocked-by", blockers.join(","));
      else manual.push(["--add-blocked-by", blockers.join(",")]);
    }
    const created = rt.created(rt.call([...args, ...rt.repoArgs]), t);
    onCreated(created); // the file says filed before anything else can fail
    for (const [flag, value] of manual) {
      rt.left.push(`gh issue edit ${created.number} ${flag} ${value}${rt.repo ? ` -R ${rt.repo}` : ""}  (this gh lists no issue create ${flag === "--parent" ? "--parent" : "--blocked-by"})`);
    }
    return created;
  },
  updateBody(rt, t) {
    rt.call(["issue", "edit", rt.numberOf(t.key), "--body-file", rt.bodyFile(t), ...rt.repoArgs]);
  },
};

// ------------------------------------------------------------------- GitLab

const gitlab = {
  ensureLabel(rt, name) {
    ensureLabel(rt, name, (r, n) => {
      const style = labelStyle(n);
      return ["label", "create", "--name", n, "--color", `#${style.color}`, "--description", style.description, ...r.repoArgs];
    });
  },
  // The numeric id of the project, resolved once: the links API wants it as target_project_id.
  projectId(rt) {
    if (!rt.projectCache) {
      const r = rt.soft(["api", `projects/${encodeURIComponent(rt.repo)}`]);
      if (rt.dry) rt.projectCache = { id: "<project id>" };
      else {
        let id = "";
        try {
          id = String(JSON.parse(r.out).id ?? "");
        } catch {
          // reported below
        }
        rt.projectCache = r.ok && id ? { id } : { error: firstLine(r.out) || "the response had no project id" };
      }
    }
    return rt.projectCache;
  },
  create(rt, t, { parent, blockers, onCreated }) {
    if (t.kind === "plan") {
      const w = ["issue", "create"];
      const args = [...w, "--title", titleOf(t), ...rt.bodyArgs(w, t), "--label", t.labels.join(",")];
      if (rt.milestone) args.push("--milestone", rt.milestone);
      const made = rt.created(rt.call([...args, "--yes", "--no-editor", ...rt.repoArgs]), t);
      onCreated(made);
      return made;
    }
    const labels = t.labels.join(",");
    const wi = ["work-items", "create"];
    const ic = ["issue", "create"];
    const passed = { label: false, milestone: false };
    let args;
    if (rt.supports(wi, "--type") && rt.supports(wi, "--parent")) {
      args = [...wi, "--type", "task", "--parent", parent.url, "--title", titleOf(t), ...rt.bodyArgs(wi, t)];
      if (rt.supports(wi, "--label")) (args.push("--label", labels), (passed.label = true));
      if (rt.milestone && rt.supports(wi, "--milestone")) (args.push("--milestone", rt.milestone), (passed.milestone = true));
      if (rt.iteration) {
        if (rt.supports(wi, "--iteration")) args.push("--iteration", rt.iteration);
        else rt.left.push(`iteration not set on ${t.key}: this glab has no work-items create --iteration`);
      }
      if (rt.supports(wi, "--output")) args.push("--output", "json"); // a parseable result when the text output is undocumented
    } else {
      args = [...ic, "--title", titleOf(t), ...rt.bodyArgs(ic, t)];
      if (rt.supports(ic, "--label")) (args.push("--label", labels), (passed.label = true));
      if (rt.milestone && rt.supports(ic, "--milestone")) (args.push("--milestone", rt.milestone), (passed.milestone = true));
      if (rt.supports(ic, "--linked-issues") && rt.supports(ic, "--link-type")) args.push("--linked-issues", parent.number, "--link-type", "relates_to");
      args.push("--yes", "--no-editor");
      rt.left.push(`parent not set on ${t.key}: this glab has no work-items create --type/--parent, so it is an issue linked to the plan; set the parent in GitLab`);
      if (rt.iteration) rt.left.push(`iteration not set on ${t.key}: only glab work-items create takes --iteration`);
    }
    const created = rt.created(rt.call([...args, ...rt.repoArgs]), t);
    onCreated(created); // the file says filed before any follow-up can fail

    // Everything below is a follow-up: a failure is reported and the run goes on, because the issue exists.
    const late = (what, out, hint = "") => rt.left.push(`${t.key} filed at ${created.url}, but ${what} was not set: ${firstLine(out)}${hint}`);

    // What create could not set, through issue update, with only the flags its help lists.
    const uw = ["issue", "update"];
    const flags = [];
    const what = [];
    if (!passed.label) {
      if (rt.supports(uw, "--label")) (flags.push("--label", labels), what.push("labels"));
      else rt.left.push(`labels not set on ${t.key}: ${labels}`);
    }
    if (rt.milestone && !passed.milestone) {
      if (rt.supports(uw, "--milestone")) (flags.push("--milestone", rt.milestone), what.push("milestone"));
      else rt.left.push(`milestone not set on ${t.key}: ${rt.milestone}`);
    }
    if (t.fm.size in WEIGHT) {
      if (rt.supports(uw, "--weight")) (flags.push("--weight", String(WEIGHT[t.fm.size])), what.push("weight"));
      else rt.left.push(`weight not set on ${t.key}: ${WEIGHT[t.fm.size]}`);
    }
    if (flags.length) {
      const r = rt.soft([...uw, created.number, ...flags, ...rt.repoArgs]);
      if (!r.ok) late(what.join(", "), r.out);
    }

    // Blocking links: a failure is a note, and names Premium only when the error points at the license.
    if (blockers.length) {
      const project = gitlab.projectId(rt);
      for (const dep of blockers) {
        const label = `the blocking link to ${dep.id}`;
        const hint = " (blocking links need GitLab Premium); the dependency stays in the ticket body";
        if (project.error) {
          late(label, project.error, /licen[sc]e|premium|403|404/i.test(project.error) ? hint : "");
          continue;
        }
        const enc = encodeURIComponent(rt.repo);
        const r = rt.soft([
          "api", "--method", "POST", `projects/${enc}/issues/${created.number}/links`,
          "-f", `target_project_id=${project.id}`, "-f", `target_issue_iid=${dep.number}`, "-f", "link_type=is_blocked_by",
        ]);
        if (!r.ok) late(label, r.out, /licen[sc]e|premium|403|404/i.test(r.out) ? hint : "");
      }
    }
    return created;
  },
  updateBody(rt, t) {
    const w = ["issue", "update"];
    rt.call([...w, rt.numberOf(t.key), ...rt.bodyArgs(w, t), ...rt.repoArgs]);
  },
};

// ---------------------------------------------------------------------- main

function preflight(tracker) {
  const client = CLIENTS[tracker];
  const v = tryRun(client, ["--version"]);
  if (!v.ok) return `${client} is not installed.\nInstall it: ${INSTALL[client]}\nThen sign in: ${client} auth login`;
  const a = tryRun(client, ["auth", "status"]);
  if (!a.ok) return `${client} is installed but not signed in:\n${a.out}\nSign in: ${client} auth login\nIf it is missing: ${INSTALL[client]}`;
  return null;
}

export function main(argv = process.argv.slice(2), log = console.log) {
  let files, opts;
  try {
    ({ files, opts } = parseArgs(argv));
  } catch (e) {
    log(`ERROR ${e.message}`);
    return 2;
  }
  if (files.length !== 1) {
    log("usage: file-plan.mjs [--tracker github|gitlab] [--repo <slug>] [--root <dir>] [--execute] [--sync] <plan-dir>");
    return 2;
  }
  if (opts.execute && !opts.tracker) {
    log("ERROR pass --tracker github|gitlab: filing needs the user's explicit choice");
    return 2;
  }
  const root = path.resolve(opts.root);

  // 1. Validate before anything leaves the machine.
  const findings = checkPlan(files[0], { root });
  for (const f of findings) log(`${f.level} ${f.id} ${f.file}:${f.line} ${f.message}`);
  const blocking = findings.filter((f) => f.level === "ERROR" || f.id === "IP16");
  if (blocking.length) {
    log(`\n${blocking.length} blocking finding(s) (every ERROR, and IP16 open questions). Nothing was filed. Fix them, re-run check-plan.mjs, then file.`);
    return 1;
  }
  const loaded = loadPlan(files[0]);
  const planDir = loaded.dir;
  const planFm = loaded.plan.fm;

  const tracker = ALIASES[opts.tracker ?? planFm.tracker_kind];
  if (!tracker) {
    log(`ERROR unknown tracker "${opts.tracker}"; use github (gh) or gitlab (glab)`);
    return 2;
  }
  if (opts.tracker && tracker !== planFm.tracker_kind) {
    log(`ERROR --tracker ${opts.tracker} disagrees with tracker_kind: ${planFm.tracker_kind} in plan.md; fix one of them`);
    return 2;
  }
  // Without --repo the project comes from the remote, and only when that remote is on the chosen tracker's host.
  const remote = detectRemote(tryRun("git", ["-C", root, "remote", "get-url", "origin"]).out);
  if (!opts.repo) {
    if (!remote.host) {
      log(`ERROR there is no git remote named origin and no --repo; pass --repo <project> for ${tracker}`);
      return 2;
    }
    if ((tracker === "github") !== (remote.host === "github.com")) {
      log(`ERROR the remote is on ${remote.host}; pass --repo <project> for ${tracker}`);
      return 2;
    }
  }
  const repo = opts.repo ?? remote.repo;

  // 2. The tickets, in filing order.
  const waves = computeWaves(loaded.tasks);
  const waveCount = Math.max(0, ...waves.values());
  const rel = (file) => {
    const r = path.relative(root, file).split(path.sep).join("/");
    return r.startsWith("..") ? file : r;
  };
  const mk = (doc, kind, key) => {
    const t = {
      kind,
      key,
      file: doc.file,
      fm: doc.fm,
      labels: labelsFor(doc.fm, kind),
      filed: doc.fm.status === "filed" && Boolean(doc.fm.tracker),
      // Rendered from the file as it is when a step runs: frontmatter and Tracker column change mid-run.
      render() {
        const cur = loadPlan(planDir);
        const d = kind === "plan" ? cur.plan : cur.tasks.find((x) => x.id === key);
        return renderBody({ kind, fm: d.fm, body: d.body, rel: rel(d.file), wave: waves.get(key), taskCount: loaded.tasks.length, waveCount });
      },
    };
    return t;
  };
  const plan = mk(loaded.plan, "plan", "plan");
  const tasks = orderTasks(loaded.tasks, waves).map((d) => ({ ...mk(d, "task", d.id), deps: d.deps }));
  const all = [plan, ...tasks];
  const refs = new Map();
  for (const t of all) if (t.filed) refs.set(t.key, { url: t.fm.tracker, number: numberFrom(tracker, t.fm.tracker) });

  const milestone = planFm.milestone || "";
  const iteration = planFm.iteration ? String(planFm.iteration) : "";
  const api = tracker === "github" ? github : gitlab;
  const tmp = opts.execute ? fs.mkdtempSync(path.join(os.tmpdir(), "implementation-plan-")) : "";
  const rt = makeRuntime({ dry: !opts.execute, tracker, repo, root, tmp, milestone, iteration, refs });
  if (iteration && tracker === "github") rt.left.push(`iteration ${iteration} not set: GitHub keeps iterations in Projects; set it on the board by hand`);

  // 3. The steps.
  const todo = all.filter((t) => !t.filed);
  const labels = [...new Set(todo.flatMap((t) => t.labels))];
  const planText = () => fs.readFileSync(plan.file, "utf8");
  const trackerRefs = () => new Map(tasks.filter((t) => refs.has(t.key)).map((t) => [t.key, refs.get(t.key).number ? `#${refs.get(t.key).number}` : refs.get(t.key).url]));
  const needsPlanUpdate = todo.length > 0 || opts.sync || fillTrackerColumn(planText(), trackerRefs()) !== planText();
  const steps = [];
  for (const name of labels) steps.push({ title: `ensure label ${name} (created only if missing)`, run: () => api.ensureLabel(rt, name) });
  const createStep = (t) => ({
    title: `create ${t.kind === "plan" ? "plan" : t.key}: ${titleOf(t)}`,
    run() {
      const deps = t.kind === "plan" ? [] : t.deps;
      api.create(rt, t, {
        parent: t.kind === "plan" ? null : tracker === "github" ? rt.numberOf("plan") : refs.get("plan") ?? { url: "<url of plan>", number: "<number of plan>" },
        blockers: tracker === "github" ? deps.map(rt.numberOf) : deps.map((id) => ({ id, number: rt.numberOf(id) })),
        // Called the moment the create output is parsed, before any follow-up call.
        onCreated(created) {
          refs.set(t.key, created);
          if (!rt.dry) {
            markFiled(t.file, created.url);
            rt.filed.push({ key: t.key, url: created.url });
          }
        },
      });
    },
  });
  if (!plan.filed) steps.push(createStep(plan));
  for (const t of tasks) if (!t.filed) steps.push(createStep(t));
  if (needsPlanUpdate) {
    steps.push({
      title: "update the plan body with the Tracker column",
      run() {
        if (!rt.dry) {
          const next = fillTrackerColumn(planText(), trackerRefs());
          if (next !== planText()) fs.writeFileSync(plan.file, next);
        }
        api.updateBody(rt, plan);
      },
    });
  }
  if (opts.sync) {
    for (const t of tasks) if (t.filed) steps.push({ title: `sync the body of ${t.key}`, run: () => api.updateBody(rt, t) });
  }

  const report = () => {
    log("");
    for (const t of all) {
      const r = refs.get(t.key);
      log(`${t.kind === "plan" ? `plan ${planFm.plan}` : t.key}  ${r ? r.url : "(not filed)"}`);
    }
    if (rt.left.length) {
      log("Left to the user:");
      for (const l of rt.left) log(`  - ${l}`);
    }
    log(`Local copies kept in ${planDir}`);
  };

  log(`tracker: ${tracker} (${CLIENTS[tracker]})${repo ? ` · project: ${repo}` : ""} · plan ${planFm.plan} · ${plural(tasks.length, "task")} in ${plural(waveCount, "wave")}`);
  if (steps.length === 0) {
    log("Nothing to file: every ticket is already filed. Pass --sync to push the local bodies to the tracker.");
    report();
    return 0;
  }

  // 4. Dry run: print the steps, make no client call.
  if (!opts.execute) {
    log("Steps, in order. Flags the installed client does not list are dropped when the steps run.");
    log(`Labels: the project's existing labels are listed once (${tracker === "github" ? "gh label list --limit 1000 --json name" : "glab label list --per-page 100"}); only missing ones are created, and none is overwritten.`);
    for (const [i, s] of steps.entries()) {
      rt.recorded.length = 0;
      s.run();
      log(`${String(i + 1).padStart(3)}. ${s.title}`);
      for (const c of rt.recorded) log(`       ${c}`);
    }
    if (rt.left.length) {
      log("Left to the user:");
      for (const l of rt.left) log(`  - ${l}`);
    }
    log("\nNothing filed. Re-run with --execute once the user approves this plan.");
    return 0;
  }

  // 5. Execute.
  const problem = preflight(tracker);
  if (problem) {
    log(`ERROR ${problem}`);
    log("Nothing was filed.");
    fs.rmSync(tmp, { recursive: true, force: true });
    return 2;
  }
  try {
    for (const [i, s] of steps.entries()) {
      try {
        s.run();
      } catch (e) {
        log(`ERROR step ${i + 1} (${s.title}) failed: ${e.message}`);
        log(`Filed so far: ${rt.filed.map((f) => `${f.key} ${f.url}`).join(", ") || "none"}`);
        log(`Remaining: ${steps.slice(i).map((x) => x.title).join("; ")}`);
        log("Filed tickets stay, and their files say so. Fix the cause and re-run: a filed ticket is never filed twice.");
        return 1;
      }
      log(`DONE ${i + 1}/${steps.length} ${s.title}`);
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  report();
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main();
}
