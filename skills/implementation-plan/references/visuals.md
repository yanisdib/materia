# Diagrams in a plan

Which four diagrams a plan carries, how to draw them so they render on both trackers, and how to keep each one worth its lines. Read this before you write the first diagram.

## Contents

- [The four diagrams](#the-four-diagrams)
- [Skeletons](#skeletons)
- [Legibility rules](#legibility-rules)
- [Rendering limits](#rendering-limits)
- [When a diagram is the wrong tool](#when-a-diagram-is-the-wrong-tool)

## The four diagrams

Each one answers one question a reader asks first. No evidence shows that a diagram helps a model more than the same facts in text, so a diagram never holds a fact found nowhere else: the dependencies also live in each task's `depends_on`, the files in `## Files`, the shapes in `## Interfaces`. The diagrams are for the person approving the plan, and for the agent's first orientation.

| Where | Question it answers | Mermaid keyword |
|---|---|---|
| Plan, `## Feature map` | What does the whole change touch, and which task touches what? | `flowchart LR` |
| Plan, `## Dependency graph` | In what order do the tasks run, and which run in parallel? | `flowchart LR` with one `subgraph` per wave |
| Task, `## Feature map` | Where does this task sit: what calls it, what does it call, what is new? | `flowchart LR` |
| Task, `## Behavior` | Who calls whom, in what order, with what reply? | `sequenceDiagram` by default; `stateDiagram-v2` for a lifecycle; `flowchart TD` for branching logic |

The dependency graph must match the tasks exactly: one node per task, one `-->` edge per entry in a `depends_on`, each node in the subgraph of its wave. The check compares them.

## Skeletons

Plan feature map, each node tagged with the tasks that touch it:

```mermaid
flowchart LR
  API["orders route<br/>T02 (changed)"] --> SVC["OrderService<br/>T01 (new)"]
  WORKER["invoice worker<br/>T03 (new)"] --> SVC
  SVC --> DB[("postgres<br/>orders")]
  SVC -.-> PAY["payment provider"]
```

Dependency graph, one subgraph per wave, size and route on each node:

```mermaid
flowchart LR
  subgraph W1["Wave 1"]
    T01["T01 Order service<br/>M · implementer/medium"]
  end
  subgraph W2["Wave 2 · parallel"]
    T02["T02 Orders route<br/>S · implementer/medium"]
    T03["T03 Invoice worker<br/>M · implementer/high"]
  end
  T01 --> T02
  T01 --> T03
```

Task feature map, marking what is new, changed, or made by another task:

```mermaid
flowchart LR
  CALLER["http handler<br/>(unchanged)"] --> UNIT["thing being built<br/>(new)"]
  UNIT --> DEP["existing module<br/>(changed)"]
  UNIT --> PREV["interface<br/>(new in T01)"]
  UNIT --> STORE[("postgres<br/>table_name")]
```

Task behavior:

```mermaid
sequenceDiagram
  participant C as Caller
  participant U as Unit
  participant D as Dependency
  C->>U: method(arg)
  U->>D: query(key)
  D-->>U: row or nil
  U-->>C: value or null
```

## Legibility rules

- Twelve nodes or fewer per diagram. A task that needs more is two tasks; a plan that needs more is two plans.
- Use the repository's own names: `src/auth/session-store.ts`, not "Service Layer".
- Label edges with what moves: `SET sess:<token>`, `row or nil`, `401`. Never just "calls".
- Mark nodes `(new)`, `(changed)` or `(new in T01)`; leave untouched ones plain. The diagram's job is to show the blast radius.
- Quote every label that holds a space, a slash, a parenthesis or punctuation: `A["auth middleware (v2)"]`. Unquoted punctuation is the usual cause of a diagram that fails to render.
- Use `<br/>` for a line break inside a label, and keep labels to two lines.
- Draw stores as cylinders, `[("name")]`, and external systems behind dashed edges, `-.->`.
- Name task nodes by id, `T01`, so the graph, the table and the tracker titles line up.

## Rendering limits

Both GitHub and GitLab render a fenced `mermaid` block in an issue or work item description, so the local file and the filed ticket show the same diagram.

- Stay on the common core: `flowchart`, `sequenceDiagram`, `stateDiagram-v2`, `erDiagram`, `classDiagram`, `gantt`. Avoid experimental kinds, C4 among them, and features from a recent Mermaid release: one tracker's renderer lags the other, and a block that fails shows as raw text.
- Check each block before filing: balanced brackets, every `participant` declared before use, every quoted label closed, every `subgraph` closed by `end`.
- On a self-managed GitLab instance a restrictive `Cross-Origin-Resource-Policy` header can stop diagrams rendering. The ticket is still correct; say so if the user reports a missing diagram.

## When a diagram is the wrong tool

- **A table**, for repeated fields: tasks, files, error codes, flags. Most architecture diagrams are a table pretending.
- **A fenced block**, for exact shapes an implementer copies: signatures, payloads, keys.
- **A numbered list**, for ordering with conditions and failures. A sequence diagram that needs several `alt` blocks has become a worse list; keep the main path in the diagram and the cases in the list under it.
