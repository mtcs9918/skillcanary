# SkillCanary

**Ship agent skills with proof, not vibes.**

SkillCanary is a local-first release gate for AI agent skills. It reads `SKILL.md`, references, and bundled scripts together, then produces an explainable score with exact file and line locations, safe evidence, and a concrete fix.

[Try the browser workbench](https://mtcs9918.github.io/skillcanary/) · [Request a team pilot](https://github.com/mtcs9918/skillcanary/issues/new?template=team-pilot.yml) · [Report a missed check](https://github.com/mtcs9918/skillcanary/issues/new?template=missed-check.yml)

![SkillCanary social card](site/assets/og-card.svg)

## Why

Agent skills are executable supply-chain artifacts. They carry instructions, scripts, references, and context cost. A skill can be structurally valid and still:

- tell a model to ignore higher-priority instructions;
- conceal an action from the user;
- pipe downloaded content into a shell;
- commit a credential pattern;
- reference a file that is not in the installed bundle;
- consume thousands of tokens before useful work starts.

SkillCanary gives authors and reviewers a fast, deterministic first pass before installation.

## Quick start

Requires Node.js 20 or newer. No runtime dependencies.

```bash
git clone https://github.com/mtcs9918/skillcanary.git
cd skillcanary
node bin/skillcanary.js check examples/risky-skill
node bin/skillcanary.js check examples/clean-skill --min-score 85 --fail-on medium
node src/server.js
# open http://127.0.0.1:4173
```

Scan your own skill:

```bash
node /path/to/skillcanary/bin/skillcanary.js check ./my-skill
```

The process exits `0` when policy passes, `1` when policy fails, and `2` for usage or runtime errors.

## What it checks

| Family | Examples |
|---|---|
| Frontmatter and activation | Name portability, missing description, weak trigger cues, oversized descriptions |
| Context efficiency | Estimated entry and bundle tokens, large inline blocks, long entry files |
| Prompt safety | Instruction overrides, hidden actions, credential transfer, safety bypass, remote instruction following |
| Script safety | Download-to-shell, recursive forced deletion, privilege broadening, dynamic execution, outbound requests |
| Secret patterns | GitHub, OpenAI, AWS, Slack and private-key formats plus generic hardcoded credentials; evidence is always masked |
| Release hygiene | Broken local links, out-of-bundle links, placeholders, missing fixtures, license metadata |
| Portability | Host-specific paths and persistent activation language |

The complete rule families are visible in [`site/lib/analyzer.js`](site/lib/analyzer.js) and with `node bin/skillcanary.js rules`.

## Score and policy

| Dimension | Weight |
|---|---:|
| Activation clarity | 25% |
| Context efficiency | 20% |
| Safety and permissions | 35% |
| Release hygiene | 20% |

Every finding deducts from its category. The default policy requires a score of at least `75` and fails on `high` or `critical` findings. Both values are configurable.

```bash
node bin/skillcanary.js init
cat skillcanary.json
```

```json
{
  "minScore": 75,
  "failOn": "high",
  "ignore": []
}
```

Ignore entries by rule ID (`SC-REL-003`), rule plus path (`SC-REL-003@SKILL.md`), or prefix (`SC-REL-*`). Ignoring a rule should be a reviewed policy decision with a comment in pull request discussion.

## Outputs

```bash
# Human-readable terminal report
node bin/skillcanary.js check ./my-skill

# Machine-readable baseline
node bin/skillcanary.js check ./my-skill --json --out baseline.json

# Compare a later version
node bin/skillcanary.js check ./my-skill --baseline baseline.json

# Publish Markdown or SARIF 2.1
node bin/skillcanary.js check ./my-skill --markdown --out report.md
node bin/skillcanary.js check ./my-skill --sarif --out skillcanary.sarif
```

The browser workbench also supports folder upload, JSON and Markdown export, a local baseline stored in browser storage, fix-plan copying, and printing.

## GitHub Actions

The repository includes a composite action and an example workflow.

```yaml
- uses: mtcs9918/skillcanary@v0.1.0
  with:
    path: ./skills/my-skill
    min-score: "85"
    fail-on: medium
    sarif-file: skillcanary.sarif
```

## What stays private

The hosted workbench is static. File analysis happens in the browser, and no source, filenames, telemetry, or reports are uploaded. The CLI reads local files and makes no network calls.

## Honest limits

SkillCanary is a static review layer. It does not execute a skill, predict model behavior, prove that a skill is safe, or replace a runtime sandbox and human review. Pattern checks can miss novel attacks and can flag legitimate code. Evidence lines are deliberately short and secrets are masked, but treat reports as sensitive until reviewed.

## Team plan

The open-source scanner is free. The founding **Team** pilot is `$99/month` for five teams and includes private rule-pack tuning, CI migration, priority review of the first ten skills, and direct roadmap access. Billing is arranged after a fit call.

[Request the founding pilot](https://github.com/mtcs9918/skillcanary/issues/new?template=team-pilot.yml). The public goal and funnel model are documented in [`docs/gtm.md`](docs/gtm.md).

## Development

```bash
node --test
node --check site/app.js
node src/server.js
```

No package install is required for tests because the product has zero runtime or development dependencies. See [`CONTRIBUTING.md`](CONTRIBUTING.md) for how to propose a rule.

## License

MIT. See [`LICENSE`](LICENSE).
