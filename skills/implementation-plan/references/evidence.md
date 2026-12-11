# Evidence

What each rule in this skill rests on. Read this before changing a rule. **Kind** is `source` (a document says it), `user requirement` (the person who commissioned the skill asked for it), or `design choice` (made here, with the reason). Sources were read on 2026-12-05 through research summaries; "via a search summary" marks a claim not read on the page itself.

## Contents

- [Size and shape of a ticket](#size-and-shape-of-a-ticket)
- [Slicing and ordering](#slicing-and-ordering)
- [Criteria, tests and done](#criteria-tests-and-done)
- [People in the loop](#people-in-the-loop)
- [Trackers](#trackers)

## Size and shape of a ticket

| Rule | Kind | Source |
|---|---|---|
| A ticket stays under 200 lines, frontmatter included, once filed | user requirement | No source supports 200 in particular. Several support "shorter is better": performance "consistently degrades with increasing input length" (https://www.trychroma.com/research/context-rot); frontier models reach "68% accuracy at the max density of 500 instructions" (https://arxiv.org/abs/2507.11538); "~150-200 instructions with reasonable consistency" (https://www.humanlayer.dev/blog/writing-a-good-claude-md, practitioner) |
| The goal goes first; the done list and boundaries go last | design choice | Recall drops for information "in the middle of long contexts" (https://arxiv.org/abs/2307.03172); models show a "bias towards earlier instructions" (https://arxiv.org/abs/2507.11538) |
| Fit the cap by splitting, never by cutting detail; `## Coverage` maps every requirement to a task | design choice | The user's requirement to lose no implementation detail; "minimal does not necessarily mean short" (https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents); "Every feature must trace back to a concrete user story" (https://raw.githubusercontent.com/github/spec-kit/main/spec-driven.md) |
| A ticket names the files, the criteria and the exact commands | source | Issues need "Complete acceptance criteria" and "Directions about which files need to be changed" (https://docs.github.com/en/copilot/tutorials/coding-agent/get-the-best-results); "Share specific filenames" (https://docs.devin.ai/essential-guidelines/instructing-devin-effectively); "Put executable commands early" (https://addyosmani.com/blog/good-spec/); a session fails when the agent "had no way to check its own work" (https://code.claude.com/docs/en/best-practices) |
| Repository-wide rules stay out of tickets | source | "Never send an LLM to do a linter's job" (HumanLayer, above); "the smallest possible set of high-signal tokens" (Anthropic, above) |
| Mermaid diagrams in every ticket, never the only home of a fact | user requirement | No study found that Mermaid helps a model understand a task more than text does, so each diagram repeats facts that the text also holds |
| Route, size, priority and risk, branch and pull request title on every task | user requirement | 2026-12-05 |

## Slicing and ordering

| Rule | Kind | Source |
|---|---|---|
| One task is one pull request, a vertical slice, finished in one context window | user requirement | Agents do best on "clear, well-scoped tasks" (Copilot, above); "Split tasks into verifiable sub-tasks, and start one Devin session for each sub-task" (Devin, above); tasks "grouped by user story to enable independent implementation and testing" (https://raw.githubusercontent.com/github/spec-kit/main/templates/tasks-template.md) |
| Sizes S, M, L at about 100, 250 and 400 changed lines | design choice | "100 lines is usually a reasonable size for a CL" (https://google.github.io/eng-practices/review/developer/small-cls.html); defect detection falls past 200 to 400 lines of review (SmartBear and Cisco, via a search summary; a vendor study of human reviewers) |
| Waves of parallel tasks, foundational work first | source | Kiro "groups independent tasks into waves" (https://kiro.dev/docs/specs/); Spec Kit's `[P]` marker and its Foundational phase, which "BLOCKS all user stories" (tasks template, above) |
| Tasks in one wave never change the same file | design choice | Parallel branches that touch one file conflict on merge |
| Broad refactors, incidents and credentialed work route to a person | source | Copilot keeps "Broad-scoped, context-rich refactoring problems" and "Production-critical issues" for people (Copilot, above) |
| Risk is high for auth, secrets, money, migrations, concurrency and multi-service work | design choice | The same list the model-router skill reserves its highest effort for |
| The plan decides nothing; gaps go to the user | source | "Avoid statements that require Devin to make significant design or implementation decisions without guidance" (Devin, above); "[NEEDS CLARIFICATION: specific question]" and "Don't guess" (Spec Kit, above) |

## Criteria, tests and done

| Rule | Kind | Source |
|---|---|---|
| Criteria in EARS or Given/When/Then, binary, no vague words | source | Kiro writes requirements in EARS (https://kiro.dev/docs/specs/feature-specs/requirements-first/, via a search summary); "Requirements are testable and unambiguous" (Spec Kit, above); "Avoid vague success criteria" (Devin, above) |
| Every test passes; none deleted, skipped or weakened | user requirement | Agents "may delete failing tests rather than fix the underlying bug" (https://arxiv.org/abs/2510.20270); "Never remove a failing test without explicit approval" (Osmani, above); "Fix any test or type errors until the whole suite is green" (https://agents.md/) |
| Lint and typecheck pass; every criterion has a named test; CI green and human review; docs and changelog | user requirement | 2026-12-05; "Pass ESLint/Prettier checks before pushing any commits" and "Ensure the pipeline … doesn't fail" (Devin, above) |
| Tests are written alongside the code, not first | user requirement | 2026-12-05. Spec Kit makes test-first mandatory in its constitution but optional in its tasks template; no source found shows test-first stops agents editing tests |
| Boundaries in three tiers: Always, Ask first, Never | source | Osmani, above |

## People in the loop

| Rule | Kind | Source |
|---|---|---|
| The tracker, the inputs and the milestone are asked on every run | user requirement | 2026-12-05 |
| The user approves the plan before anything is filed | user requirement | AI-DLC's Mob Elaboration, where the AI "implements solutions only after receiving human validation" (https://builder.aws.com/content/30HonEOE2KzaYCYlyDRdbE25yxz/ai-driven-development-life-cycle-reimagining-software-engineering); Kiro's review step per document (Kiro, above) |
| A person reviews and merges each pull request; the agent never merges | user requirement | Review is "exactly the same" as for a human author (Copilot, above) |

## Trackers

| Rule | Kind | Source |
|---|---|---|
| Every ticket is kept under `plans/`, filed or not, with its URL written back | user requirement | 2026-12-05, for offline work |
| A plan ticket with child tasks | user requirement | 2026-12-05 |
| GitHub: up to 100 sub-issues per parent and 8 levels; `gh issue create --parent` and `--blocked-by`; `gh issue edit --add-blocked-by` | source | https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/adding-sub-issues; https://cli.github.com/manual/gh_issue_edit; `gh issue create --help` of gh 2.98.0, read locally |
| GitLab: epic, then issue, then task; 5,000 direct children; `blocks` and `is_blocked_by` links on Premium; `glab work-items create --type task --parent` is experimental; issue links over the REST API | source | https://docs.gitlab.com/user/work_items/child_items/; https://docs.gitlab.com/user/work_items/linked_items/; https://docs.gitlab.com/cli/work-items/create/; https://docs.gitlab.com/api/issue_links/ |
| Mermaid renders in issue bodies on both trackers | source | https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/creating-diagrams; https://docs.gitlab.com/user/markdown/ |
| Filing goes through the client the user signed in to; `gh api` and `glab api` count as that client | design choice | The user controls the sign-in; a hand-rolled token bypasses it |
