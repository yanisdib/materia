# Presentation evidence

## Contents

- [How to use this file](#how-to-use-this-file)
- [Verdicts and strength](#verdicts-and-strength)
- [Rules that are not preferences](#rules-that-are-not-preferences)
- [Preferences](#preferences): education dates, old roles, gaps, short tenures, unfinished degree, job titles, grades, expired certifications, confidential numbers, personal details, photo, address, relocation, work authorization, languages, freelance work, interests, length, wording
- [Myths to correct](#myths-to-correct)
- [Sources](#sources)

## How to use this file

Each preference lists when it applies, the choices, the default recommendation and the evidence behind it. Give the user the default, the verdict and the strength in the preference question, in the format the skill gives. Adjust the default to the user's target country and seniority. When a case falls outside an entry, say so and research it with generic terms.

The evidence was graded on four tiers. Tier 1 is statutes, official guidance and syntheses. Tier 2 is peer-reviewed research and official technical documentation. Tier 3 is working papers, institute reports and university career services. Tier 4 is named practitioners. Vendor surveys from resume or job-board companies are tier 3 at best and are labeled vendor-reported.

## Verdicts and strength

| Verdict | Meaning |
|---|---|
| confirmed | Two or more independent tier 1–2 sources agree |
| supported | One tier 1–2 source, or two or more tier 3 sources |
| practitioner | Named practitioners report it; no research tests it |
| vendor-reported | Survey or test by a company that sells resumes or hiring tools |
| contested | Credible sources disagree |
| unverified | Nothing of the needed tier was found |

Evidence strength in a question is one of four words: **strong** when the default rests on confirmed findings, **moderate** on supported ones, **weak** on practitioner or vendor-reported ones, **none** when nothing tests it. A default with strength none is a lean: say so. Most resume-format advice is weak or none. Say so; that is useful to the user.

## Rules that are not preferences

These follow from how hiring software and people work. Apply them without asking, and tell the user once why.

- **Month and year for every role.** The record always keeps them. The resume shows them by default too: parsers compute years of experience from each role's start and end dates, and Greenhouse's matching extracts them. Verdict: supported (Textkernel parser data model; Greenhouse Talent Matching FAQ). The one exception is the years-of-tenure option under Gaps, for applications read by people only.
- **Contact details as plain text in the body.** Parsers often miss headers, footers, text boxes and tables. Verdict: practitioner (parser vendors' advice). Single-column text is the safe default for the later resume. Columns: vendor-reported as a weakness (Textkernel measured its own parser right on column gaps 82% of the time after a fix, 60% before).
- **No hidden text and no invented skills.** Both put false facts on the resume, so they are out whatever the evidence. For the user's information: one preprint found hidden text in about 1% of ~197k resumes at one screening vendor, which now flags it (arXiv 2026; tier 3, one source, unverified as a general finding).
- **Both forms of a term the field uses in both forms**, once, in Skills. Recruiter search in ATS is literal keyword and Boolean matching. Verdict: supported for literal search (Lever docs); the effect of listing both forms is inferred.
- **Knockout facts recorded exactly**: work authorization, licenses, location, minimum qualifications. Automatic rejection in ATS runs on employer-set rules about these, not on resume style. Verdict: supported for Greenhouse (its docs); the wider claim rests on a vendor-reported survey of 25 recruiters.

## Preferences

### Education dates

- **When:** every education entry. Ask early.
- **Choices:** a. show years; b. hide years, keep degree and school; c. show only for recent degrees.
- **Default:** show years for degrees under 15 years old; hide them for older degrees when the user is over about 40 or targets roles where age bias is likely.
- **Evidence:** age discrimination in hiring is real, strongest against older women near retirement age (Neumark, Burn & Button 2019, JPE; supported). No study tests whether hiding graduation years helps (unverified). Parsers compute years of experience from work history, not from education dates, so hiding education years should not break that calculation (Textkernel data model; supported, inferred).
- **Strength:** weak. The bias is well shown; the fix is not tested.

### Old roles

- **When:** more than 15–20 years of experience.
- **Choices:** a. show every role; b. show the last 15 years in full and older roles as one "Earlier experience" line without dates; c. drop older roles.
- **Default:** b for senior candidates. The record keeps every role in full either way.
- **Evidence:** the "last 10–15 years" rule is practitioner advice with no study behind it (unverified). Age bias evidence as above (supported).
- **Strength:** weak.

### Gaps

- **When:** a gap of 3 months or more, including the time since the last role.
- **Choices:** a. dates only, no explanation on the resume, a prepared one-line answer for interviews; b. an explanation line, such as "Career break: family care"; c. fill it with what was done, such as study, freelance work or volunteering, as a real entry; d. years of tenure per role instead of dates, which hides the gap.
- **Default:** c when the user did real work or study during the gap; this is a lean, since no study tests it. Otherwise a. Offer d only for applications read by people, such as referrals or direct email, never for ATS portals, which compute experience from dates. A gap that ended and is followed by recent work matters less than a current one.
- **Evidence:**
  - Callbacks fall as current unemployment grows, mostly within the first 8 months (Kroft, Lange & Notowidigdo 2013, QJE; supported). Current spells of about 9 months or more are penalized, but past spells followed by work are not (Eriksson & Rooth 2014, AER; supported).
  - In a field experiment with 9,022 UK employers, a 2.5-year gap cut callbacks, and explaining it as full-time motherhood did no better than leaving it unexplained. Listing years of tenure instead of dates raised callbacks, about 8% above even the no-gap resume (Kristal, Nicks, Gloor & Hauser 2023, Nature Human Behaviour; supported, one study).
  - Parents who left work for caregiving got fewer callbacks than laid-off parents (Weisshaar 2018, ASR, US; supported).
- **Strength:** moderate. The penalty is well shown; that explaining does not help rests on one study. Tell the user plainly that naming caregiving can cost callbacks, and that the choice is theirs.
- **Note:** the reason is a fact the record keeps. It can be private while the gap shows.

### Short tenures

- **When:** a role under 12 months, or three or more roles under 2 years.
- **Choices:** a. show every role; b. group short contract roles under one umbrella entry; c. drop a very short role that adds nothing and leaves no gap.
- **Default:** a when the reason shows in the entry (contract, layoff, acquisition); b for contract series. Option c only for a role under 3 months whose removal leaves no gap.
- **Evidence:** applicants with fewer job changes got more callbacks, about 22% with one employer against 16% with four, and employers read frequent changes as poor work attitude (Cohn, Maréchal, Schneider & Weber, JEEA 2021; supported for the direction, rates from a Chicago Booth summary).
- **Strength:** moderate.

### Unfinished degree

- **When:** education left without the award.
- **Choices:** a. list it with the years and "coursework completed" or credits; b. list relevant coursework only; c. leave it out.
- **Default:** a when the studies are relevant to the target role. Never word it so it reads as awarded: that would put a false fact on the resume.
- **Evidence:** none found on callbacks (unverified).
- **Strength:** none.

### Job titles

- **When:** the official title misleads, such as an internal grade, a title in another language or an inflated or deflated one.
- **Choices:** a. official title; b. functional title with the official one in parentheses; c. functional title only.
- **Default:** b. Background checks confirm official titles, so the official one stays visible.
- **Evidence:** no study and no vetted practitioner source found (unverified). The default is a lean.
- **Strength:** none.

### Grades

- **When:** a GPA, grade or class rank is recorded for a degree.
- **Choices:** a. show it; b. leave it out.
- **Default:** a when it is high for its scale and the degree is under about 5 years old; b otherwise. Always give the scale, such as "3.7/4.0" or "16/20".
- **Evidence:** recruiters of US college seniors valued GPA, but a relevant internship weighed more than a GPA gap of 3.6 against 4.0 (Kessler, Low & Sullivan 2019, AER; supported, exact effects read only in a secondary summary, narrow population).
- **Strength:** weak outside entry-level hiring.

### Expired certifications

- **When:** a certification past its expiry month.
- **Choices:** a. show with "expired YYYY-MM"; b. leave out; c. show only if renewal is in progress.
- **Default:** b unless the target role values it and renewal is planned, then c.
- **Evidence:** none found (unverified).
- **Strength:** none.

### Confidential numbers

- **When:** a number is covered by a confidentiality agreement or is commercially sensitive.
- **Choices:** a. relative numbers, such as percentages or multiples; b. rounded ranges; c. omit the number and keep the scope.
- **Default:** a. The record keeps the exact figure marked `Private`.
- **Evidence:** result-focused bullets are practitioner advice, such as the "accomplished X as measured by Y by doing Z" formula from Laszlo Bock, former head of people operations at Google (practitioner). No experiment tests numbers against no numbers (unverified).
- **Strength:** weak.

### Personal details

- **When:** always, once the target country is known. Covers date of birth, age, marital status, nationality, gender.
- **Choices:** a. leave all out; b. include only what the target country expects; c. include all.
- **Default:** a for the US, Canada, the UK, Australia, Germany, France and the Netherlands. Switzerland: nationality and permit type are expected, and date of birth often is; default b. Gulf states and Japan: ask, and say the evidence is thin.
- **Evidence:**
  - US: the EEOC says questions on marital status and children may be evidence of intent to discriminate, and that age questions may deter older applicants (EEOC guidance; supported, one agency).
  - Age and marital status are protected grounds in Canada (Ontario Human Rights Code, OHRC guidance on application forms), the UK (Equality Act 2010, Acas, EHRC), Germany (AGG §1) and Australia (AHRC); supported.
  - France's anonymous CV is an option, not a requirement (Assemblée nationale written answer; supported).
  - Netherlands: university career services call date of birth optional, and Wageningen University asks applicants to leave out photo, date of birth and gender (WUR, TU Delft; supported).
  - Switzerland: cantonal career services tell applicants to state nationality and permit (berufsberatung.ch; supported, written for apprentices).
  - Japan: the labour ministry publishes a standard rirekisho form and asks employers to avoid items that invite discrimination (MHLW; supported for the form). Its exact fields, such as optional gender and a photo "if needed", are unverified.
  - Gulf states: only CV-builder sites say nationality and visa status are commonly listed (practitioner, commercial; weak).
- **Strength:** moderate for leaving them out in the countries listed under a; weak elsewhere.

### Photo

- **When:** target country known.
- **Choices:** a. no photo; b. professional photo.
- **Default:** a for the US, Canada, the UK, Australia and the Netherlands. Optional in Germany and France: default a, the user decides. Expected in Switzerland: default b. Japan and Gulf states: ask, and say the evidence is thin.
- **Evidence:** the EEOC says US employers should not ask for a photograph before an offer (EEOC guidance; supported, one agency). A photo exposes age, gender and ethnicity, which name-based audits show employers act on (Bertrand & Mullainathan 2004, AER; Kline, Rose & Walters 2022, QJE; confirmed for names). Wageningen University asks applicants not to send one (WUR; supported). No study measured photos on callbacks in these markets (unverified). Swiss career services expect a current color photo (supported). The Germany and France defaults rest on no country source: the photo convention there comes from career blogs only (unverified).
- **Strength:** moderate where photos are not the norm; weak elsewhere.

### Address

- **When:** always.
- **Choices:** a. full street address; b. city, region and country; c. city plus "relocating to <place>"; d. no location.
- **Default:** b, or c when the target is elsewhere; this is a lean. A city keeps the location signal recruiters filter on and gives away nothing before an offer. The record keeps the full address.
- **Evidence:** resumes with addresses far from the job got 14% fewer callbacks than nearby ones (Phillips 2020, Journal of Human Resources, US low-wage jobs; supported). Neighborhood affluence alone had no effect in the same study. The penalty is about distance, which a city shows as well as a street; no study compares the two (unverified).
- **Strength:** weak. One US study of low-wage jobs, and it does not test the choice itself.

### Relocation

- **When:** the target city differs from the current one, or remote work is sought.
- **Choices:** a. one line near the contact details, such as "Relocating to Berlin, available 2027-03"; b. mention only in the cover letter; c. say nothing.
- **Default:** a. It answers the distance question before the recruiter asks it.
- **Evidence:** distance penalty above (Phillips 2020; supported). No study tests a relocation line (unverified).
- **Strength:** weak.

### Work authorization

- **When:** the user targets a country where some applicants need a permit.
- **Choices:** a. state it in one line, such as "EU citizen, no sponsorship needed"; b. leave it for the application form.
- **Default:** a when the user needs no sponsorship. When they do, b, and answer the form honestly.
- **Evidence:** ATS auto-reject rules run on employer-set questions such as work authorization (Greenhouse docs; supported). No study tests stating it on the resume (unverified).
- **Strength:** weak.

### Languages

- **When:** always.
- **Choices:** a. CEFR levels (A1–C2) and "native"; b. words such as "fluent"; c. test scores.
- **Default:** a, with the test score next to the level when there is one. Mark self-assessed levels as such in the record.
- **Evidence:** the CEFR has six levels, and Europass asks users to self-assess with it (Council of Europe CEFR; Europass; supported). ACTFL and ILR map to CEFR only approximately (Goethe-Institut; practitioner).
- **Strength:** moderate for CEFR as the European default.

### Freelance work

- **When:** freelance or contract work.
- **Choices:** a. one entry per long engagement; b. one umbrella entry, "Freelance <field>", with clients as achievements; c. both, umbrella entry with sub-entries.
- **Default:** b for many short engagements, a for engagements over 6 months.
- **Evidence:** none found (unverified). The short-tenure finding above suggests grouping short engagements (Cohn et al.; supported for job changes, not tested for freelance).
- **Strength:** weak.

### Interests

- **When:** interests recorded.
- **Choices:** a. none on the resume; b. only those relevant to the role or that show a skill; c. all.
- **Default:** b.
- **Evidence:** elite US firms screen for shared leisure pursuits and cultural fit (Rivera 2012, ASR; supported, narrow setting). In a law-firm audit, upper-class signals helped men and not women (Rivera & Tilcsik 2016, ASR; supported). No evidence outside elite firms (unverified).
- **Strength:** weak.

### Length

- **When:** at the close, for the later resume.
- **Choices:** a. one page; b. two pages; c. whatever the content needs.
- **Default:** two pages at most, and one page when one page holds everything relevant. Academic CVs have no limit. This is a lean: the one-page rule for juniors is a common convention, and the only data point, vendor-reported, favored two pages at every level.
- **Evidence:** in a simulated test with 482 hiring professionals, two-page resumes were picked about 70% of the time: 1.4 times as often as one-page ones for entry-level roles, 2.9 times for managerial ones (ResumeGo; vendor-reported, no real hiring). No peer-reviewed study (unverified).
- **Strength:** weak.
- **Strength:** weak.

### Wording

- **When:** the user asks to make bullets sound more impressive, or brings generated text.
- **Choices:** a. plain, specific, number-led fragments, as the bullet style requires; b. more polished prose.
- **Default:** a.
- **Evidence:** AI writing assistance raised hires about 8% in a field experiment on an online labor market, with no drop in employer satisfaction (Wiles, Munyikwa & Horton, NBER 2023, Management Science 2025; supported). So help with clarity works. Surveys say a minority of hiring managers, about 1 in 5, would reject an obviously AI-generated resume, and most could not spot one (TopResume 2025; vendor-reported).
- **Strength:** moderate for clear writing; weak on any penalty for generated style.

## Myths to correct

Tell the user when they repeat one of these.

- **"75% of resumes are rejected by ATS before a human sees them."** No primary source exists. It traces back to a defunct vendor's sales pitch. ATS rejection runs on employer-set rules, such as authorization or license questions, not on formatting.
- **"A low match score means automatic rejection."** Greenhouse states its AI rating never advances or rejects a candidate on its own.
- **"Recruiters read a resume in 6 seconds."** It comes from a job-board company's eye-tracking studies (Ladders 2012 and 2018), vendor-reported, with no peer-reviewed replication.
- **"Two-page resumes win 2.3 times more often."** A vendor simulation, not real hiring outcomes.
- **"Any gap kills your chances."** The penalty attaches mostly to current, long spells. Gaps followed by work show little effect.
- **"Always explain a gap."** In the one field experiment that tested it, an explanation did no better than none.
- **"France bans photos on CVs."** It bans employer discrimination. The anonymous CV is optional.
- **"AI-written resumes are always penalized."** Contested. A field experiment found assisted applicants were hired more.

## Sources

- Bertrand, M. & Mullainathan, S. (2004). Are Emily and Greg more employable than Lakisha and Jamal? *AER* 94(4). https://www.nber.org/papers/w9873
- Cohn, A., Maréchal, M. A., Schneider, F. & Weber, R. (2021). Frequent job changes can signal poor work attitude and reduce employability. *JEEA* 19(1). https://www.repository.cam.ac.uk/handle/1810/301792
- Chicago Booth Review. Why frequent job-hopping can harm your employment prospects (summary of Cohn et al.). https://www.chicagobooth.edu/review/why-frequent-job-hopping-can-harm-your-employment-prospects
- Eriksson, S. & Rooth, D.-O. (2014). Do employers use unemployment as a sorting criterion when hiring? *AER* 104(3). https://doi.org/10.1257/aer.104.3.1014
- Kline, P., Rose, E. & Walters, C. (2022). Systemic discrimination among large U.S. employers. *QJE* 137(4). https://www.nber.org/papers/w29053
- Kessler, J. B., Low, C. & Sullivan, C. D. (2019). Incentivized resume rating. *AER* 109(11). https://doi.org/10.1257/aer.20181714
- Kristal, A. S., Nicks, L., Gloor, J. L. & Hauser, O. P. (2023). Reducing discrimination against job seekers with and without employment gaps. *Nature Human Behaviour* 7(2), online December 2022. https://doi.org/10.1038/s41562-022-01485-6
- Kroft, K., Lange, F. & Notowidigdo, M. (2013). Duration dependence and labor market conditions. *QJE* 128(3). https://www.nber.org/papers/w18387
- Neumark, D., Burn, I. & Button, P. (2019). Is it harder for older workers to find jobs? *JPE* 127(2). https://doi.org/10.1086/701029
- Phillips, D. C. (2020). Do low-wage employers discriminate against applicants with long commutes? *Journal of Human Resources* 55(3). https://econpapers.repec.org/RePEc:uwp:jhriss:v:55:y:2020:i:3:p:864-901
- Rivera, L. A. (2012). Hiring as cultural matching. *ASR* 77(6). https://doi.org/10.1177/0003122412463213
- Rivera, L. A. & Tilcsik, A. (2016). Class advantage, commitment penalty. *ASR* 81(6). https://gap.hks.harvard.edu/class-advantage-commitment-penalty-gendered-effect-social-class-signals-elite-labor-market
- Weisshaar, K. (2018). From opt out to blocked out. *ASR* 83(1). https://doi.org/10.1177/0003122417752355
- Wiles, E., Munyikwa, Z. & Horton, J. (2023). Algorithmic writing assistance on jobseekers' resumes increases hires. NBER w30886. https://www.nber.org/papers/w30886
- Greenhouse. Talent Matching data processing FAQ. https://support.greenhouse.io/hc/en-us/articles/41131616864283-Talent-Matching-Data-Processing-FAQ
- Lever. Searching the database. https://help.lever.co/hc/en-us/articles/20087317030685
- Textkernel. Candidate data model. https://developer.textkernel.com/Parser/master/data_model/candidate-data-model
- Textkernel. Improving extraction from column resumes. https://textkernel.com/learn-support/blog/improving-extraction-from-column-resumes
- Measuring real-world prompt injection attacks in LLM-based resume screening (2026). arXiv 2605.28999. https://arxiv.org/html/2605.28999v1
- Enhancv recruiter survey, via IT Brief UK (vendor-reported). https://itbrief.co.uk/story/study-reveals-ats-rarely-auto-rejects-cvs-debunks-75-myth
- TopResume (2025). AI in hiring survey (vendor-reported). https://topresume.com/career-advice/ai-in-hiring-survey
- ResumeGo (2018). One-page vs two-page resumes (vendor-reported). https://resumego.net/research/one-or-two-page-resumes
- The Ladders (2018). Eye-tracking study (vendor-reported). https://www.bu.edu/com/files/2018/10/TheLadders-EyeTracking-StudyC2.pdf
- US Equal Employment Opportunity Commission. Prohibited employment policies and practices. https://www.eeoc.gov/prohibited-employment-policiespractices
- US Equal Employment Opportunity Commission. Age discrimination fact sheet. https://www.eeoc.gov/laws/guidance/fact-sheet-age-discrimination
- Japan Ministry of Health, Labour and Welfare. Fair recruitment and the standard rirekisho form. https://kouseisaiyou.mhlw.go.jp/methods.html
- Wageningen University & Research. Selection procedure and use of personal data. https://www.wur.nl/en/jobs/selection-procedure-and-use-personal-data
- TU Delft Career Centre. CV. https://www.tudelft.nl/en/student/counselling/managing-your-career/career-toolkit/job-searching-strategies/cv
- Germany. Allgemeines Gleichbehandlungsgesetz §1. https://www.gesetze-im-internet.de/agg/__1.html
- Ontario Human Rights Commission. Designing application forms. https://www.ohrc.on.ca/en/iv-human-rights-issues-all-stages-employment/4-designing-application-forms
- Acas. Recruitment and discrimination law. https://www.acas.org.uk/recruitment/follow-discrimination-law
- Australian Human Rights Commission. Workplace discrimination. https://humanrights.gov.au/our-work/employers/other-areas-workplace-discrimination
- Assemblée nationale. Written question 17-15001QE on the anonymous CV. https://questions.assemblee-nationale.fr/q17/17-15001QE.htm
- berufsberatung.ch. Lebenslauf erstellen. https://www.berufsberatung.ch/de/lehre-und-schule/lehrstellenbewerbung/sich-um-eine-lehrstelle-bewerben/lebenslauf-erstellen
- Europass. Common European Framework of Reference for language skills. https://europass.europa.eu/en/common-european-framework-reference-language-skills
- Goethe-Institut. ACTFL and CEFR. https://www.goethe.de/ins/us/en/unt/for/ver.html
