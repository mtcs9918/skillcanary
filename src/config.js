import { readFile } from 'node:fs/promises';
import path from 'node:path';

export const DEFAULT_CONFIG = { minScore: 75, failOn: 'high', ignore: [] };

export async function loadConfig(explicitPath) {
  const file = path.resolve(explicitPath ?? 'skillcanary.json');
  try {
    const raw = JSON.parse(await readFile(file, 'utf8'));
    return {
      ...DEFAULT_CONFIG,
      ...raw,
      ignore: Array.isArray(raw.ignore) ? raw.ignore : [],
      sourceFile: file
    };
  } catch (error) {
    if (explicitPath) throw new Error(`Could not read config ${explicitPath}: ${error.message}`);
    return { ...DEFAULT_CONFIG, ignore: [], sourceFile: null };
  }
}

export function applyIgnores(report, ignore = []) {
  if (!ignore.length) return report;
  const matches = (item) => ignore.some((pattern) => {
    if (pattern === item.id) return true;
    if (pattern === `${item.id}@${item.path}`) return true;
    return pattern.endsWith('*') && item.id.startsWith(pattern.slice(0, -1));
  });
  const ignored = report.findings.filter((item) => matches(item));
  if (!ignored.length) return report;
  const findings = report.findings.filter((item) => !matches(item));
  const dimensions = Object.fromEntries(Object.entries(report.dimensions).map(([key, dimension]) => {
    const restored = ignored
      .filter((item) => item.category === key && item.penalty)
      .reduce((total, item) => total + item.penalty, 0);
    return [key, { ...dimension, score: Math.max(0, Math.min(100, dimension.score + restored)) }];
  }));
  const score = Math.round(Object.values(dimensions).reduce((total, dimension) => total + dimension.score * dimension.weight, 0) / 100);
  const grade = score >= 95 ? 'A+' : score >= 90 ? 'A' : score >= 80 ? 'B' : score >= 70 ? 'C' : score >= 60 ? 'D' : 'F';
  const severity = ['critical', 'high', 'medium', 'low', 'info'];
  const counts = Object.fromEntries(severity.map((level) => [level, findings.filter((item) => item.severity === level).length]));
  const verdict = counts.critical ? 'block' : counts.high || score < 75 ? 'review' : 'ship';
  return { ...report, findings, dimensions, score, grade, counts, verdict, ignoredFindings: ignored.length };
}
