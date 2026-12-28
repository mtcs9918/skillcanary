import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { analyzeSkill, compareReports, RULE_CATALOG, SEVERITIES, TOOL_VERSION } from '../site/lib/analyzer.js';
import { loadConfig, applyIgnores, DEFAULT_CONFIG } from './config.js';
import { loadSkillFiles } from './io.js';
import { evaluatePolicy } from './policy.js';
import { formatMarkdown, formatPretty, formatSarif } from './reporters.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PACKAGE_ROOT = path.resolve(__dirname, '..');

const HELP = `SkillCanary ${TOOL_VERSION} — release checks for AI agent skills

Usage:
  skillcanary check [path] [options]    Analyze a skill folder or SKILL.md
  skillcanary diff <before> <after>     Compare two saved JSON reports
  skillcanary init [directory]          Create a starter skillcanary.json
  skillcanary demo [--json]             Scan the bundled risky example
  skillcanary rules                     List check families

Check options:
  --min-score <n>       Minimum score required to pass (default 75)
  --fail-on <level>     critical | high | medium | low | info | none (default high)
  --format <name>       pretty | json | markdown | sarif
  --json                Shorthand for --format json
  --markdown            Shorthand for --format markdown
  --sarif               Shorthand for --format sarif
  --out <file>          Write the report to a file
  --baseline <file>     Compare against a saved JSON report
  --config <file>       Use an explicit skillcanary.json
  --no-color            Disable terminal colors
  --no-config           Ignore skillcanary.json

Examples:
  skillcanary check ./my-skill
  skillcanary check ./my-skill --sarif --out skillcanary.sarif
  skillcanary check ./my-skill --json --out baseline.json
  skillcanary diff baseline.json current.json

Exit codes: 0 policy passed; 1 policy failed or regression; 2 usage/runtime error.`;

const VALUE_OPTIONS = new Set(['min-score', 'fail-on', 'format', 'out', 'baseline', 'config']);
const BOOLEAN_OPTIONS = new Set(['json', 'markdown', 'sarif', 'no-color', 'no-config', 'help', 'version']);

function parseOptions(argv) {
  const options = {};
  const positionals = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith('-')) {
      positionals.push(arg);
      continue;
    }
    if (arg === '-h') {
      options.help = true;
      continue;
    }
    if (arg === '-V') {
      options.version = true;
      continue;
    }
    if (!arg.startsWith('--')) throw new Error(`Unknown option: ${arg}`);
    const [rawKey, inline] = arg.slice(2).split('=', 2);
    if (VALUE_OPTIONS.has(rawKey)) {
      const value = inline ?? argv[++i];
      if (value == null || value.startsWith('--')) throw new Error(`Option --${rawKey} needs a value.`);
      options[rawKey] = value;
    } else if (BOOLEAN_OPTIONS.has(rawKey)) {
      options[rawKey] = true;
    } else {
      throw new Error(`Unknown option: --${rawKey}`);
    }
  }
  return { options, positionals };
}

function resolveFormat(options) {
  if (options.format) return options.format;
  if (options.json) return 'json';
  if (options.markdown) return 'markdown';
  if (options.sarif) return 'sarif';
  return 'pretty';
}

function validateFormat(format) {
  if (!['pretty', 'json', 'markdown', 'sarif'].includes(format)) throw new Error(`Unsupported format: ${format}`);
}

function validateSeverity(value) {
  if (value !== 'none' && !SEVERITIES.includes(value)) throw new Error(`Invalid fail-on severity: ${value}`);
}

async function commandCheck(argv) {
  const { options, positionals } = parseOptions(argv);
  if (options.help) return { code: 0, output: HELP };
  if (positionals.length > 1) throw new Error('check accepts one path.');
  const target = positionals[0] ?? '.';
  const format = resolveFormat(options);
  validateFormat(format);
  const config = options['no-config'] ? { ...DEFAULT_CONFIG, ignore: [], sourceFile: null } : await loadConfig(options.config);
  const minScore = options['min-score'] == null ? config.minScore : Number(options['min-score']);
  const failOn = options['fail-on'] ?? config.failOn;
  if (!Number.isFinite(minScore) || minScore < 0 || minScore > 100) throw new Error('--min-score must be a number from 0 to 100.');
  validateSeverity(failOn);

  const { files, warnings, root } = await loadSkillFiles(target);
  if (!files.length) throw new Error(`No readable text files found at ${target}.`);
  let report = analyzeSkill(files, { inputName: path.basename(root), folderName: path.basename(root) });
  report = applyIgnores(report, config.ignore);
  report.tool = { name: 'SkillCanary', version: TOOL_VERSION };
  report.inputName = path.basename(root);
  report.policy = { minScore, failOn, ignored: config.ignore.length };
  const policyResult = evaluatePolicy(report, { minScore, failOn });

  let comparison;
  if (options.baseline) {
    let baseline;
    try {
      baseline = JSON.parse(await readFile(options.baseline, 'utf8'));
    } catch (error) {
      throw new Error(`Could not read baseline ${options.baseline}: ${error.message}`);
    }
    comparison = compareReports(baseline, report);
    report.comparison = comparison;
  }

  let output;
  if (format === 'json') output = `${JSON.stringify(report, null, 2)}\n`;
  else if (format === 'markdown') output = formatMarkdown(report, policyResult);
  else if (format === 'sarif') output = `${JSON.stringify(formatSarif(report), null, 2)}\n`;
  else {
    let color = !options['no-color'] && Boolean(process.stdout.isTTY) && !process.env.NO_COLOR;
    if (options.out) color = false;
    output = formatPretty(report, policyResult, { color, warnings });
  }
  if (options.out) {
    const destination = path.resolve(options.out);
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, output, 'utf8');
    return { code: policyResult.passed ? 0 : 1, output: `Wrote ${destination}\n` };
  }
  return { code: policyResult.passed ? 0 : 1, output };
}

async function readReport(file) {
  try {
    const report = JSON.parse(await readFile(file, 'utf8'));
    if (typeof report.score !== 'number' || !report.dimensions || !Array.isArray(report.findings)) throw new Error('not a SkillCanary report');
    return report;
  } catch (error) {
    throw new Error(`Could not read report ${file}: ${error.message}`);
  }
}

async function commandDiff(argv) {
  const { options, positionals } = parseOptions(argv);
  if (options.help) return { code: 0, output: 'Usage: skillcanary diff <before.json> <after.json> [--json]' };
  if (positionals.length !== 2) throw new Error('diff needs exactly two report files.');
  const [before, after] = await Promise.all(positionals.map(readReport));
  const result = compareReports(before, after);
  if (options.json) return { code: result.regression ? 1 : 0, output: `${JSON.stringify(result, null, 2)}\n` };
  const signed = (value) => `${value > 0 ? '+' : ''}${value}`;
  const lines = ['', `SkillCanary diff  ${before.skill?.name || before.inputName || 'before'} → ${after.skill?.name || after.inputName || 'after'}`, '',
    `Score  ${before.score} → ${after.score}  (${signed(result.scoreDelta)})  ${result.regression ? 'REGRESSION' : 'NO REGRESSION'}`, ''];
  for (const [key, delta] of Object.entries(result.dimensionDelta)) lines.push(`  ${after.dimensions[key].label.padEnd(23)} ${signed(delta)}`);
  lines.push(`  Entry tokens            ${signed(result.tokenDelta)}`, '', `New findings: ${result.added.length}`, ...result.added.map((item) => `  + ${item.severity.toUpperCase()} ${item.id} ${item.title}`),
    `Resolved: ${result.resolved.length}`, ...result.resolved.map((item) => `  - ${item.severity.toUpperCase()} ${item.id} ${item.title}`), '');
  return { code: result.regression ? 1 : 0, output: lines.join('\n') };
}

async function commandDemo(argv) {
  const demoPath = path.join(PACKAGE_ROOT, 'examples', 'risky-skill');
  return commandCheck([demoPath, ...argv]);
}

async function commandInit(argv) {
  const { options, positionals } = parseOptions(argv);
  if (options.help) return { code: 0, output: 'Usage: skillcanary init [directory]' };
  if (positionals.length > 1) throw new Error('init accepts at most one directory.');
  const directory = path.resolve(positionals[0] ?? '.');
  const destination = path.join(directory, 'skillcanary.json');
  try {
    await readFile(destination);
    throw new Error(`${destination} already exists.`);
  } catch (error) {
    if (error.message.includes('already exists')) throw error;
  }
  await mkdir(directory, { recursive: true });
  const starter = { ...DEFAULT_CONFIG, ignore: [] };
  await writeFile(destination, `${JSON.stringify(starter, null, 2)}\n`, 'utf8');
  return { code: 0, output: `Created ${destination}` };
}

function commandRules() {
  return RULE_CATALOG.map(([prefix, description]) => `${prefix.padEnd(10)} ${description}`).join('\n');
}

export async function main(argv) {
  if (!argv.length || argv[0] === '--help' || argv[0] === '-h') return console.log(HELP), 0;
  if (argv[0] === '--version' || argv[0] === '-V') return console.log(TOOL_VERSION), 0;
  let command = argv[0];
  let rest = argv.slice(1);
  let result;
  if (command === 'check' || command === 'scan') result = await commandCheck(rest);
  else if (command === 'diff') result = await commandDiff(rest);
  else if (command === 'demo') result = await commandDemo(rest);
  else if (command === 'init') result = await commandInit(rest);
  else if (command === 'rules') result = { code: 0, output: commandRules() };
  else if (command === 'help') result = { code: 0, output: HELP };
  else if (command.startsWith('-')) result = await commandCheck(argv);
  else result = await commandCheck(argv);
  if (result.output) process.stdout.write(result.output.endsWith('\n') ? result.output : `${result.output}\n`);
  return result.code;
}
