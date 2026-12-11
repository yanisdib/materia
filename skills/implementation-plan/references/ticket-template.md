# The plan and its tickets

The exact structure of the plan ticket and of each task ticket, then a filled example of each. Read this before you write the first ticket. The structure is strict: `scripts/check-plan.mjs` parses it, so the headings must appear once each, spelled as below, in this order.

## Contents

- [Layout on disk](#layout-on-disk)
- [The plan ticket](#the-plan-ticket)
- [The task ticket](#the-task-ticket)
- [Fields that rank and route a task](#fields-that-rank-and-route-a-task)
- [Acceptance criteria and tests](#acceptance-criteria-and-tests)
- [The Definition of Done](#the-definition-of-done)
- [Staying under 200 lines without losing detail](#staying-under-200-lines-without-losing-detail)
- [Filled plan](#filled-plan)
- [Filled task](#filled-task)
- [What the check enforces](#what-the-check-enforces)

## Layout on disk

One directory per plan, kept in the repository for good. It is the offline copy and the source of truth: the tracker gets the same text, and the file gets the tracker URL back.

```
plans/
  004-revocable-sessions/
    plan.md                                  the plan ticket, the parent
    T01-session-store.md                     one task ticket per file
    T02-login-and-middleware.md
    T03-revoke-on-password-change.md
```

Number a plan from the next free number under `plans/`; start at `001`. Number tasks `T01`, `T02`, … in dependency order within the plan. Never renumber a filed ticket: add new tasks at the end.

Every file, frontmatter included, stays under 200 lines once filed: 199 at most. Filing adds a `tracker:` line, so a draft without that key has 198 at most.

Do not write a status card in the body. `file-plan.mjs` renders one from the frontmatter at the top of the tracker body: id, dependencies, wave, size, priority, risk, route, branch and the path of the local copy.

## The plan ticket

`plan.md` frontmatter:

```yaml
---
plan: 004                      # three digits, the directory's prefix
title: Revocable sessions
status: draft                  # draft until filed, then filed
tracker_kind: github           # github | gitlab, the user's choice
milestone: Auth v2             # the user's answer; leave the key out for none
iteration: 42                  # GitLab iteration id; leave the key out for none
labels: [plan, auth]
sources:                       # every input the plan rests on
  - specs/filed/014-session-store.md
---
```

`status: filed` and a `tracker` URL imply each other. The filing script adds both. Every task inherits the plan's milestone and iteration. GitHub keeps iterations in Projects, not on issues: on GitHub, leave `iteration` out and tell the user to set it on the board.

Body: `# Plan <nnn> — <title>`, then one `**Outcome.**` sentence, then these sections:

| Section | Holds | Keep out |
|---|---|---|
| `## Context` | Why this work exists, in three sentences or fewer, and which inputs settled it. | Background the sources already give. |
| `## Feature map` | A Mermaid `flowchart` of the whole change: the real modules, stores and services, each node tagged with the tasks that touch it. | Boxes no task touches. |
| `## Dependency graph` | A Mermaid `flowchart` with one `subgraph` per wave, one node per task, and one `-->` edge per dependency. | Any edge not in a task's `depends_on`. |
| `## Tasks` | A table: ID, Title, Depends on, Wave, Size, Priority, Risk, Route, Tracker. Leave Tracker empty; the filing script fills it. | Prose. |
| `## Coverage` | A table: Requirement, Source, Tasks. One row per requirement, decision or criterion in the inputs, each mapped to the tasks that deliver it. | Rows that restate a task title. |
| `## Definition of Done` | The plan-level done list, with the end-to-end commands in a fenced block. | The task-level items; each task carries its own. |
| `## Open questions` | Each unresolved choice, who answers it, and which tasks it blocks. `None.` when there are none; anything else blocks filing. | A choice you made yourself to empty it. |
| `## Sources` | Every input, as a repository path or URL, with one line on what it settled. | Links nothing rests on. |

## The task ticket

Task frontmatter:

```yaml
---
ticket: T03                    # T plus two digits, the file name's prefix
plan: 004                      # the plan it belongs to
title: Password change revokes every session
status: draft
depends_on: [T01]              # tasks that must merge first; [] for none
size: S                        # S | M | L
priority: P1                   # P0 | P1 | P2 | P3
risk: high                     # low | medium | high
route: implementer/high        # implementer/medium | implementer/high | scout/low | human
branch: feat/004-t03-revoke-on-password-change
pr_title: "feat(auth): revoke every session on password change"
labels: [task, auth]
sources:
  - specs/filed/016-password-revocation.md
---
```

Body: `# <Tnn> — <title>`, then one `**Goal.**` sentence: the change and the outcome it buys. Then these sections, in this order. The goal comes first and the done list and boundaries come last on purpose: models recall the start and the end of a long input best.

| Section | Holds | Keep out |
|---|---|---|
| `## Context` | The state before this task, in three sentences or fewer, and what the tasks it depends on provide. | Plan-level background. |
| `## Decisions` | A table: Decision, Source, Rejected and why. Every choice the implementer must not revisit. Write `none recorded` or `reason not recorded` when the source gives none. | A decision no source made. That is an open question for the plan. |
| `## Feature map` | A Mermaid `flowchart` placing the task: what calls it, what it calls, nodes marked `(new)`, `(changed)`, or `(new in T01)` for another task's work. | Decoration. |
| `## Behavior` | A Mermaid diagram of the main path, usually a `sequenceDiagram`, then a numbered list of the error and edge cases with the exact response to each. | Prose that repeats the diagram. |
| `## Interfaces` | The exact shapes in fenced code, each marked existing, new, or new in another task. | Approximate shapes; they get copied verbatim. |
| `## Files` | A table: Path, Change (`new`, `changed`, `deleted`), What. This is the allowlist. | Files the task only reads. |
| `## Acceptance criteria` | `AC1`, `AC2`, … each binary and verifiable. | Criteria no command or reviewer could settle. |
| `## Tests` | A table: AC, File, Test name. Every criterion has a test, and its name starts with the AC id. | Tests with no criterion behind them. |
| `## Verification` | The exact commands, in a fenced block: the task's own tests, the full suite, lint and typecheck. | "Run the tests". |
| `## Risk and rollback` | Required when `risk` is medium or high: what can break, how to undo it, what becomes unrecoverable once it ships. | Generic caution. |
| `## Definition of Done` | The seven fixed items below, filled with this repository's commands, then any item this task adds. | Items no one can tick. |
| `## Boundaries` | `Always`, `Ask first`, `Never`. | Repository-wide rules that belong in the agent instructions file. |
| `## Sources` | The inputs this task rests on, with section anchors where they help. | Links nothing rests on. |

## Fields that rank and route a task

| Field | Values and rule |
|---|---|
| `size` | Expected diff. `S`: about 100 changed lines and 3 files or fewer. `M`: up to about 250 lines and 6 files. `L`: up to about 400 lines and 10 files. Past `L`, split the task. GitLab weight: S 1, M 3, L 5. |
| `priority` | From the sources: a label, a spec field, a stated deadline. When none sets it, the plan's priority from the interview. Tasks inherit it unless a source says otherwise. |
| `risk` | `high` when the task touches authentication, authorization, secrets, money, data migrations or deletion, concurrency, or more than one service. `medium` when it changes a public interface, configuration or infrastructure. `low` otherwise. |
| `route` | Who should take it. `implementer/medium` by default; `implementer/high` when complex or `risk: high`; `scout/low` for a localized, machine-verifiable edit of 3 files and 150 lines or fewer; `human` for broad cross-repository refactors, production incidents, or anything that needs credentials or manual steps. The names follow the model-router skill's routes; without it, read them as model class and effort. |
| `branch`, `pr_title` | The repository's own convention, read from `git log` and the remote branches. With none visible: `<type>/<plan>-<ticket>-<slug>` and a Conventional Commits title. |

## Acceptance criteria and tests

Use one EARS line per criterion by default, and Given/When/Then for a criterion that maps onto one automated test:

```
AC1. Given a user with three live sessions, When POST /account/password succeeds, Then each old token gets 401 on GET /me.
AC2. IF the current password is wrong, THEN THE SYSTEM SHALL respond 403 with error invalid_password and keep every session.
```

At least two criteria, numbered from `AC1` with no gaps, one reading each, pass or fail. Cover the error and edge cases from `## Behavior`, not only the happy path. Write the number or the observable behavior, never "fast", "robust", "properly" or "as expected".

Tests are written alongside the code. Each criterion gets at least one test whose name starts with its id, so a reviewer can trace `AC3` to `AC3 revocation failure rolls back the hash` without reading the code.

## The Definition of Done

Every task carries these seven items, in this order, with the bold tag spelled exactly as here. Replace the commands with this repository's own:

```markdown
- [ ] **Tests pass**: `pnpm vitest run` exits 0, existing and new tests alike.
- [ ] **No weakened tests**: no test deleted, skipped or loosened, and no assertion or snapshot changed to fit the code.
- [ ] **Lint and types**: `pnpm lint && pnpm typecheck` exit 0.
- [ ] **AC traced**: every criterion has the test named in ## Tests, and it passes.
- [ ] **CI and review**: CI is green on the PR, a human approved it, and the agent did not merge it.
- [ ] **Docs**: the user-facing docs and the changelog say what changed, or this line says why the change is not user-facing.
- [ ] **Scope**: only the files in ## Files changed.
```

A task is not done while any test fails, the new ones included. An agent that cannot make a test pass stops and reports; it never edits the test to pass.

The docs and the changelog a task changes are listed in `## Files`, so the Scope item holds. When the repository keeps changelog fragments, such as a `.changeset/` or `changelog.d/` directory, each task adds its own fragment as a `new` file. A shared changelog file (`CHANGELOG.md`, `CHANGES`, `HISTORY`, `NEWS`) counts toward neither the size budget nor the same-wave check: appends to it conflict trivially, and every user-facing task touches it.

## Staying under 200 lines without losing detail

Dense means more information per line, not less information.

- Write each fact once, in the section that owns it. Name a file instead of pasting it; paste only the lines an implementer must match exactly.
- Carry every exact shape the task needs: signatures, payloads, keys, error values. Never replace one with prose to save lines.
- Point to a source section for background, never for something the implementer needs in order to act.
- Keep diagrams to twelve nodes or fewer.
- When a task still reaches 200 lines, it is too big: split it at a seam in its feature map into two tasks with a dependency, and add both to `## Coverage`. Never drop an edge case, a criterion or a boundary to fit. A plan ticket that reaches the cap becomes two plans, the second depending on the first.

`## Coverage` is the no-loss check: every requirement, decision and criterion in the inputs has a row, and every row names a task that delivers it.

## Filled plan

````markdown
---
plan: 004
title: Revocable sessions
status: draft
tracker_kind: github
milestone: Auth v2
labels: [plan, auth]
sources:
  - docs/adr/0007-session-tokens.md
  - specs/filed/014-session-store.md
  - specs/filed/015-session-middleware.md
  - specs/filed/016-password-revocation.md
---

# Plan 004 — Revocable sessions

**Outcome.** Sessions become opaque Redis tokens that a password change revokes at once, shipped as three PRs that each leave main green.

## Context

Authentication issues JWTs that stay valid until they expire, so a password change cannot end a stolen session. ADR 0007 moves sessions to Redis, and specs 014 to 016 settle the store, the middleware and the revocation. This plan turns those specs into three agent-ready tasks.

## Feature map

```mermaid
flowchart LR
  L["login route<br/>T02 (changed)"] --> SS["SessionStore<br/>T01 (new)"]
  MW["auth middleware<br/>T02 (changed)"] --> SS
  PW["changePassword<br/>T03 (changed)"] --> SS
  SS --> R[("Redis<br/>sess and user-sess keys")]
  MW -.-> J["JWT verify<br/>(kept for dual-read)"]
```

## Dependency graph

```mermaid
flowchart LR
  subgraph W1["Wave 1"]
    T01["T01 Session store<br/>M · implementer/medium"]
  end
  subgraph W2["Wave 2 · parallel"]
    T02["T02 Login and middleware<br/>M · implementer/high"]
    T03["T03 Revoke on password change<br/>S · implementer/high"]
  end
  T01 --> T02
  T01 --> T03
```

## Tasks

| ID | Title | Depends on | Wave | Size | Priority | Risk | Route | Tracker |
|---|---|---|---|---|---|---|---|---|
| T01 | Session store over Redis | none | 1 | M | P1 | medium | implementer/medium | |
| T02 | Login issues tokens, middleware dual-reads | T01 | 2 | M | P1 | high | implementer/high | |
| T03 | Password change revokes every session | T01 | 2 | S | P1 | high | implementer/high | |

## Coverage

| Requirement | Source | Tasks |
|---|---|---|
| Opaque 32-byte hex tokens in Redis with a 14-day TTL | docs/adr/0007-session-tokens.md | T01 |
| Revoke one session and revoke all of a user's sessions | specs/filed/014-session-store.md, AC3 to AC5 | T01 |
| Login issues a session token; the middleware reads it | specs/filed/015-session-middleware.md | T02 |
| JWTs stay valid during a two-week dual-read window | specs/filed/015-session-middleware.md | T02 |
| A password change revokes every session before responding | specs/filed/016-password-revocation.md | T03 |
| No token in any log line | specs/filed/014-session-store.md, AC7 | T01, T02, T03 |

## Definition of Done

- [ ] Every task closed by a merged PR, in dependency order.
- [ ] Every coverage row delivered by a merged task.
- [ ] The end-to-end check passes on main:

```sh
pnpm vitest run
pnpm test:e2e --grep "session"
```

- [ ] `CHANGELOG.md` has one entry for revocable sessions under Unreleased.

## Open questions

None.

## Sources

- `docs/adr/0007-session-tokens.md` — opaque tokens in Redis, the 14-day TTL; rejects JWTs.
- `specs/filed/014-session-store.md` — the store's interface, key layout and criteria.
- `specs/filed/015-session-middleware.md` — the middleware swap and the dual-read window.
- `specs/filed/016-password-revocation.md` — revocation on password change and its failure mode.
````

## Filled task

````markdown
---
ticket: T03
plan: 004
title: Password change revokes every session
status: draft
depends_on: [T01]
size: S
priority: P1
risk: high
route: implementer/high
branch: feat/004-t03-revoke-on-password-change
pr_title: "feat(auth): revoke every session on password change"
labels: [task, auth]
sources:
  - specs/filed/016-password-revocation.md
  - docs/adr/0007-session-tokens.md
---

# T03 — Password change revokes every session

**Goal.** Delete every session of a user inside a successful password change, before the response, so a stolen token stops working at once.

## Context

`changePassword` in `src/account/password.ts` updates the hash and returns; sessions survive it. T01 adds `SessionStore.revokeAllForUser`, which this task calls. Nothing else in the password flow changes.

## Decisions

| Decision | Source | Rejected, and why |
|---|---|---|
| Revoke every session, the current one included | docs/adr/0007-session-tokens.md | Keeping the current session: reason not recorded |
| Revoke before the hash update commits | specs/filed/016-password-revocation.md | Revoking after the commit: a crash between the two leaves old tokens valid |

## Feature map

```mermaid
flowchart LR
  R["POST /account/password<br/>src/http/routes/account.ts"] --> P["changePassword<br/>src/account/password.ts (changed)"]
  P --> U[("postgres<br/>users.password_hash")]
  P --> S["SessionStore.revokeAllForUser<br/>(new in T01)"]
  S --> RD[("Redis")]
```

## Behavior

```mermaid
sequenceDiagram
  participant C as Client
  participant P as changePassword
  participant DB as Postgres
  participant S as SessionStore
  C->>P: POST /account/password
  P->>DB: BEGIN, verify current hash, UPDATE password_hash
  P->>S: revokeAllForUser(userId)
  S-->>P: revoked count
  P->>DB: COMMIT
  P-->>C: 204
```

1. Wrong current password: roll back, respond 403 `{"error":"invalid_password"}`, revoke nothing.
2. `revokeAllForUser` throws `SessionStoreError`: roll back the hash update, respond 503 `{"error":"session_revocation_failed"}`, log `password.revocation_failed` with the user id.
3. A user with no live session: the count is 0 and the response is still 204.
4. On success, log `password.changed` with the user id and the revoked count, and never a token.

## Interfaces

Existing, `src/account/password.ts`, signature unchanged:

```ts
export async function changePassword(userId: string, current: string, next: string): Promise<void>;
```

New in T01, `src/auth/session-store.ts`, used as-is:

```ts
revokeAllForUser(userId: string): Promise<number>;
export class SessionStoreError extends Error {}
```

New, `src/account/errors.ts`:

```ts
export class RevocationFailedError extends Error {
  readonly status = 503;
  readonly code = "session_revocation_failed";
}
```

## Files

| Path | Change | What |
|---|---|---|
| `src/account/password.ts` | changed | wrap in a transaction, revoke before commit, map `SessionStoreError` |
| `src/account/errors.ts` | changed | add `RevocationFailedError` |
| `src/account/password.test.ts` | changed | one test per criterion |
| `CHANGELOG.md` | changed | one line under Unreleased |

## Acceptance criteria

```
AC1. Given a user with three live sessions, When POST /account/password succeeds, Then the response is 204 and GET /me with each old token returns 401.
AC2. IF the current password is wrong, THEN THE SYSTEM SHALL respond 403 with error invalid_password and keep the hash and every session.
AC3. IF revokeAllForUser throws, THEN THE SYSTEM SHALL keep the old hash and respond 503 with error session_revocation_failed.
AC4. WHEN a password change succeeds, THE SYSTEM SHALL log password.changed with the user id and the revoked count and no token.
```

## Tests

| AC | File | Test name |
|---|---|---|
| AC1 | `src/account/password.test.ts` | `AC1 revokes every session on success` |
| AC2 | `src/account/password.test.ts` | `AC2 wrong current password keeps sessions` |
| AC3 | `src/account/password.test.ts` | `AC3 revocation failure keeps the old hash` |
| AC4 | `src/account/password.test.ts` | `AC4 logs the count and no token` |

## Verification

```sh
docker compose -f compose.test.yml up -d redis postgres
pnpm vitest run src/account/password.test.ts
pnpm vitest run
pnpm lint && pnpm typecheck
```

## Risk and rollback

Risk is high: this is the authentication path, and a bug either locks users out or leaves stolen tokens valid. Rollback is a revert of the PR; there is no data migration, so nothing becomes unrecoverable. Watch `password.revocation_failed` for a day after release.

## Definition of Done

- [ ] **Tests pass**: `pnpm vitest run` exits 0, existing and new tests alike.
- [ ] **No weakened tests**: no test deleted, skipped or loosened, and no assertion or snapshot changed to fit the code.
- [ ] **Lint and types**: `pnpm lint && pnpm typecheck` exit 0.
- [ ] **AC traced**: every criterion has the test named in ## Tests, and it passes.
- [ ] **CI and review**: CI is green on the PR, a human approved it, and the agent did not merge it.
- [ ] **Docs**: `CHANGELOG.md` gets one line under Unreleased; no other doc describes this flow.
- [ ] **Scope**: only the files in ## Files changed.

## Boundaries

- Always: run the full suite before pushing; keep the signature of `changePassword`.
- Ask first: changing a response code, adding a dependency, editing `src/auth/session-store.ts`, which T01 owns.
- Never: delete, skip or weaken a test; log a token; change a file outside ## Files; merge the PR.

## Sources

- `specs/filed/016-password-revocation.md` — the flow and the 503 on a revocation failure.
- `docs/adr/0007-session-tokens.md` — revocation on password change.
- `src/account/password.ts` — the current flow.
````

## What the check enforces

`scripts/check-plan.mjs` reports these. Fix every `ERROR`, and every `WARN` unless you can say why it stays.

| ID | Level | Rule |
|---|---|---|
| IP01 | ERROR | Required frontmatter. Plan: `plan`, `title`, `status`, `tracker_kind`, `sources`. Task: `ticket`, `plan`, `title`, `status`, `depends_on`, `size`, `priority`, `risk`, `route`, `branch`, `pr_title`, `sources`. |
| IP02 | ERROR | Values from their allowed sets; `iteration`, when present, is a positive integer; `status: filed` and a `tracker` URL imply each other; a task's `plan` matches `plan.md`; the file name starts with the ticket id. A GitHub plan with an `iteration` is a `WARN`. |
| IP03 | ERROR | The required headings appear once each, in order, after a `# Plan <nnn> —` or `# <Tnn> —` title and an `**Outcome.**` or `**Goal.**` line. |
| IP04 | ERROR | The file is under 200 lines, frontmatter included. A draft with no `tracker` key counts one line more, for the line filing adds. |
| IP05 | ERROR | No placeholder outside code: `<…>`, `TODO`, `TBD`, `NEEDS CLARIFICATION`, `???`. `## Open questions` is exempt. |
| IP06 | ERROR | The plan's `## Feature map` and `## Dependency graph`, and the task's `## Feature map` and `## Behavior`, each hold a Mermaid block with a known diagram keyword. |
| IP07 | ERROR | At least two criteria, numbered `AC1` on with no gaps, each in EARS or Given/When/Then form and free of vague words. |
| IP08 | ERROR | `## Tests` names a test for every criterion, and each test name starts with its AC id. |
| IP09 | ERROR | `## Verification` and the plan's `## Definition of Done` hold a fenced command block; `## Interfaces` holds a fenced code block. |
| IP10 | ERROR | A task's `## Definition of Done` holds the seven tagged items, in order. |
| IP11 | ERROR | `## Boundaries` holds `Always`, `Ask first` and `Never`. |
| IP12 | ERROR | `## Risk and rollback` is present when `risk` is medium or high. |
| IP13 | ERROR | Every `depends_on` id is a task in the plan, no task depends on itself, and the graph has no cycle. |
| IP14 | ERROR | The plan agrees with its tasks: the `## Tasks` rows match the task files; their Depends on, Wave, Size, Priority, Risk and Route columns match each task's frontmatter and computed wave; the `## Dependency graph` edges match `depends_on` exactly; and each node sits in its wave's subgraph. |
| IP15 | ERROR | `## Coverage` has at least one row, every row names existing tasks, and every task appears in a row. |
| IP16 | WARN | `## Open questions` is `None.`; anything else blocks filing. |
| IP17 | WARN | Every `changed` or `deleted` path in `## Files` exists, unless a task it depends on lists it as `new`. |
| IP18 | WARN | Two tasks in the same wave list the same file: run in parallel, they would conflict. Add a dependency or merge them. A shared changelog file is exempt. |
| IP19 | WARN | `## Files` has more rows than the size allows (S 3, M 6, L 10), a shared changelog file not counted. Resize or split the task. |
