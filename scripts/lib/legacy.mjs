// Helpers to read JS declarations out of legacy/index.html without running its DOM code.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

export function readLegacy(path = new URL('../../legacy/index.html', import.meta.url)) {
  const html = readFileSync(path, 'utf8');
  const start = html.lastIndexOf('<script>');
  const end = html.lastIndexOf('</script>');
  return { html, script: html.slice(start + '<script>'.length, end) };
}

// Returns the source of the balanced bracket expression starting at `from`.
function balanced(src, from) {
  const open = src[from];
  const close = { '[': ']', '{': '}', '(': ')' }[open];
  if (!close) throw new Error('Not a bracket at ' + from);
  let depth = 0;
  let quote = null;
  for (let i = from; i < src.length; i++) {
    const ch = src[i];
    if (quote) {
      if (ch === '\\') i++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') quote = ch;
    else if (ch === '/' && src[i + 1] === '/') i = src.indexOf('\n', i);
    else if (ch === open) depth++;
    else if (ch === close && --depth === 0) return src.slice(from, i + 1);
  }
  throw new Error('Unbalanced expression');
}

export function getConst(script, name) {
  const marker = `const ${name}=`;
  const at = script.indexOf(marker);
  if (at < 0) throw new Error(`const ${name} not found`);
  const expr = balanced(script, at + marker.length);
  return vm.runInNewContext(`(${expr})`);
}

export function getFunctionSource(script, name) {
  const marker = `function ${name}(`;
  const at = script.indexOf(marker);
  if (at < 0) throw new Error(`function ${name} not found`);
  const bodyStart = script.indexOf('{', at);
  return script.slice(at, bodyStart) + balanced(script, bodyStart);
}

export function decodeEntities(s) {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

// Minimal HTML -> Markdown for the inline markup used in legacy strings.
// Literal asterisks outside code spans are escaped so they are not read as emphasis.
export function htmlToMd(s) {
  return s
    .split(/(<code>.*?<\/code>)/g)
    .map((part) =>
      part.startsWith('<code>')
        ? '`' + decodeEntities(part.slice(6, -7)) + '`'
        : decodeEntities(
            part
              .replace(/\*/g, '\\*')
              .replace(/<b>(.*?)<\/b>/g, '**$1**')
              .replace(/<i>(.*?)<\/i>/g, '*$1*'),
          ),
    )
    .join('');
}
