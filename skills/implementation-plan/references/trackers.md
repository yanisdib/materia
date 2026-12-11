# Trackers: inputs, preflight and filing

How to find the inputs and milestones, check the client the user chose, what the filing script runs, and how to file by hand when it cannot run. Read this before step 1 of the workflow.

## Contents

- [Finding the inputs](#finding-the-inputs)
- [Preflight](#preflight)
- [Install and sign in](#install-and-sign-in)
- [What the filing script does](#what-the-filing-script-does)
- [GitHub by hand](#github-by-hand)
- [GitLab by hand](#gitlab-by-hand)
- [Labels](#labels)
- [Limits](#limits)
- [What never substitutes for the client](#what-never-substitutes-for-the-client)

## Finding the inputs

Look before you ask, so the interview offers real choices:

```sh
git remote get-url origin
ls -d specs specs/draft specs/filed docs/specs docs/adr docs/decisions adr doc/adr plans 2>/dev/null
```

GitHub, once `gh` is signed in:

```sh
gh issue list --state open --limit 50
gh issue view <number> --comments
gh api 'repos/{owner}/{repo}/milestones' --jq '.[].title'
gh label list
```

GitLab, once `glab` is signed in:

```sh
glab issue list --per-page 50
glab work-items list --type issue,task        # experimental in glab
glab issue view <iid> --comments
glab milestone list
glab iteration list
glab label list
```

`gh api` fills `{owner}` and `{repo}` from the current repository. Read every comment of an issue you plan from: decisions and corrections often land there, after the body was written.

## Preflight

Run these once the user has chosen the tracker:

```sh
command -v gh && gh auth status            # GitHub
command -v glab && glab auth status        # GitLab
```

Test the exit code rather than parsing the text. Then:

| State | What to do |
|---|---|
| The chosen client is installed and signed in to the remote's host | File with it in step 8. |
| The client is missing | Give the install command below, write the plan, and stop at the local copies. |
| The client is installed but signed out, or signed in to another host | Give the sign-in command, write the plan, and stop at the local copies. |
| The user chose a tracker the remote is not on, or there is no remote | Ask for the project to file to, and pass it as `--repo`; without one, stop at the local copies. |

For a self-managed GitLab instance, `GITLAB_HOST` selects the host. Pass `--repo <owner>/<repo>` or `--repo <group>/<project>` whenever the working directory is not the project's own clone.

## Install and sign in

Name the one command for the user's platform. Never install anything yourself.

| Client | macOS | Linux | Windows | Sign in |
|---|---|---|---|---|
| `gh` | `brew install gh` | `sudo apt install gh` after adding the GitHub apt repository, or `sudo dnf install gh` | `winget install --id GitHub.cli --source winget` | `gh auth login` |
| `glab` | `brew install glab` | `brew install glab`, or a release binary from the project's releases page | a release binary, or `brew install glab` under WSL | `glab auth login` |

`GH_TOKEN` for `gh`, and `GITLAB_TOKEN` with `GITLAB_HOST` for `glab`, let automation skip the sign-in flow. Suggest them only for automation.

## What the filing script does

`scripts/file-plan.mjs` runs these steps, in this order, and prints them without running anything until it gets `--execute`:

1. Checks the plan and refuses it on any `ERROR` or open question. With `--execute`, it also refuses to run without an explicit `--tracker`, and without `--repo` when the remote is on the other tracker's host.
2. Creates only the labels the project lacks, and never changes an existing one.
3. Files `plan.md` as the parent ticket, titled `[004] <title>`.
4. Files each task in wave order, titled `[004/T03] <title>`, as a child of the plan, with a blocked-by link to each task in its `depends_on`, the plan's milestone and, on GitLab, its iteration and weight.
5. Writes `status: filed` and the URL into each local file the moment its ticket exists, before setting anything else on it, so a re-run resumes and never files twice. A field or link that fails afterwards is reported, not retried.
6. Fills the plan's Tracker column locally, then pushes the plan body.
7. With `--sync`, pushes the body of every ticket already filed, from its local file.

Each tracker body is the local file without its frontmatter, under a one-line card rendered from the frontmatter and the path of the local copy. The script only passes flags the installed client's `--help` lists, and reports every link or field it could not set.

| Relation | GitHub | GitLab |
|---|---|---|
| Plan to task | `gh issue create --parent <plan>` | `glab work-items create --type task --parent <plan URL>`, experimental |
| Blocked by | `gh issue create --blocked-by <numbers>` | an `is_blocked_by` issue link through `glab api`; needs GitLab Premium |
| Milestone | `--milestone <name>` | `--milestone <name>`, on create when the client lists it, otherwise through `glab issue update` |
| Iteration | set on the Projects board by hand | `--iteration <id>` on `glab work-items create` |
| Size | a `size:` label | a `size:` label and a weight: S 1, M 3, L 5 |

Without the experimental `glab work-items` command, the script files each task as an issue related to the plan, and reports the parent link as left to the user. Without Premium, the blocked-by link fails, and the dependency stays in the ticket's card and in the plan's graph.

## GitHub by hand

Strip the frontmatter, then file the plan first and each task in wave order, keeping each number. After each ticket exists, set `status: filed` and `tracker: <url>` in its local file before the next command:

```sh
awk 'f>=2; /^---$/{f++}' plans/004-x/plan.md > /tmp/plan-body.md
gh label create "task" --color "0E8A16" --description "One task of a plan"
gh issue create --title "[004] Revocable sessions" --body-file /tmp/plan-body.md --label plan --milestone "Auth v2"
gh issue create --title "[004/T01] Session store over Redis" --body-file /tmp/t01-body.md --label task --parent 120
gh issue create --title "[004/T02] Login issues tokens" --body-file /tmp/t02-body.md --label task --parent 120 --blocked-by 121
```

Then put each number in the plan's Tracker column and push the plan body with `gh issue edit 120 --body-file /tmp/plan-body.md`. Create a label only when `gh label list` lacks it; an "already exists" error is success. A changed title, label or dependency on a filed ticket is set with `gh issue edit <number> --title`, `--add-label`, `--remove-label`, `--add-blocked-by` and `--remove-blocked-by`. An older `gh` without `--parent` or `--blocked-by` on create can set them afterwards with `gh issue edit <number> --parent <plan>` and `--add-blocked-by <numbers>`; failing both, upgrade `gh` or set the relations in the issue sidebar.

## GitLab by hand

The same bookkeeping applies: after each ticket exists, set `status: filed` and `tracker: <url>` in its local file before the next command.

```sh
glab label create --name "task" --color "#0E8A16" --description "One task of a plan"
glab issue create --title "[004] Revocable sessions" --description-file /tmp/plan-body.md --label plan --milestone "Auth v2" --yes --no-editor
glab work-items create --type task --parent https://gitlab.example.com/group/app/-/issues/120 --title "[004/T01] Session store over Redis" --description-file /tmp/t01-body.md
glab issue update 121 --label task,size:M --milestone "Auth v2" --weight 3
glab api "projects/group%2Fapp"                       # read the numeric "id", here 4711
glab api --method POST "projects/group%2Fapp/issues/122/links" -f target_project_id=4711 -f target_issue_iid=121 -f link_type=is_blocked_by
glab issue update 120 --description-file /tmp/plan-body.md
```

The link call reads "122 is blocked by 121". An "already exists" error from `glab label create` is success. A changed title, label or milestone on a filed ticket is set with `glab issue update <iid> --title`, `--label`, `--unlabel` and `--milestone`; a changed dependency, with the link call above.

## Labels

List the project's labels first and reuse its vocabulary. When the project already has size, priority or risk labels, put those names in the ticket's `labels`; the script then skips its own label of that family. Otherwise it adds `size:S`, `priority:P1`, `risk:high` and the like. It adds `plan` to the plan, `task` to each task, and `agent-ready` to each task not routed to `human`. A plan reaches filing only after a clean check, so `agent-ready` always means the ticket is implementable as written.

## Limits

- GitHub: up to 100 sub-issues per parent and 8 levels of nesting. An issue body over 65,536 characters is reported to be rejected; a ticket under 200 lines stays far below it.
- GitLab: up to 5,000 direct children per item. A task cannot have children, which is why tasks are always the leaves.
- A plan past about 20 tasks is hard to review in one sitting: split it into two plans, the second depending on the first.

## What never substitutes for the client

When the client is missing, do not open a browser, call the host's API with a hand-made token, or ask the user to paste a credential. `gh api` and `glab api` are fine: they run under the sign-in the user controls. Filing notifies a team and cannot be quietly undone, so it happens only through that client, and only after the user approved the plan.
