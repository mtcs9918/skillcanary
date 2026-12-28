const ESC = '\u001b[';
const COLORS = { reset: 0, bold: 1, dim: 2, red: 31, green: 32, yellow: 33, blue: 34, magenta: 35, cyan: 36, white: 37, gray: 90 };

function paint(code, text, enabled) {
  return enabled ? `${ESC}${COLORS[code]}m${text}${ESC}0m` : text;
}

function badge(severity, enabled) {
  const map = { critical: 'red', high: 'red', medium: 'yellow', low: 'cyan', info: 'gray' };
  return paint(map[severity], severity.toUpperCase().padEnd(8), enabled);
}

function verdictColor(verdict) {
  return verdict === 'ship' ? 'green' : verdict === 'review' ? 'yellow' : 'red';
}

function bar(score, width = 18) {
  const filled = Math.round(score / 100 * width);
  return `${'█'.repeat(filled)}${'░'.repeat(width - filled)}`;
}

export function formatPretty(report, policyResult, { color = true, warnings = [] } = {}) {
  const lines = [];
  const title = report.skill.name || report.inputName || 'unnamed skill';
  lines.push('');
  lines.push(`${paint('bold', 'SkillCanary', color)} ${paint('gray', `v${report.tool?.version ?? '0.1.0'}`, color)}  ${title}`);
  lines.push('');
  const verdict = report.verdict.toUpperCase();
  lines.push(`${paint('bold', String(report.score).padStart(3, ' '), color)}/100  grade ${paint('bold', report.grade, color)}  ${paint(verdictColor(report.verdict), verdict === 'SHIP' ? '● SHIP' : VERDICT_LABEL(report.verdict), color)}`);
  lines.push('');
  for (const [key, dimension] of Object.entries(report.dimensions)) {
    const line = bar(dimension.score);
    const tint = dimension.score >= 85 ? 'green' : dimension.score >= 60 ? 'yellow' : 'red';
    lines.push(`  ${dimension.label.padEnd(23)} ${paint(tint, line, color)} ${String(dimension.score).padStart(3)}`);
  }
  const m = report.metrics;
  lines.push('');
  lines.push(`  ${paint('gray', 'Context', color)}  ~${m.entryTokens.toLocaleString('en')} entry tokens · ~${m.bundleTokens.toLocaleString('en')} bundle tokens · ${m.files} files · ${m.scripts} scripts`);
  lines.push(`  ${paint('gray', 'Signals', color)}  ${report.counts.critical} critical · ${report.counts.high} high · ${report.counts.medium} medium · ${report.counts.low} low`);
  lines.push('');

  const shown = report.findings.filter((item) => item.severity !== 'info');
  if (!shown.length) {
    lines.push(paint('green', '  No actionable findings. Ship it.', color));
  } else {
    for (const item of shown) {
      const location = item.path ? `  ${item.path}${item.line ? `:${item.line}` : ''}` : '';
      lines.push(`${badge(item.severity, color)} ${paint('bold', item.id, color)}  ${item.title}${paint('gray', location, color)}`);
      lines.push(`         ${item.message}`);
      if (item.evidence && !item.evidence.includes('…')) lines.push(paint('gray', `         evidence: ${item.evidence}`, color));
      lines.push(paint('gray', `         fix: ${item.fix}`, color));
    }
  }
  const infos = report.findings.filter((item) => item.severity === 'info');
  if (infos.length) {
    lines.push('');
    for (const item of infos) lines.push(`${badge('info', color)} ${item.id}  ${item.title}`);
  }
  if (warnings?.length) {
    lines.push('');
    for (const warning of warnings) lines.push(paint('yellow', `Note: ${warning}`, color));
  }
  lines.push('');
  lines.push(policyResult.passed
    ? paint('green', `Policy passed (minimum score ${policyResult.minScore}, fail on ${policyResult.failOn}).`, color)
    : paint('red', `Policy failed: ${policyResult.reasons.join('; ')}.`, color));
  lines.push(paint('gray', 'Static checks guide review; they do not execute the skill or prove safety.', color));
  lines.push('');
  return lines.join('\n');
}

function VERDICT_LABEL(verdict) {
  if (verdict === 'review') return '◐ REVIEW';
  if (verdict === 'block') return '✕ BLOCK';
  return 'SHIP';
}

export function formatMarkdown(report, policyResult) {
  const title = report.skill.name || report.inputName || 'Unnamed skill';
  const lines = [
    `# SkillCanary report: ${title}`,
    '',
    `**Score:** ${report.score}/100 (${report.grade})  `,
    `**Verdict:** ${report.verdict.toUpperCase()}  `,
    `**Policy:** ${policyResult.passed ? 'PASS' : 'FAIL'}`,
    '',
    '## Dimensions',
    '',
    '| Dimension | Score | Weight |',
    '|---|---:|---:|'
  ];
  for (const dimension of Object.values(report.dimensions)) lines.push(`| ${dimension.label} | ${dimension.score} | ${dimension.weight}% |`);
  lines.push('', '## Context budget', '', `- Entry: ~${report.metrics.entryTokens.toLocaleString('en')} tokens`,
    `- Bundle: ~${report.metrics.bundleTokens.toLocaleString('en')} tokens`, `- Files: ${report.metrics.files}`, `- Scripts: ${report.metrics.scripts}`);
  lines.push('', '## Findings', '');
  if (!report.findings.length) lines.push('No findings.');
  for (const item of report.findings) {
    lines.push(`### ${item.severity.toUpperCase()} · ${item.id} · ${item.title}`, '');
    if (item.path) lines.push(`Location: \`${item.path}${item.line ? `:${item.line}` : ''}\``, '');
    lines.push(item.message, '', `**Fix:** ${item.fix}`, '');
    if (item.evidence && item.severity !== 'info') lines.push(`Evidence: \`${item.evidence.replaceAll('`', "'")}\``, '');
  }
  lines.push('---', '', '_Static checks guide review; they do not execute the skill or prove safety._', '');
  return lines.join('\n');
}

export function formatSarif(report) {
  const ruleMap = new Map();
  for (const item of report.findings) {
    if (!ruleMap.has(item.id)) ruleMap.set(item.id, {
      id: item.id,
      name: item.title.replace(/[^A-Za-z0-9]+/g, ' ').trim().replaceAll(' ', ''),
      shortDescription: { text: item.title },
      fullDescription: { text: item.message },
      help: { text: item.fix },
      defaultConfiguration: { level: ['critical', 'high'].includes(item.severity) ? 'error' : 'warning' },
      properties: { category: item.category, tags: ['agent-skill', item.category] }
    });
  }
  const level = (severity) => ['critical', 'high'].includes(severity) ? 'error' : ['medium', 'low'].includes(severity) ? 'warning' : 'note';
  return {
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    version: '2.1.0',
    runs: [{
      tool: { driver: { name: 'SkillCanary', version: report.tool?.version ?? '0.1.0', informationUri: 'https://github.com/mtcs9918/skillcanary', rules: [...ruleMap.values()] } },
      results: report.findings.filter((item) => item.severity !== 'info').map((item) => ({
        ruleId: item.id,
        level: level(item.severity),
        message: { text: `${item.message} Fix: ${item.fix}` },
        locations: item.path ? [{ physicalLocation: { artifactLocation: { uri: item.path }, region: { startLine: item.line ?? 1 } } }] : [],
        properties: { severity: item.severity, category: item.category }
      }))
    }]
  };
}
