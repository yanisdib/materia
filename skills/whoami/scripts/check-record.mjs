#!/usr/bin/env node
// Checks a profile-record.md against the layout in references/record-template.md.
// Zero dependencies, Node >= 18. Usage: check-record.mjs <record-path> [--final]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// The sixteen sections of a record, in the order the template fixes. Every one appears exactly once.
export const SECTIONS = [
  "Status",
  "Identity and contact",
  "Location and mobility",
  "Targets",
  "Work experience",
  "Education",
  "Certifications and licenses",
  "Languages",
  "Skills",
  "Projects",
  "Awards, publications and talks",
  "Volunteering",
  "Interests",
  "Timeline",
  "Presentation preferences",
  "Private notes",
];

// Shorter breaks read as job transitions, not gaps. Audit studies find callback penalties grow with
// time out of work (Kroft, Lange & Notowidigdo 2013), so three whole months is where a break needs a story.
const GAP_MONTHS = 3;
// A gaps-table row matches a computed gap when each end is within one month: users recall break dates
// loosely, and counting the first or last month in or out shifts an end by exactly one.
const GAP_TOLERANCE = 1;
// writing-style.md says "at most about 25 words"; 30 leaves slack so only a clear overrun warns.
const MAX_WORDS = 30;
const WORK_TYPES = ["full-time", "part-time", "contract", "freelance", "internship", "apprenticeship"];
const STATUS_VALUES = ["draft", "confirmed", "empty"];
// Sections whose nested bullets are draft resume lines and so follow the writing style.
const BULLET_SECTIONS = ["Work experience", "Education", "Projects", "Volunteering"];
const PP_FIELDS = ["Question", "Recommendation", "Evidence", "Decision", "Applies to"];

const TITLE = /^# Profile record: \S/;
const HEADER = /^Updated: (\d{4})-(\d{2})-(\d{2}) · Interview: (in progress|complete) · Resume language: \S/;
const STATUS_LINE = /^Status: (\w+)\s*$/;
// A "<" not glued to a word (so not generics like Promise<void>), then a lowercase letter, then only lowercase
// letters, digits, spaces, commas, hyphens and apostrophes up to ">". "p95 < 200 ms", "Name <a@b.com>" and "<https://x.com>" do not match.
const PLACEHOLDER = /(?<![\p{L}\p{N}_])<[a-z][a-z0-9 ,'-]*>/u;
const RANGE = /^(\d{4})-(\d{2})\s+[–-]\s+(?:(present)|(expected\s+)?(\d{4})-(\d{2}))$/;
const FIELD = /^-\s+\*\*([^*:]+):\*\*\s*(.*)$/;
const NESTED = /^\s+-\s+(.*\S)\s*$/;
// "I" counts only before a space and a lowercase letter or an apostrophe ("I led", "I'm"), and not right after a
// capitalized word ("Series I audit", "Phase I trial"); "I/O", "I-9" and "Type I" are technical uses.
const FIRST_PERSON = /(?<![\p{L}\p{N}])(I(?=\s\p{Ll}|['’])(?<!\p{Lu}[\p{L}\p{N}]*\sI)|(?:me|my|we|our|Me|My|We|Our)(?![\p{L}\p{N}]))/u;

const idx = (s) => {
  const m = /^(\d{4})-(\d{2})$/.exec(s ?? "");
  return m ? Number(m[1]) * 12 + Number(m[2]) - 1 : NaN;
};
const label = (i) => `${String(Math.floor(i / 12)).padStart(4, "0")}-${String((i % 12) + 1).padStart(2, "0")}`;

// Merges the intervals ([startMonth, endMonth] as "YYYY-MM", inclusive) and returns every uncovered
// stretch of at least GAP_MONTHS whole months between the earliest start and the month before endMonth,
// trailing one included. endMonth itself is not counted: that month is not over yet.
export function findGaps(intervals, endMonth) {
  const end = idx(endMonth);
  const spans = intervals
    .map(([a, b]) => [idx(a), idx(b)])
    .filter(([a, b]) => !Number.isNaN(a) && !Number.isNaN(b) && b >= a)
    .sort((x, y) => x[0] - y[0]);
  if (spans.length === 0 || Number.isNaN(end)) return [];
  const merged = [];
  for (const [a, b] of spans) {
    const last = merged.at(-1);
    if (last && a <= last[1] + 1) last[1] = Math.max(last[1], b);
    else merged.push([a, b]);
  }
  const gaps = [];
  const push = (from, to) => {
    if (to - from + 1 >= GAP_MONTHS) gaps.push({ from: label(from), to: label(to), months: to - from + 1 });
  };
  for (let i = 1; i < merged.length; i++) push(merged[i - 1][1] + 1, merged[i][0] - 1);
  const lastEnd = merged.at(-1)[1];
  if (end - 1 > lastEnd) push(lastEnd + 1, end - 1);
  return gaps;
}

// The banned list: the first ```text fence after "## Banned phrases". Null when the heading or fence is missing.
export function parseBanned(styleText) {
  const head = /^##\s+Banned phrases\s*$/m.exec(styleText);
  if (!head) return null;
  let rest = styleText.slice(head.index + head[0].length);
  const next = /^##\s/m.exec(rest);
  if (next) rest = rest.slice(0, next.index);
  const block = /```text\r?\n([\s\S]*?)\r?\n```/.exec(rest);
  if (!block) return null;
  return block[1].split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
// Whole word or phrase: not preceded or followed by a letter, digit or hyphen.
const bannedRe = (phrase) => new RegExp(`(?<![\\p{L}\\p{N}-])${escapeRe(phrase)}(?![\\p{L}\\p{N}-])`, "iu");

// Marks lines inside fenced blocks (fence lines included). A fence closes on the same character, at least as long.
function fenceMask(lines) {
  let open = null;
  return lines.map((l) => {
    const m = l.match(/^\s*(`{3,}|~{3,})/);
    if (m) {
      if (!open) open = m[1];
      else if (m[1][0] === open[0] && m[1].length >= open.length) open = null;
      return true;
    }
    return open !== null;
  });
}

function splitSections(lines, fenced) {
  const out = [];
  let cur = null;
  lines.forEach((t, i) => {
    const m = !fenced[i] && t.match(/^##\s+(.+?)\s*$/);
    if (m) {
      cur = { name: m[1], line: i + 1, body: [], status: null };
      out.push(cur);
    } else if (cur) cur.body.push({ n: i + 1, t, f: fenced[i] });
  });
  return out;
}

function splitEntries(body) {
  const out = [];
  let cur = null;
  for (const l of body) {
    if (!l.f && /^###\s/.test(l.t)) {
      cur = { n: l.n, t: l.t, body: [] };
      out.push(cur);
    } else if (cur) cur.body.push(l);
  }
  return out;
}

// `- **Field:** value` lines, with the count of nested bullets that follow each one.
function fieldsOf(body) {
  const fields = new Map();
  body.forEach((l, i) => {
    const m = !l.f && l.t.match(FIELD);
    if (!m || fields.has(m[1].trim())) return;
    let nested = 0;
    for (let j = i + 1; j < body.length; j++) {
      if (/^\S/.test(body[j].t)) break;
      if (/^\s+-\s+\S/.test(body[j].t)) nested++;
    }
    fields.set(m[1].trim(), { n: l.n, value: m[2].trim(), nested });
  });
  return fields;
}

// Table lines starting at the first "|" line after `from`; the header and separator are dropped.
function tableRows(body, from) {
  const rows = [];
  let started = false;
  for (let i = from; i < body.length; i++) {
    const t = body[i].t.trim();
    if (t.startsWith("|")) {
      started = true;
      rows.push({ n: body[i].n, t });
    } else if (started || /^#/.test(t)) break;
  }
  return rows
    .slice(1)
    .filter((r) => !/^\|[\s|:-]+\|?$/.test(r.t))
    .map((r) => ({ n: r.n, cells: r.t.replace(/^\||\|$/g, "").split("|").map((c) => c.trim()) }))
    .filter((r) => r.cells.some(Boolean));
}

export function checkRecord(text, { final = false, banned = [] } = {}) {
  const out = [];
  const add = (level) => (rule, line, message) => out.push({ level, rule, line, message });
  const err = add("ERROR");
  const warn = add("WARN");
  // A finding that is a warning while drafting and an error once the record is final.
  const soft = final ? err : warn;

  // A leading UTF-8 byte order mark would break the title match.
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  const fenced = fenceMask(lines);

  // PR01: header
  if (!TITLE.test(lines[0] ?? "")) err("PR01", 1, 'line 1 must be "# Profile record: <name>"');
  let ref = null;
  const hi = lines.findIndex((l) => HEADER.test(l));
  if (hi === -1) {
    err("PR01", 1, 'missing header line "Updated: YYYY-MM-DD · Interview: (in progress|complete) · Resume language: <language>"');
  } else {
    const m = HEADER.exec(lines[hi]);
    if (Number(m[2]) < 1 || Number(m[2]) > 12) err("PR01", hi + 1, `Updated month ${m[2]} must be 01-12`);
    else {
      const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
      // Date rolls 2026-02-31 over to March, so a real date reads back unchanged.
      if (Number(m[3]) < 1 || d.getUTCMonth() !== Number(m[2]) - 1 || d.getUTCDate() !== Number(m[3])) {
        err("PR01", hi + 1, `Updated day ${m[3]} is not a real date in ${m[1]}-${m[2]}`);
      }
      ref = idx(`${m[1]}-${m[2]}`);
    }
  }

  // PR02: sections
  const secs = splitSections(lines, fenced);
  const names = secs.map((s) => s.name);
  for (const want of SECTIONS) {
    const n = names.filter((h) => h === want).length;
    if (n === 0) err("PR02", 1, `missing section "## ${want}"`);
    else if (n > 1) err("PR02", secs.find((s) => s.name === want).line, `section "## ${want}" appears ${n} times`);
  }
  for (const s of secs) {
    if (!SECTIONS.includes(s.name)) err("PR02", s.line, `unknown section "## ${s.name}"`);
  }
  const present = secs.filter((s) => SECTIONS.includes(s.name));
  const firsts = present.filter((s, i) => present.findIndex((x) => x.name === s.name) === i);
  const wanted = SECTIONS.filter((s) => firsts.some((f) => f.name === s));
  for (const [i, s] of firsts.entries()) {
    if (s.name !== wanted[i]) {
      err("PR02", s.line, `section "## ${s.name}" is out of order; expected "## ${wanted[i]}"`);
      break;
    }
  }
  const by = (name) => secs.find((s) => s.name === name);

  // PR03: status lines
  for (const s of secs) {
    if (s.name === "Status" || !SECTIONS.includes(s.name)) continue;
    const first = s.body.find((l) => l.t.trim());
    const m = first && first.t.match(STATUS_LINE);
    if (!m || !STATUS_VALUES.includes(m[1])) {
      err("PR03", first ? first.n : s.line, `section "## ${s.name}" must start with "Status: draft", "Status: confirmed" or "Status: empty"`);
      continue;
    }
    s.status = m[1];
    if (m[1] === "empty" && s.body.some((l) => l.t.trim() && l !== first)) {
      err("PR03", first.n, `section "## ${s.name}" is "Status: empty" but holds other content`);
    }
    if (final && m[1] === "draft") err("PR03", first.n, `section "## ${s.name}" is still "Status: draft"; confirm it with the user`);
  }

  // PR04: placeholders that survived
  lines.forEach((l, i) => {
    if (fenced[i]) return;
    const m = l.replace(/`[^`]*`/g, "``").match(PLACEHOLDER);
    if (m) err("PR04", i + 1, `placeholder "${m[0]}" left in the record; replace it with the user's content`);
  });

  // PR05 / PR06: entry headings and required fields
  const intervals = [];
  let headingBad = false;
  const entryKinds = [
    ["Work experience", "work"],
    ["Education", "edu"],
    ["Projects", "proj"],
    ["Volunteering", "proj"],
  ];
  const shapes = {
    work: "### <title> · <employer> · YYYY-MM – <YYYY-MM|present>",
    edu: "### <degree> · <institution> · YYYY-MM – <YYYY-MM|expected YYYY-MM>",
    proj: "### <name> · YYYY-MM – <YYYY-MM|present>",
  };
  for (const [name, kind] of entryKinds) {
    const sec = by(name);
    if (!sec) continue;
    for (const entry of splitEntries(sec.body)) {
      const parts = entry.t.replace(/^###\s+/, "").trim().split(/\s+·\s+/);
      const m = RANGE.exec(parts.at(-1));
      const want = kind === "proj" ? 2 : 3;
      const bad = (why) => headingBad = (err("PR05", entry.n, `${why}; expected "${shapes[kind]}"`), true);
      let ok = true;
      if (parts.length !== want || parts.some((p) => !p) || !m || (m[4] && kind !== "edu")) {
        bad("entry heading has the wrong shape");
        ok = false;
      } else {
        const sm = Number(m[2]);
        const em = m[3] ? null : Number(m[6]);
        if (sm < 1 || sm > 12 || (em !== null && (em < 1 || em > 12))) {
          bad("month must be 01-12");
          ok = false;
        } else {
          const start = idx(`${m[1]}-${m[2]}`);
          const isNow = Boolean(m[3]);
          const end = isNow ? ref : idx(`${m[5]}-${m[6]}`);
          if (m[4] && ref !== null && end < ref) {
            warn("PR05", entry.n, "expected date has passed; ask the user whether the degree was awarded");
          }
          if (!isNow && end < start) {
            bad("end month is before the start month");
            ok = false;
          } else if (ref !== null && start > ref) {
            bad("start month is after the Updated month");
            ok = false;
          } else if (ref !== null && !m[4] && end > ref) {
            bad("end month is after the Updated month");
            ok = false;
          } else if (end !== null && (kind === "work" || kind === "edu")) {
            intervals.push([label(start), label(end)]);
          }
        }
      }
      // PR06: required fields. Severity follows the section: confirmed is an error, draft only a warning.
      if (kind !== "proj") {
        const level = sec.status === "confirmed" ? err : warn;
        const f = fieldsOf(entry.body);
        const need = kind === "work" ? ["Location", "Type", "Employer context", "Achievements"] : ["Outcome"];
        for (const field of need) {
          const v = f.get(field);
          if (!v || (field !== "Achievements" && !v.value)) level("PR06", entry.n, `entry is missing required field "${field}"`);
          else if (field === "Achievements" && v.nested < 1) level("PR06", v.n, 'field "Achievements" needs at least one nested bullet');
        }
        const type = f.get("Type");
        if (kind === "work" && type && type.value && !WORK_TYPES.includes(type.value)) {
          level("PR06", type.n, `Type "${type.value}" must be one of ${WORK_TYPES.join(", ")}`);
        }
      }
    }
  }

  // PR09 first, so PR07 can check the preference IDs it names.
  const ppIds = new Set();
  const pref = by("Presentation preferences");
  if (pref) {
    const seen = new Set();
    for (const entry of splitEntries(pref.body)) {
      const idm = entry.t.match(/^###\s+PP(\d+)\b/);
      if (idm) ppIds.add(`PP${idm[1]}`);
      const m = entry.t.match(/^###\s+PP(\d+)\s+(.+):\s+(DECIDED|OPEN)\s*$/);
      if (!m) {
        err("PR09", entry.n, 'preference heading must be "### PP<n> <topic>: DECIDED" or "### PP<n> <topic>: OPEN"');
        continue;
      }
      if (seen.has(m[1])) err("PR09", entry.n, `preference ID PP${m[1]} is used more than once`);
      seen.add(m[1]);
      const f = fieldsOf(entry.body);
      for (const field of PP_FIELDS) {
        if (!f.get(field)?.value) err("PR09", entry.n, `PP${m[1]} is missing field "${field}" or leaves it empty`);
      }
      if (m[3] === "OPEN") soft("PR09", entry.n, `PP${m[1]} is still OPEN; put the question to the user`);
      const decision = f.get("Decision")?.value.replace(/^["'“”]+|["'“”.]+$/g, "").trim().toLowerCase();
      if (m[3] === "DECIDED" && decision === "not yet decided") {
        err("PR09", f.get("Decision").n, `PP${m[1]} is DECIDED but its Decision is "not yet decided"`);
      }
    }
  }

  // PR07: gaps
  const tl = by("Timeline");
  if (ref !== null && headingBad) {
    warn("PR07", tl ? tl.line : 1, "gap check skipped until entry headings parse");
  } else if (ref !== null) {
    const endMonth = label(ref);
    const computed = findGaps(intervals, endMonth);
    const gi = tl ? tl.body.findIndex((l) => !l.f && /^###\s+Gaps\s*$/.test(l.t)) : -1;
    const rows = gi === -1 ? [] : tableRows(tl.body, gi + 1);
    const anchor = gi !== -1 ? tl.body[gi].n : tl ? tl.line : 1;
    const used = new Set();
    for (const g of computed) {
      const hit = rows.findIndex((r) => {
        const from = idx(r.cells[1]);
        const to = r.cells[2]?.toLowerCase() === "present" ? ref : idx(r.cells[2]);
        return Math.abs(from - idx(g.from)) <= GAP_TOLERANCE && Math.abs(to - idx(g.to)) <= GAP_TOLERANCE;
      });
      if (hit === -1) {
        soft("PR07", anchor, `gap ${g.from} to ${g.to} (${g.months} months) has no row in "### Gaps"; ask the user what happened in those months and record it`);
      } else used.add(hit);
    }
    rows.forEach((r, i) => {
      if (!r.cells[4]) soft("PR07", r.n, `gap row ${r.cells[0] || "?"} has an empty "What happened"; ask the user what happened`);
      // The Preference cell may list several IDs ("PP3, PP4"); each must exist.
      const prefIds = (r.cells[5] ?? "").split(/\s*,\s*/);
      if (!prefIds.every((id) => ppIds.has(id))) soft("PR07", r.n, `gap row ${r.cells[0] || "?"} must name existing preferences (PP<n>, comma separated) in "Preference", got "${r.cells[5] ?? ""}"`);
      if (!used.has(i)) warn("PR07", r.n, `gap row ${r.cells[0] || "?"} (${r.cells[1]} to ${r.cells[2]}) matches no computed gap`);
    });
  }

  // PR08: bullet style
  const bannedRes = banned.map((p) => [p, bannedRe(p)]);
  for (const name of BULLET_SECTIONS) {
    for (const l of by(name)?.body ?? []) {
      const m = !l.f && l.t.match(NESTED);
      if (!m) continue;
      const b = m[1];
      for (const [p, re] of bannedRes) if (re.test(b)) soft("PR08", l.n, `banned phrase "${p}"; replace it with the concrete action or result`);
      const fp = b.match(FIRST_PERSON);
      if (fp) soft("PR08", l.n, `first person "${fp[1]}"; start with the verb and drop the subject`);
      if (b.includes("—")) soft("PR08", l.n, "em dash; use a semicolon or a new bullet");
      const words = b.split(/\s+/).length;
      if (words > MAX_WORDS) warn("PR08", l.n, `${words} words; keep a bullet to ${MAX_WORDS} or fewer`);
      if (/\.$/.test(b)) warn("PR08", l.n, "trailing period; drop it");
    }
  }

  // PR10: the Open table must be empty in a final record
  const status = by("Status");
  if (final && status) {
    const oi = status.body.findIndex((l) => !l.f && /^###\s+Open\s*$/.test(l.t));
    if (oi !== -1) {
      for (const r of tableRows(status.body, oi + 1)) err("PR10", r.n, `Open item "${r.cells[0]}" remains; resolve it with the user before finishing`);
    }
  }

  return out.sort((a, b) => a.line - b.line);
}

const STYLE_URL = new URL("../references/writing-style.md", import.meta.url);

export function main(argv = process.argv.slice(2), log = console.log, styleUrl = STYLE_URL) {
  const usage = "usage: check-record.mjs <record-path> [--final]";
  const unknown = argv.find((a) => a.startsWith("--") && a !== "--final");
  if (unknown) {
    log(`error: unknown option ${unknown}; ${usage}`);
    return 2;
  }
  const files = argv.filter((a) => !a.startsWith("--"));
  if (files.length !== 1) {
    log(`error: expected exactly one record path, got ${files.length}; ${usage}`);
    return 2;
  }
  const file = files[0];
  let source;
  try {
    source = fs.readFileSync(file, "utf8");
  } catch (e) {
    log(`error: cannot read record "${file}": ${e.message}`);
    return 2;
  }
  let style;
  try {
    style = fs.readFileSync(styleUrl, "utf8");
  } catch (e) {
    log(`error: cannot read ${fileURLToPath(styleUrl)} (expected references/writing-style.md next to scripts/): ${e.message}`);
    return 2;
  }
  const banned = parseBanned(style);
  if (!banned || banned.length === 0) {
    log('error: writing-style.md has no banned list; expected a "## Banned phrases" heading followed by a ```text block of phrases');
    return 2;
  }
  const found = checkRecord(source, { final: argv.includes("--final"), banned });
  let errors = 0;
  let warnings = 0;
  for (const f of found) {
    log(`${f.level} ${f.rule} ${file}:${f.line} ${f.message}`);
    if (f.level === "ERROR") errors++;
    else warnings++;
  }
  log(found.length === 0 ? `OK ${file}: 0 error(s), 0 warning(s)` : `${errors} error(s), ${warnings} warning(s) in ${file}`);
  return errors > 0 ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main();
}
