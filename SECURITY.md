# Security

## Reporting a vulnerability in SkillCanary

Use GitHub's private vulnerability reporting for this repository. Do not include live credentials, customer skills, or private transcripts. A minimal sanitized reproducer is enough.

## Reporting a malicious skill

SkillCanary does not operate an install registry and cannot remove a third-party skill. Report the skill to its hosting marketplace or repository owner, and open a sanitized **Missed check** issue here if the static layer should detect a pattern.

## Scope

The analyzer and CLI are local-only. The browser workbench loads no third-party scripts, analytics, fonts, or network APIs. A static pass is not a safety certification.
