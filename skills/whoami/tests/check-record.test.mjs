import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { checkRecord, findGaps, main, parseBanned, SECTIONS } from "../scripts/check-record.mjs";

// The filled example in the template is the fixture: if it drifts, the tests fail.
const TEMPLATE = fs.readFileSync(new URL("../references/record-template.md", import.meta.url), "utf8");
const STYLE = fs.readFileSync(new URL("../references/writing-style.md", import.meta.url), "utf8");
const GOOD = TEMPLATE.split("## Filled example")[1].match(/````markdown\n([\s\S]*?)\n````/)[1];
const BANNED = parseBanned(STYLE);
const run = (text, o = {}) => checkRecord(text, { banned: BANNED, ...o });
const rules = (text, o) => run(text, o).map((f) => `${f.level} ${f.rule}`);
const final = { final: true };
const BULLET_AFTER = "  - Mentored 3 juniors to mid-level; 2 promoted within 18 months\n";
const withBullet = (b) => GOOD.replace(BULLET_AFTER, `${BULLET_AFTER}  - ${b}\n`);

test("the template's filled example passes clean, with and without --final", () => {
  assert.deepEqual(run(GOOD), []);
  assert.deepEqual(run(GOOD, final), []);
});

test("the template documents every section the check requires", () => {
  for (const s of SECTIONS) assert.ok(TEMPLATE.includes(`\`## ${s}\``), `${s} is not in the section table`);
});

test("PR01 wants the title line and the header line", () => {
  assert.ok(rules(GOOD.replace("# Profile record: Camille Martin", "# Record")).includes("ERROR PR01"));
  assert.ok(rules(GOOD.replace("# Profile record: Camille Martin", "# Profile record: ")).includes("ERROR PR01"));
  assert.ok(rules(GOOD.replace("Interview: complete", "Interview: done")).includes("ERROR PR01"));
  assert.ok(rules(GOOD.replace("Updated: 2026-11-30", "Updated: 2026-13-30")).includes("ERROR PR01"));
  for (const day of ["00", "32", "31"]) {
    assert.ok(rules(GOOD.replace("Updated: 2026-11-30", `Updated: 2026-11-${day}`)).includes("ERROR PR01"), day);
  }
  assert.ok(rules(GOOD.replace("Updated: 2026-11-30", "Updated: 2026-02-29")).includes("ERROR PR01"), "2026 is not a leap year");
  assert.ok(rules(GOOD.replace(" · Resume language: English", "")).includes("ERROR PR01"));
});

test("a leading byte order mark is ignored", () => {
  assert.deepEqual(run(`\uFEFF${GOOD}`), []);
});

test("PR02 catches a missing, duplicated, unknown or reordered section", () => {
  const missing = run(GOOD.replace("## Volunteering\n\nStatus: empty\n\n", ""));
  assert.ok(missing.some((f) => f.rule === "PR02" && /missing section "## Volunteering"/.test(f.message)));
  const dup = run(GOOD.replace("## Interests\n", "## Interests\n\nStatus: confirmed\n\n## Interests\n"));
  assert.ok(dup.some((f) => f.rule === "PR02" && /appears 2 times/.test(f.message)));
  const unknown = run(GOOD.replace("## Interests", "## Hobbies"));
  assert.ok(unknown.some((f) => f.rule === "PR02" && /unknown section "## Hobbies"/.test(f.message)));
  const swapped = GOOD.replace("## Skills", "## TMP").replace("## Projects", "## Skills").replace("## TMP", "## Projects");
  assert.ok(run(swapped).some((f) => f.rule === "PR02" && /out of order/.test(f.message)));
});

test("PR02 ignores headings inside a code fence", () => {
  assert.deepEqual(run(GOOD.replace("- Avoid: crypto, gambling", "```\n## Not a section\n```")), []);
});

test("PR03 wants a valid status line in every section but Status", () => {
  assert.ok(rules(GOOD.replace("## Skills\n\nStatus: confirmed", "## Skills\n")).includes("ERROR PR03"));
  assert.ok(rules(GOOD.replace("## Skills\n\nStatus: confirmed", "## Skills\n\nStatus: done")).includes("ERROR PR03"));
  assert.ok(rules(GOOD.replace("Status: empty", "Status: empty\n\n- Food bank, 2020")).includes("ERROR PR03"));
});

test("PR03 turns draft into an error only in final", () => {
  const draft = GOOD.replace("## Interests\n\nStatus: confirmed", "## Interests\n\nStatus: draft");
  assert.deepEqual(rules(draft), []);
  assert.deepEqual(rules(draft, final), ["ERROR PR03"]);
});

test("PR04 catches a surviving placeholder but not a threshold or inline code", () => {
  assert.ok(rules(GOOD.replace("payment processor for marketplaces", "<what the employer does>")).includes("ERROR PR04"));
  assert.deepEqual(run(withBullet("Held p95 < 200 ms at 5k requests/s; capped payload > 1 MB")), []);
  assert.deepEqual(run(GOOD.replace("- Avoid: crypto, gambling", "- Avoid: `<placeholder>` in notes")), []);
  assert.deepEqual(run(GOOD.replace("- Avoid: crypto, gambling", "```\n<placeholder>\n```")), []);
  assert.ok(rules(GOOD.replace("payment processor for marketplaces", "<city, country>")).includes("ERROR PR04"));
  assert.ok(rules(GOOD.replace("payment processor for marketplaces", "<job title>")).includes("ERROR PR04"));
  for (const code of ["Promise<void>", "Vec<u8>", "Map<string, number>", "Name <a@b.com>", "<https://example.com>"]) {
    assert.deepEqual(run(withBullet(`Wrote ${code} wrappers`)), [], code);
  }
});

test("PR05 checks the entry heading shape, months and range", () => {
  const bad = (from, to) => assert.ok(rules(GOOD.replace(from, to)).includes("ERROR PR05"), to);
  bad(" · Kestrel Logistics · 2023-01", " · 2023-01");
  bad("2018-03 – 2021-05", "2018-03 – 2017-05");
  bad("2018-03 – 2021-05", "2018-13 – 2021-05");
  bad("2023-01 – present", "2027-01 – present");
  bad("2018-03 – 2021-05", "2018-03 – 2027-05");
  bad("pgqueue-go · 2022-02 – present", "pgqueue-go · Feb 2022 – present");
  bad("2018-03 – 2021-05", "2018-03 – expected 2021-05");
});

test("PR05 accepts a hyphen separator and expected on a degree", () => {
  assert.deepEqual(run(GOOD.replace("2018-03 – 2021-05", "2018-03 - 2021-05")), []);
  const exp = run(GOOD.replace("2010-09 – 2015-06", "2010-09 – expected 2027-01"));
  assert.ok(!exp.some((f) => f.rule === "PR05"));
  const passed = run(GOOD.replace("2010-09 – 2015-06", "2010-09 – expected 2015-06"));
  assert.deepEqual(passed.map((f) => `${f.level} ${f.rule}`), ["WARN PR05"]);
  assert.match(passed[0].message, /expected date has passed/);
});

test("PR06 wants the required fields; draft downgrades to a warning", () => {
  const noLocation = GOOD.replace("- **Location:** Lyon, France · hybrid\n", "");
  assert.deepEqual(rules(noLocation), ["ERROR PR06"]);
  const draft = noLocation.replace("## Work experience\n\nStatus: confirmed", "## Work experience\n\nStatus: draft");
  assert.deepEqual(rules(draft), ["WARN PR06"]);
  assert.ok(rules(GOOD.replace("- **Type:** full-time", "- **Type:** gig")).includes("ERROR PR06"));
  assert.ok(rules(GOOD.replace("- **Employer context:** IT services firm, ~2,000 staff; client work for insurers\n", "")).includes("ERROR PR06"));
  assert.ok(rules(GOOD.replace("- **Outcome:** awarded\n", "")).includes("ERROR PR06"));
  const noBullets = GOOD.replace(/(- \*\*Achievements:\*\*\n)(  - .*\n){2}(- \*\*Source:\*\* from the CV, confirmed\n\n## Education)/, "$1$3");
  assert.notEqual(noBullets, GOOD);
  assert.ok(rules(noBullets).includes("ERROR PR06"));
});

test("PR07 asks for a row on every gap of 3 months or more", () => {
  const noRow = GOOD.replace(/^\| G1 \|.*\n/m, "");
  const found = run(noRow);
  assert.deepEqual(found.map((f) => `${f.level} ${f.rule}`), ["WARN PR07"]);
  assert.match(found[0].message, /ask the user what happened/);
  assert.deepEqual(rules(noRow, final), ["ERROR PR07"]);
});

test("PR07 does not flag a 2-month break, and tolerates one month of drift", () => {
  assert.deepEqual(run(GOOD), [], "2015-06 to 2015-09 is 2 months");
  assert.deepEqual(run(GOOD.replace("| G1 | 2021-06 | 2022-12 |", "| G1 | 2021-07 | 2022-11 |")), []);
  assert.ok(rules(GOOD.replace("| G1 | 2021-06 | 2022-12 |", "| G1 | 2021-08 | 2022-12 |")).includes("WARN PR07"));
});

test("PR07 flags an empty what-happened and an unknown preference", () => {
  const empty = GOOD.replace("Full-time care for a parent; Private: parent's illness", "");
  assert.deepEqual(rules(empty), ["WARN PR07"]);
  assert.deepEqual(rules(empty, final), ["ERROR PR07"]);
  assert.deepEqual(rules(GOOD.replace("| PP3 |", "| PP99 |")), ["WARN PR07"]);
  assert.deepEqual(rules(GOOD.replace("| PP3 |", "| PP99 |"), final), ["ERROR PR07"]);
});

test("PR07 accepts several preference IDs and checks each one", () => {
  assert.deepEqual(rules(GOOD.replace("| PP3 |", "| PP3, PP4 |")), []);
  assert.deepEqual(rules(GOOD.replace("| PP3 |", "| PP3, PP99 |")), ["WARN PR07"]);
});

test("PR07 warns on a row that matches no computed gap", () => {
  const extra = GOOD.replace(/^(\| G1 \|.*\n)/m, "$1| G2 | 2019-01 | 2019-12 | 12 | Sabbatical | PP3 |\n");
  const found = run(extra);
  assert.deepEqual(found.map((f) => `${f.level} ${f.rule}`), ["WARN PR07"]);
  assert.match(found[0].message, /matches no computed gap/);
  assert.deepEqual(rules(extra, final), ["WARN PR07"], "stays a warning in final");
});

test("PR07 finds a trailing gap up to the month before Updated, and accepts present as its end", () => {
  const ended = GOOD.replace("2023-01 – present", "2023-01 – 2026-06");
  const found = run(ended);
  assert.deepEqual(found.map((f) => `${f.level} ${f.rule}`), ["WARN PR07"]);
  assert.match(found[0].message, /2026-07 to 2026-10 \(4 months\)/);
  const row = ended.replace(/^(\| G1 \|.*\n)/m, "$1| G2 | 2026-07 | present | 5 | Job search | PP3 |\n");
  assert.deepEqual(run(row), []);
  assert.deepEqual(run(GOOD.replace("2023-01 – present", "2023-01 – 2026-08")), [], "Sep and Oct is 2 months; Nov is not over");
});

test("PR07 is skipped, with one warning, while an entry heading does not parse", () => {
  const found = run(GOOD.replace(" · Kestrel Logistics · 2023-01", " · 2023-01"));
  assert.deepEqual(found.map((f) => `${f.level} ${f.rule}`), ["ERROR PR05", "WARN PR07"]);
  assert.match(found[1].message, /gap check skipped until entry headings parse/);
});

test("PR08 flags a banned phrase as a whole phrase, ignoring case", () => {
  assert.deepEqual(rules(withBullet("Spearheaded migration to Kubernetes")), ["WARN PR08"]);
  assert.deepEqual(rules(withBullet("SPEARHEADED migration to Kubernetes"), final), ["ERROR PR08"]);
  assert.deepEqual(rules(withBullet("Cut cost; was responsible  for billing")), ["WARN PR08"]);
  assert.deepEqual(rules(withBullet("Built non-seamless adapter and unseamless glue")), [], "hyphen and letter boundaries");
  assert.deepEqual(rules(withBullet("Spearheaded migration to Kubernetes"), { banned: [] }), [], "no list, no check");
});

test("PR08 flags first person but not US", () => {
  assert.deepEqual(rules(withBullet("Led my team of 5")), ["WARN PR08"]);
  assert.deepEqual(rules(withBullet("We cut cost 10%"), final), ["ERROR PR08"]);
  assert.deepEqual(rules(withBullet("Our pricing engine; Me and I")), ["WARN PR08"], "one finding per bullet");
  assert.deepEqual(rules(withBullet("Shipped for US customers; kept us-east-1 warm")), []);
  assert.deepEqual(rules(withBullet("Cut cost per mile")), []);
  assert.deepEqual(rules(withBullet("Cut disk I/O 40%")), []);
  assert.deepEqual(rules(withBullet("Passed Series I audit")), []);
  assert.deepEqual(rules(withBullet("I led migration")), ["WARN PR08"]);
  assert.deepEqual(rules(withBullet("I'm owner")), ["WARN PR08"]);
});

test("PR08 flags an em dash, a long bullet and a trailing period", () => {
  assert.deepEqual(rules(withBullet("Cut cost — saved 10%")), ["WARN PR08"]);
  assert.deepEqual(rules(withBullet("Cut cost — saved 10%"), final), ["ERROR PR08"]);
  const long = `Cut ${"cost ".repeat(30)}by half`;
  assert.deepEqual(rules(withBullet(long)), ["WARN PR08"]);
  assert.deepEqual(rules(withBullet(long), final), ["WARN PR08"], "length stays a warning in final");
  assert.deepEqual(rules(withBullet("Cut cost 10%.")), ["WARN PR08"]);
  assert.deepEqual(rules(withBullet("Cut cost 10%."), final), ["WARN PR08"]);
});

test("PR08 leaves other sections' bullets alone", () => {
  assert.deepEqual(run(GOOD.replace("- Avoid: crypto, gambling", "- Avoid: my pet peeves — long ones.")), []);
});

test("PR09 checks the preference heading, IDs and fields", () => {
  assert.ok(rules(GOOD.replace("### PP2 Education dates: DECIDED", "### PP2 Education dates")).includes("ERROR PR09"));
  const dup = run(GOOD.replace("### PP2 Education dates", "### PP1 Education dates"));
  assert.ok(dup.some((f) => f.rule === "PR09" && /more than once/.test(f.message)));
  assert.ok(rules(GOOD.replace(/^- \*\*Evidence:\*\* AGG §1 lists.*\n/m, "")).includes("ERROR PR09"));
  assert.ok(rules(GOOD.replace("- **Decision:** no photo", "- **Decision:** ")).includes("ERROR PR09"));
});

test("PR09 warns on OPEN, an error in final; DECIDED cannot be not yet decided", () => {
  const open = GOOD.replace("### PP6 Date of birth and marital status: DECIDED", "### PP6 Date of birth and marital status: OPEN");
  assert.deepEqual(rules(open), ["WARN PR09"]);
  assert.deepEqual(rules(open, final), ["ERROR PR09"]);
  assert.deepEqual(rules(GOOD.replace("- **Decision:** leave both out", '- **Decision:** "not yet decided"')), ["ERROR PR09"]);
});

test("PR10 fails a final record that still has Open rows", () => {
  const open = GOOD.replace("|---|---|\n\nNone.", "|---|---|\n| Photo | user has not answered |\n\nNone.");
  assert.notEqual(open, GOOD);
  assert.deepEqual(rules(open), []);
  assert.deepEqual(rules(open, final), ["ERROR PR10"]);
});

test("parseBanned reads the real writing-style.md", () => {
  assert.ok(BANNED.length >= 30);
  for (const p of ["spearheaded", "proven track record", "operational excellence", "responsible for"]) {
    assert.ok(BANNED.includes(p), `${p} missing`);
  }
  assert.ok(!BANNED.some((p) => p.startsWith("```") || p === ""));
  assert.equal(parseBanned("# no list\n"), null);
  assert.equal(parseBanned("## Banned phrases\n\nno block\n"), null);
  assert.deepEqual(parseBanned("## Banned phrases\n\n```text\na\n b c \n```\n"), ["a", "b c"]);
});

test("findGaps merges overlaps, treats adjacent months as no gap, and finds a trailing gap", () => {
  assert.deepEqual(findGaps([["2020-01", "2020-12"], ["2020-06", "2021-03"], ["2021-04", "2021-06"]], "2021-06"), []);
  assert.deepEqual(findGaps([["2020-01", "2020-06"], ["2020-07", "2020-12"]], "2020-12"), []);
  assert.deepEqual(findGaps([["2015-01", "2015-06"], ["2015-09", "2016-01"]], "2016-01"), [], "2 months is no gap");
  assert.deepEqual(findGaps([["2018-03", "2021-05"], ["2023-01", "2026-11"]], "2026-11"), [{ from: "2021-06", to: "2022-12", months: 19 }]);
  assert.deepEqual(findGaps([["2018-01", "2019-12"], ["2019-06", "2020-03"]], "2020-09"), [{ from: "2020-04", to: "2020-08", months: 5 }]);
  assert.deepEqual(findGaps([["2018-01", "2019-12"]], "2020-03"), [], "Jan and Feb is 2 months; the end month is not counted");
  assert.deepEqual(findGaps([["2018-01", "2019-12"]], "2020-04"), [{ from: "2020-01", to: "2020-03", months: 3 }]);
  assert.deepEqual(findGaps([["2020-01", "2020-02"], ["2020-06", "2020-07"]], "2020-07"), [{ from: "2020-03", to: "2020-05", months: 3 }]);
  assert.deepEqual(findGaps([], "2020-01"), []);
});

test("the CLI exits 0 with OK on the fixture, with and without --final", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "check-record-"));
  try {
    const file = path.join(dir, "profile-record.md");
    fs.writeFileSync(file, GOOD);
    for (const args of [[file], [file, "--final"]]) {
      const lines = [];
      assert.equal(main(args, (l) => lines.push(l)), 0);
      assert.match(lines.at(-1), /^OK /);
    }
    fs.writeFileSync(file, GOOD.replace("Status: empty", "Status: bogus"));
    const lines = [];
    assert.equal(main([file], (l) => lines.push(l)), 1);
    assert.match(lines[0], /^ERROR PR03 .*profile-record\.md:\d+ /);
    // exit 2: bad args, unreadable record, missing or empty style file
    assert.equal(main([], () => {}), 2);
    assert.equal(main([file, "--nope"], () => {}), 2);
    assert.equal(main([path.join(dir, "absent.md")], (l) => lines.push(l)), 2);
    assert.match(lines.at(-1), /cannot read record/);
    fs.writeFileSync(file, GOOD);
    assert.equal(main([file], (l) => lines.push(l), new URL(`file://${path.join(dir, "no-style.md")}`)), 2);
    assert.match(lines.at(-1), /writing-style\.md/);
    const bare = path.join(dir, "bare-style.md");
    fs.writeFileSync(bare, "# Style\n");
    assert.equal(main([file], (l) => lines.push(l), new URL(`file://${bare}`)), 2);
    assert.match(lines.at(-1), /## Banned phrases.*```text/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
