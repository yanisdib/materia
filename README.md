<p align="center">
  <img src="icon.png" alt="materia icon" width="200">
</p>

# materia

A set of agent skills and sub-agents, packaged as a plugin for Claude Code, Codex, Copilot CLI and Antigravity, and wired into OpenCode by a script. Most skills form a planning chain from idea to tickets, and model-router sends sub-agent work to the cheapest model class that can do it.

## Skills

Each skill has a state:

- **stable**: behaviour and file formats are settled. Changes add to them without breaking what the skill already writes.
- **beta**: works end to end, but its inputs or file formats changed recently, or parts of it have little real use.
- **alpha**: new. Expect its file formats and rules to change.

### Planning

The skills chain from an idea to tickets:

```text
exploration → glossary + adr → specification → implementation-plan
```

| Skill | State | What it does |
| --- | --- | --- |
| **exploration** | beta | Interviews you in numbered question rounds until every decision about an idea, design, or plan is resolved. Records each session under `docs/explorations/`, with one decision file per scope. At the end it asks whether to hand the settled decisions to the glossary and adr skills. |
| **glossary** | alpha | Keeps the project's domain terms, their state transitions and banned synonyms in `GLOSSARY.md`, proposing each change as a diff you approve. |
| **adr** | alpha | Records settled architecture decisions as minimal MADR files under `docs/adr/`. A decision qualifies only if it is hard to reverse, not obvious without context and the result of a real trade-off. |
| **specification** | alpha | Translates settled decisions from an exploration session and the ADRs into lean What/Why specs under `specs/`, named `001-name.md`, each acceptance criterion traced to its decision. Reads only the session's files, `GLOSSARY.md` and `docs/adr/`, and writes only to `specs/`. A bundled check fails any spec with an open question, an ambiguous word, an untraced requirement or implementation detail. |
| **implementation-plan** | beta | Turns settled specs, issues or work items and ADRs into a parent ticket with a Mermaid dependency graph in parallel waves, and task tickets under 200 lines with exact interfaces and acceptance criteria mapped to tests. Files the plan on GitHub or GitLab with sub-issues or child tasks and blocked-by links, and keeps every ticket under `plans/` for offline work. Bundled checks validate the plan and order the filing. |

### Research

| Skill | State | What it does |
| --- | --- | --- |
| **evidence** | beta | Researches a topic across the web and writes `docs/research.md`, where every claim cites graded sources and carries a verdict. Vetted practitioners' experience is kept apart from research findings. A bundled check verifies the document's citations. |

### Repo work

| Skill | State | What it does |
| --- | --- | --- |
| **commit** | stable | Proposes commits in the repo's message style and recommends atomic commits for large or mixed changes. Commits only after you approve or revise each proposal. |
| **skill-authoring** | stable | Checks a skill against the skill authoring best practices, with a bundled checker for the mechanical rules, and rewrites it until it passes. |

### Routing

| Skill | State | What it does |
| --- | --- | --- |
| **model-router** | beta | Routes sub-agent work to a model class and effort by task nature, with escalation rules, guardrails and fallbacks. Profiles map the classes to the models you can reach, on Claude Code, Copilot, Codex, OpenCode, Antigravity or OpenRouter. |

## Agents

The seven agents are the Claude Code routes the model-router uses. They are generated from `skills/model-router/profiles/default.json`. For other harnesses, run `node skills/model-router/scripts/router.mjs generate --profile <path>`.

| Agent | Class | Effort | Role |
| --- | --- | --- | --- |
| scout | fast | low | Maps repos, digests logs, makes small localized edits |
| web-extractor | fast | low | Extracts named facts from known URLs |
| web-researcher | fast | medium | Searches the web for sourced facts |
| web-analyst | mid | medium | Compares sources and resolves conflicts |
| implementer | mid | medium | Writes code from a clear spec within a file allowlist |
| reviewer | mid | high | Read-only first-pass review of a diff |
| architect | flagship | high | Read-only architecture and merge-quality decisions |

In the default profile the fast, mid and flagship classes map to Haiku, Sonnet and Opus. Red-team and every fallback run through OpenRouter, called by your own harness. `resolved.json` and `skills/model-router/references/harnesses.md` define how.

## Install

Requirements: Node.js 18 or later, used by the model-router hook and the bundled check scripts. No npm packages are needed.

**skills CLI**, for any supported agent:

```sh
npx skills add yanisdib/materia
```

`npx skills add` installs the skills only. The agents ship with the plugin.

**Claude Code**:

```text
/plugin marketplace add yanisdib/materia
/plugin install materia@materia
```

**Codex**:

```sh
codex plugin marketplace add yanisdib/materia
```

Then install it from the Plugins directory.

**Copilot CLI**:

```sh
copilot plugin install yanisdib/materia
```

**Antigravity**:

```sh
agy plugin install https://github.com/yanisdib/materia
```

**OpenCode** has no manifest. Wire it with:

```sh
node skills/model-router/scripts/router.mjs generate
```

Each harness reads its own manifest (`.claude-plugin/`, `.codex-plugin/`, `.github/plugin/`, `.antigravity-plugin/`) and enables the model-router hook.

Outside Claude Code the hook only acts on routes native to that harness. Give it a profile that lists that harness's models: `skills/model-router/profile.local.json` in the install, or env `MODEL_ROUTER_PROFILE`. With the default profile it stays mostly silent.

## Use your own models

Copy the default profile, edit it, check it, then generate:

```sh
cp skills/model-router/profiles/default.json skills/model-router/profile.local.json
# edit profile.local.json: backends, models, billing
node skills/model-router/scripts/router.mjs doctor
node skills/model-router/scripts/router.mjs generate
```

`profile.local.json` is gitignored. Examples are in `skills/model-router/profiles/examples/`: antigravity-only, antigravity-openrouter, chatgpt-codex, copilot-pro and opencode-mixed.

## Tests

Skills with scripts ship Node tests, run from the repo root with `node --test skills/*/tests/*.test.mjs`. Six skills also carry `evals/evals.json` files with eval prompts (adr, evidence, exploration, glossary, implementation-plan, specification).

## Layout

```text
skills/<name>/SKILL.md      skill; the skills CLI and Claude Code plugins look here
  agents/openai.yaml        display name and short description for Codex
  references/ scripts/ tests/ evals/   optional
agents/                     generated route agents (the plugin default)
hooks/                      hook config for Claude Code (hooks.json), Codex and Copilot
hooks.json                  hook config for Antigravity
.agents/skills              symlink to skills/, for agents that read the neutral location
.claude/skills/<name>       symlink to each skill, for Claude Code
.claude/agents/<name>.md    symlink to each agent
docs/research.md            the evidence behind the specification skill, written with the evidence skill
```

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

The `skill-authoring` skill checks a new skill:

```sh
node skills/skill-authoring/scripts/check-skill.mjs skills/<name>
```

## License

MIT. See [LICENSE](LICENSE).
