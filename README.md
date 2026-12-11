<p align="center">
  <img src="icon.png" alt="materia icon" width="200">
</p>

# materia

Agent skillset for different domains.

## Skills

- **exploration**: interviews you in numbered question rounds until every decision about an idea, design, or plan is resolved, then recaps the result.
- **commit**: proposes commits in the repo's message style, recommends atomic commits for large or mixed changes, and commits only after you approve or revise each proposal.
- **evidence**: researches a topic across the web and writes `docs/research.md`, where every claim cites graded sources and carries a verdict, and vetted practitioners' experience is kept apart from research findings. A bundled check verifies the document's citations.
- **skill-authoring**: checks a skill against the skill authoring best practices, with a bundled checker for the mechanical rules, and rewrites it until it passes.
- **decision-record**: turns decisions, plans and ADRs into dense implementation specs, each with a feature map, a sequence diagram, exact interfaces and verifiable acceptance criteria, then files them as GitHub issues or GitLab work items, or keeps them under `specs/draft`. Bundled checks validate each spec and order the filing by dependency.
- **implementation-plan**: turns settled specs, issues or work items and ADRs into an implementation plan: a parent ticket with a Mermaid dependency graph in parallel waves, and task tickets under 200 lines with a feature map, exact interfaces, acceptance criteria mapped to tests and a Definition of Done that requires every test to pass. Asks GitHub or GitLab, files the plan with sub-issues or child tasks and blocked-by links, and keeps every ticket under `plans/` for offline work. Bundled checks validate the plan and order the filing.
- **whoami**: interviews a job seeker in rounds until their whole career profile is confirmed, and writes `profile-record.md` for a later resume. It flags gaps, keeps facts apart from presentation choices, and recommends each choice, such as hiding dates or explaining a career break, from graded evidence. A bundled check validates the record.
- **model-router**: routes sub-agent work to a model class and effort by task nature, with escalation rules, guardrails and fallbacks. Profiles map the classes to the models you can reach, on Claude Code, Copilot, Codex, OpenCode, Antigravity or OpenRouter.

## Agents

The seven agents are the Claude Code routes the model-router uses. They are generated from `skills/model-router/profiles/default.json`. For other harnesses, run `node skills/model-router/scripts/router.mjs generate --profile <path>`.

- **scout**: maps repos, digests logs, makes small localized edits; fast class, low.
- **web-extractor**: extracts named facts from known URLs; fast class, low.
- **web-researcher**: searches the web for sourced facts; fast class, medium.
- **web-analyst**: compares sources and resolves conflicts; mid class, medium.
- **implementer**: writes code from a clear spec within a file allowlist; mid class, medium.
- **reviewer**: read-only first-pass review of a diff; mid class, high.
- **architect**: read-only architecture and merge-quality decisions; flagship class, high.

In the default profile these are Haiku, Sonnet and Opus. Red-team and every fallback run through OpenRouter, called by your own harness; `resolved.json` and `references/harnesses.md` define how.

## Use your own models

Copy the default profile, edit it, check it, then generate:

```sh
cp skills/model-router/profiles/default.json skills/model-router/profile.local.json
# edit profile.local.json: backends, models, billing
node skills/model-router/scripts/router.mjs doctor
node skills/model-router/scripts/router.mjs generate
```

`profile.local.json` is gitignored. Examples are in `skills/model-router/profiles/examples/`.

## Install

With the `skills` CLI, for any supported agent:

```sh
npx skills add yanisdib/materia
```

`npx skills add` installs the skills only; the agents ship with the plugin.

As a Claude Code plugin:

```
/plugin marketplace add yanisdib/materia
/plugin install materia@materia
```

As a Codex plugin:

```sh
codex plugin marketplace add yanisdib/materia
```

Then install it from the Plugins directory.

As a Copilot CLI plugin:

```sh
copilot plugin install yanisdib/materia
```

As an Antigravity plugin:

```sh
agy plugin install https://github.com/yanisdib/materia
```

Each harness reads its own manifest (`.codex-plugin/`, `.github/plugin/`, `.antigravity-plugin/`) and enables the model-router hook. OpenCode has no manifest: wire it with `router.mjs generate`.

Outside Claude Code the hook only acts on routes native to that harness. Give it a profile that lists that harness's models: `skills/model-router/profile.local.json` in the install, or env `MODEL_ROUTER_PROFILE`. With the default profile it stays mostly silent.

## Layout

Skills live in `skills/<name>/SKILL.md`, where the `skills` CLI and Claude Code plugins look by default. `.agents/skills` is a symlink to `skills/`, so agents that read the agent-neutral location find the same files when you work in this repo. `.claude/skills/<name>` is a symlink to each skill for Claude Code. Agents live in `agents/` (the plugin default), with `.claude/agents/<name>.md` symlinks. Each skill also has `agents/openai.yaml`, which holds the display name and short description that Codex shows in its skill list.

To add a skill, create `skills/<name>/SKILL.md` and `skills/<name>/agents/openai.yaml`:

```yaml
interface:
  display_name: "<Skill name>"
  short_description: "<What it does, in plain words>"
```

Then symlink the skill:

```sh
ln -s ../../skills/<name> .claude/skills/<name>
```

To add an agent, create `agents/<name>.md` and symlink it:

```sh
ln -s ../../agents/<name>.md .claude/agents/<name>.md
```

## License

MIT. See `LICENSE`.
