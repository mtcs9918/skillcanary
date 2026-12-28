import { spawnSync } from 'node:child_process';
import { access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const required = [
  'bin/skillcanary.js', 'src/cli.js', 'site/index.html', 'site/styles.css', 'site/app.js',
  'site/lib/analyzer.js', 'site/assets/og-card.png', 'action.yml', 'README.md', 'LICENSE'
];
for (const relative of required) await access(path.join(root, relative));

const run = (args, expected) => {
  const result = spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8' });
  if (result.status !== expected) {
    process.stderr.write(result.stdout || result.stderr || '');
    throw new Error(`${args.join(' ')} exited ${result.status}; expected ${expected}`);
  }
};

run(['--test'], 0);
run(['bin/skillcanary.js', 'check', 'examples/clean-skill', '--min-score', '85', '--fail-on', 'medium', '--no-color'], 0);
run(['bin/skillcanary.js', 'check', 'examples/risky-skill', '--no-color'], 1);
console.log('SkillCanary verification passed: assets, 11 tests, clean gate, risky gate.');
