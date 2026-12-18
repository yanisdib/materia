---
name: specification
description: Turn the settled decisions of an exploration session and the ADRs into short What/Why specs under specs/, where every acceptance criterion cites its decision and a bundled check fails any open question, vague word, untraced criterion or implementation detail. Use when the user asks to write specs or a specification, or to turn an exploration session, decision map, contract or ADRs into specs for agents or the team.
---

Translate decisions that are already settled into specs that say **what** a change must do and **why**. A spec decides nothing, and says nothing about **how**: no files, functions, schemas, code or steps, and no named library, service or vendor. Those are the implementer's to choose, within the constraints.

## Guardrails

- **Reads**: the contract, which is the exploration session the specs translate: a folder such as `docs/explorations/EXPLORATION-002-auth-rewrite/`, whose scope files hold the decisions, or an older single-file decision map under `docs/decision-maps/`; `GLOSSARY.md`, with any glossary `GLOSSARY-MAP.md` links; `docs/adr/`; and the existing specs under `specs/`, to number and avoid overlap. Nothing else.
- **Writes**: spec files under `specs/`, and nothing else. Never edit the contract, an ADR, the glossary, the code or an agent instructions file.
- **Read-only constraints**: `GLOSSARY.md` and `docs/adr/` bind every spec and every implementer. When an unforeseen technical blocker invalidates an assumption in one of them, pause. Propose an ADR amendment to the user: the ADR, the assumption, the evidence, the amended text, and the specs it affects. The user amends the ADR; you never write it. Continue only once the amended ADR is in `docs/adr/`. Every spec carries this rule in its `## Constraints`.
- **Settled only**: a criterion translates a `DECIDED` entry of the contract or an accepted ADR. A gap those sources leave is an open question, never a choice you make.

## Workflow

Copy this checklist and tick it off:

```
- [ ] 1. Read the contract, the glossary and the ADRs
- [ ] 2. Carve and number the specs
- [ ] 3. Sweep for gaps
- [ ] 4. Write each spec
- [ ] 5. Gate until the check passes
- [ ] 6. Report
```

Read [references/spec-template.md](references/spec-template.md) before step 4. It holds the sections, the constraints block, the criteria forms, a filled example and the table of gates.

### 1. Read the contract, the glossary and the ADRs

Read the contract the user names, in full: for a session folder, the session file and every scope file. With none named, list the closed sessions in `docs/explorations/`, and any decision maps in `docs/decision-maps/`, and ask which one is the contract. Skip a session still in progress: its decisions are not settled until it closes. With none there, stop: there is nothing settled to translate. Suggest settling the decisions first, with the exploration skill where it is installed.

Then read `GLOSSARY.md` and every ADR the contract or the work touches. List each decision you will translate: its contract id or ADR path, what it settles, and the alternative it rejected.

When the contract contradicts an accepted ADR or the glossary, or a decision rests on an assumption another source rules out, that is a blocker. Pause and propose the ADR amendment as the guardrails describe. Do not write a spec around it.

### 2. Carve and number the specs

One spec is one unit that one agent can finish in one context window, and whose criteria can be checked without another spec landing first. Split a unit that needs two unrelated flows or more than about a dozen criteria. Record the order in `depends_on`, and keep it acyclic.

Number specs from the next free three-digit number under `specs/`, starting at `001`. Name each `specs/<nnn>-<kebab-case-name>.md`. Never reuse a number.

### 3. Sweep for gaps

For each spec, walk this list against the decisions. Each item ends as a criterion that translates a decision, an out-of-scope line, or an open question:

- **Trigger**: who or what starts the behavior, with what input.
- **Inputs**: valid values and limits, and what happens to invalid ones.
- **Outputs and effects**: what is returned, stored, emitted or changed.
- **Failures**: each dependency that can fail, and the response to each.
- **Edges**: empty, maximum, duplicate, concurrent, repeated and partial cases.
- **State and data**: lifecycle, persistence, and what happens to existing data.
- **Compatibility**: the behavior, callers and data that must keep working.
- **Quality bars**: performance, security, privacy and observability, as numbers.

The gap test: if two competent implementers could follow the spec and ship behavior that a test or a user could tell apart, a gap remains.

Show the user the gaps, in one batch, with your question tool if you have one, such as `AskUserQuestion` in Claude Code. Ask only where each is settled: a contract entry or an ADR you missed. A gap nobody can point to a source for goes to `## Open questions`, with what it blocks. Tell the user it must be settled in the contract or an ADR first, with the exploration skill where installed, and that the spec stays draft until then.

### 4. Write each spec

Follow `references/spec-template.md`, with `status: draft`. Keep it short:

- Every sentence is a reason, a criterion, a scope line, a decision or a question. Cut the rest.
- State each fact once, in the section that owns it.
- Use the glossary's terms, never the words it says to avoid.
- Write the number, not the adjective.
- Leave out a decision that only fixes how, such as a library, service or datastore. Its ADR binds through `## Constraints`, so it gets no `## Decisions` row and no criterion names it.

### 5. Gate until the check passes

Run the bundled check on every spec you wrote. It needs Node 18 or later and no packages:

```sh
node <this-skill-dir>/scripts/check-spec.mjs specs/*.md
```

It prints `LEVEL ID file:line message` per finding and exits 1 while any `ERROR` remains. Fix each one and re-run until it exits 0. Without Node, apply the gates table in `references/spec-template.md` by hand, and tell the user the gate was not run.

Fix a finding by resolving the ambiguity, never by hiding it. Do not reword an open question as a criterion. Do not cite a source that does not settle the decision. Do not drop a criterion to pass. When only a new decision can close a gap, the spec stays draft and the check keeps failing. That failure is the gate working.

When the check passes, give the user the spec's path to review, and set `status: ready` only once they approve it.

### 6. Report

In a few lines, report:

- one line per spec, with its number, path, status and dependencies;
- which specs can be implemented in parallel;
- every open question, with what it blocks and where it must be settled;
- every ADR amendment you proposed, and whether it was accepted.

Do not paste a spec into the reply.

## Enforcing the gate

The check gates only when it runs. Offer the user a CI step or a pre-commit hook over the ready specs:

```sh
node <this-skill-dir>/scripts/check-spec.mjs $(grep -l '^status: ready' specs/*.md)
```

## Changing a spec

When a decision changes, it changes in the contract or an ADR first, never in the spec alone. Then update the spec from it, set it back to `draft`, and gate it again.

## Handing a spec to an implementer

Hand over only a `ready` spec that passes the check, with its path and nothing from this conversation. One spec per agent, and only once its dependencies have landed. The implementer works within the spec's `## Constraints`. The implementation-plan skill, where installed, turns a spec into tasks with the how and the tests.
