---
name: release-notes
description: Turn a merged change range into accurate, user-facing release notes. Use when the user asks for release notes, a changelog entry, or a summary of what shipped between two refs.
license: MIT
metadata:
  version: 1.2.0
---

# Release notes

Create concise release notes that a user can understand without reading the diff.

## Workflow

1. Confirm the requested version and compare range. If either is missing, infer the latest tag and state the assumption.
2. Read the changes by user outcome. Group related commits; omit internal churn.
3. Classify entries as **Added**, **Changed**, **Fixed**, or **Security**. Omit empty sections.
4. Preserve names, versions, dates, and breaking-change details. Never invent an outcome that the diff does not support.
5. Link each entry to its pull request or commit when that reference exists.

## Boundaries

- Report migration steps in their own section when a change requires user action.
- Keep security details limited to what the repository already discloses publicly.
- Do not edit code or publish the notes unless the user explicitly asks.

Use the [entry template](references/template.md) when the project does not already define one.
