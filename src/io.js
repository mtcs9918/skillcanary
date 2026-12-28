import { opendir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';

const IGNORED_DIRS = new Set([
  '.git', 'node_modules', 'dist', 'build', 'coverage', '.next', '.cache',
  '.venv', 'venv', '__pycache__', '.skillcanary-cache'
]);

const DEFAULT_LIMITS = { maxFiles: 400, maxFileBytes: 1024 * 1024, maxTotalBytes: 16 * 1024 * 1024 };

function looksBinary(buffer) {
  const sample = buffer.subarray(0, Math.min(buffer.length, 4096));
  return sample.includes(0);
}

async function walk(directory, baseDirectory, files, warnings, counters, limits) {
  const iterator = await opendir(directory);
  for await (const entry of iterator) {
    if (files.length >= limits.maxFiles) {
      warnings.push(`Stopped after ${limits.maxFiles} files.`);
      return;
    }
    if (entry.isSymbolicLink()) {
      warnings.push(`Skipped symlink: ${path.relative(baseDirectory, path.join(directory, entry.name))}`);
      continue;
    }
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      await walk(absolute, baseDirectory, files, warnings, counters, limits);
      continue;
    }
    if (!entry.isFile()) continue;
    const fileStat = await stat(absolute);
    const relative = path.relative(baseDirectory, absolute).replaceAll(path.sep, '/');
    if (fileStat.size > limits.maxFileBytes) {
      warnings.push(`Skipped ${relative}: larger than ${limits.maxFileBytes} bytes.`);
      continue;
    }
    if (counters.totalBytes + fileStat.size > limits.maxTotalBytes) {
      warnings.push(`Stopped before ${relative}: total size limit reached.`);
      return;
    }
    const buffer = await readFile(absolute);
    if (looksBinary(buffer)) {
      warnings.push(`Skipped binary file: ${relative}`);
      continue;
    }
    counters.totalBytes += fileStat.size;
    files.push({ path: relative, content: buffer.toString('utf8') });
  }
}

export async function loadSkillFiles(target, overrides = {}) {
  const limits = { ...DEFAULT_LIMITS, ...overrides };
  const absolute = path.resolve(target);
  const targetStat = await stat(absolute);
  const files = [];
  const warnings = [];
  const counters = { totalBytes: 0 };
  if (targetStat.isFile()) {
    if (targetStat.size > limits.maxFileBytes) throw new Error(`File is larger than ${limits.maxFileBytes} bytes.`);
    const buffer = await readFile(absolute);
    if (looksBinary(buffer)) throw new Error('Target file appears to be binary.');
    files.push({ path: path.basename(absolute), content: buffer.toString('utf8') });
  } else if (targetStat.isDirectory()) {
    await walk(absolute, absolute, files, warnings, counters, limits);
  } else {
    throw new Error('Target must be a file or directory.');
  }
  return { files, warnings, root: targetStat.isDirectory() ? absolute : path.dirname(absolute) };
}
