# Writing style for the record

## Contents

- [Bullets](#bullets)
- [Technical detail](#technical-detail)
- [Numbers](#numbers)
- [Banned phrases](#banned-phrases)
- [Examples](#examples)

Every bullet in the record is a draft resume line. Clarity wins over grammar: a recruiter skims, a parser matches terms, and a hiring manager checks the claim in interview. Write like a terse engineer's changelog, not like a cover letter.

## Bullets

- Start with the verb. Drop the subject: "Cut", not "I cut".
- No first person: no I, me, my, we, our.
- Drop articles and auxiliaries when meaning survives: "Rebuilt billing batch as event pipeline", not "Rebuilt the billing batch as an event pipeline".
- One achievement per bullet. Order: action, object, result, then how or with what.
- Past tense for ended roles, present tense for the current role's ongoing duties. A finished achievement in the current role stays in the past tense.
- At most about 25 words. A semicolon joins the result and the method.
- Symbols beat words: `→` for before and after, `~` for estimates, `×` for multiples, `<` and `>` for thresholds, `k` and `M` for thousands and millions.
- No trailing period. No em dash: use a semicolon or a new bullet.
- Wrap code in backticks, such as `Promise<void>`, so the checker does not read it as a leftover placeholder.
- No self-praise adjective. The result shows the quality.
- A duty with no outcome becomes a scope line in the entry, not an achievement.

## Technical detail

Losing a technical detail is worse than a long bullet.

- Keep every product, language, framework, protocol, standard and version the user names, with its official casing: PostgreSQL, Kubernetes, gRPC, OAuth 2.0, ISO 27001, SAP S/4HANA.
- Never generalize: "PostgreSQL 15 with logical replication" never becomes "databases".
- A detail that does not fit a bullet goes into the entry's `Stack` field. Every tool named anywhere in an entry appears in `Stack` too, so the Skills section can be built from it.
- Write an acronym the way the field writes it. When the target field also uses the long form, put both in `Skills` once: "Site Reliability Engineering (SRE)". Recruiter search matches literal text, so a term that appears in neither form cannot be found.
- Ask when the user says a vague word: "the cloud", "a big database", "some automation". Ask for the name, the version and the scale.
- Keep the user's domain vocabulary. A nurse's "triage", a lawyer's "due diligence" and a trader's "VaR" stay as they are.

## Numbers

- Ask for a number behind every result: how much, how many, how fast, compared to what, over what period.
- Ask how the number was measured. A number the user cannot back is either an estimate marked `~` or removed. Never invent or round up a number.
- Give the baseline: "6 h → 40 min" beats "85% faster". Keep both when the user has both.
- Scale words need numbers: "high traffic" becomes "12k requests/s", "large team" becomes "team of 14".
- Money with its currency and period: "1.2M EUR/year".

## Banned phrases

The checker flags each phrase below in a bullet, as a whole word or phrase, ignoring case. They are filler that signals generated text and says nothing a number cannot. Replace each with the concrete action or result. The list is a house style, not a research finding. It leaves out words with a real technical sense or a product name, such as "dynamic", "leveraged", "realm", "Pivotal" or "Delve". The list and the first-person check are English: for a record in another language, apply the same intent by hand.

```text
spearheaded
spearheading
leveraging
utilized
utilizing
synergy
synergies
passionate
results-driven
detail-oriented
proven track record
cutting-edge
state-of-the-art
best-in-class
world-class
game-changer
game-changing
transformative
seamless
seamlessly
showcase
showcasing
orchestrated
fostered
championed
empowered
instrumental in
tapestry
testament
meticulous
adept at
innovative
go-getter
team player
self-starter
hard-working
thought leader
responsible for
tasked with
helped to
various
a wide range of
fast-paced environment
drove excellence
operational excellence
```

## Examples

Each pair is what the user said, then the bullet as written in the record.

User: "I was in charge of moving our old monolith to microservices, on Kubernetes on Google Cloud, took about a year, and deploys went from once a week to lots per day."
Agent asks: "How many deploys a day now, roughly? How many services came out of it?"
User: "Around 12 a day. Six services."

```text
Led monolith split into 6 services on GKE (Kubernetes), 12 months; deploys weekly → ~12/day
```

User: "Responsible for the reconciliation batch. I rewrote it with SQS so it's event-driven, the daily close used to take 6 hours and now it's 40 minutes."

```text
Rebuilt reconciliation batch as event-driven pipeline (AWS SQS); daily close 6 h → 40 min
```

User, a nurse: "I trained the new nurses on the ward, like 20 of them over two years, and we brought down medication errors after I set up the double-check protocol."
Agent asks: "Do you know the error numbers before and after? From the incident reports?"
User: "Reported errors went from about 14 a quarter to 5."

```text
Trained 20 new nurses over 2 years on 32-bed cardiology ward
Introduced double-check protocol for high-alert drugs; reported medication errors ~14 → 5 per quarter
```

Rewriting generated prose. Before:

```text
Spearheaded a transformative cloud migration initiative, leveraging cutting-edge technologies to drive operational excellence across the organization.
```

The agent asks what moved, from where to where, with what tools, and what changed. After:

```text
Migrated 40 on-prem VMs to AWS (EC2, RDS) with Terraform in 5 months; hosting cost 31k → 19k EUR/month
```

Education detail. Before: "Did my thesis on machine learning stuff for images." After asking:

```text
Thesis: semi-supervised defect detection on PCB images (PyTorch, ResNet-50); 94% recall on 12k-image factory set
```
