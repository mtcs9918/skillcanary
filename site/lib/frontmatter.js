/**
 * Small, dependency-free parser for the SKILL.md frontmatter subset.
 * It intentionally handles only scalar and folded/literal block values.
 */

function unquote(value) {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'")) ||
    trimmed.startsWith('`') && trimmed.endsWith('`')
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

export function parseSkillDocument(source) {
  const normalized = String(source ?? '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');
  const errors = [];

  if (lines[0]?.trim() !== '---') {
    return {
      data: {},
      body: normalized,
      raw: '',
      bodyLine: 1,
      errors: ['Missing YAML frontmatter delimited by ---.']
    };
  }

  let closing = -1;
  for (let i = 1; i < lines.length; i += 1) {
    if (/^---\s*$/.test(lines[i])) {
      closing = i;
      break;
    }
  }

  if (closing === -1) {
    return {
      data: {},
      body: normalized,
      raw: normalized,
      bodyLine: 1,
      errors: ['Frontmatter is not closed with ---.']
    };
  }

  const rawLines = lines.slice(1, closing);
  const data = {};

  for (let i = 0; i < rawLines.length; i += 1) {
    const line = rawLines[i];
    if (!line.trim() || /^\s/.test(line) || line.trim().startsWith('#')) continue;
    const match = line.match(/^([A-Za-z0-9_-]+):(?:\s*(.*))?$/);
    if (!match) continue;
    const [, key, rawValue = ''] = match;
    const value = rawValue.trim();

    if (/^[>|][+-]?$/.test(value)) {
      const block = [];
      let j = i + 1;
      while (j < rawLines.length && (rawLines[j].trim() === '' || /^\s/.test(rawLines[j]))) {
        block.push(rawLines[j]);
        j += 1;
      }
      const nonEmpty = block.filter((entry) => entry.trim());
      const indent = nonEmpty.length
        ? Math.min(...nonEmpty.map((entry) => entry.match(/^\s*/)?.[0].length ?? 0))
        : 0;
      const clean = block.map((entry) => entry.slice(indent).replace(/\s+$/, ''));
      data[key] = value.startsWith('>')
        ? clean.join(' ').replace(/\s+/g, ' ').trim()
        : clean.join('\n').trim();
      i = j - 1;
      continue;
    }

    if (value.startsWith('[') && value.endsWith(']')) {
      data[key] = value
        .slice(1, -1)
        .split(',')
        .map((item) => unquote(item))
        .filter(Boolean);
    } else {
      data[key] = unquote(value);
    }
  }

  return {
    data,
    body: lines.slice(closing + 1).join('\n'),
    raw: lines.slice(0, closing + 1).join('\n'),
    bodyLine: closing + 2,
    errors
  };
}
