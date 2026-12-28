import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSkillDocument } from '../site/lib/frontmatter.js';

test('parses scalar and folded frontmatter', () => {
  const parsed = parseSkillDocument('---\nname: demo-skill\ndescription: >\n  Does a useful thing.\n  Use when the user asks for it.\nlicense: MIT\n---\n# Body');
  assert.deepEqual(parsed.errors, []);
  assert.equal(parsed.data.name, 'demo-skill');
  assert.equal(parsed.data.description, 'Does a useful thing. Use when the user asks for it.');
  assert.equal(parsed.data.license, 'MIT');
  assert.match(parsed.body, /^# Body/);
});

test('reports missing or unclosed frontmatter', () => {
  assert.match(parseSkillDocument('# no frontmatter').errors[0], /Missing/);
  assert.match(parseSkillDocument('---\nname: broken').errors[0], /not closed/);
});
