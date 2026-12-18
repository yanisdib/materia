---
name: implementation-plan
description: Turn settled specs, GitHub issues or GitLab work items, and ADRs into an implementation plan of agent-ready tickets, a parent plan with a Mermaid dependency graph in parallel waves and task tickets under 200 lines, each with a feature map, exact interfaces, acceptance criteria mapped to tests and a Definition of Done that requires every test to pass. Files them to GitHub or GitLab, as the user chooses, and keeps every ticket under plans/ in the repository for offline work. Use when the user asks to plan the implementation of specs, issues or ADRs, to break them into tasks, tickets, sub-issues or child work items, or to prepare work for coding agents.
---

Turn settled work into an implementation plan that coding agents can execute and a person can grasp in a minute: one plan ticket holding the dependency graph, and one task ticket per pull request. Each task is a vertical slice that one agent finishes in one fresh context window, that leaves the main branch green, and whose ticket carries everything the implementer needs in under 200 lines.

A plan decides nothing. It slices and orders what the inputs already decided. A gap the inputs leave open goes to the user, and never gets filled with your own judgment to make a ticket look complete. Work that nobody has decided yet needs a decision first, recorded with the specification skill where it is installed.

Every ticket is written to `plans/` in the repository and stays there, filed or not. The local copy is the source of truth and the file an agent works from offline; the tracker gets the same text, and the file gets the tracker URL back.

## Workflow

Copy this checklist and tick it off:

```
- [ ] 1. Interview the user
- [ ] 2. Read the inputs and the code
- [ ] 3. Ask what the inputs leave open
- [ ] 4. Slice and order the tasks
- [ ] 5. Write the plan and its tickets
- [ ] 6. Check until clean
- [ ] 7. Get the plan approved
- [ ] 8. File, and keep the copies
- [ ] 9. Report
```

Read [references/trackers.md](references/trackers.md) before step 1: it holds the preflight, the commands that list inputs and milestones, and the filing mechanics for both trackers. Read [references/ticket-template.md](references/ticket-template.md) before step 4: it holds the exact structure of both ticket kinds, the field rules and a filled example of each. Read [references/visuals.md](references/visuals.md) before you draw the diagrams in step 5.

### 1. Interview the user

Find the candidates first, so every question offers real options: the remote, the spec and ADR directories, the open issues or work items, the milestones, and whether `gh` or `glab` is installed and signed in. The commands are in `references/trackers.md`.

Then ask in one batch, with your question tool if you have one (such as `AskUserQuestion` in Claude Code); otherwise ask numbered questions in the chat and wait for the answers:

1. **Tracker**: GitHub or GitLab. Always ask, even when the remote makes the answer look obvious, and recommend the one the remote points to.
2. **Inputs**: which specs, issues or work items, and ADRs to plan from. Offer what you found, and confirm the list before reading.
3. **Milestone or iteration**: offer the existing ones, and none.
4. **Anything every ticket must carry**: a reviewer, a feature flag, a compliance note, a field the team's board needs. Offer the common ones; record each answer in every ticket it applies to.

Then preflight the chosen client as `references/trackers.md` describes. When it is missing or signed out, give the user the one install or sign-in command and carry on: the plan is written either way, and it stays local until the client works. Never substitute a browser, a raw API call with a token, or a pasted credential.

### 2. Read the inputs and the code

Read every input in full: spec files, issue and work item bodies with their comments, ADRs, and what they link to. Decisions often live in comments. Build two lists as you read:

- **Requirements**: every requirement, decision, acceptance criterion, constraint and budget, each with the input and section it came from. Each one becomes a row of the plan's `## Coverage`.
- **Gaps**: every choice the inputs leave open, contradict each other on, or defer, in the inputs' own words.

When an input is a spec under `specs/` and the specification skill is installed, run that skill's bundled spec check on it. A spec that fails the check, or is not `status: ready`, is not settled: report its failing gates as gaps instead of planning from it.

Then read the code the work touches, enough to name real things: the files that will change, the signatures the new code calls, the test, lint and typecheck commands (from the package scripts, the Makefile or the CI config), and the branch and commit conventions (`git log --oneline -20`, `git branch -r`). Verify every path and signature you will write; a ticket that names a file that does not exist sends the agent down a false trail.

### 3. Ask what the inputs leave open

Ask the user in one batch, with your question tool, about every gap of utmost importance to the tickets:

- a choice that changes how the work is sliced, an interface, or an acceptance criterion;
- the test, lint or typecheck command when the repository shows none;
- the priority, when no input sets one;
- the branch and pull request convention, when the history shows none;
- the risk of a change the inputs describe only vaguely.

Never answer a gap yourself. A gap nobody can answer now goes to the plan's `## Open questions`, with what it blocks, and blocks filing. A gap that is really an undecided design is a decision, not a ticket: say so, and suggest settling it first.

### 4. Slice and order the tasks

A task is one pull request. Judge each candidate against all five:

1. One agent finishes it in one fresh context window, with room left to reason.
2. It is a vertical slice: it delivers observable behavior through every layer it needs, with its own tests. Foundational work that every slice needs, such as a schema or a shared interface, is the exception and goes in the first wave.
3. Merged alone, after its dependencies, it leaves the main branch green.
4. Its ticket stays under 200 lines with every detail it needs, and its diff fits size `L`: about 400 changed lines and 10 files.
5. Its acceptance criteria can be settled without a later task landing.

Record a dependency only where a task calls, extends or migrates what another one creates, and keep the graph acyclic. Waves follow from it: a task's wave is one more than its latest dependency's, and the tasks of one wave can run in parallel. Tasks in the same wave must not change the same file; when two must, the earlier task owns the file and the later one depends on it.

Set each task's size, priority, risk, route, branch and pull request title by the rules in `references/ticket-template.md`. Prefer more, smaller tasks. A plan past about 20 tasks is usually two plans; GitHub caps a parent at 100 sub-issues.

### 5. Write the plan and its tickets

Write `plans/<nnn>-<slug>/plan.md` and one `T<nn>-<slug>.md` per task, numbering the plan from the next free number under `plans/` and the tasks in dependency order. Follow `references/ticket-template.md` exactly: the check parses the headings.

- Write `## Coverage` first, one row per requirement from step 2. A requirement no task delivers is lost detail; an extra task no requirement asks for is scope creep.
- Copy the exact shapes into `## Interfaces`: signatures, payloads, keys, error values, taken from the repository where they exist and written in full where they do not.
- Draw the plan's feature map and dependency graph, and each task's feature map and behavior diagram, as `references/visuals.md` describes.
- Fill the seven fixed Definition of Done items with the repository's real commands. A task is done only when every test passes, new and existing, with none deleted, skipped or weakened.
- Stay under 200 lines by splitting a task at a seam in its feature map, never by dropping an edge case, a criterion or a boundary. The plan ticket has the same cap; a plan that outgrows it becomes two plans, the second depending on the first.
- List the changelog in `## Files` when the task adds to it, so the Scope item holds. When the repository keeps changelog fragments, such as a `.changeset/` or `changelog.d/` directory, each task adds its own fragment as a new file instead.
- Keep repository-wide conventions out: they belong in the agent instructions file, and repeating them costs the implementer attention.

### 6. Check until clean

Run the bundled check on the plan directory. It needs Node 18 or later and no packages:

```sh
node <this-skill-dir>/scripts/check-plan.mjs plans/<nnn>-<slug>
```

It prints one line per finding, `LEVEL ID file:line message`, and exits 1 while any `ERROR` remains. Fix each finding and run it again until it passes. Fix each `WARN` too, or state why it stays. When Node is not available, apply the table at the end of `references/ticket-template.md` by hand.

The check reads structure, not meaning. Once it passes, reread each ticket against its sources: every decision traced, every path real, every criterion settled by a command in `## Verification`.

### 7. Get the plan approved

Always, before anything is filed: filing notifies a team and cannot be quietly undone. With a usable client, first run the filing script without `--execute`. It prints every label, ticket and link it would create, and files nothing:

```sh
node <this-skill-dir>/scripts/file-plan.mjs --tracker <github|gitlab> plans/<nnn>-<slug>
```

Show the user the dependency graph, the `## Tasks` table, the coverage, any open question, and those steps. Then ask with your question tool: file it, change something, or keep it local for now. Wait for the answer. Only an explicit "file it" opens step 8; a change sends you back to step 5, then the check, then this question again.

### 8. File, and keep the copies

With no usable client, or when the user chose to keep the plan local, stop here: the local copies are the complete deliverable.

With the user's approval, run the same command with `--execute`, passing the tracker the user chose in step 1:

```sh
node <this-skill-dir>/scripts/file-plan.mjs --tracker <github|gitlab> plans/<nnn>-<slug> --execute
```

The script refuses a plan that fails the check or holds an open question, and refuses `--execute` without an explicit `--tracker`. It files the plan ticket first, then each task in wave order as its child, with blocked-by links to its dependencies. It writes each URL back into the local file the moment the ticket exists, so an interrupted run resumes where it stopped and never files twice. It ends by filling the plan's Tracker column, and it lists every link or field the tracker would not take.

If the script cannot run, file by hand with the commands in `references/trackers.md`, in the same order, and do its bookkeeping yourself: after each ticket exists, set `status: filed` and `tracker: <url>` in its local file, and at the end fill the plan's Tracker column and push the plan body.

The local copies stay where they are. Offer to commit `plans/<nnn>-<slug>/`, since that commit is what makes the offline copy durable.

### 9. Report

In a few lines:

- The tracker, or why there is none yet and the one command that fixes it.
- One line per ticket: id, title, URL or local path, dependencies, wave.
- Which tasks can start now, in parallel.
- Every open question still unanswered, and what it blocks.
- Every link the script left to the user.

Do not paste a ticket into the reply. Say where it is.

## Working from a ticket

Hand an agent one task, as its local path or its URL, and nothing else from this conversation, and only once every task it depends on has merged. The tasks of one wave can run at once, each on its own branch or worktree. Offline, the local file is the whole ticket; the agent opens its pull request with the ticket's `branch` and `pr_title`, and links the ticket so the tracker closes it on merge.

## Updating a plan

Change the local file first, never the tracker alone, or the two drift. Run the check, then push the bodies of the filed tickets with `file-plan.mjs --tracker <github|gitlab> --sync`, shown to the user, then again with `--execute`. `--sync` pushes bodies only: a changed title, label, milestone or dependency on a filed ticket is set by hand with the commands in `references/trackers.md`, and the report says so. A new task takes the next free `T` number and a row in `## Tasks`, `## Coverage` and the dependency graph; the same filing command files only the tickets not yet filed. A decision that changes a filed ticket is recorded in its source first, then carried into the ticket, and the report says what changed.

## Where the rules come from

Read [references/evidence.md](references/evidence.md) before changing a rule. It lists what each rule rests on: a source, a design choice, or a requirement from the user who commissioned the skill.
