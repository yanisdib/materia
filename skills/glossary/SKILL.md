---
name: glossary
description: Keep a project's domain terms, their state changes, and the words to avoid in GLOSSARY.md, proposing each change as a diff and writing it once approved. Use when the user asks to create or update the glossary, define a domain term, or settle what to call something, or when another skill, such as exploration, hands over settled decisions that introduce or refine domain concepts.
---

Keep the project's domain language in `GLOSSARY.md`: one name per concept, what it means, how it changes state, and the words not to use for it. The glossary holds meaning only, never how anything is built.

## Files you read and write

- **Reads:** `GLOSSARY.md` and `GLOSSARY-MAP.md`, the decisions handed over, and `src/` for the words the code already uses.
- **Writes:** the glossary files, each diff only after the user approves it. Nothing else.

## Input

- **From an exploration session.** You receive a session folder, such as `./docs/explorations/EXPLORATION-004-habit-reminders/`, and the IDs of its `DECIDED` decisions. Read those entries in its scope files, and the user's answers in its round log, where naming choices often appear.
- **From the user directly.** Take the terms they want settled. When the meaning or the preferred word is unclear, ask before proposing.
- **Only settled meaning.** Never build a term from an open question, a deferral, or an open check.

## Workflow

1. **Find the glossary.**
   - If `GLOSSARY-MAP.md` exists at the repository root, read it to find each bounded context's glossary, and diff the glossary of the context each term belongs to.
   - If only a root `GLOSSARY.md` exists, the repository has a single context.
   - If neither exists, the diff creates a root `GLOSSARY.md`.
2. **Collect the terms** the decisions introduce or refine, and check `src/` for other words used for the same concepts.
3. **Draft the diff** in unified format, and show it in chat. Change an existing entry only where a decision refines it, and say in chat which decision refines each one.
4. **Flag the gaps.** When a state transition or a meaning isn't settled by the decisions, leave it out and say so, rather than inventing it.
5. **Write the diff** once the user approves it, and report what changed.

## What goes in

- **Domain terms.** A term specific to this project, such as Order, Invoice, or Streak, with a definition of one or two sentences. Define what it is, not what it does. Leave out general programming concepts, such as timeout or retry.
- **State transitions.** For a term with a lifecycle, a table of each state, the event that moves it, and the next state.
- **Banned synonyms.** When the decisions or the code use several words for one concept, pick one and list the others under `_Avoid_`.

Give the domain meaning only. Never say how a term is stored, computed, or built, such as "kept in an append-only log" or "never stored as a counter": that belongs in the decision and its ADR. Put no decision IDs in an entry, and never use one of a term's own banned synonyms in its definition.

## Format

This format is the default. When `GLOSSARY.md` already exists, follow its format instead.

```md
# <Context name>

<One or two sentences on what this context is.>

## Language

**Streak**:
The number of consecutive days on which a user completed every habit due that day.
_Avoid_: Chain, run, combo

### Streak states

| From | Event | To |
| ---- | ----- | -- |
| Active | A due habit is missed | Broken |
| Broken | All habits due today are completed | Active |
```

Keep each diff under 100 lines. When it would be longer, split it per bounded context, one diff for each context's glossary, and propose each one on its own.
