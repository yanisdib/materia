# The spec file

The structure of a What/Why spec, how to write its criteria, a filled example, and the gates the check applies. The headings are strict, since the check parses them.

## Contents

- [File and frontmatter](#file-and-frontmatter)
- [Sections](#sections)
- [Writing criteria](#writing-criteria)
- [Filled example](#filled-example)
- [The gates](#the-gates)

## File and frontmatter

Each spec is one file at `specs/<nnn>-<kebab-case-name>.md`, such as `specs/014-revocable-sessions.md`. Numbers are never reused.

```yaml
---
spec: 014                                        # matches the file name's prefix
title: Revocable sessions
status: draft                                    # draft | ready
contract: docs/explorations/EXPLORATION-002-auth-rewrite/ # the exploration session this spec translates
depends_on: [013]                                # specs that must land first; [] when none
---
```

## Sections

Six, in this order:

| Section | Holds | Keep out |
|---|---|---|
| `## Why` | The problem, who has it, what is true today, and the outcome that shows it is solved, in five sentences or fewer. | Background the contract already holds. |
| `## Scope` | `In scope` and `Out of scope` lists. Out of scope names the adjacent work this spec does not do, and the behavior that stays unchanged. | Open lists and vague breadth. |
| `## What` | `AC1`, `AC2`, … in EARS or Given/When/Then, each ending with the decisions it translates: `(D1, D3)`. Every observable behavior, failure, edge case and limit the decisions settle. | How the code achieves it: no files, functions, schemas, code or diagrams, and no named library, service or vendor. |
| `## Decisions` | A table of `D1`, `D2`, … with the decision, its source and the alternative it rejected. A source is the scope file of the contract that holds the decision, with its id, such as `docs/explorations/EXPLORATION-002-auth-rewrite/EXPLORATION-002-security.md#A2`, or an ADR under `docs/adr/`. For an older single-file decision map, such as `docs/decision-maps/002-auth-rewrite.md`, the source is that file with the id. Write `none recorded` when no alternative was named. One decision is one row, citing every source that settles it. A decision that only fixes how, such as a datastore or library, is not a row: its ADR binds through `## Constraints`. | Any decision the spec makes itself. |
| `## Constraints` | The read-only rule below, listing `GLOSSARY.md` and every ADR the decisions cite. Copy it as written. | Anything else. |
| `## Open questions` | Each gap the sources do not settle, in their own words where they have them, with what it blocks. `None.` when none remain. | A gap you closed yourself. |

The constraints block, with the list filled in:

```markdown
Read-only: `GLOSSARY.md`, `docs/adr/ADR-007-session-tokens.md`.

Implement within these, and never edit them. If a technical blocker that no source foresaw invalidates an assumption in one of them, pause, propose an ADR amendment with the evidence, and continue only once the amendment is accepted.
```

## Writing criteria

Pick the EARS keyword for the kind of criterion:

| Kind | Form |
|---|---|
| Always true | `THE SYSTEM SHALL <response>.` |
| Event | `WHEN <trigger>, THE SYSTEM SHALL <response>.` |
| State | `WHILE <state>, THE SYSTEM SHALL <response>.` |
| Optional feature | `WHERE <feature is enabled>, THE SYSTEM SHALL <response>.` |
| Unwanted case | `IF <failure or misuse>, THEN THE SYSTEM SHALL <response>.` |

Use `Given <state>, When <action>, Then <outcome>.` when a starting state is what makes the case.

One criterion says one observable thing, with one reading, and the number where a limit applies. Use the glossary's terms. The words the check rejects are in the gates table.

## Filled example

````markdown
---
spec: 014
title: Revocable sessions
status: ready
contract: docs/explorations/EXPLORATION-002-auth-rewrite/
depends_on: []
---

# 014 — Revocable sessions

## Why

A password change cannot end a stolen session today, because sessions are JWTs that stay valid until they expire. A user who changes their password after a breach stays exposed for up to 14 days. Solved when a revoked session is rejected on its next request.

## Scope

In scope:

- Creating, resolving and revoking sessions, one at a time or all of a user's at once.
- How long a session lives.

Out of scope:

- Moving request authentication onto sessions (spec 015) and revoking on password change (spec 016).
- Listing sessions in the account UI.
- The session cookie's name and flags, which stay unchanged.

## What

AC1. WHEN a session is created for a user, THE SYSTEM SHALL return an opaque token of 32 random bytes, hex-encoded. (D1)
AC2. WHILE a session is less than 14 days old and not revoked, THE SYSTEM SHALL resolve its token to its user. (D2)
AC3. WHEN a token is unknown, expired or revoked, THE SYSTEM SHALL resolve it to no user, without an error. (D2, D3)
AC4. WHEN all of a user's sessions are revoked, THE SYSTEM SHALL resolve each of that user's tokens to no user. (D3)
AC5. IF the session store is unreachable when a session is created, THEN THE SYSTEM SHALL fail the creation and return no token. (D4)
AC6. THE SYSTEM SHALL write no full token to a log line, an error message or a trace, and SHALL log the user id with the token's first 6 hex characters. (D5)

## Decisions

| ID | Decision | Source | Rejected, and why |
|---|---|---|---|
| D1 | Sessions are opaque 32-byte random tokens, hex-encoded | docs/adr/ADR-007-session-tokens.md | JWTs: revocation is not instant |
| D2 | A session expires 14 days after creation | docs/adr/ADR-007-session-tokens.md | Sliding expiry: a stolen session would never lapse |
| D3 | All of a user's sessions can be revoked in one operation | docs/explorations/EXPLORATION-002-auth-rewrite/EXPLORATION-002-security.md#A2 | Revoking one at a time: a breach needs every session ended |
| D4 | A store failure fails closed | docs/explorations/EXPLORATION-002-auth-rewrite/EXPLORATION-002-security.md#A3 | Failing open: a stolen token would work during an outage |
| D5 | Logs identify a session by user id and a 6-character token prefix | docs/explorations/EXPLORATION-002-auth-rewrite/EXPLORATION-002-security.md#A4 | none recorded |

## Constraints

Read-only: `GLOSSARY.md`, `docs/adr/ADR-007-session-tokens.md`.

Implement within these, and never edit them. If a technical blocker that no source foresaw invalidates an assumption in one of them, pause, propose an ADR amendment with the evidence, and continue only once the amendment is accepted.

## Open questions

None.
````

## The gates

`scripts/check-spec.mjs` exits 1 on any `ERROR`. Every ambiguity and traceability rule is an error, so a spec either passes or names what it leaves open.

| ID | Level | Gate |
|---|---|---|
| SP01 | ERROR | Frontmatter holds `spec` (three digits), `title`, `status` (`draft` or `ready`) and a `contract` file that exists. |
| SP02 | ERROR | The file is named `<nnn>-<kebab-case-name>.md`, and its prefix matches `spec`. |
| SP03 | ERROR | The six sections appear once each, in order, none empty, and no other `##` section. |
| SP04 | ERROR | No placeholder or clarification marker outside `## Open questions`: `<…>`, `TODO`, `TBD`, `TBC`, `FIXME`, `NEEDS CLARIFICATION`, `???`. |
| SP05 | ERROR | `## Open questions` is `None.`. |
| SP06 | ERROR | `## What` holds criteria numbered from `AC1` with no gaps, each in EARS or Given/When/Then form. |
| SP07 | ERROR | No criterion or scope line uses an ambiguous word: weak modals (`should`, `may`, `might`, `could`), open lists (`etc.`, `and/or`, `such as`, `e.g.`), escape clauses (`if possible`, `as needed`, `as appropriate`), vague quantities (`some`, `several`, `many`, `few`), vague qualities (`fast`, `robust`, `properly`, `scalable`, `simple`) or unstated context (`as discussed`, `as before`). |
| SP08 | ERROR | No normative word (`must`, `shall`, `has to`, `needs to`) in `## What` outside a numbered criterion. |
| SP09 | ERROR | No criterion defers to an undecided question. |
| SP10 | ERROR | Every criterion cites at least one decision that exists, and every decision is cited by at least one criterion. |
| SP11 | ERROR | Decisions are numbered from `D1`, and each source is a `DECIDED` entry of the contract, cited as `<contract>#<id>`, or an ADR under `docs/adr/` whose status is not proposed, draft, deprecated, superseded or rejected. |
| SP12 | ERROR | `## Scope` has `In scope` and `Out of scope`. |
| SP13 | ERROR | Every `depends_on` entry is a spec number that exists under `specs/`. |
| SP14 | ERROR | No word that `GLOSSARY.md`, or a glossary `GLOSSARY-MAP.md` links, lists under `_Avoid_`. |
| SP15 | ERROR | `## Constraints` lists `GLOSSARY.md` when it exists and every ADR cited, and carries the read-only and ADR amendment rule. |
| SP16 | ERROR | No fenced block, and no file path other than the contract, ADRs, the glossary and other specs. |
| SP17 | WARN | The spec stays under 100 lines. |
