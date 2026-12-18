#!/usr/bin/env node
// Gates What/Why spec files against references/spec-template.md. Every ambiguity and traceability rule
// is an ERROR, so a spec that leaves room for an implementer's assumption fails deterministically.
// It reads only the specs, their contract (an exploration session folder, or an older single-file decision map),
// docs/adr/ and the glossary; it writes nothing.
// Zero dependencies, Node >= 18. Usage: check-spec.mjs [--root <dir>] specs/001-name.md [...]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Why it exists, what is in and out, what must be observable, which settled decisions it translates,
// what stays read-only, and what is still open.
export const SECTIONS = ["Why", "Scope", "What", "Decisions", "Constraints", "Open questions"];

const STATUSES = ["draft", "ready"];
const FILE_NAME = /^(\d{3})-[a-z0-9]+(?:-[a-z0-9]+)*\.md$/;
const ADR_DIR = "docs/adr/";
const GLOSSARY = "GLOSSARY.md";
const GLOSSARY_MAP = "GLOSSARY-MAP.md";
// A What/Why spec is read in a few minutes; past this it holds how, or more than one unit.
const MAX_LINES = 100;
// ADR states that do not settle anything.
const UNSETTLED_ADR = /\b(proposed|draft|deprecated|superseded|rejected)\b/i;
const PLACEHOLDER = /(\bTODO\b|\bTBD\b|\bTBC\b|\bFIXME\b|\bXXX\b|NEEDS CLARIFICATION|\?{3}|<[A-Za-z][A-Za-z0-9 _.|/-]*>)/;
// Words that let two implementers read one requirement two ways. Each group names why it is banned.
const AMBIGUOUS = [
  ["weak modal: say SHALL, or put the behavior out of scope", /\b(should|may|might|could|ideally|preferably)\b/i],
  ["open list: enumerate every case", /\b(etc\.?|and so on|and\/or|e\.g\.|such as|including but not limited to)/i],
  ["escape clause: state the condition", /\b(if possible|where possible|as needed|as appropriate|where applicable|when necessary|if necessary|as required|if needed)\b/i],
  ["vague quantity: give the number", /\b(some|several|many|few|various|numerous|a number of|a lot of|most of)\b/i],
  ["vague quality: give the number or the observable behavior", /\b(fast|slow|quick|quickly|robust|properly|correctly|as expected|user-friendly|intuitive|seamless|scalable|efficient|performant|gracefully|reasonable|appropriate|nicely|clean|modern|simple|easy)\b/i],
  ["unstated context: write it out, the implementer did not see it", /\b(as discussed|as agreed|as before|as usual|the usual|obviously|same as before|like the old one)\b/i],
];
// A requirement that waits on an open question: the spec looks complete and specifies nothing.
const DEFERRED = /\b(open question|see question|undecided|not yet decided|to be decided|once .{0,30}is decided|depends on the answer|pending the (answer|decision)|later decision)\b/i;
// A normative word in prose is a requirement nobody numbered or traced.
const HIDDEN_REQUIREMENT = /\b(must|shall|required to|has to|needs to)\b/i;
const EARS = /^(WHEN|WHILE|WHERE|IF|THE)\b[\s\S]*\bSHALL\b/;
const GWT = /\bGiven\b[\s\S]*\bWhen\b[\s\S]*\bThen\b/;
// A file path: dotted file name with a slash in it.
const REPO_PATH = /(?:^|[\s`"'(,:=])((?:\.?[\w@.-]+\/)+[\w@.-]+\.[A-Za-z0-9]{1,6})(?=$|\.?$|\.?[\s`"'),:;#])/g;
// The fixed rule every spec carries for its implementer.
const CONSTRAINT_RULE = [/read-only/i, /ADR amendment/i];

function collector() {
  const out = [];
  const add = (level) => (rule, line, message) => out.push({ level, rule, line, message });
  return { out, err: add("ERROR"), warn: add("WARN") };
}

// Minimal YAML subset: `key: value`, inline [a, b] lists, and `- item` block lists.
export function parseFrontmatter(text) {
  const lines = text.split(/\r?\n/);
  if (lines[0] !== "---") return null;
  const end = lines.indexOf("---", 1);
  if (end === -1) return null;
  const fields = {};
  let key = null;
  for (let i = 1; i < end; i++) {
    const item = lines[i].match(/^\s+-\s*(.*)$/);
    if (item && key) {
      if (!Array.isArray(fields[key])) fields[key] = [];
      fields[key].push(item[1].trim().replace(/^["']|["']$/g, ""));
      continue;
    }
    const m = lines[i].match(/^([A-Za-z][\w-]*):\s*(.*)$/);
    if (!m) continue;
    key = m[1];
    let value = m[2].replace(/\s+#.*$/, "").trim();
    if (/^\[.*\]$/.test(value)) {
      value = value
        .slice(1, -1)
        .split(",")
        .map((v) => v.trim().replace(/^["']|["']$/g, ""))
        .filter(Boolean);
    } else if (/^(["']).*\1$/.test(value)) value = value.slice(1, -1);
    fields[key] = value;
  }
  return { fields, bodyStart: end + 1, lines };
}

// Splits the body into sections: { name, index, start, end, lines }, start being the heading's line.
function sections(bodyLines, offset) {
  const found = [];
  for (const [i, line] of bodyLines.entries()) {
    const m = line.match(/^##\s+(.+?)\s*$/);
    if (m) found.push({ name: m[1], index: i, start: i + 1 + offset });
  }
  return found.map((s, n) => {
    const stop = n + 1 < found.length ? found[n + 1].index : bodyLines.length;
    return { ...s, lines: bodyLines.slice(s.index + 1, stop), end: stop + offset };
  });
}

const stripInlineCode = (line) => line.replace(/`[^`]*`/g, "``");
const text = (lines) => lines.join("\n");
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Numbered requirements, "AC3. …". A requirement runs on to the next one, a blank line or a heading.
export function requirements(lines, offset = 0) {
  const out = [];
  let open = false;
  for (const [i, line] of lines.entries()) {
    const m = line.match(/^\s*(?:[-*]\s*)?AC(\d+)\.\s*(.*)$/);
    if (m) {
      out.push({ n: Number(m[1]), body: m[2], line: i + 1 + offset, lines: [i] });
      open = true;
    } else if (!line.trim() || /^\s*#/.test(line)) open = false;
    else if (open) {
      out.at(-1).body += ` ${line.trim()}`;
      out.at(-1).lines.push(i);
    }
  }
  return out;
}

// Numbers a text names with a prefix: "D3", and ranges such as "D1–D4", "D1-3" or "D1 to D4".
export function covered(t, prefix) {
  const out = new Set();
  const re = new RegExp(`\\b${prefix}(\\d+)(?:\\s*(?:[-–—]|to)\\s*(?:${prefix})?(\\d+))?\\b`, "g");
  for (const m of t.matchAll(re)) {
    const a = Number(m[1]);
    const b = m[2] ? Number(m[2]) : a;
    for (let n = Math.min(a, b); n <= Math.max(a, b); n++) out.add(n);
  }
  return out;
}

function ambiguous(body) {
  const clean = stripInlineCode(body).replace(/\bat most\b/gi, "");
  for (const [why, re] of AMBIGUOUS) {
    const m = clean.match(re);
    if (m) return { word: m[0], why };
  }
  return null;
}

// Glossary terms to avoid, from GLOSSARY.md and every glossary GLOSSARY-MAP.md links:
// "**Term**:" lines followed by "_Avoid_: a, b".
export function avoidedTerms(read) {
  const files = [GLOSSARY];
  const map = read(GLOSSARY_MAP);
  if (map) for (const m of map.matchAll(/\]\(\.?\/?([^)]+GLOSSARY\.md)\)/g)) files.push(m[1]);
  const avoid = new Map();
  for (const file of files) {
    const g = read(file);
    if (!g) continue;
    let term = null;
    for (const line of g.split(/\r?\n/)) {
      const t = line.match(/^\s*\*\*(.+?)\*\*\s*:/);
      if (t) term = t[1].trim();
      const a = line.match(/^\s*_Avoid_\s*:\s*(.+)$/i);
      if (a && term) for (const alias of a[1].split(",").map((s) => s.trim().replace(/[.;]$/, "")).filter(Boolean)) avoid.set(alias.toLowerCase(), term);
    }
  }
  return avoid;
}

// A decision entry is settled only when its heading says DECIDED: "### B0 Client stack: DECIDED" in a session's
// scope file, or "#### B0 Client stack: DECIDED" in an older decision map.
export function mapDecision(map, id) {
  const m = map.match(new RegExp(`^#{3,4}\\s+${escape(id)}\\b.*?:\\s*([A-Z]+)\\s*$`, "m"));
  return m ? m[1] : null;
}

// An ADR's status from frontmatter or a "Status:" line; none recorded counts as accepted.
export function adrStatus(adr) {
  const m = adr.match(/^\s*\**status\**\s*:\s*(.+)$/im);
  return m ? m[1].trim() : "accepted";
}

export function checkSpec(source, opts = {}) {
  const { out, err, warn } = collector();
  const root = opts.root ?? ".";
  const read =
    opts.read ??
    ((p) => {
      try {
        return fs.readFileSync(path.join(root, p), "utf8");
      } catch {
        return null;
      }
    });
  const list =
    opts.list ??
    ((p) => {
      try {
        return fs.readdirSync(path.join(root, p));
      } catch {
        return null;
      }
    });
  const fm = parseFrontmatter(source);
  if (!fm) {
    err("SP01", 1, "missing YAML frontmatter between --- lines");
    return out;
  }
  const f = fm.fields;
  const body = fm.lines.slice(fm.bodyStart);

  // SP01 / SP02: frontmatter, the contract, and the file name
  for (const key of ["spec", "title", "status", "contract"]) if (!f[key]) err("SP01", 2, `frontmatter is missing ${key}`);
  if (f.spec && !/^\d{3}$/.test(String(f.spec))) err("SP01", 2, `spec "${f.spec}" must be three digits, such as 001`);
  if (f.status && !STATUSES.includes(f.status)) err("SP01", 2, `status "${f.status}" must be one of ${STATUSES.join(", ")}`);
  const contract = typeof f.contract === "string" ? f.contract : "";
  // A session folder's decisions live in its scope files; an older decision map is one file.
  const contractDir = contract && (contract.endsWith("/") || list(contract)) ? contract.replace(/\/*$/, "/") : "";
  const contractFiles = new Map();
  if (contractDir) {
    for (const name of list(contractDir.slice(0, -1)) ?? []) {
      const t = name.endsWith(".md") ? read(contractDir + name) : null;
      if (t !== null) contractFiles.set(contractDir + name, t);
    }
  } else if (contract) {
    const t = read(contract);
    if (t !== null) contractFiles.set(contract, t);
  }
  const contractText = contractFiles.size ? [...contractFiles.values()].join("\n") : null;
  if (contract && contractText === null) err("SP01", 2, `contract ${contract} not found; a spec translates an exploration session, so settle the decisions first`);
  if (opts.file) {
    const name = path.basename(opts.file);
    const m = name.match(FILE_NAME);
    if (!m) err("SP02", 1, `file name "${name}" must be <nnn>-<kebab-case-name>.md, such as 001-session-store.md`);
    else if (f.spec && m[1] !== String(f.spec)) err("SP02", 1, `file name starts ${m[1]} but spec is ${f.spec}`);
  }

  // SP03: the sections, once each, in order, none empty.
  const found = sections(body, fm.bodyStart);
  const by = new Map(found.map((s) => [s.name, s]));
  for (const want of SECTIONS) {
    const n = found.filter((s) => s.name === want).length;
    if (n === 0) err("SP03", fm.bodyStart + 1, `missing section "## ${want}"`);
    else if (n > 1) err("SP03", by.get(want).start, `section "## ${want}" appears ${n} times`);
  }
  const order = found.filter((s) => SECTIONS.includes(s.name)).map((s) => s.name);
  const wanted = SECTIONS.filter((s) => order.includes(s));
  const outOfOrder = order.findIndex((h, i) => h !== wanted[i]);
  if (outOfOrder !== -1) err("SP03", by.get(order[outOfOrder]).start, `section "## ${order[outOfOrder]}" is out of order; expected "## ${wanted[outOfOrder]}"`);
  for (const s of found) if (SECTIONS.includes(s.name) && !text(s.lines).trim()) err("SP03", s.start, `section "## ${s.name}" is empty`);
  for (const s of found) if (!SECTIONS.includes(s.name)) err("SP03", s.start, `section "## ${s.name}" is not part of a What/Why spec`);

  const openQ = by.get("Open questions");
  const inOpenQ = (n) => openQ && n > openQ.start && n <= openQ.end;

  // SP04: placeholders and clarification markers. "## Open questions" may quote the input's own wording.
  for (const [i, line] of body.entries()) {
    const n = i + 1 + fm.bodyStart;
    if (inOpenQ(n)) continue;
    const m = stripInlineCode(line).match(PLACEHOLDER);
    if (m) err("SP04", n, `placeholder "${m[1].trim()}" left in the spec; resolve it, or record it under "## Open questions"`);
  }

  // SP05: an open question is an ambiguity, and ambiguity fails the gate.
  let questionsOpen = false;
  if (openQ) {
    const t = text(openQ.lines).trim();
    questionsOpen = Boolean(t) && !/^none\.?$/i.test(t);
    if (questionsOpen) err("SP05", openQ.start, "open questions remain; the spec stays draft until the contract or an ADR settles each one");
  }

  // SP06: requirements are numbered and binary.
  const what = by.get("What");
  const reqs = what ? requirements(what.lines, what.start) : [];
  if (what) {
    if (!questionsOpen && reqs.length === 0) err("SP06", what.start, '"## What" has no AC<n> criteria');
    const nums = reqs.map((r) => r.n);
    if (nums.some((n, i) => n !== i + 1)) err("SP06", what.start, `criteria are numbered ${nums.join(", ")}; number them AC1 upward with no gaps`);
    for (const r of reqs) if (!EARS.test(r.body) && !GWT.test(r.body)) err("SP06", r.line, `AC${r.n} is in neither EARS nor Given/When/Then form`);
  }

  // SP07: no ambiguous wording in a criterion or in scope.
  for (const r of reqs) {
    const a = ambiguous(r.body);
    if (a) err("SP07", r.line, `AC${r.n} says "${a.word}" (${a.why})`);
  }
  const scope = by.get("Scope");
  if (scope) {
    for (const [i, line] of scope.lines.entries()) {
      const a = ambiguous(line);
      if (a) err("SP07", scope.start + i + 1, `scope says "${a.word}" (${a.why})`);
    }
  }

  // SP08: no requirement hides in the prose of "## What".
  if (what) {
    const inReq = new Set(reqs.flatMap((r) => r.lines));
    for (const [i, line] of what.lines.entries()) {
      if (inReq.has(i)) continue;
      const h = stripInlineCode(line).match(HIDDEN_REQUIREMENT);
      if (h) err("SP08", what.start + i + 1, `"${h[0]}" outside a numbered criterion; make it AC<n>, or cut it`);
    }
  }

  // SP09: nothing defers to an undecided question.
  if (what) {
    const m = text(what.lines).match(DEFERRED);
    if (m) err("SP09", what.start, `"## What" defers to something undecided ("${m[0]}"); settle it in the contract or an ADR first`);
  }

  // SP10 / SP11: every criterion translates a settled decision, and every decision is translated.
  const dec = by.get("Decisions");
  const decisions = [];
  if (dec) {
    const rows = dec.lines.filter((l) => /^\s*\|/.test(l) && !/^\s*\|[\s|:-]+\|?\s*$/.test(l)).slice(1);
    if (rows.length === 0) err("SP11", dec.start, '"## Decisions" must be a table of ID, decision, source, and rejected alternative, with at least one row');
    for (const row of rows) {
      const cells = row.split("|").slice(1, -1).map((c) => c.trim());
      const id = (cells[0] ?? "").match(/^D(\d+)$/);
      if (cells.length < 4 || !id) {
        err("SP11", dec.start, `decision row "${row.trim()}" needs four cells: D<n>, decision, source, rejected alternative`);
        continue;
      }
      decisions.push({ n: Number(id[1]), source: cells[2] });
    }
    if (decisions.some((d, i) => d.n !== i + 1)) err("SP11", dec.start, "decisions must be numbered D1 upward with no gaps");
  }
  const decided = new Set(decisions.map((d) => d.n));
  const translated = new Set();
  for (const r of reqs) {
    const cites = covered(r.body, "D");
    if (cites.size === 0) err("SP10", r.line, `AC${r.n} cites no decision; end it with the decisions it translates, such as (D1, D3)`);
    for (const d of cites) {
      if (!decided.has(d)) err("SP10", r.line, `AC${r.n} cites D${d}, which is not in "## Decisions"`);
      translated.add(d);
    }
  }
  for (const d of decisions) if (!translated.has(d.n)) err("SP10", dec.start, `D${d.n} is translated into no criterion; translate it, or drop it from this spec`);

  // SP11: each source is the contract or an ADR, and settles the decision.
  const adrsCited = new Set();
  for (const d of decisions) {
    const refs = d.source.replace(/`/g, "").split(/[,;]\s*/).map((s) => s.trim()).filter(Boolean);
    if (refs.length === 0) err("SP11", dec.start, `D${d.n} cites no source; a spec translates settled decisions and decides nothing`);
    for (const ref of refs) {
      const [file, anchor] = ref.split("#");
      const inContract = file === contract || (contractDir && (file.startsWith(contractDir) || file + "/" === contractDir));
      if (inContract) {
        if (!anchor) err("SP11", dec.start, `D${d.n} cites the contract without a decision id, such as ${contractDir ? "its scope file" : contract}#B0`);
        else if (contractText !== null) {
          const own = contractFiles.has(file) ? contractFiles.get(file) : file === contract || file + "/" === contractDir ? contractText : null;
          if (own === null) {
            err("SP11", dec.start, `D${d.n} cites ${file}, which does not exist`);
            continue;
          }
          const state = mapDecision(own, anchor);
          if (!state) err("SP11", dec.start, `D${d.n} cites ${anchor}, which the contract does not define`);
          else if (state !== "DECIDED") err("SP11", dec.start, `D${d.n} cites ${anchor}, which the contract marks ${state}; only a DECIDED entry is settled`);
        }
      } else if (file.startsWith(ADR_DIR)) {
        adrsCited.add(file);
        const adr = read(file);
        if (adr === null) err("SP11", dec.start, `D${d.n} cites ${file}, which does not exist`);
        else if (UNSETTLED_ADR.test(adrStatus(adr))) err("SP11", dec.start, `D${d.n} cites ${file}, whose status is "${adrStatus(adr)}"; cite an accepted ADR`);
      } else err("SP11", dec.start, `D${d.n} cites "${ref}"; a source is the contract (${contract || "the exploration session"}) or an ADR under ${ADR_DIR}`);
    }
  }

  // SP12: scope is bounded on both sides.
  if (scope) {
    for (const half of ["In scope", "Out of scope"]) {
      if (!new RegExp(half.replace(" ", "\\s+"), "i").test(text(scope.lines))) err("SP12", scope.start, `"## Scope" has no "${half}" list; an unbounded scope is an ambiguity`);
    }
  }

  // SP13: dependencies resolve.
  const deps = Array.isArray(f.depends_on) ? f.depends_on : f.depends_on ? [f.depends_on] : [];
  for (const dep of deps.map((x) => String(x).trim())) {
    if (!/^\d{3}$/.test(dep)) err("SP13", 2, `depends_on "${dep}" is not a three-digit spec number`);
    else if (dep === String(f.spec)) err("SP13", 2, "a spec cannot depend on itself");
    else if (opts.specNumbers && !opts.specNumbers.includes(dep)) err("SP13", 2, `depends_on ${dep} matches no spec under specs/`);
  }

  // SP14: the glossary's words, not the words it says to avoid.
  const avoid = avoidedTerms(read);
  if (avoid.size) {
    const words = [...avoid.keys()].sort((a, b) => b.length - a.length);
    const re = new RegExp(`\\b(${words.map(escape).join("|")})\\b`, "i");
    for (const [i, line] of body.entries()) {
      const n = i + 1 + fm.bodyStart;
      if (inOpenQ(n)) continue;
      const m = stripInlineCode(line).match(re);
      if (m) err("SP14", n, `"${m[1]}" is a word ${GLOSSARY} says to avoid; use "${avoid.get(m[1].toLowerCase())}"`);
    }
  }

  // SP15: the read-only constraints and the amendment rule travel with the spec.
  const cons = by.get("Constraints");
  if (cons) {
    const t = text(cons.lines);
    const required = [...(read(GLOSSARY) !== null ? [GLOSSARY] : []), ...adrsCited];
    for (const p of required) if (!t.includes(p)) err("SP15", cons.start, `"## Constraints" does not list ${p} as read-only`);
    if (!CONSTRAINT_RULE.every((re) => re.test(t))) err("SP15", cons.start, '"## Constraints" must carry the read-only rule and the ADR amendment rule from the template');
  }

  // SP16: what and why only. Code and file layout are the implementer's to choose.
  for (const [i, line] of body.entries()) {
    const n = i + 1 + fm.bodyStart;
    if (/^\s*(```|~~~)/.test(line)) err("SP16", n, "fenced block in the spec; a What/Why spec holds no code, schemas or diagrams");
    for (const m of line.matchAll(REPO_PATH)) {
      const p = m[1];
      if (p === contract || (contractDir && p.startsWith(contractDir)) || p.startsWith(ADR_DIR) || p === GLOSSARY || p.startsWith("specs/")) continue;
      if (p.startsWith("docs/explorations/") || p.startsWith("docs/decision-maps/")) continue;
      err("SP16", n, `names ${p}; a What/Why spec leaves files and structure to the implementer`);
    }
  }

  // SP17: lean means short.
  if (body.length > MAX_LINES) warn("SP17", 1, `${body.length} lines; keep a spec under ${MAX_LINES}, and split it if it holds more than one unit`);
  return out;
}

// Spec numbers present under specs/, for the dependency check.
export function specNumbersIn(dir) {
  if (!fs.existsSync(dir)) return null;
  return fs
    .readdirSync(dir)
    .map((name) => name.match(FILE_NAME)?.[1])
    .filter(Boolean);
}

export function main(argv = process.argv.slice(2), log = console.log) {
  const rootAt0 = argv.indexOf("--root");
  const files = argv.filter((a, i) => !a.startsWith("--") && !(rootAt0 >= 0 && i === rootAt0 + 1));
  if (files.length === 0) {
    log("usage: check-spec.mjs [--root <dir>] specs/001-name.md [...]");
    return 2;
  }
  let root = process.cwd();
  const rootAt = argv.indexOf("--root");
  const rootEq = argv.find((a) => a.startsWith("--root="));
  if (rootEq) root = rootEq.slice("--root=".length);
  else if (rootAt >= 0 && argv[rootAt + 1]) root = argv[rootAt + 1];
  const specNumbers = specNumbersIn(path.join(root, "specs"));
  let errors = 0;
  let warnings = 0;
  for (const file of files) {
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
      log(`ERROR SP00 ${file}:0 not a spec file`);
      errors++;
      continue;
    }
    for (const f of checkSpec(fs.readFileSync(file, "utf8"), { root, specNumbers, file })) {
      log(`${f.level} ${f.rule} ${file}:${f.line} ${f.message}`);
      if (f.level === "ERROR") errors++;
      else warnings++;
    }
  }
  log(`${errors} error(s), ${warnings} warning(s) in ${files.length} spec(s)`);
  return errors > 0 ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main();
}
