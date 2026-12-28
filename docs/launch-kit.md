# Launch kit

Use one channel per day. Adapt the opening to the community, disclose that you built the project, and follow each community’s self-promotion and security-disclosure rules.

## Show HN

**Title:** Show HN: SkillCanary – local release checks for AI agent skills

**Body:** I kept reviewing agent skills as if they were just Markdown. They can also contain scripts, hidden instructions, broken references, and a surprisingly large context cost. SkillCanary is a dependency-free CLI and browser workbench that scores those risks before install and returns file/line evidence plus a fix.

The demo has no upload and no API key. The CLI emits JSON, Markdown, and SARIF and can fail a pull request on a score floor or severity threshold. It is a static review layer, not a sandbox or proof of safety.

I would value adversarial examples that get a clean score when they should not, especially false negatives that remain deterministic to detect.

## Reddit / author community

**Title:** I built a local pre-release check for agent skills

Most skill reviews I see stop at “does it install?” I wanted a report that also asks whether the description routes correctly, how much context the entry file costs, whether references resolve, and whether unsafe instructions or secret-shaped strings are present.

The browser scan runs locally and the CLI can be dropped into CI. Here is a deliberately bad example and the report: [link]. The rules are public and explainable. If a real skill gets a false positive, a sanitized example is more useful than a generic feature request.

## LinkedIn

Agent skills are becoming software artifacts: they ship instructions, tools, references, and context cost.

Today I launched SkillCanary, a local-first release gate that reviews an agent skill before install. It returns a four-part score, exact locations, masked evidence, and a concrete fix. The browser demo uploads nothing. The CLI is dependency-free and emits SARIF for CI.

It is deliberately honest about the boundary: this guides review and does not prove safety. I am looking for five platform teams to pilot the Team workflow.

Demo: https://mtcs9918.github.io/skillcanary/
Source: https://github.com/mtcs9918/skillcanary

## X / Bluesky thread

1. Agent skills are executable review artifacts. I built SkillCanary to check them before install: local-first, explainable, no API key.
2. It scores activation clarity, context cost, safety signals, and release hygiene. Every finding includes file/line evidence and a fix.
3. Browser demo uploads nothing. CLI has zero dependencies and emits JSON, Markdown, and SARIF. Use it as a CI release gate.
4. Static checks guide review; they do not prove safety. Looking for adversarial skills that slip through and five teams to pilot the workflow.

## Product Hunt

**Tagline:** Release checks for AI agent skills.

**Description:** Scan SKILL.md, references, and scripts locally. Get an explainable score, exact findings, safe evidence, and fixes before an agent installs the skill. CLI and CI-ready SARIF included.

## Maintainer outreach

Subject: Local release report for `<skill or repository>`

Hi `<name>` — I built SkillCanary, a local static release check for agent skills. I ran it on `<public repository>` because `<specific reason tied to their work>`. The report is attached for your review and was not published.

One finding worth checking is `<rule ID>` at `<public path and line>`. It may be intentional; the report explains why the rule fires. If it is noise, I would value a sanitized example so the rule becomes more precise.

Demo: https://mtcs9918.github.io/skillcanary/
Source: https://github.com/mtcs9918/skillcanary

No reply needed if review tooling is outside your scope.

## Partner note

Hi `<name>` — SkillCanary turns a skill release into a short evidence report: activation, token cost, unsafe instructions/scripts, secret patterns, and broken references. We are offering a $99/month founding pilot for marketplace or platform teams: we configure one CI gate, tune rules to your policy, and review your first ten skills. Is release review for third-party skills on your roadmap this quarter?

## Release announcement

### SkillCanary v0.1.0

The first SkillCanary release includes the local browser workbench, zero-dependency CLI, four-dimension score, explainable prompt/script/secret/reference checks, baseline comparison, JSON/Markdown/SARIF reports, GitHub Action, and a founding Team pilot.

Try the risky demo at https://mtcs9918.github.io/skillcanary/. A static pass guides review; it is not a safety certification.
