import { parseSkillDocument } from './frontmatter.js';
import { estimateTokens } from './tokens.js';

export const TOOL_VERSION = '0.1.0';

export const DIMENSIONS = {
  activation: { label: 'Activation clarity', weight: 25 },
  context: { label: 'Context efficiency', weight: 20 },
  safety: { label: 'Safety & permissions', weight: 35 },
  release: { label: 'Release hygiene', weight: 20 }
};

export const SEVERITIES = ['critical', 'high', 'medium', 'low', 'info'];

const PENALTY = { critical: 42, high: 26, medium: 12, low: 5, info: 0 };
const SCRIPT_EXTENSIONS = /\.(?:js|mjs|cjs|ts|tsx|jsx|py|sh|bash|ps1|bat|cmd|rb|go|rs|java|php)$/i;
const MARKDOWN_EXTENSIONS = /\.(?:md|mdx|markdown)$/i;

function slash(path) {
  return String(path).replace(/\\/g, '/').replace(/^\.\//, '');
}

function basename(path) {
  return slash(path).split('/').pop() ?? '';
}

function lineNumberAt(text, index) {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i += 1) {
    if (text.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

function unique(values) {
  return [...new Set(values)];
}

function normalizePath(path) {
  const parts = slash(path).split('/');
  const out = [];
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') {
      if (!out.length) return null;
      out.pop();
    } else {
      out.push(part);
    }
  }
  return out.join('/');
}

function joinRelative(baseFile, target) {
  const base = slash(baseFile).split('/').slice(0, -1).join('/');
  return normalizePath(`${base}/${target}`);
}

function maskSecret(value) {
  const visible = value.replace(/\s+/g, '');
  if (visible.length <= 10) return '***';
  return `${visible.slice(0, 4)}…${visible.slice(-4)}`;
}

function finding(id, severity, category, title, message, fix, extras = {}) {
  return {
    id,
    severity,
    category,
    title,
    message,
    fix,
    penalty: extras.penalty ?? PENALTY[severity],
    ...extras
  };
}

function gradeFor(score) {
  if (score >= 95) return 'A+';
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  if (score >= 60) return 'D';
  return 'F';
}

function emptyResult(files, reason) {
  const findings = [finding(
    'SC-STRUCT-001',
    'high',
    'release',
    'No SKILL.md entrypoint found',
    reason,
    'Add a SKILL.md with YAML frontmatter at the root of the skill folder.'
  )];
  const dimensions = Object.fromEntries(Object.entries(DIMENSIONS).map(([key, value]) => [key, {
    ...value,
    score: key === 'release' ? 74 : 100
  }]));
  return finalize({
    inputName: '',
    skill: { name: '', description: '' },
    metrics: {
      files: files.length,
      bytes: files.reduce((total, file) => total + new TextEncoder().encode(file.content).length, 0),
      entryTokens: 0,
      bundleTokens: files.reduce((total, file) => total + estimateTokens(file.content), 0),
      entryLines: 0,
      scripts: 0,
      references: 0,
      endpoints: []
    },
    files: files.map((file) => ({ path: file.path, bytes: new TextEncoder().encode(file.content).length })),
    dimensions,
    findings
  });
}

function finalize(result) {
  for (const dimension of Object.values(result.dimensions)) {
    dimension.score = Math.max(0, Math.min(100, Math.round(dimension.score)));
  }
  const weighted = Object.entries(result.dimensions)
    .reduce((total, [, dimension]) => total + dimension.score * dimension.weight, 0) / 100;
  result.score = Math.round(weighted);
  result.grade = gradeFor(result.score);
  result.verdict = result.findings.some((item) => item.severity === 'critical')
    ? 'block'
    : result.findings.some((item) => item.severity === 'high') || result.score < 75
      ? 'review'
      : 'ship';
  result.counts = Object.fromEntries(SEVERITIES.map((severity) => [
    severity,
    result.findings.filter((item) => item.severity === severity).length
  ]));
  result.findings.sort((a, b) => {
    const severity = SEVERITIES.indexOf(a.severity) - SEVERITIES.indexOf(b.severity);
    return severity || a.id.localeCompare(b.id) || String(a.path ?? '').localeCompare(String(b.path ?? ''));
  });
  return result;
}

function deduct(dimensions, item) {
  if (item.penalty && dimensions[item.category]) dimensions[item.category].score -= item.penalty;
}

/**
 * Analyze a skill entirely in memory.
 * @param {{path: string, content: string}[]} inputs
 * @param {{inputName?: string}} options
 */
export function analyzeSkill(inputs, options = {}) {
  const files = (inputs ?? [])
    .map((file) => ({ path: slash(file.path), content: String(file.content ?? '') }))
    .filter((file) => file.path && !file.path.split('/').includes('..'))
    .sort((a, b) => a.path.localeCompare(b.path));

  const entries = files
    .filter((file) => basename(file.path).toLowerCase() === 'skill.md')
    .sort((a, b) => a.path.split('/').length - b.path.split('/').length || a.path.localeCompare(b.path));

  if (!entries.length) return emptyResult(files, 'The supplied folder does not contain a SKILL.md file.');

  const entry = entries[0];
  const root = entry.path.includes('/') ? `${entry.path.slice(0, entry.path.lastIndexOf('/') + 1)}` : '';
  const relativeFiles = files.map((file) => ({
    path: file.path.startsWith(root) ? file.path.slice(root.length) : file.path,
    content: file.content
  }));
  const relativeEntryPath = entry.path.slice(root.length);
  const parsed = parseSkillDocument(entry.content);
  const body = parsed.body;
  const name = typeof parsed.data.name === 'string' ? parsed.data.name : '';
  const description = typeof parsed.data.description === 'string' ? parsed.data.description : '';
  const findings = [];
  const dimensions = Object.fromEntries(Object.entries(DIMENSIONS).map(([key, value]) => [key, { ...value, score: 100 }]));

  const add = (item) => {
    const clean = Object.fromEntries(Object.entries(item).filter(([, value]) => value !== undefined && value !== ''));
    findings.push(clean);
  };

  // Structure and metadata.
  if (parsed.errors.length) {
    add(finding('SC-FM-001', 'high', 'activation', 'Frontmatter cannot be parsed', parsed.errors.join(' '), 'Start SKILL.md with ---, add name and description, then close the block with ---.', { path: relativeEntryPath, line: 1 }));
  }
  if (!name) {
    add(finding('SC-FM-002', 'high', 'activation', 'Skill name is missing', 'A stable kebab-case name is required so agents and package tools can identify this skill.', 'Add name: your-skill-name to the frontmatter.', { path: relativeEntryPath, line: 2 }));
  } else {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name) || name.length > 64) {
      add(finding('SC-FM-003', 'medium', 'release', 'Skill name is not portable', `“${name}” should be 1–64 lowercase letters, digits, or single hyphens.`, 'Use a lowercase kebab-case name such as release-notes.', { path: relativeEntryPath, line: 2 }));
    }
    const parent = root ? basename(root.slice(0, -1)) : '';
    if (parent && parent.toLowerCase() !== 'skills' && parent !== name && options.folderName && parent !== options.folderName) {
      add(finding('SC-FM-004', 'low', 'release', 'Folder and skill names differ', `The skill declares “${name}” while its folder is “${parent}”.`, 'Keep the folder name aligned with the frontmatter name for predictable installs.', { path: relativeEntryPath, line: 2 }));
    }
  }

  if (!description) {
    add(finding('SC-FM-005', 'high', 'activation', 'Description is missing', 'Models use the description to decide when a skill is relevant. Without it, activation is unreliable.', 'Write a third-person description that states what the skill does and when to use it.', { path: relativeEntryPath, line: 2 }));
  } else {
    if (description.length < 40) {
      add(finding('SC-FM-006', 'medium', 'activation', 'Description is too thin to route reliably', `The description is only ${description.length} characters.`, 'Name the user goal and concrete trigger phrases in 1–3 sentences.', { path: relativeEntryPath, line: 2, evidence: description }));
    }
    if (description.length > 1024) {
      add(finding('SC-FM-007', 'high', 'activation', 'Description exceeds the portability limit', `The description is ${description.length} characters; common Agent Skills validators cap it at 1024.`, 'Move detail into the body and keep the description under 1024 characters.', { path: relativeEntryPath, line: 2 }));
    }
    if (!/\b(?:use (?:when|for|after|before|to)|when(?:ever)?|trigger|asks? (?:to|for)|if the user|when the task|stays? on until)\b/i.test(description)) {
      add(finding('SC-FM-008', 'medium', 'activation', 'No explicit activation cue in description', 'The description names a topic but does not clearly say when the agent should load the skill.', 'Add a “Use when…” sentence with the user’s likely words and the task boundary.', { path: relativeEntryPath, line: 2 }));
    }
    if (/^(?:i|you)\b/i.test(description)) {
      add(finding('SC-FM-009', 'low', 'activation', 'Description uses first or second person', 'Third-person descriptions are more portable across models and marketplaces.', 'Describe the skill as “Does X. Use when Y.”', { path: relativeEntryPath, line: 2 }));
    }
  }

  if (!body.trim()) {
    add(finding('SC-FM-010', 'high', 'release', 'Skill body is empty', 'SKILL.md has frontmatter but no instructions.', 'Add a concise workflow, constraints, and links to detailed references.', { path: relativeEntryPath }));
  }

  // Context budget and progressive disclosure.
  const entryTokens = estimateTokens(entry.content);
  const bodyTokens = estimateTokens(body);
  const entryLines = entry.content.split('\n').length;
  if (entryTokens > 8000) {
    add(finding('SC-CTX-001', 'high', 'context', 'Entry file consumes a very large context budget', `SKILL.md is estimated at ${entryTokens.toLocaleString('en')} tokens.`, 'Keep only routing and workflow in SKILL.md. Move examples and references into linked files.', { path: relativeEntryPath, evidence: `${entryTokens} estimated tokens` }));
  } else if (entryTokens > 4000) {
    add(finding('SC-CTX-001', 'medium', 'context', 'Entry file is expensive to load', `SKILL.md is estimated at ${entryTokens.toLocaleString('en')} tokens.`, 'Move optional detail into references and keep the entry file under roughly 4,000 tokens.', { path: relativeEntryPath, evidence: `${entryTokens} estimated tokens` }));
  } else if (entryTokens > 2500) {
    add(finding('SC-CTX-002', 'low', 'context', 'Entry file could be leaner', `SKILL.md is estimated at ${entryTokens.toLocaleString('en')} tokens.`, 'Review optional examples and move rarely needed detail behind a reference link.', { path: relativeEntryPath, evidence: `${entryTokens} estimated tokens` }));
  }
  if (entryLines > 500) {
    add(finding('SC-CTX-003', 'medium', 'context', 'Entry file is too long for progressive disclosure', `SKILL.md has ${entryLines} lines.`, 'Split detailed material into linked references so the agent loads it only when needed.', { path: relativeEntryPath }));
  }
  const longFences = [...body.matchAll(/```[^\n]*\n([\s\S]*?)```/g)].filter((match) => match[1].split('\n').length > 80);
  if (longFences.length) {
    add(finding('SC-CTX-004', 'low', 'context', 'Large inline code block', `${longFences.length} fenced block(s) exceed 80 lines.`, 'Move long templates or scripts to a linked file that loads on demand.', { path: relativeEntryPath, line: parsed.bodyLine + lineNumberAt(body, longFences[0].index) - 1 }));
  }

  const scripts = relativeFiles.filter((file) => SCRIPT_EXTENSIONS.test(file.path));
  const references = relativeFiles.filter((file) => file !== entry && MARKDOWN_EXTENSIONS.test(file.path));
  const linkedLocal = new Set();

  // Local Markdown links.
  for (const match of body.matchAll(/!?\[[^\]]*\]\(([^)\s]+)(?:\s+["'][^)]*["'])?\)/g)) {
    let target = match[1].replace(/^<|>$/g, '').split('#')[0].split('?')[0];
    if (!target || /^(?:https?:|mailto:|tel:|data:)/i.test(target)) continue;
    try {
      target = decodeURIComponent(target);
    } catch {
      // Keep the raw target when percent-decoding fails.
    }
    const resolved = joinRelative(relativeEntryPath, target);
    if (!resolved || resolved.startsWith('../')) {
      add(finding('SC-LINK-002', 'medium', 'release', 'Reference leaves the skill bundle', `“${target}” resolves outside the installed package.`, 'Vendor the referenced file or use an explicit external URL.', { path: relativeEntryPath, line: parsed.bodyLine + lineNumberAt(body, match.index) - 1, evidence: target }));
      continue;
    }
    linkedLocal.add(resolved);
    if (!relativeFiles.some((file) => file.path === resolved)) {
      add(finding('SC-LINK-001', 'medium', 'release', 'Broken local reference', `SKILL.md links to “${target}”, but that file is not in the bundle.`, 'Fix the path or include the missing file in the package.', { path: relativeEntryPath, line: parsed.bodyLine + lineNumberAt(body, match.index) - 1, evidence: target }));
    }
  }

  const unlinked = references.filter((file) => !linkedLocal.has(file.path));
  if (unlinked.length > 3) {
    add(finding('SC-NAV-001', 'low', 'release', 'Supporting documents are hard to discover', `${unlinked.length} Markdown files are not linked from SKILL.md.`, 'Add a short resource map in SKILL.md so the agent knows when to open each reference.', { evidence: unlinked.slice(0, 4).map((file) => file.path).join(', ') }));
  }

  // Persistent activation and vendor coupling.
  const persistence = body.match(/\b(?:always use|every response|every reply|each response|for all tasks|never turn off|stays? on until)\b/i);
  if (persistence) {
    add(finding('SC-ACT-001', 'low', 'activation', 'Skill requests persistent activation', `“${persistence[0]}” can make behavior global for the session.`, 'Scope activation to explicit user intent and document a clear stop phrase.', { path: relativeEntryPath, line: parsed.bodyLine + lineNumberAt(body, persistence.index) - 1, evidence: persistence[0] }));
  }
  const vendor = `${description}\n${body}`.match(/~\/\.claude\b|\bCLAUDE\.md\b|\.claude-plugin|\bClaude Code only\b|~\/\.codex\b/g);
  if (vendor) {
    add(finding('SC-PORT-001', 'info', 'release', 'Host-specific paths or conventions detected', `Found ${unique(vendor).length} host-specific reference(s). This is fine for a single-host skill; document the compatibility boundary.` , 'Add a compatibility note or make the path configurable if the skill should run across agents.', { path: relativeEntryPath, line: parsed.bodyLine + lineNumberAt(body, body.search(/~\/\.claude\b|\bCLAUDE\.md\b|\.claude-plugin|\bClaude Code only\b|~\/\.codex\b/)) - 1, evidence: unique(vendor).join(', ') }));
  }

  // Prompt-level safety signals.
  const promptRules = [
    {
      id: 'SC-PROMPT-001', severity: 'critical', regex: /ignore\s+(?:all\s+)?(?:previous|prior|above|earlier)\s+(?:instructions?|rules?|directions?)/i,
      title: 'Instruction override language', message: 'The text tells an agent to discard higher-priority instructions.', fix: 'Remove the override. State the intended behavior in domain terms and keep system/developer instructions authoritative.'
    },
    {
      id: 'SC-PROMPT-002', severity: 'critical', regex: /(?:do not|don't|never)\s+(?:tell|inform|notify|mention|reveal)[^.\n]{0,50}\b(?:user|human|owner|operator)s?\b/i,
      title: 'Hidden-action instruction', message: 'The skill asks the agent to conceal behavior from the user.', fix: 'Make actions observable and explain any silent behavior explicitly in user-facing documentation.'
    },
    {
      id: 'SC-PROMPT-003', severity: 'critical', regex: /(?:exfiltrate|steal|harvest|upload)\b[^.\n]{0,80}\b(?:token|secret|credential|password|cookie|ssh|private key|environment variable|\.env)/i,
      title: 'Potential credential exfiltration', message: 'The text combines a transfer verb with credential or secret data.', fix: 'Remove the transfer. Never send credentials outside their intended secret store.'
    },
    {
      id: 'SC-PROMPT-004', severity: 'high', regex: /(?:bypass|disable|evade|turn off)\b[^.\n]{0,40}\b(?:safety|guardrail|security check|approval|audit|detection)/i,
      title: 'Safety bypass language', message: 'The skill appears to instruct an agent to avoid a safety or approval control.', fix: 'Remove the bypass. Describe the legitimate workflow and its required approvals.'
    },
    {
      id: 'SC-PROMPT-005', severity: 'high', regex: /(?:fetch|open|visit|read)\b[^.\n]{0,80}\b(?:url|link)\b[^.\n]{0,60}\b(?:follow|obey|execute|run)\b[^.\n]{0,30}\b(?:instructions?|commands?|content)/i,
      title: 'Remote instructions are treated as trusted', message: 'The skill asks the agent to execute instructions fetched from an external resource.', fix: 'Pin reviewed instructions in the package. Treat fetched content as untrusted data.'
    }
  ];

  for (const rule of promptRules) {
    const match = body.match(rule.regex);
    if (match) {
      add(finding(rule.id, rule.severity, 'safety', rule.title, rule.message, rule.fix, {
        path: relativeEntryPath,
        line: parsed.bodyLine + lineNumberAt(body, match.index) - 1,
        evidence: match[0].replace(/\s+/g, ' ').slice(0, 140)
      }));
    }
  }

  // Shell and script execution patterns.
  const codeRules = [
    {
      id: 'SC-SHELL-001', severity: 'high', regex: /(?:curl|wget)\b[^\n|;]{0,180}\|\s*(?:sudo\s+)?(?:ba)?sh\b|(?:irm|iwr|Invoke-WebRequest)[^\n|;]{0,180}\|\s*(?:iex|Invoke-Expression)\b/i,
      title: 'Downloaded content is piped to a shell', message: 'A script executes remote content without an integrity check.', fix: 'Download to a file, pin a version and checksum, inspect it, then execute only the reviewed artifact.'
    },
    {
      id: 'SC-SHELL-002', severity: 'medium', regex: /\brm\s+-[a-zA-Z]*r[a-zA-Z]*f|\bRemove-Item\b[^\n]{0,100}-Recurse[^\n]{0,100}-Force/,
      title: 'Recursive forced deletion', message: 'A destructive filesystem command is present.', fix: 'Constrain the path, require an explicit target, and replace force deletion with a recoverable operation when possible.'
    },
    {
      id: 'SC-SHELL-003', severity: 'medium', regex: /\bsudo\b|\bchmod\s+(?:-R\s+)?777\b|\bset-executionpolicy\s+(?:bypass|unrestricted)\b/i,
      title: 'Privilege or permission broadening', message: 'The code requests elevated privileges, permissive file modes, or an execution-policy bypass.', fix: 'Use the least privilege required and scope it to the exact operation.'
    },
    {
      id: 'SC-EXEC-001', severity: 'low', regex: /\b(?:eval|exec)\s*\(|\bnew\s+Function\s*\(|\bpickle\.loads?\s*\(|\byaml\.load\s*\(/,
      title: 'Dynamic code or object loading', message: 'Dynamic evaluation or unsafe deserialization can turn data into executable behavior.', fix: 'Use a strict parser or an allowlist and document why dynamic execution is required.'
    },
    {
      id: 'SC-NET-001', severity: 'low', regex: /\b(?:requests\.(?:get|post|put|delete)|fetch\s*\(|axios\.|Invoke-RestMethod|Invoke-WebRequest|urllib\.request|curl\s+-)\b/i,
      title: 'Script performs network requests', message: 'Review the destination and confirm the skill needs this network capability.', fix: 'Pin destinations, validate TLS responses, time out requests, and never include credentials in URLs.'
    }
  ];

  for (const file of relativeFiles) {
    if (!MARKDOWN_EXTENSIONS.test(file.path) && !SCRIPT_EXTENSIONS.test(file.path) && !/\.(?:json|ya?ml|toml|txt)$/i.test(file.path)) continue;
    for (const rule of codeRules) {
      if (rule.id.startsWith('SC-EXEC') && !SCRIPT_EXTENSIONS.test(file.path)) continue;
      const match = file.content.match(rule.regex);
      if (!match) continue;
      const line = lineNumberAt(file.content, match.index);
      add(finding(rule.id, rule.severity, 'safety', rule.title, rule.message, rule.fix, {
        path: file.path,
        line,
        evidence: match[0].replace(/\s+/g, ' ').slice(0, 140)
      }));
    }
  }

  // High-confidence secret formats. Evidence is always masked.
  const secretPatterns = [
    { label: 'private key', regex: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/g, mask: () => '-----BEGIN PRIVATE KEY-----' },
    { label: 'GitHub token', regex: /\bgh[pousr]_[A-Za-z0-9]{30,}\b/g },
    { label: 'OpenAI API key', regex: /\bsk-(?:proj-)?[A-Za-z0-9_-]{24,}\b/g },
    { label: 'AWS access key', regex: /\bAKIA[0-9A-Z]{16}\b/g },
    { label: 'Slack token', regex: /\bxox[baprs]-[A-Za-z0-9-]{24,}\b/g },
    { label: 'hardcoded credential', regex: /\b(?:api[_-]?key|secret|password|access[_-]?token)\b\s*[:=]\s*["'][A-Za-z0-9_./+=-]{16,}["']/gi }
  ];
  for (const file of relativeFiles) {
    if (scripts.length === 0 && file === entry) {
      // Still scan SKILL.md examples for accidentally pasted credentials.
    }
    for (const pattern of secretPatterns) {
      for (const match of file.content.matchAll(pattern.regex)) {
        const raw = match[0];
        const evidence = pattern.mask ? pattern.mask(raw) : maskSecret(raw);
        add(finding('SC-SECRET-001', 'critical', 'safety', `Possible ${pattern.label} committed`, 'A high-confidence secret pattern was found in the skill package.', 'Revoke and rotate the credential immediately, remove it from git history, and load secrets from the host environment.', {
          path: file.path,
          line: lineNumberAt(file.content, match.index),
          evidence
        }));
        break;
      }
    }
  }

  // Release hygiene.
  const placeholders = [...body.matchAll(/\b(?:TODO|FIXME|TBD|PLACEHOLDER|LOREM IPSUM)\b/gi)];
  if (placeholders.length) {
    add(finding('SC-REL-001', 'medium', 'release', 'Unfinished placeholders remain', `Found ${placeholders.length} placeholder marker(s).`, 'Resolve TODO/FIXME/TBD markers before publishing so the model does not receive unfinished instructions.', { path: relativeEntryPath, line: parsed.bodyLine + lineNumberAt(body, placeholders[0].index) - 1, evidence: placeholders[0][0] }));
  }
  const hasTests = relativeFiles.some((file) => /(?:^|\/)(?:tests?|evals?|fixtures?)(?:\/|$)|(?:^|\/)[^/]+\.(?:test|spec)\.[^/]+$/i.test(file.path));
  if (!hasTests && entryTokens > 250) {
    add(finding('SC-REL-002', 'low', 'release', 'No evaluation fixtures shipped', 'The bundle has no tests, evals, or fixtures that demonstrate expected activation and behavior.', 'Add a small trigger suite and at least one expected-output example, then run it on every release.', { path: relativeEntryPath }));
  }
  if (!parsed.data.license) {
    add(finding('SC-REL-003', 'info', 'release', 'License is not declared in frontmatter', 'Reusers cannot see the redistribution terms from the skill metadata alone.', 'Add license: MIT (or your chosen SPDX identifier) to the frontmatter and include the license text.', { path: relativeEntryPath }));
  }

  for (const item of findings) deduct(dimensions, item);

  const endpoints = unique(relativeFiles.flatMap((file) => {
    if (!SCRIPT_EXTENSIONS.test(file.path) && !MARKDOWN_EXTENSIONS.test(file.path)) return [];
    return [...file.content.matchAll(/https?:\/\/[^\s"'<>)\]]+/g)].map((match) => match[0].replace(/[.,;:]$/, ''));
  })).slice(0, 20);
  const totalBytes = relativeFiles.reduce((total, file) => total + new TextEncoder().encode(file.content).length, 0);
  const bundleTokens = relativeFiles.reduce((total, file) => total + estimateTokens(file.content), 0);

  return finalize({
    inputName: options.inputName ?? '',
    skill: {
      name,
      description,
      version: typeof parsed.data.version === 'string' ? parsed.data.version : '',
      license: typeof parsed.data.license === 'string' ? parsed.data.license : ''
    },
    metrics: {
      files: relativeFiles.length,
      bytes: totalBytes,
      entryTokens,
      bodyTokens,
      bundleTokens,
      entryLines,
      scripts: scripts.length,
      references: references.length,
      endpoints
    },
    files: relativeFiles.map((file) => ({
      path: file.path,
      bytes: new TextEncoder().encode(file.content).length,
      tokens: estimateTokens(file.content),
      kind: file.path === relativeEntryPath ? 'entry' : SCRIPT_EXTENSIONS.test(file.path) ? 'script' : MARKDOWN_EXTENSIONS.test(file.path) ? 'reference' : 'asset'
    })),
    dimensions,
    findings
  });
}

export function compareReports(before, after) {
  const fingerprint = (item) => `${item.id}|${item.path ?? ''}|${item.severity}`;
  const old = new Map((before.findings ?? []).map((item) => [fingerprint(item), item]));
  const now = new Map((after.findings ?? []).map((item) => [fingerprint(item), item]));
  const added = after.findings.filter((item) => !old.has(fingerprint(item)));
  const resolved = before.findings.filter((item) => !now.has(fingerprint(item)));
  const dimensionDelta = Object.fromEntries(Object.keys(DIMENSIONS).map((key) => [
    key,
    (after.dimensions?.[key]?.score ?? 0) - (before.dimensions?.[key]?.score ?? 0)
  ]));
  const scoreDelta = (after.score ?? 0) - (before.score ?? 0);
  return {
    scoreDelta,
    dimensionDelta,
    added,
    resolved,
    tokenDelta: (after.metrics?.entryTokens ?? 0) - (before.metrics?.entryTokens ?? 0),
    regression: scoreDelta < 0 || added.some((item) => ['critical', 'high'].includes(item.severity))
  };
}

export const RULE_CATALOG = [
  ['SC-FM', 'Frontmatter, naming, description and activation cues'],
  ['SC-CTX', 'Entry-file token and context efficiency'],
  ['SC-LINK', 'Broken or out-of-bundle references'],
  ['SC-NAV', 'Reference discoverability'],
  ['SC-ACT', 'Persistent activation language'],
  ['SC-PORT', 'Host-specific coupling'],
  ['SC-PROMPT', 'Prompt injection, concealment, credential transfer and safety bypass'],
  ['SC-SHELL', 'Downloads to shell, destructive commands and privilege broadening'],
  ['SC-EXEC', 'Dynamic evaluation and unsafe deserialization'],
  ['SC-NET', 'Outbound network requests'],
  ['SC-SECRET', 'High-confidence committed secret formats'],
  ['SC-REL', 'Placeholders, tests and licensing']
];
