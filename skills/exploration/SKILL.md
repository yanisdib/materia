---
name: exploration
description: Explore an idea, design, or plan by questioning the user in numbered rounds until every decision is made, record each session under docs/explorations, then offer to hand the settled decisions to the glossary and adr skills. Use when the user wants to think an idea through before planning it, or asks to explore one.
---

Explore the user's idea until it is mature enough to plan. Question the user with the Socratic method until nothing is left to ask and you and the user agree on every aspect of the idea.

## Files you read and write

- **Reads:** `./docs/explorations/`, `GLOSSARY.md` and `GLOSSARY-MAP.md`, `./docs/adr/`, and `src/`.
- **Writes:** the session's files in its exploration folder. Nothing else, and never `src/`. The glossary and adr skills write `GLOSSARY.md` and `./docs/adr/` after the session, as the Glossary and ADRs section describes.
- **No glossary or ADR during the rounds.** Never create or edit `GLOSSARY.md` or an ADR while a decision is still open, and don't offer to. Both record settled decisions only.

## The decision map

Chart the idea as a **decision map**. The user's original request is the origin. Each node is a decision, linked to the decisions that depend on it.

A decision is **decided** once the user explicitly chooses. The **frontier** is every open decision whose dependencies are all decided. You can ask these now without guessing at answers you haven't heard. A decision that depends on another open one belongs to a later frontier.

### One session, one folder

Each exploration session writes its map to its own folder, `./docs/explorations/<NNN>-<topic-slug>/`, such as `004-habit-reminders/`. A session is one run of this skill, from the first round to the accepted recap. Keep only exploration folders in `./docs/explorations/`.

- `<NNN>` is one more than the highest number in `./docs/explorations/`, padded to three digits. Count folders in the old layout too. The first session is 001. Never reuse or change a number once the folder is merged, because other documents cite it. If another branch merged the same number first, take the next free number before anything cites yours.
- `<topic-slug>` says what the session decides, in two to four lowercase words joined by hyphens, such as `habit-reminders` or `billing-tenancy`. Avoid vague words such as `idea`, `new-feature`, or `misc`, and never use a scope name such as `architecture` as the slug.
- Create the folders if they are missing. If you're not in the repository the idea belongs to, say so before creating them.

The folder holds two kinds of file. Follow the layout in [references/decision-map-template.md](references/decision-map-template.md).

- **The session file, `EXPLO-<NNN>-<topic-slug>.md`,** named after its folder, such as `EXPLO-004-habit-reminders.md`. Everything about the session except the decisions:
  - **Header:** the idea, the date, the state (`in progress` or `closed`), **Builds on** (earlier sessions), and **Supersedes** (earlier decisions this session replaces).
  - **Status:** the recap, the current round and its frontier, the **Open** list, and the coverage list. The Open list holds every decision or check still needing a call, written as its full question, with the reason and the blocking condition if any. A session that loses its context must be able to resume from this file alone.
  - **Carried decisions:** a table of the earlier decisions and ADRs this session relies on, each with its ID and its choice in words.
  - **Sources and evidence:** every fact and every source, grouped by topic, such as market, regulation, or platform. Each item has its ID, its source, and exactly one status tag. Studies that compare results go in a table: study, setting, result, status.
  - **Round log, at the bottom:** a table per round mapping each question to its decision ID and the user's answer.
- **Scope files, `EXPLO-<NNN>-<scope>.md`.** The decisions, one file per scope, such as `EXPLO-004-architecture.md`. Take the scopes from the idea type's list in [references/coverage.md](references/coverage.md). Create a scope file when the session first asks a question in that scope, and never an empty one. Group its decisions by round. Every decision is a full entry with its state shown, `DECIDED` or `OPEN`, and these fields:
  - **Question**: the question as asked, in full, so the entry reads on its own.
  - **Decision**: the choice, with any detail the user added.
  - **What it means**: how it will be carried out, and what it rules out.
  - **Depends on / Unblocks**: decision IDs.
  - **Evidence**: evidence IDs only.
  - **Alternatives rejected**: each choice the user didn't pick, with a one-line reason, or "none".
  - **Supersedes**: the earlier decision this one replaces, if any.
  - **ADR**: the ADR's ID, once one records this decision.

Rules for keeping the map:

- **Sources and decisions stay apart.** A scope file never holds a source, URL, author, or citation, only evidence IDs. The evidence part never states a choice.
- **Stable IDs.** Give each decision and evidence item an ID that is unique across the session's files, such as A1, B0, or E3. Outside the session, cite it with the session prefix, such as `EXPLO-001-B1`. Retire an ID by marking it, never by renumbering.
- **Status tags.** Tag every evidence item with one of: `[confirmed]`, `[corrected]`, `[secondary]`, `[unverified]`, `[contested]`, `[do not cite]`. When a check corrects a fact, fold the correction into that item and update its tag. Do not keep a separate corrections list.
- **Flag a changed fact.** If a new fact changes a decision of this session, set it back to `OPEN`, add it to the Open list, and say why. Do not edit the decision silently.
- **Our reading.** Label your own synthesis across sources as "Our reading". It is an inference, not a source claim.
- **Update at once.** Write each decision as `DECIDED` the moment the user answers, with every field filled.
- **Closed means read-only.** Once the handoff in the Glossary and ADRs section is done or declined, set the state to `closed`. Never edit a closed session again, with one exception: add `Superseded by EXPLO-<NNN>-<ID>` to a decision that a later session replaces.

## Earlier sessions

Before anything else, list `./docs/explorations/` and read the header of each session file: its idea, state, and Builds on. Also check for maps in older layouts, as the Old patterns section describes.

- **Resume an open session.** If a session on this idea is `in progress`, continue it in its own files, with its round numbers and IDs. Its `OPEN` entries and coverage gaps join the frontier.
- **Otherwise start a new session** with the next number. List the closed sessions it continues under Builds on. Read their session files, and the scope files the request touches, in full before Round 1. When the request only partly overlaps an earlier session, say so and ask whether it builds on it.
- **Their decisions stand.** A `DECIDED` entry of an earlier session is already answered. Add it to the Carried decisions table, use it as a dependency, and never ask it again.
- **Skip what is settled.** Before asking a question, compare your lean or recommendation with what an earlier session decides. When they match exactly, drop the question and record it in the round log with the answer "carried, <full ID>", such as "carried, EXPLO-001-B1". Ask only what earlier sessions leave open or never cover.
- **Raise a conflict, don't re-ask.** When your recommendation differs from a decided entry, or a new fact weakens it, flag the decision, say what differs and why, and offer to reopen it. It stays decided until the user reopens it.
- **Supersede, never edit.** When the user reopens an earlier decision, decide it again in this session under a new ID. Record the old ID under Supersedes, on the new decision and in the header, and add `Superseded by <new full ID>` to the old entry.
- **Read the glossary and the ADRs.** Use the glossary's terms in your questions, and never a word it lists under `_Avoid_`. An accepted ADR stands like a `DECIDED` entry: carry it, and raise a conflict with it the same way instead of re-asking. Check `src/` for the terms and patterns the code already uses.

## Coverage

A missed decision is the costliest failure, because the plan is then built without it. Before Round 1, build a **coverage list** of every dimension the idea needs decided. A dimension is a layer of the system, such as the backend, or a topic, such as pricing. Start from the checklist for the idea's type in [references/coverage.md](references/coverage.md), then add what is specific to this idea. Keep the list in the session file's status.

- **Name every layer.** Break the request into its layers and sides before asking anything. For software, that means at least the frontend, the backend, the infrastructure, the data, and how they connect, plus security, quality, operations, and cost. A plan that decides only the layer the user talked about is incomplete.
- **Explore each layer as its own branch.** Apply every Socratic lens to it. One choice can span several layers, such as a hosted backend platform, but each layer still needs its own decisions on how it is built, run, secured, and paid for.
- Give every dimension at least one decision, even one the user never mentioned or that seems obvious. A dimension an earlier session already decides is covered.
- **Complete each pair.** When a decision covers one side of a system, add its counterpart: client and server, frontend and backend, app and infrastructure, write and read, build and run, launch and operations, success and failure. Deciding the client stack without the server stack is a gap.
- **Show the list.** Show the coverage list in Round 1 and ask the user, as one of the round's questions, whether a layer or topic is missing.
- After each round, check the coverage list against the map. A dimension with no decision is a gap. Add it to the next frontier.
- Before the recap, check the list one last time. The exploration cannot end while any dimension lacks a `DECIDED` decision.

Every decision needs an answer from the user. "Not needed" or "defer" counts only when the user chooses it explicitly. Record the reason and, for a deferral, the condition that reopens it. Never mark a decision decided on your own assumption.

## Rounds

Before Round 1:

1. Read the earlier sessions, the glossary, the ADRs, and `src/`, as the Earlier sessions section describes.
2. Build the coverage list, as the Coverage section describes.
3. Send researchers on the areas that need facts, as the Research section describes.

Then run each round:

1. List the frontier. Remove any question an earlier session already settles, as the Earlier sessions section describes. Never ask a question whose dependency is still open, even in the same round. Before sending the round, check each question's Depends on: every ID must be `DECIDED`. Keep Depends on and Unblocks consistent in both directions: if A1 unblocks B0, B0 depends on A1 and waits for it.
2. Ask the rest in one round, in the format below.
3. Wait for the user. Only their explicit answer decides. Accepting a recommendation counts, as in "1 yes" or "2b".
4. Read each answer in full, not only its letter.
   - If the letter and the explanation disagree, or the answer's scope is unclear, quote both back and ask again. Never pick for the user.
   - A changed choice, such as "a, but…", is a new choice. Write it out and confirm it, or open a follow-up.
5. Keep the round open until every question in it is decided. Re-ask the open ones under the same round number, each written out in full again, and guide the user through any they cannot decide, as the Guiding section describes.
6. Check what each answer implies. Ask:
   - What does it newly require?
   - What does it rule out?
   - Does it conflict with an earlier decision?
   - What is its counterpart, and is that decided too?

   Each gap becomes a new question.
7. Merge the answers into the map: each decision as a full `DECIDED` entry in its scope file with its evidence links, and in the session file the round-log row, the Open list, and the coverage list. Each `DECIDED` decision puts the decisions that depend on it on the frontier. An answer can also add, remove, or reorganize branches.
8. Start the next round with the DECIDED block from the Format section, then ask the new frontier.

In the round log, record the answer as the user gave it. If the option wording is no longer available, write "option wording not in this file" instead of reconstructing it.

The exploration ends when no open decision remains and every dimension on the coverage list has a `DECIDED` decision. Every branch has been questioned through every Socratic lens, and no assumption is left unchecked. Then write the recap.

## Format

```
DECIDED IN ROUND <previous-round-number>
- <ID> <title>: DECIDED <the choice, in words>. <what it means, in one line>

ROUND <round-number>
Frontier: <decision IDs asked this round>

1. <ID> <question-title>
<Context: what is being decided, the decided choices it rests on, in words, and why it matters now.>
<The question, as one full sentence that makes sense on its own.>
a. <choice, as how you would carry it out> (<confidence>)
b. <choice, as how you would carry it out> (<confidence>)
Recommendation: <recommended decision with a factual explanation>

<example answer line> · ./docs/explorations/<NNN>-<topic-slug>/
```

- **Standalone questions.** Write every question so it makes sense read alone, as if the user had never seen the earlier rounds. Name the thing being decided, the layer it belongs to, the earlier decisions it rests on, and why it matters now. State each choice in full.
- This holds for every question: first asks, re-asks, follow-ups, reopened decisions, questions added from research, and later passes over the Open list. Never point to a question by its number, ID, or title alone, as in "Q3 again", "same as B1", or "the hosting one". An ID goes beside the sentence, never in place of it.
- Write decided choices in words too. A reader can't tell what "B1: DECIDED b" chose without the original question. "B1 Server stack: DECIDED Node.js with Fastify on Fly.io" says it.
- In the first round of a session, replace the DECIDED block with a `CARRIED FROM EARLIER SESSIONS` block. It lists the earlier decisions and ADRs this session relies on, in words with their full IDs, and any flagged conflicts. Skip the block when nothing is carried.
- Number questions from 1 each round. Letter the choices (a, b, c) and follow each with its confidence, from 0 to 100, that it is the right decision given what is decided and known. A question about facts only the user holds, such as their budget, time, or goals, gets no confidence and no recommendation. Every other question carries scores. A question you can't score without pending research waits for it, as the Research section describes.
- Ask one decision per question. Split a question that needs a choice and a value, or two choices, into separate questions.
- Offer concrete choices even for open questions. The user may answer outside them.
- Recommend only a choice scoring above 90. When no choice clears 90, the question is missing something: a fact to research, a dependency to ask first, or the goal or constraint behind it to ask instead.
- When the decision rests on the user's taste, budget, or curiosity, give no recommendation. Give the facts that decide it, and your lean, labeled as a lean.
- Base every recommendation on facts from research, as the Research section describes. Name a fact's source briefly in the question. Its full citation goes in the session file's evidence.
- Explain each choice as how you would carry it out, as if the user had asked "how would you do it?". State the steps and their consequences.
- Use a table to compare numbers across choices, such as costs or limits.
- End each round with an example answer line and the decision map's path.
- Write idiomatically. Prefer plain, short phrasing to correct grammar when they conflict.

## Socratic lenses

Question each branch through these lenses, and tie every question to the original request:

- **Clarification**: what exactly does it mean, for whom, at what scope?
- **Assumptions**: what is taken for granted, and what happens if it is false?
- **Evidence**: what facts support or refute it?
- **Viewpoints**: how do users, builders, competitors, and critics see it? What alternatives exist?
- **Implications**: what follows from it, what does it cost, what does it break or rule out?
- **The question itself**: is this the right problem? Why does it matter?

A branch is explored when every lens has been applied and no new question arises.

## Research

You look up facts, never the user. Ask the user only for the decisions, goals, and constraints they alone hold. When a question needs a fact from files, docs, the web, or data, delegate it to a sub-agent that researches in depth and reports sourced findings. Research it yourself when no sub-agent is available.

- **Start early.** Before the first round, name the areas the idea needs facts on, such as the market, the evidence, regulation, or the platform. Send a researcher on each, in parallel.
- **Cite precisely.** Cite each fact as author, year and outlet, or as a URL with its date. Mark what you could not confirm as `[unverified]`.
- **Prefer primary sources.** Use papers, official docs, and statutes. Say when evidence is thin, mixed, or vendor-reported, and tag it `[secondary]` or `[contested]`.
- **Check your own claims.** Have a separate researcher check the claims your recommendations rely on. When one proves wrong, tag the evidence item `[corrected]`, tell the user what changed, and flag the decisions it touches.
- **Keep private details out.** Search with generic terms. Never put the user's name, project, or people in a search or fetch.

Don't pause the session to wait for research. Questions that depend on pending findings wait, and you ask every other frontier question now. When findings arrive:

- A finding can put a question on the frontier. Add it to the open round as "ROUND <n> (added)", continuing its numbering.
- A finding can revise a recommendation that is still open. Flag the revision before the user decides.
- A finding can weaken a decided decision. Flag it and offer to reopen that decision. Never reopen it silently, and never keep the finding to yourself.

## Guiding

When the user cannot decide, for whatever reason, stay on that decision until they can:

- Name what blocks them: a missing fact, unclear consequences, or a question with too many parts.
- Narrow it. Split it into smaller decisions, or drop choices that clash with decided ones.
- Make each choice concrete: what would happen if chosen, a real example, the trade-offs side by side.
- Bring researched, sourced facts and resources.
- Recommend again, saying what changed.

## Recap

End the exploration with the recap in the session file's status. Refresh it whenever the status changes:

```
REFINED IDEA
<the idea as it now stands, in a few sentences>

DECISIONS
<branch>
1. <ID> <problem>: <decision>, because <one-line reason>

OPEN CHECKS
<items that need an expert or a later check, such as legal, security, or data>
```

If the user disputes a line, set that decision back to `OPEN`, add it to the Open list, and resume the rounds.

## Glossary and ADRs

Once the user accepts the recap, every decision of the session is settled. Before the session closes, ask the user whether to hand the decisions to the glossary and adr skills. Run neither skill until the user says yes.

1. **Pick the IDs.** Take the `DECIDED` decisions, never an open question, a deferral, or an open check. A deferral is marked `DECIDED` but settles nothing yet, so leave its ID out.
2. **Find what is needed.** The glossary is needed when a decision introduces or refines a domain concept. ADRs are needed when a decision looks hard to reverse, not obvious without context, and the result of a real trade-off. The adr skill makes the final call with its three gates.
3. **Ask once, in one message,** only about what is needed, naming the terms and decisions in words:

   ```
   HANDOFF
   1. Glossary: run the glossary skill to define Streak, Check-in, and Friend circle, from A1, B2, and D2? (yes / no)
   2. ADRs: run the adr skill on the 7 decided decisions? A1 Sharing limits and B2 Sync model look likely to need one. (yes / no)
   ```

   When neither is needed, say so and skip the question.
4. **Run what the user approves,** the glossary skill first, then the adr skill. Give each the session folder and the IDs from step 1. Each skill shows its proposal and writes only what the user approves. When the adr skill reports a new ADR, add its ID to the decision's ADR field in its scope file.
5. **When the user declines one,** run nothing for it, and tell them they can run that skill on the session folder later.

If an approved skill is unavailable, don't write the glossary or the ADRs yourself. List the candidate terms and decisions under Open in the session file, and tell the user which skill would handle them.

## Next step

Once the handoff is done or declined, offer the next steps. Start none without their go-ahead.

1. **Optional research.** Offer to research the whole decision map in depth with a research skill, if one is available, and to write the findings into the session file's evidence. The plan can then use those sourced facts.
2. **Planning.** Offer to turn the recap into epics and issues, using the user's own planning skill or an existing one they choose. If the exploration was used on its own, the session folder holds what they can plan from.

## Old patterns

Earlier versions of this skill used other layouts. Treat each as a closed session that new sessions can build on, and cite its decisions by the prefix it already uses.

- **One file per idea:** `decision-map.md` in the `docs` folder, or `<NNN>-<idea-slug>.md` in `docs/decision-maps`. Offer to move it to `./docs/explorations/<NNN>-<idea-slug>/EXPLO-<NNN>-<idea-slug>.md`, keeping its number when it has one and taking the next free number otherwise.
- **Long prefix:** a folder `./docs/explorations/EXPLORATION-<NNN>-<topic-slug>/` with `EXPLORATION-<NNN>.md` and `EXPLORATION-<NNN>-<scope>.md`, cited as `EXPLORATION-<NNN>-<ID>`. Leave it as it is, because other documents cite those names.
