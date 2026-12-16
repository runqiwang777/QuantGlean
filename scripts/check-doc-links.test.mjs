import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const checker = fileURLToPath(new URL('./check-doc-links.mjs', import.meta.url));

function project(t, files) {
  const root = mkdtempSync(join(tmpdir(), 'quantglean-doc-links-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [name, text] of Object.entries(files)) {
    const path = join(root, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text);
  }
  return root;
}

function run(root) {
  return spawnSync(process.execPath, [checker, root], { encoding: 'utf8' });
}

test('checks relative paths, ignoring all fragments without network requests', t => {
  const readme = [
    '# Overview',
    '[overview](#missing-anchor) [guide](docs/Guide.md#evidence--研究-1)',
    '[guide title](docs/Guide.md?example=1#evidence--%E7%A0%94%E7%A9%B6 "Guide")',
    '[reference][map] ![map](<assets/file name.svg>)',
    '[map]: assets/file%20name.svg',
    '[appendix](docs/appendix(1).md "Appendix (copy)")',
    '[linked heading](docs/Guide.md#not-an-existing-anchor)',
    '[external](https://example.invalid/ignored) [mail](mailto:docs@example.invalid)',
    '[external scheme-relative](//example.invalid/ignored)',
    '[site graphic](/site-assets/100%-complete.png)',
    '~~~markdown', '[inside fence](ignored.md)', '~~~',
    '\x60[inline sample](ignored.md)\x60',
    '<!-- [comment](ignored.md) -->',
  ].join('\r\n');
  const root = project(t, {
    'README.md': readme,
    'docs/Guide.md': '## Evidence / 研究\n## Evidence / 研究\n[back](../README.md)\n## Read [this](appendix(1).md)',
    'docs/appendix(1).md': '# Appendix',
    'assets/file name.svg': '<svg/>',
    '_site/README.md': '[generated](ignored.md)',
    'node_modules/README.md': '[dependency](ignored.md)',
  });
  const result = run(root);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  assert.match(result.stdout, /3 Markdown files checked; 0 broken local links/);
  assert.equal(readFileSync(join(root, 'README.md'), 'utf8'), readme);
});

test('reports invalid relative paths on their original lines and exits nonzero', t => {
  const root = project(t, {
    'README.md': '# Intro\n[missing](absent.md#example)\n[heading](#absent)\n[bad encoding](some%ZZ.md)\n',
  });
  const result = run(root);
  assert.equal(result.status, 1);
  assert.deepEqual(result.stderr.trim().split('\n'), [
    'README.md:2: target does not exist: absent.md#example',
    'README.md:4: invalid URL encoding: some%ZZ.md',
  ]);
  assert.match(result.stdout, /1 Markdown files checked; 2 broken local links/);
});
