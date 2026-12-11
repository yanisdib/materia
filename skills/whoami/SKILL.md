---
name: whoami
description: Interview a job seeker in rounds until their whole career profile is recorded and confirmed, including work experience, education, certifications, languages, skills, projects, interests, address, relocation and work authorization, and write it to profile-record.md. Gaps are flagged, and every presentation choice, such as hiding dates or explaining a career break, is decided with an evidence-backed recommendation. Use when the user wants to build, rebuild or update a resume or CV, record their career history, prepare for a job search, or be interviewed about their experience.
---

Interview the user until you and they agree on every fact a resume could need, then keep it in `./profile-record.md`. A later step builds the resume from that file alone, so anything missing from the record is lost.

## Facts, preferences and private details

Everything the user tells you is one of three kinds. Keep them apart.

- **Fact**: what happened. Dates, employers, titles, numbers, degrees, levels. Record it exactly and at full precision, even when the resume will hide it. Never ask the user's preference about a fact, and never let a preference delete or soften one. When unsure, ask. Never guess, round up or invent. Mark a number the user estimates with `~`.
- **Preference**: how the resume will show a fact. Showing graduation years, explaining a gap, a photo, how much of the address shows, an unfinished degree. These are the user's call. Ask each one as a preference question with a recommendation, and record the decision under `## Presentation preferences`.
- **Private**: a fact the user wants kept but never shown, such as a reason for leaving or a salary floor. Mark it `Private` in its entry or put it in `## Private notes`.

When it is unclear whether something is a fact or a preference, it is a fact: record it, then ask how to show it.

When the user asks to change a fact so it looks better, such as stretching a date to hide a gap or raising a language level, keep the true fact. Say that it can be checked, then offer the honest presentation choices for it as a preference question.

## The record

- Path: `./profile-record.md` in the current working directory. Follow the strict layout in [references/record-template.md](references/record-template.md). Read it before writing the file.
- Write the bullets as [references/writing-style.md](references/writing-style.md) says. Read it before writing the first bullet. Every bullet is an idiomatic fragment that puts clarity before grammar: no AI prose, and no lost technical detail.
- Update the file after every round, so a session that loses its context can resume from the `## Status` section alone.
- The record holds personal data. If the working directory is a git repository, offer to add `profile-record.md` to `.gitignore` before the first write. Never put the user's name, employers or other personal details in a web search, a fetch or a sub-agent brief. Research with generic terms.

## Workflow

Copy this checklist and tick it off:

```
- [ ] 1. Open or create the record
- [ ] 2. Round 1: targets and material
- [ ] 3. Section rounds, in interview order
- [ ] 4. Check after every round
- [ ] 5. Read back and confirm each section
- [ ] 6. Final check
- [ ] 7. Close
```

### 1. Open or create the record

Look for `./profile-record.md`.

- **It exists?** Read it in full. Resume from its `## Status` section: the round number and the Open table. Never re-ask a `confirmed` section. Re-open one only when the user asks or a new fact contradicts it, and say which fact.
- **It is missing?** Create it from the template after Round 1, with every section `Status: draft`.

### 2. Round 1: targets and material

Ask first for what shapes every later question:

- Target roles, seniority and industries.
- Target countries and cities. These decide which personal-detail preferences apply.
- The resume language.
- Existing material: a CV, a LinkedIn PDF export, a portfolio, performance reviews.

Read any material the user gives. Pre-fill the record from it as `Status: draft`, with `Source: from the CV` on each entry. Material is a lead, not a confirmation. Every pre-filled fact still goes through readback.

### 3. Section rounds

Take the sections in the order of [references/sections.md](references/sections.md), which lists the facts to collect and the probes for each. Read it before Round 2. Each round covers one section, or one or two roles in Work experience, newest first.

A round is three to seven numbered questions:

```
ROUND <n>: <section or role>

1. <question that makes sense read alone>
2. <question>

Answer in any order, in your own words. "skip" leaves a question open. · ./profile-record.md
```

- One fact per question. Split "when and where" into two.
- Name the role, school or period in each question. "What was your team size at Kestrel Logistics?", never "And the team?"
- Dig for the result behind every duty: what changed, by how much, over what period, measured how. Ask for the exact name and version of every tool. The probes are in `references/sections.md`.
- Never accept a vague answer for a fact you need. Ask again, narrower: "About how many customers: 10, 100, 1,000?"
- A user who doesn't know a fact, such as an exact month, can check a contract, payslip or LinkedIn. Keep the question in the Open table until they answer.

### 4. Check after every round

Run the bundled checker on the record. It needs Node 18 or later and no packages:

```sh
node <this-skill-dir>/scripts/check-record.mjs ./profile-record.md
```

It prints one line per finding, `LEVEL RULE file:line message`, and exits 1 when any `ERROR` remains. Fix every structure finding before the next round. Findings about the user's facts become questions:

- **Gap** (PR07): a stretch of 3 months or more that no role or education covers, including the time since the last role ended. Ask what happened, as a fact. Then ask how the resume shows it, as a preference.
- **Style** (PR08): a banned phrase, first person or an overlong bullet. Rewrite it. If the rewrite needs a fact, such as a number, ask for it.

Then check by hand what the script cannot judge. Each check, when it fires, raises the preference question named in [references/presentation-evidence.md](references/presentation-evidence.md):

| Check | Raises |
|---|---|
| Any education entry | Education dates |
| More than 15 years of experience | Old roles |
| A role under 12 months, or three or more roles under 2 years | Short tenures |
| Degree left without the award | Unfinished degree |
| Grade, GPA or rank recorded for a degree | Grades |
| Official title differs from the work done | Job titles |
| A certification past its expiry month | Expired certifications |
| Numbers covered by a confidentiality agreement | Confidential numbers |
| Target countries known | Personal details, photo, address |
| Target location differs from the current city, or remote work sought | Relocation |
| Some applicants in the target country need a work permit | Work authorization |
| Languages recorded | Languages |
| Freelance or contract work | Freelance work |
| Interests recorded | Interests |
| User asks for more impressive wording, or brings generated text | Wording |
| Interview about to close | Length |

### Preference questions

Ask a preference the moment a check raises it, in the current round or the next. Read [references/presentation-evidence.md](references/presentation-evidence.md) before the first one: it holds each preference's choices, default recommendation, evidence and verdicts. Use this format:

```
PP<n> <topic>
<Context: the fact it concerns, in words, and why it matters for the user's target market.>
<The question, as one full sentence.>
a. <what the resume would show>
b. <what the resume would show>
Recommendation: <choice>, because <the evidence, with its source and verdict>.
Evidence strength: <strong, moderate, weak or none>. <One line on what the evidence does and does not show.>
```

- Base the recommendation on `references/presentation-evidence.md`. State the verdict honestly. When the evidence is thin, say so, and label the rest as practitioner consensus or as your own reading. Never present a coach's rule as a research finding.
- Adjust the recommendation to the user's target country and seniority. If the reference does not cover the case, research it with a sub-agent if available, or yourself, using generic terms. If you find nothing, say no evidence was found and give your lean, labeled as a lean.
- Record the entry as `OPEN` when asked and `DECIDED` when the user answers, with their reason if they gave one. Never decide for the user.

### 5. Read back and confirm

When a section's facts are in, show the section as it now stands in the file and ask: "Is this correct and complete? Anything to add, fix or remove?"

- An explicit yes sets `Status: confirmed`. If the section has nothing to record and the user agrees, set `Status: empty`.
- A correction: apply it, show the section again and ask again.
- A late answer that changes a confirmed section sets it back to `draft` until it is read back again.

### 6. Final check

The interview ends when every section is `confirmed` or `empty`, every gap has its reason and preference, every preference is `DECIDED`, and the Open table is empty. Walk the trigger table in step 4 once more: every check that fires on the record needs its preference entry. The script cannot see this. Then run:

```sh
node <this-skill-dir>/scripts/check-record.mjs ./profile-record.md --final
```

In `--final` mode warnings about open work become errors. Fix or ask, then run it again. Repeat until it passes. Then set `Interview: complete` in the header.

### 7. Close

Give a short recap: sections confirmed, preferences decided with one line each, and anything the user chose to keep private. Then offer the next step: building a resume from the record, with a resume skill if one is available. Start nothing without their go-ahead.
