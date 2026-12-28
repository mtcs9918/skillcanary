# SkillCanary go-to-market: path to $100,000

Status at launch: product `v0.1.0` is built and tested. Public distribution started through GitHub, GitHub Pages, and a tagged release. Earned revenue at this checkpoint is **$0**. The numbers below are a model to test, not a forecast or a promise.

## Revenue target

Primary offer: **SkillCanary Team, $99/month**, founding price for the first five teams, then a higher standard price after value and retention are measured.

- To reach a **$100,000 annual run rate** at $99/month, SkillCanary needs **85 active teams** ($99 × 85 × 12 = $100,980).
- To collect **$100,000 cumulative revenue** at $99/month, it needs **1,011 team-months**. The run-rate target is the more useful operating milestone.
- Net revenue matters. Hosting is static and near-zero cost. Refunds, payment fees, taxes, support time, and any future paid infrastructure reduce net revenue.

The tracker should report, separately:

1. Gross cash collected.
2. Refunds and processor fees.
3. Net revenue.
4. Active paying teams.
5. Monthly recurring revenue (MRR).

Do not label pilot interest, stars, downloads, or browser scans as revenue.

## Customer and expensive problem

**Primary ICP:** a platform or developer-experience team with 5–50 engineers that maintains an internal skill library or lets engineers install third-party Codex, Claude, Copilot, or Gemini skills.

The expensive event is a trusted skill update that introduces a hidden instruction, unsafe script, leaked secret, broken reference, or context regression after installation. The buyer already pays for engineering review time and faces a credible release-risk story.

**Secondary ICP:** marketplace maintainers and agencies publishing skills for clients. They need a repeatable pre-submission report and evidence they can attach to delivery.

**Job to be done:** “Before this skill reaches our agents or a customer, give me a fast report showing what changed, why it matters, and what must be fixed.”

## Wedge and positioning

SkillCanary does not claim to be the first or most complete AI-security product. The current wedge is:

- local browser and CLI analysis with no source upload and no API key;
- a score and policy that can fail a pull request;
- concrete locations and fixes instead of a vague risk label;
- baseline comparison for updates;
- JSON, Markdown, and SARIF outputs in a dependency-free package.

Short positioning: **“A release gate for agent skills: clear evidence before install.”**

## Paid pilot

Offer for the first five teams:

- $99/month founding price.
- A setup call and migration of one repository into CI.
- Review of the first ten skills or one skill release.
- One private rule-pack tuning session based on the team’s actual risk policy.
- Direct roadmap access during the pilot.

The promise is review support and configuration, not a safety certification. Payment is arranged only after a fit call. The public request form is a GitHub issue template; do not post private code, credentials, customer names, or security incidents there.

Cancellation: monthly, stop at the next billing boundary. Refund any unused prepaid month if the pilot does not deliver the agreed setup.

## Funnel hypothesis

These are starting assumptions to replace with measured conversion rates after four weeks.

| Stage | Assumption | Monthly implication |
|---|---:|---:|
| Qualified site visits | 12,000 | Technical launch posts, GitHub discovery, newsletters, and partner links |
| Pilot or email intent | 1.5% of visits | 180 |
| Fit-qualified teams | 20% of intent | 36 |
| Paid pilots | 25% of qualified | 9 |
| Retention at month three | 70% | 6.3 retained teams per cohort |

At nine new teams per month and 70% three-month retention, reaching 85 active teams within a year is possible only if traffic and conversion hold. That is not established. Track cohort retention and traffic source from the first visitor.

Cheaper leading indicators before paid conversion:

- report export or copy-fix-plan action in the browser;
- GitHub Action adoption or unique clones;
- a team sharing a sanitized report in a pull request or issue;
- a marketplace or skill author linking the report;
- a pilot request with team size and a concrete release gate.

## Acquisition channels, ranked by fit

1. **Open-source distribution.** Public GitHub repository, topics, Pages demo, tagged release, composite Action, and issue templates. Primary durable acquisition surface.
2. **Show HN.** Lead with the local-only release-gate wedge and an honest limitation. Share the source and browser demo. Do not ask for upvotes.
3. **Author communities.** Share a useful scan of a popular open skill only after confirming redistribution and removing any sensitive evidence. Offer the method, not a generic “please try my app.”
4. **Direct outreach to skill-library maintainers.** Personalized note: mention one public skill, run the local scan without publishing it, and offer a private reviewer walkthrough. Never send unsolicited private security allegations; report responsibly through each project’s policy.
5. **Newsletter and podcast sponsorship only after conversion data.** Avoid paid ads until a pilot cohort proves retained MRR.
6. **Partner integration.** Marketplaces and consultancies can offer a verified release report. Start with manual reports before building a partner API.

## Weekly operating cadence

- Monday: review funnel, retention, support, and false-positive reports.
- Tuesday–Thursday: one public artifact and five personalized outreach conversations per day. A public artifact is a useful teardown, rule write-up, benchmark, or integration—not a repetitive advertisement.
- Friday: ship the highest-impact rule or workflow from user evidence; update this model with actual numbers.

Stop or change a channel when it produces 500 qualified visits with no pilot intent, or 20 intent conversations with no fit-qualified teams. Do not buy more traffic to a message that is not converting.

## First 30 days

1. Publish repository, demo, release, and issue templates.
2. Show HN and share in two author communities where self-promotion is allowed.
3. Personally invite 25 platform teams and 25 skill authors.
4. Interview every pilot requester. Record the event they fear, current review process, and required output.
5. Deliver paid setup manually. Keep product scope tied to repeated requests.
6. Publish a sanitized case study only with permission.
7. Raise the Team price for new customers once five teams pay or once retention is demonstrated.

## Risks and stop conditions

- **Crowded category:** NVIDIA, Snyk, Cisco, Microsoft, and small open-source projects cover adjacent security and evaluation work. SkillCanary must stay narrow on release gating and integration speed.
- **False positives:** A noisy gate loses trust quickly. Track rule-level dismissals and fix or downgrade rules with poor precision.
- **Commoditization:** A free scanner alone does not create $100k. Paid setup, policy tuning, support, and team workflow must carry the price.
- **Trust:** Never overclaim “safe.” Preserve the honest boundary in every sales artifact.
- **Distribution access:** Revenue requires a real payment path and continued outreach. A published page alone is not promotion or sales.

## Weekly scorecard

```text
Week:
Qualified visits:
Pilot intents:
Fit-qualified teams:
Pilot calls:
Paid teams:
Churned teams:
MRR:
Net cash collected this week:
Cumulative net revenue:
Best source:
Top false positive:
One product change shipped:
Next distribution experiment:
```
