import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { adrStatus, avoidedTerms, checkSpec, covered, main, mapDecision, parseFrontmatter, requirements, SECTIONS } from "../scripts/check-spec.mjs";

// The filled example in the template is the fixture: if it drifts, the tests fail.
const TEMPLATE = fs.readFileSync(new URL("../references/spec-template.md", import.meta.url), "utf8");
const GOOD = TEMPLATE.split("## Filled example")[1].match(/````markdown\n([\s\S]*?)\n````/)[1];

const CONTRACT = `# EXPLORATION-002: security decisions

#### A2 Revoke all: DECIDED

#### A3 Store failure: DECIDED

#### A4 Logging: DECIDED

#### A5 Remember-me: OPEN
`;
const ADR = "# ADR 0007: Opaque session tokens in Redis\n\nStatus: accepted\n";
const GLOSSARY = "# Auth\n\n## Language\n\n**Session**:\nA signed-in period for one user on one device.\n_Avoid_: login, auth session\n";
const SESSION = "docs/explorations/EXPLORATION-002-auth-rewrite/";
const SCOPE = `${SESSION}EXPLORATION-002-security.md`;
const FILES = {
  [`${SESSION}EXPLORATION-002.md`]: "# EXPLORATION-002: auth rewrite\n\n- **State:** closed\n",
  [SCOPE]: CONTRACT.replace(/^####/gm, "###"),
  "docs/adr/ADR-007-session-tokens.md": ADR,
  "GLOSSARY.md": GLOSSARY,
};
const reader = (extra = {}) => (p) => ({ ...FILES, ...extra })[p] ?? null;
// Lists a folder from the fixture files, as readdir would.
const lister = (extra = {}) => (dir) => {
  const prefix = dir.replace(/\/*$/, "/");
  const names = Object.entries({ ...FILES, ...extra })
    .filter(([p, t]) => t !== null && p.startsWith(prefix) && !p.slice(prefix.length).includes("/"))
    .map(([p]) => p.slice(prefix.length));
  return names.length ? names : null;
};
const run = (text, o = {}) => checkSpec(text, { read: reader(), list: lister(), specNumbers: ["013", "014"], ...o });
const errs = (text, o) => run(text, o).filter((f) => f.level === "ERROR").map((f) => f.rule);
const setAc = (n, body) => GOOD.replace(new RegExp(`^AC${n}\\..*$`, "m"), `AC${n}. ${body}`);

test("the template's filled example passes clean", () => {
  assert.deepEqual(run(GOOD, { file: "specs/014-revocable-sessions.md" }), []);
});

test("the template documents every section the check requires", () => {
  for (const s of SECTIONS) assert.ok(TEMPLATE.includes(`\`## ${s}\``), `${s} is not in the section table`);
});

test("SP01 wants spec, title, status and an existing contract", () => {
  assert.deepEqual(errs("# no frontmatter\n"), ["SP01"]);
  assert.ok(errs(GOOD.replace(/^title: .*$/m, "")).includes("SP01"));
  assert.ok(errs(GOOD.replace("spec: 014", "spec: REQ-014")).includes("SP01"));
  assert.ok(errs(GOOD.replace("status: ready", "status: filed")).includes("SP01"));
  assert.ok(errs(GOOD.replace(/^contract: .*$/m, "")).includes("SP01"));
  assert.ok(errs(GOOD, { read: reader({ [SCOPE]: null, [`${SESSION}EXPLORATION-002.md`]: null }), list: () => null }).includes("SP01"));
});

test("SP02 wants <nnn>-<kebab-name>.md matching the spec number", () => {
  assert.ok(errs(GOOD, { file: "specs/REQ-014-revocable-sessions.md" }).includes("SP02"));
  assert.ok(errs(GOOD, { file: "specs/014_Revocable.md" }).includes("SP02"));
  assert.ok(errs(GOOD, { file: "specs/015-revocable-sessions.md" }).includes("SP02"));
});

test("SP03 catches a missing, duplicated, reordered, empty or extra section", () => {
  assert.ok(errs(GOOD.replace("## Constraints", "## Rules")).includes("SP03"));
  assert.ok(errs(GOOD.replace("## Open questions\n", "## Open questions\n\n## Open questions\n")).includes("SP03"));
  assert.ok(errs(GOOD.replace("## Scope", "## TMP").replace("## What", "## Scope").replace("## TMP", "## What")).includes("SP03"));
  assert.ok(errs(GOOD.replace(/## Open questions\n\nNone\./, "## Open questions\n")).includes("SP03"));
  assert.ok(errs(GOOD.replace("## Decisions", "## Implementation steps\n\n1. Add a file.\n\n## Decisions")).includes("SP03"));
});

test("SP04 catches placeholders and clarification markers", () => {
  assert.ok(errs(GOOD.replace("## Why\n", "## Why\n\nTODO: write this.\n")).includes("SP04"));
  assert.ok(errs(GOOD.replace("## Why\n", "## Why\n\n[NEEDS CLARIFICATION: which TTL?]\n")).includes("SP04"));
});

test("SP05 fails the spec while an open question remains", () => {
  const open = GOOD.replace("## Open questions\n\nNone.", '## Open questions\n\n- Remember-me TTL: the contract says "TBD" (A5). Blocks a criterion for remembered devices.');
  assert.deepEqual(errs(open), ["SP05"], "a TBD quoted in open questions is not also a placeholder");
});

test("SP06 wants numbered criteria in EARS or Given/When/Then", () => {
  assert.ok(errs(GOOD.replace("AC2.", "AC9.")).includes("SP06"));
  assert.ok(errs(setAc(2, "Tokens resolve to their user. (D2)")).includes("SP06"));
  assert.ok(errs(GOOD.replace(/^AC\d\..*\n/gm, "")).includes("SP06"));
});

test("SP07 rejects each kind of ambiguous wording", () => {
  for (const phrase of ["should resolve it", "may resolve it", "resolve it, retry, etc.", "resolve it if possible", "retry several times", "resolve it quickly", "resolve it as discussed"]) {
    assert.ok(errs(setAc(3, `WHEN a token is unknown, THE SYSTEM SHALL ${phrase}. (D2)`)).includes("SP07"), `"${phrase}" passed`);
  }
  assert.ok(errs(GOOD.replace("- Listing sessions in the account UI.", "- Some related cleanup.")).includes("SP07"));
  assert.ok(!errs(setAc(4, "WHEN all of a user's sessions are revoked, THE SYSTEM SHALL revoke at most 500 per second. (D3)")).includes("SP07"), '"at most" is a bound');
});

test("SP08 catches a requirement hidden in the prose of What", () => {
  assert.ok(errs(GOOD.replace("## What\n", "## What\n\nTokens must rotate daily.\n")).includes("SP08"));
});

test("SP09 catches a criterion that defers to an undecided question", () => {
  assert.ok(errs(setAc(3, "WHEN a token is revoked, THE SYSTEM SHALL do what open question 1 settles. (D3)")).includes("SP09"));
});

test("SP10 traces criteria to decisions in both directions", () => {
  assert.ok(errs(setAc(1, "WHEN a session is created, THE SYSTEM SHALL return a token.")).includes("SP10"), "a criterion with no decision");
  assert.ok(errs(setAc(1, "WHEN a session is created, THE SYSTEM SHALL return a token. (D9)")).includes("SP10"), "a decision that does not exist");
  assert.ok(errs(setAc(6, "THE SYSTEM SHALL write no full token to a log line. (D1)")).includes("SP10"), "D5 translated by nothing");
  assert.deepEqual([...covered("(D1–D3, D5)", "D")], [1, 2, 3, 5]);
});

test("SP11 accepts only settled sources", () => {
  assert.ok(errs(GOOD.replace("#A3", "#A5")).includes("SP11"), "an OPEN entry");
  assert.ok(errs(GOOD.replace("#A3", "#A9")).includes("SP11"), "an entry the contract lacks");
  assert.ok(errs(GOOD.replace(`${SCOPE}#A3`, SCOPE)).includes("SP11"), "no decision id");
  assert.ok(errs(GOOD, { read: reader({ "docs/adr/ADR-007-session-tokens.md": "# ADR\n\nStatus: proposed\n" }) }).includes("SP11"), "a proposed ADR");
  assert.ok(errs(GOOD, { read: reader({ "docs/adr/ADR-007-session-tokens.md": "---\nstatus: superseded by ADR-0012\n---\n# ADR\n" }) }).includes("SP11"), "a superseded ADR");
  assert.ok(errs(GOOD.replace(`| ${SCOPE}#A4 |`, "| user, 2026-12-18 |")).includes("SP11"), "a source that is neither");
  assert.ok(errs(GOOD.replace("| D2 |", "| D7 |")).includes("SP11"), "a gap in the numbering");
});

test("SP11 finds a decision in the session's scope file, or anywhere in the session folder", () => {
  assert.ok(errs(GOOD.replace(`${SCOPE}#A3`, `${SESSION}EXPLORATION-002-functional.md#A3`)).includes("SP11"), "a scope file that does not exist");
  assert.deepEqual(errs(GOOD.replace(`${SCOPE}#A3`, `${SESSION}#A3`)), [], "the session folder with an id");
});

test("an older single-file decision map still works as the contract", () => {
  const MAP = "docs/decision-maps/002-auth-rewrite.md";
  const legacy = GOOD.replace(`contract: ${SESSION}`, `contract: ${MAP}`).replaceAll(SCOPE, MAP);
  assert.deepEqual(run(legacy, { read: reader({ [MAP]: CONTRACT }), list: () => null }), []);
  assert.ok(errs(legacy.replace(`${MAP}#A3`, `${MAP}#A5`), { read: reader({ [MAP]: CONTRACT }), list: () => null }).includes("SP11"));
});

test("SP12 wants a bounded scope", () => {
  assert.ok(errs(GOOD.replace("Out of scope:", "Excluded:")).includes("SP12"));
});

test("SP13 wants every dependency to resolve", () => {
  assert.deepEqual(run(GOOD.replace("depends_on: []", "depends_on: [013]")), []);
  assert.ok(errs(GOOD.replace("depends_on: []", "depends_on: [099]")).includes("SP13"));
  assert.ok(errs(GOOD.replace("depends_on: []", "depends_on: [014]")).includes("SP13"));
});

test("SP14 rejects a word the glossary says to avoid", () => {
  const found = run(setAc(2, "WHILE an auth session is less than 14 days old, THE SYSTEM SHALL resolve its token to its user. (D2)"));
  assert.ok(found.some((f) => f.rule === "SP14" && /use "Session"/.test(f.message)));
  assert.deepEqual(errs(GOOD, { read: reader({ "GLOSSARY.md": null }) }), [], "no glossary, no term gate, and no glossary to list");
});

test("SP15 wants the read-only list and the amendment rule", () => {
  assert.ok(errs(GOOD.replace("Read-only: `GLOSSARY.md`, ", "Read-only: ")).includes("SP15"));
  assert.ok(errs(GOOD.replace(", `docs/adr/ADR-007-session-tokens.md`.", ".")).includes("SP15"));
  assert.ok(errs(GOOD.replace("propose an ADR amendment", "ask someone")).includes("SP15"));
});

test("SP16 keeps the how out", () => {
  assert.ok(errs(GOOD.replace("## What\n", "## What\n\n```ts\nexport interface SessionStore {}\n```\n")).includes("SP16"));
  assert.ok(errs(GOOD.replace("Listing sessions in the account UI.", "Listing sessions in src/ui/sessions.tsx.")).includes("SP16"));
});

test("SP17 warns when the spec stops being lean", () => {
  const long = GOOD.replace("## Why\n", `## Why\n\n${"Filler line.\n".repeat(100)}`);
  assert.ok(run(long).some((f) => f.rule === "SP17" && f.level === "WARN"));
});

test("main exits 1 on any error, and resolves dependencies from specs/", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "specification-test-"));
  for (const [p, t] of Object.entries(FILES)) {
    fs.mkdirSync(path.join(root, path.dirname(p)), { recursive: true });
    fs.writeFileSync(path.join(root, p), t);
  }
  fs.mkdirSync(path.join(root, "specs"));
  const good = path.join(root, "specs", "014-revocable-sessions.md");
  const open = path.join(root, "specs", "015-session-auth.md");
  fs.writeFileSync(good, GOOD);
  fs.writeFileSync(open, GOOD.replace("spec: 014", "spec: 015").replace("depends_on: []", "depends_on: [014]").replace("## Open questions\n\nNone.", "## Open questions\n\n- Dual-read window: not in the contract."));
  assert.equal(main([`--root=${root}`, good], () => {}), 0);
  const log = [];
  assert.equal(main([`--root=${root}`, good, open], (l) => log.push(l)), 1);
  assert.match(log.join("\n"), /ERROR SP05 .*015-session-auth\.md/);
  assert.ok(!log.join("\n").includes("SP13"));
  fs.rmSync(root, { recursive: true, force: true });
});

test("the parsers read frontmatter, criteria, map entries, ADR status and glossary aliases", () => {
  assert.deepEqual(parseFrontmatter("---\ndepends_on: [001, 002]   # note\n---\n").fields.depends_on, ["001", "002"]);
  assert.deepEqual(requirements(["AC1. A SHALL b.", "  continued.", "", "AC2. C SHALL d."]).map((r) => r.body), ["A SHALL b. continued.", "C SHALL d."]);
  assert.equal(mapDecision(CONTRACT, "A2"), "DECIDED");
  assert.equal(mapDecision(CONTRACT, "A5"), "OPEN");
  assert.equal(adrStatus("# ADR\n\nNo status line.\n"), "accepted");
  const map = "# Glossary Map\n\n- [Billing](./src/billing/GLOSSARY.md): invoices\n";
  const billing = "**Invoice**:\nA request for payment.\n_Avoid_: Bill, payment request\n";
  const avoid = avoidedTerms((p) => ({ "GLOSSARY-MAP.md": map, "src/billing/GLOSSARY.md": billing })[p] ?? null);
  assert.equal(avoid.get("payment request"), "Invoice");
});

test("main accepts --root <dir> with a space and reports a directory as not a spec", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "spec-root-"));
  fs.mkdirSync(path.join(root, "specs"));
  const log = [];
  assert.equal(main(["--root", root, path.join(root, "specs")], (l) => log.push(l)), 1);
  assert.match(log.join("\n"), /ERROR SP00 .*not a spec file/);
  assert.ok(log.some((l) => /1 spec\(s\)/.test(l)));
  fs.rmSync(root, { recursive: true, force: true });
});
