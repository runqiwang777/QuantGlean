import { readFileSync, readdirSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ignored = new Set(['.git', '_site', 'node_modules']);
const isMarkdown = path => /\.(?:md|markdown)$/i.test(path);
const destination = String.raw`(?:<([^>]+)>|((?:[^()\s]|\([^()\s]*\))+))`;
const inlineTail = String.raw`\]\(\s*` + destination + String.raw`(?:\s+(?:"[^"]*"|'[^']*'))?\s*\)`;
const inlineLinks = new RegExp(inlineTail, 'g');
const definitions = new RegExp(String.raw`^ {0,3}\[[^\]]+\]:\s*` + destination + String.raw`(?:\s|$)`);

function* markdownFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const path = join(dir, entry.name);
    if (entry.isDirectory() && !ignored.has(entry.name)) yield* markdownFiles(path);
    if (entry.isFile() && isMarkdown(path)) yield path;
  }
}

function* proseLines(path) {
  const lines = readFileSync(path, 'utf8').replace(/<!--[\s\S]*?-->/g, comment => comment.replace(/[^\n]/g, ' ')).split(/\r?\n/);
  let fence;
  for (const [index, line] of lines.entries()) {
    if (fence) {
      const close = line.match(/^ {0,3}(~{3,}|\x60{3,})[ \t]*$/);
      if (close && close[1][0] === fence[0] && close[1].length >= fence.length) fence = undefined;
    } else {
      const open = line.match(/^ {0,3}(~{3,}|\x60{3,})/);
      if (open) fence = open[1];
      else yield [index + 1, line];
    }
  }
}

const root = realpathSync(resolve(process.argv[2] ?? fileURLToPath(new URL('../', import.meta.url))));
const withinRoot = path => {
  const location = relative(root, path);
  return location !== '..' && !location.startsWith('..' + sep) && !isAbsolute(location);
};

function check(source, reference) {
  if (reference.startsWith('/') || /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(reference)) return;
  const hash = reference.indexOf('#');
  const path = decodeURIComponent((hash < 0 ? reference : reference.slice(0, hash)).split('?')[0]);
  if (!path) return;
  const target = resolve(dirname(source), path);
  if (!withinRoot(target)) return 'target is outside the repository';
  let canonical;
  try {
    canonical = realpathSync(target);
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'ENOTDIR') return 'target does not exist';
    throw error;
  }
  if (!withinRoot(canonical)) return 'target is outside the repository';
}

let files = 0;
let failures = 0;
for (const file of markdownFiles(root)) {
  files++;
  for (const [lineNumber, source] of proseLines(file)) {
    const line = source.replace(/(\x60+).*?\1/g, '');
    const matches = [...line.matchAll(inlineLinks)];
    const definition = line.match(definitions);
    if (definition) matches.push(definition);
    for (const [, bracketed, bare] of matches) {
      const destination = bracketed ?? bare;
      let problem;
      try {
        problem = check(file, destination);
      } catch (error) {
        if (!(error instanceof URIError)) throw error;
        problem = 'invalid URL encoding';
      }
      if (problem) {
        failures++;
        console.error(relative(root, file) + ':' + lineNumber + ': ' + problem + ': ' + destination);
      }
    }
  }
}

console.log(files + ' Markdown files checked; ' + failures + ' broken local links.');
if (failures) process.exitCode = 1;
