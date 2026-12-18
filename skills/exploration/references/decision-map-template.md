# Decision map template

A session writes two kinds of file in `./docs/explorations/EXPLORATION-<NNN>-<topic-slug>/`. Use this exact layout for both. Replace the angle-bracket placeholders. The example rows show the expected level of detail.

## Contents

- [Session file](#session-file): `EXPLORATION-<NNN>.md`
- [Scope file](#scope-file): `EXPLORATION-<NNN>-<scope>.md`

## Session file

````markdown
# EXPLORATION-<NNN>: <session topic>

- **Idea:** <the idea in one line>
- **Date:** <YYYY-MM-DD>
- **State:** in progress
- **Builds on:** EXPLORATION-001
- **Supersedes:** EXPLORATION-001-B3
- **Scope files:** EXPLORATION-<NNN>-functional.md, EXPLORATION-<NNN>-architecture.md

## Status

<recap, once written: REFINED IDEA, DECISIONS, OPEN CHECKS>

**Current round:** <n>. **Frontier:** <decision IDs>.

### Open

| ID | Question, in full | Why it is open | Blocked by |
| -- | ----------------- | -------------- | ---------- |
| B2 | Which framework will the backend API use, now that the mobile app is React Native with Expo? | Waits on the server stack | B1 |

### Coverage

| Scope | Dimension | Decision IDs | State |
| ----- | --------- | ------------ | ----- |
| architecture | Frontend (client) | B0 | decided |
| architecture | Backend (server) | B1, B2 | open |
| architecture | Infrastructure | none yet | gap |

## Carried decisions

| ID | Decision | Used by |
| -- | -------- | ------- |
| EXPLORATION-001-A1 | Adults keeping habits with a friend circle of up to 10 | B0 |
| ADR-001 | Postgres on Neon | B2 |

## Sources and evidence

### <topic, for example Platform>

- **E3** `[confirmed]` <the fact>. <author, year, outlet, or URL with date>.
- **E7** `[corrected]` <the corrected fact>. Was: <the earlier claim>. <source>.
- **Our reading:** <your synthesis across items>, based on E3 and E7.

### <topic with comparable studies>

| ID | Study | Setting | Result | Status |
| -- | ----- | ------- | ------ | ------ |
| E12 | <author, year> | <who, where, how many> | <effect> | `[secondary]` |

## Round log

### Round 1

| # | ID | Question, in full | Answer |
| - | -- | ----------------- | ------ |
| 1 | B0 | Which framework should the mobile app use, given that v1 targets both iOS and Android with one developer? | a, but only for mobile (option wording not in this file) |
| 2 | A1 | Who is v1 for? | carried, EXPLORATION-001-A1 |
````

## Scope file

````markdown
# EXPLORATION-<NNN>: <scope> decisions

Session: [EXPLORATION-<NNN>](EXPLORATION-<NNN>.md)

## Round 1, frontier: B0, B3

### B0 Client stack: DECIDED

- **Question:** Which framework should the mobile app use, given that v1 targets both iOS and Android with one developer?
- **Decision:** React Native with Expo, iOS and Android from one codebase.
- **What it means:** One TypeScript codebase. Native modules only through Expo config plugins. Rules out a web-first build for v1.
- **Depends on:** EXPLORATION-001-A1. **Unblocks:** B1, G8.
- **Evidence:** E3, E7.
- **Alternatives rejected:** Flutter, a second language for one developer. Native apps, two codebases.
- **Supersedes:** none.
- **ADR:** ADR-002.

### B3 Hosting region: DECIDED

- **Question:** Which region should the server run in, now that most users are in the EU?
- **Decision:** Fly.io in Frankfurt.
- **What it means:** One region for v1. Rules out a US region until latency data says otherwise.
- **Depends on:** B1. **Unblocks:** none.
- **Evidence:** E9.
- **Alternatives rejected:** Amsterdam, higher cost on the chosen plan.
- **Supersedes:** EXPLORATION-001-B3.
- **ADR:** none.

## Round 2, frontier: B1

### B1 Server stack: OPEN

- **Question:** What language and runtime should the backend use to serve the React Native app's API, sync, and background jobs?
- **Decision:** not yet decided.
- **What it means:** asked in Round 2.
- **Depends on:** B0. **Unblocks:** B2, D1.
- **Evidence:** E9.
- **Alternatives rejected:** none yet.
- **Supersedes:** none.
- **ADR:** none.
````

When a later session replaces a decision of a closed session, add one line to the old entry and change nothing else:

```markdown
- **Superseded by:** EXPLORATION-004-B2.
```
