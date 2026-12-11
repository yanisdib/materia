#!/usr/bin/env node
// Checks a plan directory (plan.md + T01-*.md ...) against references/ticket-template.md.
// Zero dependencies, Node >= 18. Usage: check-plan.mjs [--root <repo-dir>] <plan-dir> [<plan-dir> ...]
// Output: `LEVEL ID file:line message`, then `<n> error(s), <m> warning(s)`. Exit 1 on any ERROR.
//
// Where the template does not say which ID a finding belongs to, this file decides:
//  - a bad `Change` value in a Files table is IP02 (an allowed-set value), not IP17: IP17 is the
//    WARN about paths that do not exist, and a bad value is a structural ERROR;
//  - a Files table with the wrong columns is IP02 as well; a Tests table, Tasks table and Coverage
//    table with the wrong columns are IP08, IP14 and IP15, the rules that own them.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const PLAN_SECTIONS = [
  "Context",
  "Feature map",
  "Dependency graph",
  "Tasks",
  "Coverage",
  "Definition of Done",
  "Open questions",
  "Sources",
];
// "Risk and rollback" sits between Verification and Definition of Done; it is required only when risk is medium or high.
export const TASK_SECTIONS = [
  "Context",
  "Decisions",
  "Feature map",
  "Behavior",
  "Interfaces",
  "Files",
  "Acceptance criteria",
  "Tests",
  "Verification",
  "Risk and rollback",
  "Definition of Done",
  "Boundaries",
  "Sources",
];
const OPTIONAL_TASK_SECTION = "Risk and rollback";

const LINE_MAX = 199; // the user's cap: fewer than 200 lines, frontmatter included
const MIN_CRITERIA = 2; // a happy path and a failure, at the very least
const STATUSES = ["draft", "filed"]; // draft until the filing script adds the tracker URL
const TRACKER_KINDS = ["github", "gitlab"]; // the two trackers file-plan.mjs can drive
const SIZES = ["S", "M", "L"]; // the template's size scale; past L the task is split
const PRIORITIES = ["P0", "P1", "P2", "P3"]; // the template's priority scale
const RISKS = ["low", "medium", "high"]; // the template's risk scale
const ROUTES = ["implementer/medium", "implementer/high", "scout/low", "human"]; // the model-router routes plus human
const CHANGES = ["new", "changed", "deleted"]; // what a task may do to a file
const FILES_BUDGET = { S: 3, M: 6, L: 10 }; // the template's file ceiling per size
const TICKET_RE = /^T\d{2}$/; // T plus two digits, the file name's prefix
const PLAN_RE = /^\d{3}$/; // three digits, the directory's prefix
const MEDIUM_UP = ["medium", "high"]; // risks that require a "Risk and rollback" section
// Diagram kinds that render on both GitHub and GitLab; experimental kinds are left out on purpose.
const DIAGRAMS = ["flowchart", "graph", "sequenceDiagram", "stateDiagram-v2", "erDiagram", "classDiagram", "gantt", "pie"];
const PLAN_REQUIRED = ["plan", "title", "status", "tracker_kind", "sources"]; // IP01, plan
const TASK_REQUIRED = ["ticket", "plan", "title", "status", "depends_on", "size", "priority", "risk", "route", "branch", "pr_title", "sources"]; // IP01, task
// The seven fixed Definition of Done items, by their bold tag.
export const DOD_TAGS = ["Tests pass", "No weakened tests", "Lint and types", "AC traced", "CI and review", "Docs", "Scope"];
export const TASKS_COLUMNS = ["ID", "Title", "Depends on", "Wave", "Size", "Priority", "Risk", "Route", "Tracker"];
const FILES_COLUMNS = ["Path", "Change", "What"];
const TESTS_COLUMNS = ["AC", "File", "Test name"];
const COVERAGE_COLUMNS = ["Requirement", "Source", "Tasks"];
const PLACEHOLDER = /(\bTODO\b|\bTBD\b|NEEDS CLARIFICATION|\?{3}|<…>|<\.\.\.>|<[A-Za-z][A-Za-z0-9 _.|/-]*>)/;
// Words that make a criterion unverifiable: no command settles them. "fast-forward" is a git term, not a speed claim.
const VAGUE = /\b(fast(?!-)|slow|robust|properly|correctly|as expected|user-friendly|intuitive|seamless|scalable|efficient|performant|gracefully|reasonable|appropriate|nicely|modern)\b/i;
// EARS: the trigger forms, and the ubiquitous form "THE <name> SHALL ...".
const EARS = /\b(WHEN|WHILE|WHERE|IF)\b[\s\S]*\bSHALL\b|\bTHE\b[\s\S]*\bSHALL\b/;
// Appends conflict trivially and every user-facing task touches the changelog, so it counts toward neither IP18 nor IP19.
const CHANGELOG = /^(CHANGELOG|CHANGES|HISTORY|NEWS)(\.[a-z]+)?$/i;
// Markup that looks like a placeholder but is not: HTML tags, and generics such as Promise<void>.
const HTML_TAG = /<\/?(br|sub|sup|b|i|em|kbd|details|summary)\s*\/?>/gi;
const GENERIC = /(?<=[\w$])<[^<>\n]*>/g;
const GWT = /\bGiven\b[\s\S]*\bWhen\b[\s\S]*\bThen\b/;
const URLISH = /^(https?:|\/\/|[a-z]+:\/\/)/i;

// ---------------------------------------------------------------- frontmatter

// Cuts a trailing `# comment`: a # outside quotes, at the start or after whitespace.
function stripComment(s) {
  let quote = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quote) {
      if (c === quote) quote = null;
    } else if ((c === '"' || c === "'") && (i === 0 || /[\s[,]/.test(s[i - 1]))) {
      quote = c;
    } else if (c === "#" && (i === 0 || /\s/.test(s[i - 1]))) {
      return s.slice(0, i);
    }
  }
  return s;
}

function unquote(v) {
  v = v.trim();
  if (/^".*"$/.test(v)) return v.slice(1, -1).replace(/\\"/g, '"');
  if (/^'.*'$/.test(v)) return v.slice(1, -1).replace(/''/g, "'");
  return v;
}

// Splits `a, "b, c", d` on the commas outside quotes.
function splitList(s) {
  const out = [];
  let cur = "";
  let quote = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quote) {
      if (c === quote) quote = null;
      cur += c;
    } else if ((c === '"' || c === "'") && cur.trim() === "") {
      quote = c;
      cur += c;
    } else if (c === ",") {
      out.push(cur);
      cur = "";
    } else {
      cur += c;
    }
  }
  out.push(cur);
  return out.map(unquote).filter(Boolean);
}

// YAML subset: `key: value`, inline [a, b], block `- item` lists, quoted strings, `#` comments.
// Every scalar stays a string, so `plan: 004` keeps its zeros. fieldLine maps a key to its 1-based line.
export function parseFrontmatter(text) {
  const lines = text.split(/\r?\n/);
  if (lines[0].trimEnd() !== "---") return null;
  const end = lines.findIndex((l, i) => i > 0 && l.trimEnd() === "---");
  if (end === -1) return null;
  const fields = {};
  const fieldLine = {};
  let key = null;
  for (let i = 1; i < end; i++) {
    const raw = stripComment(lines[i]);
    const item = raw.match(/^\s+-\s*(.*)$/);
    if (item && key && (fields[key] === "" || Array.isArray(fields[key]))) {
      if (!Array.isArray(fields[key])) fields[key] = [];
      fields[key].push(unquote(item[1]));
      continue;
    }
    const m = raw.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (!m) continue;
    key = m[1];
    fieldLine[key] = i + 1;
    const value = m[2].trim();
    fields[key] = /^\[.*\]$/.test(value) ? splitList(value.slice(1, -1)) : unquote(value);
  }
  return { fields, fieldLine, bodyStart: end + 1, end, lines };
}

const asList = (v) => (Array.isArray(v) ? v : v ? [v] : []);

// ------------------------------------------------------------------- parsing

// A parsed ticket file. lines holds every line of the file, frontmatter included, so a line count is exact.
function parseDoc(file, text) {
  const info = parseFrontmatter(text);
  const lines = text.split(/\r?\n/);
  if (lines.length && lines.at(-1) === "") lines.pop();
  const bodyStart = info ? info.bodyStart : 0;
  return {
    file,
    fm: info ? info.fields : {},
    hasFm: Boolean(info),
    fieldLine: info ? info.fieldLine : {},
    bodyStart,
    lines,
    body: lines.slice(bodyStart).join("\n"),
  };
}

// Marks the lines inside a fenced block, the fence lines included.
function fenceMask(lines, from = 0) {
  const mask = new Array(lines.length).fill(false);
  let open = null;
  for (let i = from; i < lines.length; i++) {
    const m = lines[i].match(/^\s*(```+|~~~+)/);
    if (m) {
      if (!open) {
        open = m[1];
        mask[i] = true;
        continue;
      }
      if (m[1][0] === open[0] && m[1].length >= open.length) {
        open = null;
        mask[i] = true;
        continue;
      }
    }
    if (open) mask[i] = true;
  }
  return mask;
}

export function fences(lines) {
  const out = [];
  let open = null;
  for (const [i, line] of lines.entries()) {
    const m = line.match(/^\s*(```+|~~~+)\s*([A-Za-z0-9_-]*)/);
    if (m) {
      if (!open) {
        open = { lang: m[2] || "", start: i, fence: m[1], body: [] };
        continue;
      }
      if (m[1][0] === open.fence[0] && m[1].length >= open.fence.length) {
        out.push(open);
        open = null;
        continue;
      }
    }
    if (open) open.body.push(line);
  }
  if (open) out.push(open);
  return out;
}

// `## ` headings outside fenced blocks. Each section's line k is on file line section.line + 1 + k.
function sectionsOf(doc) {
  const mask = fenceMask(doc.lines, doc.bodyStart);
  const heads = [];
  for (let i = doc.bodyStart; i < doc.lines.length; i++) {
    const m = !mask[i] && doc.lines[i].match(/^##\s+(.+?)\s*$/);
    if (m) heads.push({ heading: m[1], index: i });
  }
  const list = heads.map((h, n) => {
    const stop = n + 1 < heads.length ? heads[n + 1].index : doc.lines.length;
    return { heading: h.heading, index: h.index, line: h.index + 1, end: stop, lines: doc.lines.slice(h.index + 1, stop) };
  });
  return { list, mask, firstIndex: heads.length ? heads[0].index : doc.lines.length };
}

const stripTicks = (s) => s.replace(/`/g, "").trim();
const stripInlineCode = (line) => line.replace(/`[^`]*`/g, "``");

function splitRow(row) {
  return row
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split(/(?<!\\)\|/)
    .map((c) => c.replace(/\\\|/g, "|").trim());
}

// The first table outside a fence: { header, rows: [{ cells, line }] }, or null.
function tableOf(sec) {
  const mask = fenceMask(sec.lines);
  const rows = [];
  for (const [k, line] of sec.lines.entries()) {
    if (mask[k] || !/^\s*\|/.test(line)) {
      if (rows.length) break;
      continue;
    }
    if (/^\s*\|[\s|:-]+\|?\s*$/.test(line)) continue;
    rows.push({ cells: splitRow(line), line: sec.line + 1 + k });
  }
  if (!rows.length) return null;
  return { header: rows[0].cells, rows: rows.slice(1) };
}

const sameHeader = (got, want) => got.length === want.length && got.every((h, i) => stripTicks(h).toLowerCase() === want[i].toLowerCase());

// First token of a mermaid block, skipping blank lines, %% directives and a --- config header.
function mermaidKind(body) {
  let i = 0;
  if (body[0]?.trim() === "---") {
    const close = body.findIndex((l, n) => n > 0 && l.trim() === "---");
    if (close > 0) i = close + 1;
  }
  for (; i < body.length; i++) {
    const t = body[i].trim();
    if (t && !t.startsWith("%%")) return t.split(/[\s;]/)[0];
  }
  return "";
}

// ---------------------------------------------------------------- plan model

// dir may be a file inside the plan directory. Never throws: a missing directory gives plan: null.
export function loadPlan(dir) {
  let d = dir;
  try {
    if (fs.statSync(d).isFile()) d = path.dirname(d);
  } catch {
    return { dir: d, plan: null, tasks: [] };
  }
  const read = (name) => parseDoc(path.join(d, name), fs.readFileSync(path.join(d, name), "utf8"));
  const names = fs.readdirSync(d).sort();
  const plan = names.includes("plan.md") ? read("plan.md") : null;
  const tasks = names
    .filter((n) => /^T\d{2}-.*\.md$/.test(n))
    .map((name) => {
      const doc = read(name);
      const id = typeof doc.fm.ticket === "string" && TICKET_RE.test(doc.fm.ticket) ? doc.fm.ticket : name.slice(0, 3);
      return { ...doc, name, id, deps: asList(doc.fm.depends_on).map(String) };
    });
  return { dir: d, plan, tasks };
}

const idOf = (t) => t.id ?? t.ticket ?? t.fm?.ticket;
const depsOf = (t) => asList(t.deps ?? t.dependsOn ?? t.depends_on ?? t.fm?.depends_on).map(String);

// wave = 1 with no dependencies, else 1 + the highest wave among them. Returns a Map of id -> wave.
// A dependency that is unknown or part of a cycle counts as wave 0, so this never loops.
export function computeWaves(tasks) {
  const byId = new Map(tasks.map((t) => [idOf(t), t]));
  const waves = new Map();
  const visiting = new Set();
  const wave = (id) => {
    if (waves.has(id)) return waves.get(id);
    if (!byId.has(id) || visiting.has(id)) return 0;
    visiting.add(id);
    const w = 1 + Math.max(0, ...depsOf(byId.get(id)).map(wave));
    visiting.delete(id);
    waves.set(id, w);
    return w;
  };
  for (const id of byId.keys()) wave(id);
  return waves;
}

function findCycle(tasks) {
  const byId = new Map(tasks.map((t) => [idOf(t), t]));
  const state = new Map();
  const visit = (id, trail) => {
    if (state.get(id) === "done" || !byId.has(id)) return null;
    if (state.get(id) === "open") return [...trail.slice(trail.indexOf(id)), id];
    state.set(id, "open");
    for (const d of depsOf(byId.get(id))) {
      const c = visit(d, [...trail, id]);
      if (c) return c;
    }
    state.set(id, "done");
    return null;
  };
  for (const id of byId.keys()) {
    const c = visit(id, []);
    if (c) return c;
  }
  return null;
}

// ------------------------------------------------------------------- checks

const textOf = (lines) => lines.join("\n");

// Reads `## Dependency graph`: the edges, where each T node was declared, and which ones appear at all.
function parseGraph(sec) {
  const edges = new Set();
  const seen = new Set();
  const decls = new Map(); // id -> [wave or null]
  const stack = [];
  const arrow = /\s*(?:-->|-\.->|==>)\s*(?:\|[^|]*\|)?\s*/;
  const labels = /\["(?:[^"\\]|\\.)*"\]|\[[^\]]*\]|\(\([^)]*\)\)|\([^)]*\)|\{[^}]*\}/g;
  for (const block of fences(sec.lines).filter((b) => b.lang === "mermaid")) {
    for (const line of block.body) {
      if (line.trim().startsWith("%%")) continue; // a Mermaid comment
      const sub = line.match(/^\s*subgraph\s+([A-Za-z0-9_-]+)/);
      if (sub) {
        const w = sub[1].match(/^W(\d+)$/);
        stack.push(w ? Number(w[1]) : null);
        continue;
      }
      if (/^\s*end\s*$/.test(line)) {
        stack.pop();
        continue;
      }
      const cleaned = line.replace(labels, "").replace(/;/g, "");
      const parts = cleaned.split(arrow);
      const groups = parts.map((p) =>
        p
          .split("&")
          .map((n) => (n.trim().match(/^(T\d{2})\b/) ?? [])[1])
          .filter(Boolean),
      );
      for (const g of groups) for (const id of g) seen.add(id);
      for (let i = 0; i + 1 < groups.length; i++) for (const a of groups[i]) for (const b of groups[i + 1]) edges.add(`${a}>${b}`);
      if (parts.length === 1) {
        const wave = [...stack].reverse().find((w) => w !== null) ?? null;
        for (const id of groups[0]) decls.set(id, [...(decls.get(id) ?? []), wave]);
      }
    }
  }
  return { edges, seen, decls };
}

const refNumber = (url) => (String(url).match(/\/(\d+)(?:[?#].*)?$/) ?? [])[1] ?? "";
const sameRef = (cell, url) => (cell.startsWith("#") ? cell.slice(1) === refNumber(url) : cell === url);

export function checkPlan(dir, opts = {}) {
  const root = opts.root ?? process.cwd();
  const exists = opts.exists ?? ((p) => fs.existsSync(path.resolve(root, p)));
  const out = [];
  const add = (level) => (id, file, line, message) => out.push({ level, id, file, line, message });
  const err = add("ERROR");
  const warn = add("WARN");

  const { dir: planDir, plan, tasks } = loadPlan(dir);
  if (!plan) {
    err("IP01", path.join(planDir, "plan.md"), 0, "plan.md not found; a plan directory holds plan.md and one T<nn>-<slug>.md per task");
    return out;
  }
  const waves = computeWaves(tasks);
  const taskIds = new Set(tasks.map((t) => t.id));

  // Checks every ticket shares: IP01 keys, IP03 headings, IP04 length, IP05 placeholders. Returns the sections.
  const common = (doc, kind) => {
    const file = doc.file;
    const f = doc.fm;
    if (!doc.hasFm) err("IP01", file, 1, "missing YAML frontmatter between --- lines");
    for (const key of kind === "plan" ? PLAN_REQUIRED : TASK_REQUIRED) {
      const v = f[key];
      const empty = v === undefined || (key === "depends_on" ? false : Array.isArray(v) ? v.length === 0 : String(v).trim() === "");
      if (doc.hasFm && empty) err("IP01", file, doc.fieldLine[key] ?? 2, `frontmatter is missing ${key}`);
    }

    // IP04: counted like wc -l (parseDoc drops the empty element after a final newline). Filing inserts
    // `tracker: <url>` when the key is absent, so a draft without it is counted one line longer.
    // The cap is fewer than 200 lines: at most 199 filed, at most 198 for a draft with no tracker key.
    const reserve = doc.hasFm && !("tracker" in f) ? 1 : 0;
    const count = doc.lines.length + reserve;
    if (count > LINE_MAX) {
      const shown = reserve ? `${doc.lines.length} lines, plus the tracker line filing adds` : `${doc.lines.length} lines`;
      const advice = kind === "plan" ? "Split the plan into two plans, the second depending on the first." : "Split the task at a seam in its feature map.";
      err("IP04", file, LINE_MAX + 1, `${shown}; the cap is fewer than 200 lines, frontmatter included. ${advice}`);
    }

    // IP03: title, outcome line, headings once each and in order
    const secs = sectionsOf(doc);
    const known = kind === "plan" ? PLAN_SECTIONS : TASK_SECTIONS;
    const required = kind === "plan" ? PLAN_SECTIONS : TASK_SECTIONS.filter((h) => h !== OPTIONAL_TASK_SECTION);
    const titleAt = doc.lines.findIndex((l, i) => i >= doc.bodyStart && l.trim());
    const titleRe = kind === "plan" ? /^#\s+Plan\s+(\d{3})\s+(?:—|-)\s+\S/ : /^#\s+(T\d{2})\s+(?:—|-)\s+\S/;
    const tm = titleAt >= 0 ? doc.lines[titleAt].match(titleRe) : null;
    if (!tm) {
      err("IP03", file, titleAt >= 0 ? titleAt + 1 : doc.bodyStart + 1, kind === "plan" ? 'the title must be "# Plan <nnn> — <title>"' : 'the title must be "# <Tnn> — <title>"');
    } else if (tm[1] !== (kind === "plan" ? f.plan : f.ticket)) {
      err("IP03", file, titleAt + 1, `the title names ${tm[1]} but the frontmatter says ${kind === "plan" ? f.plan : f.ticket}`);
    }
    const tag = kind === "plan" ? "Outcome" : "Goal";
    const hasTag = doc.lines.slice(titleAt + 1, secs.firstIndex).some((l) => new RegExp(`^\\*\\*${tag}\\.\\*\\*\\s*\\S`).test(l));
    if (!hasTag) err("IP03", file, titleAt >= 0 ? titleAt + 2 : doc.bodyStart + 1, `no **${tag}.** line between the title and the first ## heading`);
    const by = new Map();
    for (const s of secs.list) if (!by.has(s.heading)) by.set(s.heading, s);
    for (const want of required) {
      const n = secs.list.filter((s) => s.heading === want).length;
      if (n === 0) err("IP03", file, doc.bodyStart + 1, `missing section "## ${want}"`);
      else if (n > 1) err("IP03", file, by.get(want).line, `section "## ${want}" appears ${n} times`);
    }
    if (kind === "task" && secs.list.filter((s) => s.heading === OPTIONAL_TASK_SECTION).length > 1) {
      err("IP03", file, by.get(OPTIONAL_TASK_SECTION).line, `section "## ${OPTIONAL_TASK_SECTION}" appears more than once`);
    }
    const order = [...by.keys()].filter((h) => known.includes(h));
    const expected = known.filter((h) => order.includes(h));
    for (const [i, h] of order.entries()) {
      if (h !== expected[i]) {
        err("IP03", file, by.get(h).line, `section "## ${h}" is out of order; expected "## ${expected[i]}" here`);
        break;
      }
    }

    // IP05: placeholders outside code; "## Open questions" is where naming the gap belongs.
    const oq = by.get("Open questions");
    for (let i = doc.bodyStart; i < doc.lines.length; i++) {
      if (secs.mask[i] || (oq && i >= oq.index && i < oq.end)) continue;
      let line = stripInlineCode(doc.lines[i]).replace(HTML_TAG, "");
      for (let before = ""; before !== line; ) {
        before = line;
        line = line.replace(GENERIC, ""); // repeated, so Map<string, List<X>> goes inside out
      }
      const m = line.match(PLACEHOLDER);
      if (m) err("IP05", file, i + 1, `placeholder "${m[1].trim()}" left in the ticket; resolve it or move it to "## Open questions"`);
    }
    return { secs, by };
  };

  // IP06 and IP09 helpers
  const needDiagram = (doc, by, name, onlyFlow = false) => {
    const s = by.get(name);
    if (!s) return;
    const blocks = fences(s.lines).filter((b) => b.lang === "mermaid");
    if (!blocks.length) {
      err("IP06", doc.file, s.line, `"## ${name}" has no \`\`\`mermaid block`);
      return;
    }
    for (const b of blocks) {
      const kind = mermaidKind(b.body);
      if (!DIAGRAMS.includes(kind)) err("IP06", doc.file, s.line + 1 + b.start, `diagram kind "${kind}" is not one both trackers render; use one of ${DIAGRAMS.join(", ")}`);
    }
    if (onlyFlow && !blocks.some((b) => ["flowchart", "graph"].includes(mermaidKind(b.body)))) {
      err("IP06", doc.file, s.line, `"## ${name}" must be a flowchart`);
    }
  };
  const needFence = (doc, by, name, what) => {
    const s = by.get(name);
    if (s && fences(s.lines).length === 0) err("IP09", doc.file, s.line, `"## ${name}" has no fenced block; it must hold ${what}`);
  };

  // ------------------------------------------------------------------ plan.md
  const pf = plan.fm;
  const { by: pBy } = common(plan, "plan");
  const planFile = plan.file;
  const pline = (k) => plan.fieldLine[k] ?? 2;
  if (pf.plan && !PLAN_RE.test(String(pf.plan))) err("IP02", planFile, pline("plan"), `plan "${pf.plan}" must be three digits`);
  if (pf.status && !STATUSES.includes(pf.status)) err("IP02", planFile, pline("status"), `status "${pf.status}" must be one of ${STATUSES.join(", ")}`);
  if (pf.tracker_kind && !TRACKER_KINDS.includes(pf.tracker_kind)) err("IP02", planFile, pline("tracker_kind"), `tracker_kind "${pf.tracker_kind}" must be one of ${TRACKER_KINDS.join(", ")}`);
  if ("iteration" in pf) {
    if (!/^[1-9]\d*$/.test(String(pf.iteration))) err("IP02", planFile, pline("iteration"), `iteration "${pf.iteration}" must be a positive integer (a GitLab iteration id)`);
    else if (pf.tracker_kind === "github") warn("IP02", planFile, pline("iteration"), "GitHub keeps iterations in Projects; set it on the board by hand");
  }
  const checkTracker = (doc) => {
    const tracker = typeof doc.fm.tracker === "string" ? doc.fm.tracker : "";
    if (doc.fm.status === "filed" && !tracker) err("IP02", doc.file, doc.fieldLine.status ?? 2, "status is filed but there is no tracker URL");
    if (tracker && doc.fm.status !== "filed") err("IP02", doc.file, doc.fieldLine.tracker ?? 2, `tracker is set but status is "${doc.fm.status}"; set status: filed`);
    if (tracker && !URLISH.test(tracker)) err("IP02", doc.file, doc.fieldLine.tracker ?? 2, `tracker "${tracker}" is not a URL`);
  };
  checkTracker(plan);
  const dirName = path.basename(path.resolve(planDir));
  if (pf.plan && !dirName.startsWith(`${pf.plan}-`)) warn("IP02", planFile, pline("plan"), `directory "${dirName}" should start with "${pf.plan}-"`);

  needDiagram(plan, pBy, "Feature map");
  needDiagram(plan, pBy, "Dependency graph", true);
  needFence(plan, pBy, "Definition of Done", "the end-to-end commands");

  // IP16
  const oq = pBy.get("Open questions");
  if (oq && !/^none\.?$/i.test(textOf(oq.lines).trim())) warn("IP16", planFile, oq.line, "open questions remain; filing is blocked until they are answered");

  // -------------------------------------------------------------- task files
  const seenTicket = new Map();
  const info = new Map(); // id -> { task, files: [{path, change, line}] }
  for (const t of tasks) {
    const f = t.fm;
    const tl = (k) => t.fieldLine[k] ?? 2;
    const { by } = common(t, "task");

    // IP02
    if (f.ticket && !TICKET_RE.test(f.ticket)) err("IP02", t.file, tl("ticket"), `ticket "${f.ticket}" must be T plus two digits`);
    if (f.ticket && !t.name.startsWith(`${f.ticket}-`)) err("IP02", t.file, tl("ticket"), `file name ${t.name} must start with "${f.ticket}-"`);
    if (f.ticket && seenTicket.has(f.ticket)) err("IP02", t.file, tl("ticket"), `ticket ${f.ticket} is also declared by ${seenTicket.get(f.ticket)}`);
    else if (f.ticket) seenTicket.set(f.ticket, t.name);
    if (f.plan && !PLAN_RE.test(String(f.plan))) err("IP02", t.file, tl("plan"), `plan "${f.plan}" must be three digits`);
    else if (f.plan && pf.plan && f.plan !== pf.plan) err("IP02", t.file, tl("plan"), `plan ${f.plan} does not match plan.md, which is plan ${pf.plan}`);
    const oneOf = (key, set) => {
      if (f[key] && !set.includes(f[key])) err("IP02", t.file, tl(key), `${key} "${f[key]}" must be one of ${set.join(", ")}`);
    };
    oneOf("status", STATUSES);
    oneOf("size", SIZES);
    oneOf("priority", PRIORITIES);
    oneOf("risk", RISKS);
    oneOf("route", ROUTES);
    checkTracker(t);

    // IP06, IP09
    needDiagram(t, by, "Feature map");
    needDiagram(t, by, "Behavior");
    needFence(t, by, "Verification", "the commands that prove the work");
    needFence(t, by, "Interfaces", "the exact shapes");

    // IP07, IP08
    const ac = by.get("Acceptance criteria");
    const list = [];
    if (ac) {
      let open = false;
      for (const [k, line] of ac.lines.entries()) {
        if (/^\s*(```+|~~~+)/.test(line)) continue;
        const m = line.match(/^\s*(?:[-*]\s+)?AC(\d+)\.\s+(.*)$/);
        if (m) {
          list.push({ n: Number(m[1]), body: m[2], line: ac.line + 1 + k });
          open = true;
        } else if (!line.trim()) open = false;
        else if (open) list.at(-1).body += ` ${line.trim()}`;
      }
      if (list.length < MIN_CRITERIA) err("IP07", t.file, ac.line, `${list.length} acceptance criteria; at least ${MIN_CRITERIA} are required, one per line as "AC1. ..."`);
      if (list.some((c, i) => c.n !== i + 1)) err("IP07", t.file, ac.line, `criteria are numbered ${list.map((c) => c.n).join(", ")}; number them AC1 upward with no gaps`);
      for (const c of list) {
        if (!EARS.test(c.body) && !GWT.test(c.body)) err("IP07", t.file, c.line, `AC${c.n} is in neither EARS nor Given/When/Then form`);
        const v = c.body.match(VAGUE);
        if (v) err("IP07", t.file, c.line, `AC${c.n} says "${v[1]}"; replace it with the number or the observable behavior`);
      }
    }
    const tests = by.get("Tests");
    if (tests) {
      const tbl = tableOf(tests);
      if (!tbl || !sameHeader(tbl.header, TESTS_COLUMNS)) {
        err("IP08", t.file, tests.line, `"## Tests" needs a table with columns ${TESTS_COLUMNS.join(" | ")}`);
      } else {
        const covered = new Set();
        for (const r of tbl.rows) {
          const id = stripTicks(r.cells[0] ?? "");
          const name = stripTicks(r.cells[2] ?? "");
          if (!/^AC\d+$/.test(id)) err("IP08", t.file, r.line, `test row names "${id}", which is not an AC id`);
          else if (!name.startsWith(id) || /\d/.test(name.charAt(id.length))) err("IP08", t.file, r.line, `test name "${name}" must start with ${id}`);
          else covered.add(id);
        }
        for (const c of list) if (!covered.has(`AC${c.n}`)) err("IP08", t.file, tests.line, `AC${c.n} has no test row whose name starts with AC${c.n}`);
      }
    }

    // IP10, IP11, IP12
    const dod = by.get("Definition of Done");
    if (dod) {
      for (const tagName of DOD_TAGS) {
        const re = new RegExp(`^\\s*-\\s+\\[[ xX]\\]\\s*\\*\\*${tagName}\\*\\*`);
        if (!dod.lines.some((l) => re.test(l))) err("IP10", t.file, dod.line, `Definition of Done has no checklist item tagged **${tagName}**`);
      }
      // The seven items keep the template's order.
      const at = DOD_TAGS.map((tagName) => dod.lines.findIndex((l) => new RegExp(`^\\s*-\\s+\\[[ xX]\\]\\s*\\*\\*${tagName}\\*\\*`).test(l)));
      const present = at.filter((i) => i >= 0);
      if (present.some((i, n) => n > 0 && i < present[n - 1])) err("IP10", t.file, dod.line, `the Definition of Done items are out of order; use ${DOD_TAGS.join(", ")}`);
    }
    const bounds = by.get("Boundaries");
    if (bounds) {
      for (const key of ["Always", "Ask first", "Never"]) {
        const re = new RegExp(`^\\s*(?:[-*]\\s+)?\\**${key.replace(" ", "\\s+")}\\b`, "i");
        if (!bounds.lines.some((l) => re.test(l))) err("IP11", t.file, bounds.line, `"## Boundaries" has no "${key}" line`);
      }
    }
    if (MEDIUM_UP.includes(f.risk) && !by.has(OPTIONAL_TASK_SECTION)) {
      err("IP12", t.file, tl("risk"), `risk is ${f.risk}, so "## ${OPTIONAL_TASK_SECTION}" is required`);
    }

    // Files table: IP02 for its shape and values; IP19 for its length.
    const files = [];
    const fs_ = by.get("Files");
    if (fs_) {
      const tbl = tableOf(fs_);
      if (!tbl || !sameHeader(tbl.header, FILES_COLUMNS)) {
        err("IP02", t.file, fs_.line, `"## Files" needs a table with columns ${FILES_COLUMNS.join(" | ")}`);
      } else {
        for (const r of tbl.rows) {
          const p = stripTicks(r.cells[0] ?? "");
          const change = stripTicks(r.cells[1] ?? "");
          if (!CHANGES.includes(change)) err("IP02", t.file, r.line, `Change "${change}" for ${p} must be one of ${CHANGES.join(", ")}`);
          files.push({ path: p, change, line: r.line });
        }
        const budget = FILES_BUDGET[f.size];
        const counted = files.filter((x) => !CHANGELOG.test(path.basename(x.path))).length;
        if (budget && counted > budget) warn("IP19", t.file, fs_.line, `${counted} files for size ${f.size} (the changelog does not count), which allows ${budget}; resize or split the task`);
      }
    }
    info.set(t.id, { task: t, files });
  }

  // ----------------------------------------------------------- cross-checks
  // IP13
  for (const t of tasks) {
    for (const d of t.deps) {
      if (d === t.id) err("IP13", t.file, t.fieldLine.depends_on ?? 2, `${t.id} depends on itself`);
      else if (!taskIds.has(d)) err("IP13", t.file, t.fieldLine.depends_on ?? 2, `${t.id} depends on ${d}, which is not a task in this plan`);
    }
  }
  const cycle = findCycle(tasks.map((t) => ({ ...t, deps: t.deps.filter((d) => d !== t.id) })));
  if (cycle) err("IP13", planFile, 1, `dependency cycle: ${cycle.join(" -> ")}`);

  // IP14: the Tasks table, the graph, the waves
  const tasksSec = pBy.get("Tasks");
  if (tasksSec) {
    const tbl = tableOf(tasksSec);
    if (!tbl || !sameHeader(tbl.header, TASKS_COLUMNS)) {
      err("IP14", planFile, tasksSec.line, `"## Tasks" needs a table with columns ${TASKS_COLUMNS.join(" | ")}`);
    } else {
      const rowIds = new Set();
      for (const r of tbl.rows) {
        const [id, , depCell, waveCell, size, priority, risk, route, trackerCell = ""] = r.cells.map(stripTicks);
        rowIds.add(id);
        const t = tasks.find((x) => x.id === id);
        if (!t) {
          err("IP14", planFile, r.line, `Tasks row ${id} matches no task file`);
          continue;
        }
        const want = depCell.toLowerCase() === "none" ? [] : depCell.split(/[,\s]+/).filter(Boolean);
        if (depCell.toLowerCase() !== "none" && !want.every((d) => TICKET_RE.test(d))) err("IP14", planFile, r.line, `${id}: Depends on must be "none" or comma-separated task ids, not "${depCell}"`);
        else if ([...want].sort().join() !== [...t.deps].sort().join()) err("IP14", planFile, r.line, `${id}: Depends on "${depCell}" does not match depends_on [${t.deps.join(", ")}]`);
        if (waveCell !== String(waves.get(id))) err("IP14", planFile, r.line, `${id}: Wave "${waveCell}" does not match the computed wave ${waves.get(id)}`);
        for (const [label, got, key] of [["Size", size, "size"], ["Priority", priority, "priority"], ["Risk", risk, "risk"], ["Route", route, "route"]]) {
          if (got !== t.fm[key]) err("IP14", planFile, r.line, `${id}: ${label} "${got}" does not match the task's ${key} "${t.fm[key]}"`);
        }
        if (!/^(#\d+|https?:\/\/\S+)?$/.test(trackerCell)) err("IP14", planFile, r.line, `${id}: Tracker "${trackerCell}" must be empty, #<number> or a URL`);
        else if (t.fm.status === "filed" && typeof t.fm.tracker === "string" && t.fm.tracker && !sameRef(trackerCell, t.fm.tracker)) {
          warn("IP14", planFile, r.line, `${id}: Tracker "${trackerCell}" differs from the task's tracker ${t.fm.tracker}`);
        }
      }
      for (const t of tasks) if (!rowIds.has(t.id)) err("IP14", planFile, tasksSec.line, `task ${t.id} has no row in "## Tasks"`);
    }
  }
  const graphSec = pBy.get("Dependency graph");
  if (graphSec) {
    const g = parseGraph(graphSec);
    const want = new Set(tasks.flatMap((t) => t.deps.filter((d) => taskIds.has(d) && d !== t.id).map((d) => `${d}>${t.id}`)));
    for (const e of want) if (!g.edges.has(e)) err("IP14", planFile, graphSec.line, `the graph lacks the edge ${e.replace(">", " --> ")}`);
    for (const e of g.edges) if (!want.has(e)) err("IP14", planFile, graphSec.line, `the graph has the edge ${e.replace(">", " --> ")}, which is in no depends_on`);
    for (const t of tasks) {
      const w = waves.get(t.id);
      const declared = (g.decls.get(t.id) ?? []).filter((x) => x !== null);
      if (!g.seen.has(t.id)) err("IP14", planFile, graphSec.line, `task ${t.id} is not a node in the graph`);
      else if (declared.length === 0) err("IP14", planFile, graphSec.line, `${t.id} is not declared inside a "subgraph W<k>"`);
      else if (!declared.includes(w)) err("IP14", planFile, graphSec.line, `${t.id} sits in subgraph W${declared[0]} but its computed wave is ${w}`);
    }
  }

  // IP15
  const cov = pBy.get("Coverage");
  if (cov) {
    const tbl = tableOf(cov);
    if (!tbl || !sameHeader(tbl.header, COVERAGE_COLUMNS)) {
      err("IP15", planFile, cov.line, `"## Coverage" needs a table with columns ${COVERAGE_COLUMNS.join(" | ")}`);
    } else {
      if (!tbl.rows.length) err("IP15", planFile, cov.line, '"## Coverage" has no rows');
      const named = new Set();
      for (const r of tbl.rows) {
        const ids = (r.cells[2] ?? "").match(/T\d{2}/g) ?? [];
        if (!ids.length) err("IP15", planFile, r.line, `coverage row "${r.cells[0]}" names no task`);
        for (const id of ids) {
          named.add(id);
          if (!taskIds.has(id)) err("IP15", planFile, r.line, `coverage row "${r.cells[0]}" names ${id}, which is not a task in this plan`);
        }
      }
      for (const t of tasks) if (!named.has(t.id)) err("IP15", planFile, cov.line, `task ${t.id} appears in no coverage row`);
    }
  }

  // IP17: a changed or deleted path must exist, unless a task it depends on creates it.
  const ancestors = (id, acc = new Set()) => {
    for (const d of info.get(id)?.task.deps ?? []) {
      if (!acc.has(d) && info.has(d)) {
        acc.add(d);
        ancestors(d, acc);
      }
    }
    return acc;
  };
  for (const [id, { task, files }] of info) {
    const created = new Set([...ancestors(id)].flatMap((a) => info.get(a).files.filter((x) => x.change === "new").map((x) => x.path)));
    for (const x of files) {
      if ((x.change === "changed" || x.change === "deleted") && !created.has(x.path) && !exists(x.path)) {
        warn("IP17", task.file, x.line, `${x.path} is marked ${x.change} but does not exist under ${root}; fix the path, or mark it new`);
      }
    }
  }

  // IP18: two tasks in one wave that touch one file would conflict when run in parallel.
  const touches = new Map(); // `${wave}|${path}` -> [{id, task, line}]
  for (const [id, { task, files }] of info) {
    for (const x of files) {
      if (CHANGELOG.test(path.basename(x.path))) continue;
      const key = `${waves.get(id)}|${x.path}`;
      touches.set(key, [...(touches.get(key) ?? []), { id, task, line: x.line, path: x.path }]);
    }
  }
  for (const group of touches.values()) {
    if (group.length < 2) continue;
    for (const g of group) {
      const others = group.filter((o) => o !== g).map((o) => o.id).join(", ");
      warn("IP18", g.task.file, g.line, `${g.path} is also listed by ${others}, in the same wave; add a dependency or merge the tasks`);
    }
  }
  return out;
}

export function main(argv = process.argv.slice(2), log = console.log) {
  const dirs = [];
  let root = process.cwd();
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--root") root = argv[++i] ?? root;
    else if (a.startsWith("--root=")) root = a.slice("--root=".length);
    else if (a.startsWith("--")) {
      log(`ERROR unknown flag ${a}`);
      return 2;
    } else dirs.push(a);
  }
  if (dirs.length === 0) {
    log("usage: check-plan.mjs [--root <repo-dir>] <plan-dir> [<plan-dir> ...]");
    return 2;
  }
  let errors = 0;
  let warnings = 0;
  for (const dir of dirs) {
    for (const f of checkPlan(dir, { root })) {
      log(`${f.level} ${f.id} ${f.file}:${f.line} ${f.message}`);
      if (f.level === "ERROR") errors++;
      else warnings++;
    }
  }
  log(`${errors} error(s), ${warnings} warning(s)`);
  return errors > 0 ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main();
}
