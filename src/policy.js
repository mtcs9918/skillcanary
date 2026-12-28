import { SEVERITIES } from '../site/lib/analyzer.js';

export function evaluatePolicy(report, { minScore = 75, failOn = 'high' } = {}) {
  const reasons = [];
  if (report.score < minScore) reasons.push(`score ${report.score} is below ${minScore}`);
  if (failOn !== 'none') {
    const threshold = SEVERITIES.indexOf(failOn);
    if (threshold === -1) throw new Error(`Invalid fail-on severity: ${failOn}`);
    const blocking = report.findings.filter((item) => SEVERITIES.indexOf(item.severity) <= threshold);
    if (blocking.length) reasons.push(`${blocking.length} finding(s) at or above ${failOn}`);
  }
  return { passed: reasons.length === 0, reasons, minScore, failOn };
}
