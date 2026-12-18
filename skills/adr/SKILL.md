---
name: adr
description: Write Architecture Decision Records under docs/adr in the minimal MADR format, only for settled decisions that are hard to reverse, not obvious without context, and the result of a real trade-off. Use when the user asks to write or record an ADR, to document why an architecture decision was made, or when another skill, such as exploration, hands over its settled decisions.
---

Record a settled decision as an ADR when, and only when, it passes all three gates. Most decisions don't need one.

## Files you read and write

- **Reads:** `./docs/adr/`, the decisions handed over, and `src/` for the code they affect.
- **Writes:** ADR files in `./docs/adr/`, each only after the user approves it. Nothing else.

## Input

- **From an exploration session.** You receive a session folder, such as `./docs/explorations/EXPLORATION-004-habit-reminders/`, and the IDs of its `DECIDED` decisions. Read each decision's entry in its scope file: Question, Decision, What it means, and Alternatives rejected.
- **From the user directly.** Get the decision, the constraint behind it, and each alternative with the reason it was rejected. Ask only for what is missing.
- **Only settled decisions.** Never write an ADR for an open question, a deferral, or an open check. If the user asks for one, say it isn't decided yet.

## Workflow

Copy this checklist and tick it off:

```
- [ ] 1. Read docs/adr/
- [ ] 2. Run the three gates
- [ ] 3. Draft each ADR that passes
- [ ] 4. Write the approved ADRs
- [ ] 5. Report the ADR IDs
```

1. **Read `./docs/adr/`.** Note the highest ADR number, and any ADR the new decision replaces or contradicts.
2. **Check that each candidate is an architecture decision, then run the three gates**, and show the gate table, including the decisions that fail. Skip a decision that fails the check or any gate.
3. **Draft each ADR that passes**, in the format below, and show it in chat.
4. **Write each ADR the user approves.** Write nothing the user hasn't approved.
5. **Report** each new ADR's ID and the decision it records, so the caller can link them.

## Architecture decisions only

An ADR records how the system is built: its structure, its quality attributes such as security or performance, its interfaces, its dependencies, or its construction techniques. This follows Michael Nygard's definition of an architecturally significant decision.

A product decision, such as who the product is for or which features are in, gets an ADR only when it forces one of these, such as a data model, a privacy model, or tenancy. Title that ADR after the architectural consequence, such as "Sharing is private and capped at 10 friends", and give the product reason in the Context. When a product decision changes nothing in the architecture, draft no ADR. Say in the gate table that it belongs in the product docs.

## The three gates

1. **Hard to reverse.** Changing the decision later has a meaningful cost: a migration, a rewrite, a contract with users or partners, or lock-in to a vendor.
2. **Not obvious without context.** A future reader of the code would ask why it was done this way, or would assume the opposite.
3. **A real trade-off.** There were genuine alternatives, and one was picked for specific reasons.

The three gates come from Matt Pocock's domain-modeling skill, github.com/mattpocock/skills, `skills/engineering/domain-modeling/ADR-FORMAT.md`.

Decisions that usually pass: the system's architectural shape, the integration pattern between contexts, a technology that brings lock-in, such as the database, auth provider, or hosting, a system boundary, a scope rule that forces a structural, data, or privacy design, a deliberate deviation from the usual approach, a constraint the code doesn't show, and an alternative rejected for a reason that isn't obvious. A library that takes a day to swap fails the first gate.

| Decision | Hard to reverse | Not obvious | Real trade-off | ADR |
| -------- | --------------- | ----------- | -------------- | --- |
| EXPLORATION-001-B1 Server stack | yes, the API and jobs are built on it | no, it is the default for the client stack | yes | no |
| EXPLORATION-001-D1 Free plan limit of 3 habits | no, it is a setting | no | yes | no, a product rule that changes no architecture; it belongs in the product docs |

## File

ADRs live in `./docs/adr/`, named `ADR-<NNN>-<decision-slug>.md`, such as `ADR-004-event-sourced-orders.md`. `<NNN>` is one more than the highest ADR number in the folder, padded to three digits. Count files in older numbering schemes too, such as `0003-slug.md`, so numbers never repeat. Create the folder if it is missing.

Use the minimal MADR format: a title and exactly these five sections, with nothing else. No date, author, decision drivers, or other boilerplate.

```md
# ADR-<NNN>: <short title of the decision>

## Status

Accepted

## Context

<The constraint or problem behind the decision, in two or three sentences.>

## Decision

<What we are doing, in one or two sentences.>

## Alternatives Rejected

- <alternative>: <why it was rejected, in one line>

## Consequences

<What becomes easier or harder, and what it rules out, in one or two sentences.>
```

- **Status** is one of `Proposed`, `Accepted`, or `Superseded by ADR-<NNN>`. Write `Accepted` for a decision the user has made. Write `Proposed` only when the user asks to record a decision their team has yet to accept.
- **Alternatives Rejected** lists at least one alternative, since a decision without one fails the third gate.
- **Superseding.** When the decision replaces an earlier ADR, say so in the Context, such as "This replaces ADR-002." Propose to change the old ADR's status to `Superseded by ADR-<NNN>`, and change nothing else in it.
