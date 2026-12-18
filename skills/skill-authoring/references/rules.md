# Skill authoring rules

Each rule has an ID, the check, and the fix. **Script** rules are checked by `scripts/check-skill.mjs`; **Manual** rules need your judgment. Sources: Anthropic's Skill authoring best practices and the open Agent Skills specification (agentskills.io).

## Contents

- [Frontmatter](#frontmatter): F01–F11
- [Manifest](#manifest): M01–M03
- [Body and files](#body-and-files): B01–B08
- [Content](#content): C01–C09
- [Scripts](#scripts): S01–S06
- [Portability](#portability): P01–P02
- [Testing](#testing): T01–T03

## Frontmatter

| ID | Rule | Check | Fix |
|---|---|---|---|
| F01 | `SKILL.md` starts with a YAML frontmatter block between `---` lines. | Script | Add the block with `name` and `description`. |
| F02 | `name` is 1–64 characters of lowercase letters, numbers and hyphens, with no XML tags. | Script | Rewrite it in kebab-case. |
| F03 | `name` does not start or end with a hyphen or hold `--`. | Script | Trim or collapse the hyphens. |
| F04 | `name` contains neither reserved word, `anthropic` or `claude`. | Script | Pick a name for what the skill does. |
| F05 | `name` matches the skill's directory name. | Script | Rename one to match. Ask first: renaming breaks installs and links. |
| F06 | `name` is specific. Avoid vague or generic names such as `helper`, `utils`, `tools`, `documents`, `data`, `files`. Prefer a gerund (`processing-pdfs`) or a noun phrase (`pdf-processing`), consistent with sibling skills. | Script (vague list), Manual (style) | Name the task. Match the pattern the collection already uses. |
| F07 | `description` is 1–1,024 characters, with no XML tags. | Script | Cut it to what triggers the skill. |
| F08 | `description` says what the skill does and when to use it, with the key terms, file types and phrases a user would say. | Script (needs "Use when"), Manual (specific) | Write `<What it does>. Use when <triggers>.` |
| F09 | `description` is in third person or the imperative, never first or second person. It is injected into the system prompt. | Script | "Processes Excel files", or "Process Excel files". Not "I can help you" or "You can use this". |
| F10 | `description` is concise: one sentence on what the skill does and what it produces, then one "Use when" sentence. It stays under 500 characters, because every installed skill's description loads into every session. | Script (length), Manual (two sentences) | Keep the job, the output and where it goes. Cut lists of internals, such as every section a file holds. |
| F11 | `description` and the manifest are plain, literal prose with no AI slop: no hype or filler words, no dashes used as punctuation, no "not just X but Y", no trailing "-ing" clause that adds no fact, and no metaphor where a literal word exists. Lead with a verb that names the job. | Script (word list, dashes, "-ing" tail), Manual (literal) | Rewrite with the plain word: "use", not "leverage"; "checks", not "ensures robust validation". Name the output and its place, such as `docs/research.md`. |

Good description: `Extract text and tables from PDF files, fill forms, merge documents. Use when working with PDF files or when the user mentions PDFs, forms, or document extraction.`

Vague descriptions to replace: "Helps with documents", "Processes data", "Does stuff with files".

Slop to replace: "A powerful, comprehensive toolkit that seamlessly streamlines your workflow", "Leverages AI to enhance documentation, ensuring quality". Both say nothing about the job or the output.

## Manifest

A skill's manifest is what a person or a harness reads to learn what the skill does: the frontmatter `description`, and `agents/openai.yaml` when the skill ships one. A harness such as Codex reads that file, and a repository that packages skills for such a harness gives every skill one.

| ID | Rule | Check | Fix |
|---|---|---|---|
| M01 | When the repository gives its skills an `agents/openai.yaml`, this skill has one too, with `interface.display_name` and `interface.short_description`. | Script (when a sibling skill has one) | Add the file with both fields. |
| M02 | `display_name` is the skill's name in plain words and sentence case, such as "Decision record", with no emoji. | Script (emoji), Manual | Write the name as a person would say it. |
| M03 | `short_description` is one plain phrase under 64 characters that starts with a verb and names what the skill does or produces, such as "Turn settled decisions into specs and tracker issues". It follows F11, has no final period, and never addresses the reader. | Script (length, period, slop), Manual (intent) | Say the job and its result. Cut adjectives that don't change the meaning. |

## Body and files

| ID | Rule | Check | Fix |
|---|---|---|---|
| B01 | The `SKILL.md` body stays under 500 lines. | Script | Move detail into reference files that `SKILL.md` links to. |
| B02 | Every file the skill links to exists. | Script | Fix the path or add the file. |
| B03 | References are one level deep: every reference file is linked from `SKILL.md`, and reference files do not send the agent on to further files. Agents may only partly read a file reached through another file. | Script | Link each file directly from `SKILL.md`. |
| B04 | A reference file over 100 lines starts with a table of contents. | Script | Add a `## Contents` list of its sections. |
| B05 | Paths use forward slashes: `reference/guide.md`, never `reference\guide.md`. | Script | Replace the backslashes. |
| B06 | Files have descriptive names and are grouped by domain or feature: `reference/finance.md`, not `docs/file2.md`. | Manual | Rename by content. |
| B07 | `SKILL.md` is an overview. It loads detail progressively: the basics inline, with links to advanced or domain-specific files and a line saying when to read each. | Manual | Split by domain or by "basic / advanced", and say which file to read for which task. |
| B08 | Every file in the skill is used. A bundled file the instructions never mention is either unneeded or poorly signaled. The one exception is `agents/openai.yaml`, metadata that a harness, such as Codex, reads itself. | Script (unreferenced files) | Link it with a reason to read or run it, or delete it. |

## Content

| ID | Rule | Check | Fix |
|---|---|---|---|
| C01 | Concise: add only what a capable agent does not already know. Each paragraph must justify its tokens. | Manual | Cut explanations of common concepts, tools and formats. |
| C02 | The degree of freedom fits the task: prose for open, context-dependent work; pseudocode or parameterized scripts when a preferred pattern exists; exact commands with "do not change them" for fragile sequences. | Manual | Tighten fragile steps, loosen judgment calls. |
| C03 | No time-sensitive information. Old behavior goes in an "Old patterns" section, not "before August 2025, do X". | Script (dates), Manual | Describe the current method; move legacy notes under "Old patterns". |
| C04 | One term per concept, used throughout. | Manual | Pick the term and replace its synonyms. |
| C05 | Complex tasks are clear numbered steps. Very complex ones give a checklist the agent copies and ticks off. | Manual | Number the steps; add a checklist. |
| C06 | Quality-critical tasks have a feedback loop: run the validator, fix errors, repeat, and proceed only when it passes. | Manual | Add the validate step and the "repeat until it passes" rule. |
| C07 | One default per choice, with an escape hatch. Not a menu of equal options. | Manual | "Use pdfplumber. For scanned PDFs that need OCR, use pdf2image with pytesseract." |
| C08 | Examples are concrete input/output pairs where output style matters. Templates say whether they are strict ("always use this exact structure") or a flexible default. | Manual | Replace abstract descriptions with real examples. |
| C09 | Decision points branch explicitly ("Creating new content? Follow X. Editing? Follow Y."). Large branches live in their own files. | Manual | Add the branch; move long branches out. |

## Scripts

| ID | Rule | Check | Fix |
|---|---|---|---|
| S01 | Scripts handle their errors and solve the problem instead of failing and leaving it to the agent. Error messages are specific and say what is valid. | Manual | Catch the expected failures; print what was expected and what was found. |
| S02 | No unexplained constants. Each tunable value has a comment saying why it is that value. | Manual | Justify or remove the constant. |
| S03 | The instructions say whether to run a script ("Run `scripts/<name>.py`") or read it as reference ("See `scripts/<name>.py` for the algorithm"). | Manual | State the intent at each mention. |
| S04 | Deterministic, repeated or fragile operations are scripts, not code the agent writes each time. | Manual | Bundle the script and tell the agent to run it. |
| S05 | Required packages and tools are named with how to install them. The skill never assumes they are present. | Manual | Add the install command before first use. |
| S06 | Batch, destructive or high-stakes operations use plan, validate, execute: write the plan to a file, validate it with a script, then run it. | Manual | Add the plan file and its validator. |

## Portability

| ID | Rule | Check | Fix |
|---|---|---|---|
| P01 | A skill meant for any agent names capabilities by what they do ("your question tool", "a sub-agent, if available") and gives vendor tool or model names only as examples ("such as `AskUserQuestion` in Claude Code"). It says what to do when the capability is missing. Skip this rule for a skill that targets one harness on purpose. | Script (vendor names), Manual | Rename by function, add "such as …", add the fallback. |
| P02 | MCP tools are named in full, with their server: `GitHub:create_issue`, not `create_issue`. | Manual | Add the server prefix. |

## Testing

These need real runs. Report them as open when you cannot run them.

| ID | Rule | Check | Fix |
|---|---|---|---|
| T01 | At least three evaluation scenarios exist, each a query, input files and expected behavior, written before the body grew long. | Manual | Draft three scenarios from the gaps the agent shows without the skill. |
| T02 | The skill was tested with every model it will run on. Small models need enough guidance; large ones must not be over-told. | Manual | Run the scenarios on the smallest and largest target model. |
| T03 | The skill triggers when it should and not otherwise, in real use. | Manual | Test prompts that should and should not trigger it; sharpen the description. |
