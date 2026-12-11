# Profile record template

## Contents

- [Rules](#rules)
- [Sections](#sections)
- [Entry formats](#entry-formats)
- [Filled example](#filled-example)

## Rules

Write `./profile-record.md` with exactly this layout. It is strict: `scripts/check-record.mjs` parses the headings, the status lines, the entry headings and the field names, and the filled example below is its test fixture.

- Sections come in the order of the table below, each exactly once, even when empty.
- Every section except `## Status` starts with a status line: `Status: draft`, `Status: confirmed` or `Status: empty`. `empty` means the user confirmed there is nothing to record. Only the user's readback answer moves a section to `confirmed` or `empty`.
- Dates are `YYYY-MM`. A day is never needed. An ongoing period ends with `present`; a degree not yet awarded ends with `expected YYYY-MM`.
- A user's estimate starts with `~`, as in `~40%`. A number with no `~` is one the user stated as measured.
- A field or table row marked `Private` never goes on a resume. The `## Private notes` section never goes on a resume.
- No placeholder in angle brackets survives in a written record.

## Sections

| Section | Holds |
|---|---|
| `## Status` | Round number, record state, the Open table |
| `## Identity and contact` | Name, email, phone, links |
| `## Location and mobility` | Current address, relocation, work mode, travel, work authorization, availability |
| `## Targets` | Roles, seniority, industries, countries, resume language |
| `## Work experience` | One entry per title held, newest first |
| `## Education` | One entry per degree or program, newest first |
| `## Certifications and licenses` | Table |
| `## Languages` | Table |
| `## Skills` | Grouped lists, each skill tied to where it was used |
| `## Projects` | One entry per project |
| `## Awards, publications and talks` | Bullets |
| `## Volunteering` | One entry per role |
| `## Interests` | Bullets |
| `## Timeline` | Every dated period in order, and the Gaps table |
| `## Presentation preferences` | One entry per preference |
| `## Private notes` | Context the agent needs that never goes on a resume |

## Entry formats

Work experience, one entry per title. A promotion is a new entry at the same employer.

```markdown
### <job title> · <employer> · <YYYY-MM> – <YYYY-MM or present>

- **Location:** <city, country> · <on-site, hybrid or remote>
- **Type:** <full-time, part-time, contract, freelance, internship or apprenticeship>
- **Employer context:** <what the employer does, size, stage or market>
- **Official title:** <only when it differs from the heading>
- **Scope:** <team size, reports, budget, users, region>
- **Stack:** <every tool, language, framework, platform and method, named exactly>
- **Achievements:**
  - <verb-first fragment: action, object, result with number, how>
- **Source:** <user-stated, or from the CV and confirmed>
- **Private:** <reason for leaving, conflicts, anything not for the resume>
```

`Location`, `Type`, `Employer context` and `Achievements` are required. Leave out an optional field rather than writing "n/a".

Education, one entry per degree or program:

```markdown
### <degree>, <field> · <institution> · <YYYY-MM> – <YYYY-MM or expected YYYY-MM>

- **Location:** <city, country>
- **Outcome:** <awarded, in progress, or left without the degree>
- **Honors:** <grade, GPA with its scale, rank, distinction>
- **Details:**
  - <thesis, major projects, relevant courses, exchange>
```

`Outcome` is required.

Projects and volunteering use `### <name> · <YYYY-MM> – <YYYY-MM or present>` with `Role`, `Stack` and `Achievements` fields, as needed.

A preference entry:

```markdown
### PP<n> <topic>: <DECIDED or OPEN>

- **Question:** <the question as asked, in full>
- **Recommendation:** <the recommended choice and why, in one or two lines>
- **Evidence:** <short citations, each with its verdict>
- **Decision:** <the user's choice, or "not yet decided">
- **Why:** <the user's reason, when they gave one>
- **Applies to:** <the sections or entries it governs>
```

All fields except `Why` are required.

## Filled example

The person and employers are fictional.

````markdown
# Profile record: Camille Martin

Updated: 2026-11-30 · Interview: complete · Resume language: English

## Status

**Round:** 9. All sections confirmed.

### Open

| Item | Why open |
|---|---|

None.

## Identity and contact

Status: confirmed

- **Name:** Camille Martin
- **Email:** camille.martin@example.com
- **Phone:** +33 6 12 34 56 78
- **Links:** github.com/camille-martin-dev · linkedin.com/in/camille-martin-dev

## Location and mobility

Status: confirmed

- **Current address:** 14 rue Paul Bert, 69003 Lyon, France
- **Relocation:** yes, Berlin, Munich, Amsterdam, Rotterdam; start within 3 months of offer
- **Work mode:** hybrid or on-site; remote only inside EU time zones
- **Travel:** up to 20%
- **Work authorization:** French citizen; EU right to work; no sponsorship needed
- **Availability:** 3-month notice period

## Targets

Status: confirmed

- **Roles:** Senior Backend Engineer, Staff Engineer (platform)
- **Seniority:** senior, 9 years
- **Industries:** logistics, fintech, B2B SaaS
- **Countries:** Germany, Netherlands
- **Resume language:** English; German version later

## Work experience

Status: confirmed

### Senior Backend Engineer · Kestrel Logistics · 2023-01 – present

- **Location:** Lyon, France · hybrid
- **Type:** full-time
- **Employer context:** freight routing SaaS, ~350 staff, Series C, customers in 11 EU countries
- **Scope:** tech lead of 5 engineers; owns routing and pricing services; on-call rotation of 8
- **Stack:** Go 1.22, gRPC, PostgreSQL 15 (logical replication, row-level security), Kafka, Redis, Kubernetes (GKE), Terraform, OpenTelemetry, Grafana
- **Achievements:**
  - Cut p95 route-quote latency 1.4 s → 310 ms; precomputed lane prices into Redis, async refresh via Kafka
  - Led monolith split into 6 Go services on GKE; deploys weekly → ~12/day, rollback < 5 min
  - Designed multi-tenant pricing engine (PostgreSQL row-level security); onboarded 40 enterprise customers in 2024
  - Mentored 3 juniors to mid-level; 2 promoted within 18 months
- **Source:** user-stated
- **Private:** wants larger scope; current company freezing promotions

### Backend Engineer · Lumen Pay · 2018-03 – 2021-05

- **Location:** Paris, France · on-site
- **Type:** full-time
- **Employer context:** payment processor for marketplaces, ~120 staff, acquired 2022
- **Scope:** payments team of 7
- **Stack:** Java 11, Spring Boot, TypeScript (Node.js admin tools), PostgreSQL, RabbitMQ, AWS (ECS, RDS, SQS), SEPA Direct Debit, 3-D Secure 2, PCI DSS
- **Achievements:**
  - Built SEPA Direct Debit integration; 18% of payment volume within first year
  - Rebuilt reconciliation batch as event-driven pipeline (SQS); daily close 6 h → 40 min
  - Cut chargeback disputes ~30% with 3-D Secure 2 rollout across 4 PSPs
- **Source:** from the CV, confirmed

### Software Engineer · Groupe Ardent · 2015-09 – 2018-02

- **Location:** Lyon, France · on-site
- **Type:** full-time
- **Employer context:** IT services firm, ~2,000 staff; client work for insurers
- **Official title:** Ingénieur d'études et développement
- **Stack:** Java 8, Spring, Oracle Database, Angular 1.x, Selenium, Jenkins
- **Achievements:**
  - Shipped claims-intake web app for regional insurer; 15k claims/month, replaced paper forms
  - Automated regression suite (Selenium, Jenkins); release testing 3 days → 4 h
- **Source:** from the CV, confirmed

## Education

Status: confirmed

### Diplôme d'ingénieur (MSc equivalent), Computer Science · INSA Lyon · 2010-09 – 2015-06

- **Location:** Lyon, France
- **Outcome:** awarded
- **Honors:** mention bien
- **Details:**
  - Thesis: distributed cache invalidation for read-heavy APIs
  - Exchange semester, TU Delft, 2014

## Certifications and licenses

Status: confirmed

| Name | Issuer | Obtained | Expires | ID or URL |
|---|---|---|---|---|
| Certified Kubernetes Application Developer (CKAD) | CNCF | 2025-04 | 2027-04 | LF-ab12cd34 |

## Languages

Status: confirmed

| Language | Level | Evidence |
|---|---|---|
| French | native | |
| English | C1 | TOEIC 945, 2022-03 |
| German | A2 | self-assessed; Goethe B1 course in progress |

## Skills

Status: confirmed

- **Languages:** Go (Kestrel); Java (Lumen Pay, Groupe Ardent); TypeScript (Lumen Pay); SQL (all roles)
- **Data:** PostgreSQL, Kafka, Redis (Kestrel); RabbitMQ (Lumen Pay); Oracle Database (Groupe Ardent)
- **Cloud and infrastructure:** Kubernetes (GKE), Terraform (Kestrel); AWS (ECS, RDS, SQS) (Lumen Pay)
- **Testing and delivery:** Selenium, Jenkins (Groupe Ardent)
- **Observability:** OpenTelemetry, Grafana (Kestrel)
- **Domain:** payments (SEPA, 3-D Secure 2, PCI DSS), freight pricing (Lumen Pay, Kestrel)
- **Methods:** event-driven architecture, service decomposition, on-call and incident review (Kestrel)

## Projects

Status: confirmed

### pgqueue-go · 2022-02 – present

- **Role:** author and maintainer
- **Stack:** Go, PostgreSQL (SKIP LOCKED)
- **Achievements:**
  - Open-source job queue on PostgreSQL; 1.1k GitHub stars, used in production by 3 known companies

## Awards, publications and talks

Status: confirmed

- Talk: "Pricing freight in real time with Kafka", Devoxx France 2025

## Volunteering

Status: empty

## Interests

Status: confirmed

- Long-distance cycling; Lyon–Geneva yearly
- Maintains pgqueue-go (see Projects)

## Timeline

Status: confirmed

| From | To | What | Kind |
|---|---|---|---|
| 2010-09 | 2015-06 | Diplôme d'ingénieur, INSA Lyon | education |
| 2015-09 | 2018-02 | Software Engineer, Groupe Ardent | role |
| 2018-03 | 2021-05 | Backend Engineer, Lumen Pay | role |
| 2021-06 | 2022-12 | Career break | gap |
| 2023-01 | present | Senior Backend Engineer, Kestrel Logistics | role |

### Gaps

| ID | From | To | Months | What happened | Preference |
|---|---|---|---|---|---|
| G1 | 2021-06 | 2022-12 | 19 | Full-time care for a parent; Private: parent's illness | PP3 |

## Presentation preferences

Status: confirmed

### PP1 Photo: DECIDED

- **Question:** Your target countries are Germany and the Netherlands, where a photo is optional. Should the resume carry a photo?
- **Recommendation:** No photo. Optional in both markets, and a photo exposes age, gender and ethnicity to bias with no proven gain.
- **Evidence:** AGG §1 lists the protected grounds (supported); German photo convention from career blogs only (unverified)
- **Decision:** no photo
- **Why:** prefers to be judged on experience
- **Applies to:** Identity and contact

### PP2 Education dates: DECIDED

- **Question:** Your degree ended in 2015 and you have 9 years of experience. Should the resume show the education years?
- **Recommendation:** Show them. At 9 years of experience the dates signal no age risk, and they help parsers.
- **Evidence:** Neumark, Burn & Button 2019, JPE: age bias grows near retirement age (supported); effect of hiding graduation years untested (unverified)
- **Decision:** show years
- **Applies to:** Education

### PP3 Career break: DECIDED

- **Question:** You were out of work from 2021-06 to 2022-12 to care for a parent. How should the resume show it?
- **Recommendation:** Leave the dates as they are, with no explanation line, and prepare a one-line answer for interviews. The break has ended, the current role is recent, and an explanation did not help in the one test of it.
- **Evidence:** Eriksson & Rooth 2014, AER: past gaps followed by work are not penalized (supported); Kristal et al. 2023, Nature Human Behaviour: an explained gap did no better than an unexplained one (supported); Weisshaar 2018, ASR: leaving work for care is penalized in the US (supported)
- **Decision:** dates only on the resume; reason given in interviews
- **Why:** does not want family health on the resume
- **Applies to:** Timeline G1, Work experience

### PP4 Address: DECIDED

- **Question:** Should the resume show your full street address, your city, or nothing?
- **Recommendation:** City and country only, plus the relocation line. A distant full address can cost callbacks, and nobody needs the street before an offer.
- **Evidence:** Phillips 2020, JHR: distant addresses got 14% fewer callbacks, US low-wage jobs (supported)
- **Decision:** "Lyon, France · relocating to Germany or the Netherlands"
- **Applies to:** Location and mobility

### PP5 Work authorization: DECIDED

- **Question:** Should the resume state that you need no visa sponsorship?
- **Recommendation:** Yes, one line. Knockout rules screen on work authorization, and an EU passport removes a doubt early.
- **Evidence:** Greenhouse docs: auto-reject runs on employer-set questions such as authorization (supported); effect of stating it untested (unverified)
- **Decision:** "EU citizen, no sponsorship needed" under contact details
- **Applies to:** Location and mobility

### PP6 Date of birth and marital status: DECIDED

- **Question:** Some German CVs list date of birth and marital status. Should yours?
- **Recommendation:** Leave both out. Neither is required, and age is a protected ground under the AGG.
- **Evidence:** AGG §1 (supported); Neumark, Burn & Button 2019 (supported)
- **Decision:** leave both out
- **Applies to:** Identity and contact

### PP7 Relocation: DECIDED

- **Question:** You live in Lyon and target Germany and the Netherlands. Should the resume say you are relocating?
- **Recommendation:** Yes, one line under the contact details. It answers the distance question before a recruiter asks it.
- **Evidence:** Phillips 2020, JHR: distant applicants got fewer callbacks (supported); effect of a relocation line untested (unverified)
- **Decision:** "Relocating to Germany or the Netherlands; available 3 months from offer"
- **Applies to:** Location and mobility

### PP8 Language levels: DECIDED

- **Question:** Should the resume give your languages as CEFR levels, as words such as "fluent", or as test scores?
- **Recommendation:** CEFR levels with the TOEIC score next to English; it is the scale European employers read.
- **Evidence:** Council of Europe CEFR and Europass self-assessment grid (supported)
- **Decision:** "French native · English C1 (TOEIC 945) · German A2"
- **Applies to:** Languages

### PP9 Grades: DECIDED

- **Question:** Your degree came with a "mention bien" in 2015. Should the resume show it?
- **Recommendation:** Leave it out. The degree is 11 years old, and grades weigh mostly in entry-level hiring.
- **Evidence:** Kessler, Low & Sullivan 2019, AER: grades weighed for college seniors, less than relevant experience (supported, narrow population)
- **Decision:** leave it out
- **Applies to:** Education

### PP10 Job titles: DECIDED

- **Question:** At Groupe Ardent your contract title was "Ingénieur d'études et développement". Should the resume show that, or "Software Engineer"?
- **Recommendation:** "Software Engineer" with the official title in parentheses, so background checks still match.
- **Evidence:** no study found (unverified); this is a lean
- **Decision:** "Software Engineer (Ingénieur d'études et développement)"
- **Applies to:** Work experience, Groupe Ardent

### PP11 Interests: DECIDED

- **Question:** Should the resume list long-distance cycling and your open-source work as interests?
- **Recommendation:** Only pgqueue-go, which shows a skill; it already sits under Projects.
- **Evidence:** Rivera 2012, ASR: leisure signals act as cultural matching in elite US firms (supported, narrow setting)
- **Decision:** keep cycling too; good conversation starter
- **Why:** both German interviewers so far asked about hobbies
- **Applies to:** Interests

### PP12 Length: DECIDED

- **Question:** With 9 years of experience, should the resume run to one page or two?
- **Recommendation:** Two pages at most; this is a lean, since no peer-reviewed study tests length.
- **Evidence:** ResumeGo simulation favored two pages, more for senior roles (vendor-reported)
- **Decision:** two pages at most
- **Applies to:** whole resume

## Private notes

Status: confirmed

- Salary floor: 95k EUR in Germany, 90k EUR in the Netherlands
- Avoid: crypto, gambling
````
