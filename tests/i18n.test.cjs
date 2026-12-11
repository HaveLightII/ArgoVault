const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = readFileSync(path.join(__dirname, '..', 'src', 'index.html'), 'utf8');

function enDict() {
  const start = html.indexOf('const EN={');
  const end = html.indexOf('\n};', start);
  assert.ok(start >= 0 && end > start, 'EN dictionary not found');
  return vm.runInNewContext('(' + html.slice(start + 'const EN='.length, end + 2) + ')');
}

function readString(s, i) {
  const q = s[i];
  let j = i + 1;
  while (s[j] !== q) j += s[j] === '\\' ? 2 : 1;
  return { raw: s.slice(i, j + 1), end: j + 1 };
}

function literalValue(raw) {
  if (raw[0] === '`' && raw.includes('${')) return null;
  return vm.runInNewContext(raw);
}

function collect() {
  const keys = [], dynamic = [];
  const re = /(?<![\w$.])t\(/g;
  let m;
  while ((m = re.exec(html))) {
    let i = re.lastIndex, depth = 1, afterQ = -1, argStart = i;
    const lits = [];
    while (depth > 0 && i < html.length) {
      const c = html[i];
      if (c === '"' || c === "'" || c === '`') {
        const r = readString(html, i);
        lits.push({ raw: r.raw, start: i, depth });
        i = r.end;
        continue;
      }
      if (c === '(' || c === '[' || c === '{') depth++;
      else if (c === ')' || c === ']' || c === '}') { depth--; if (depth === 0) break; }
      else if (c === '?' && depth === 1 && afterQ < 0 && html[i + 1] !== '.') afterQ = i;
      else if (c === ',' && depth === 1) break;
      i++;
    }
    const arg = html.slice(argStart, i).trim();
    const whole = lits.length === 1 && lits[0].raw === arg;
    const take = whole ? lits
      : afterQ >= 0 ? lits.filter(l => l.start > afterQ && l.depth === 1) : [];
    if (take.length) {
      for (const l of take) {
        const v = literalValue(l.raw);
        if (v === null) dynamic.push(l.raw); else keys.push(v);
      }
    } else if (!whole) {
      dynamic.push(arg.slice(0, 60));
    }
  }
  return { keys, dynamic };
}

test('every static t() key exists in the EN dictionary', () => {
  const EN = enDict();
  const { keys, dynamic } = collect();
  assert.ok(keys.length > 150, 'too few t() calls found: ' + keys.length);
  const missing = [...new Set(keys)].filter(k => !Object.prototype.hasOwnProperty.call(EN, k));
  if (dynamic.length) console.log('t() arguments not statically checkable (' + dynamic.length + '): ' + [...new Set(dynamic)].join(' | '));
  assert.deepEqual(missing, [], 'keys missing from EN');
});

test('EN values keep the same {placeholders} as their keys', () => {
  const EN = enDict();
  const ph = s => (s.match(/\{\w+\}/g) || []).sort().join();
  const bad = Object.entries(EN).filter(([k, v]) => ph(k) !== ph(v)).map(([k]) => k);
  assert.deepEqual(bad, []);
});
