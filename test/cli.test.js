import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(root, 'bin', 'skillcanary.js');
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { cwd: root, encoding: 'utf8' });

test('CLI exit codes reflect policy', () => {
  assert.equal(run('check', 'examples/clean-skill', '--min-score', '85', '--fail-on', 'medium').status, 0);
  assert.equal(run('check', 'examples/risky-skill', '--no-color').status, 1);
});

test('JSON report, markdown report and SARIF are valid outputs', async () => {
  const json = run('check', 'examples/risky-skill', '--json');
  const report = JSON.parse(json.stdout);
  assert.equal(report.tool.name, 'SkillCanary');
  assert.equal(report.verdict, 'block');
  const markdown = run('check', 'examples/clean-skill', '--markdown');
  assert.match(markdown.stdout, /^# SkillCanary report/);
  const sarif = run('check', 'examples/risky-skill', '--sarif');
  const parsedSarif = JSON.parse(sarif.stdout);
  assert.equal(parsedSarif.version, '2.1.0');
  assert.ok(parsedSarif.runs[0].results.length > 0);
});

test('writes a baseline and detects a diff', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'skillcanary-'));
  try {
    const before = path.join(dir, 'before.json');
    const after = path.join(dir, 'after.json');
    assert.equal(run('check', 'examples/clean-skill', '--json', '--out', before).status, 0);
    assert.equal(run('check', 'examples/risky-skill', '--json', '--out', after).status, 1);
    const first = JSON.parse(await readFile(before, 'utf8'));
    assert.equal(first.skill.name, 'release-notes');
    const diff = run('diff', before, after, '--json');
    assert.equal(diff.status, 1);
    const parsed = JSON.parse(diff.stdout);
    assert.equal(parsed.regression, true);
    assert.ok(parsed.added.length > 0);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('config ignores are explained and remove the corresponding risk', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'skillcanary-config-'));
  try {
    await writeFile(path.join(dir, 'skillcanary.json'), JSON.stringify({ minScore: 75, failOn: 'high', ignore: ['SC-SECRET-001'] }));
    const result = spawnSync(process.execPath, [cli, 'check', path.join(root, 'examples', 'risky-skill'), '--config', path.join(dir, 'skillcanary.json'), '--json'], { cwd: dir, encoding: 'utf8' });
    const report = JSON.parse(result.stdout);
    assert.ok(!report.findings.some((item) => item.id === 'SC-SECRET-001'));
    assert.equal(report.ignoredFindings, 1);
    assert.ok(report.dimensions.safety.score > 0);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
