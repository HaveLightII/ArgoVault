const { test } = require('node:test');
const assert = require('node:assert/strict');
const nodeCrypto = require('node:crypto');
const { readFileSync } = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const source = file => readFileSync(path.join(root, file), 'utf8');
const html = source('src/index.html');

// Load the real generator pieces from src/index.html.
function loadGenerator(crypto) {
  const tw = html.match(/const TW=(\d+);/)[0];
  const sym = html.match(/const SYM="([^"]*)"/)[0];
  const rnd = html.slice(html.indexOf('const rnd='), html.indexOf('\nfunction toast'));
  const gen = html.slice(html.indexOf('function generatePassword'),
    html.indexOf('function weakReason'));
  return new Function('crypto', `${tw}\n${sym}\n${rnd}\n${gen}\nreturn { generatePassword, rnd, SYM };`)(crypto);
}

test('generated passwords use the full alphabet and every character class', () => {
  const { generatePassword, SYM } = loadGenerator(nodeCrypto.webcrypto);
  assert.equal(SYM.length, 18);
  const alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789' + SYM;
  assert.equal(alphabet.length, 80);
  for (const len of [12, 20, 64]) {
    for (let i = 0; i < 50; i++) {
      const password = generatePassword(len);
      assert.equal(password.length, len);
      assert.ok([...password].every(c => alphabet.includes(c)), password);
      assert.match(password, /[a-z]/);
      assert.match(password, /[A-Z]/);
      assert.match(password, /\d/);
      assert.ok([...password].some(c => SYM.includes(c)), password);
    }
  }
});

test('rnd discards draws in the incomplete block (no modulo bias)', () => {
  // For n=80 the limit is floor(2^32/80)*80 = 4294967280; draws at or
  // above it must be redrawn instead of folded in by the modulo.
  const draws = [4294967280, 4294967295, 81];
  let calls = 0;
  const fake = { getRandomValues: u => { u[0] = draws[calls++]; return u; } };
  const { rnd } = loadGenerator(fake);
  assert.equal(rnd(80), 1);
  assert.equal(calls, 3);
});

test('generated password entropy matches the class-constrained count', () => {
  // Alphabet 80 (26+26+10+18); whole-password rejection keeps only
  // passwords containing every class, so entropy is log2 of the
  // inclusion-exclusion count, slightly below len*log2(80).
  const classes = [26, 26, 10, 18];
  const entropy = len => {
    let count = 0n;
    for (let mask = 0; mask < 16; mask++) {
      const removed = classes.filter((_, i) => mask & (1 << i)).reduce((a, b) => a + b, 0);
      const bits = [...mask.toString(2)].filter(c => c === '1').length;
      count += (bits % 2 ? -1n : 1n) * BigInt(80 - removed) ** BigInt(len);
    }
    const bits = count.toString(2).length;
    return bits - 53 + Math.log2(Number(count >> BigInt(bits - 53)));
  };
  assert.ok(Math.abs(entropy(12) - 75.43) < 0.01, String(entropy(12)));
  assert.ok(Math.abs(entropy(20) - 126.32) < 0.01, String(entropy(20)));
  assert.ok(Math.abs(entropy(64) - 404.60) < 0.01, String(entropy(64)));
});

test('no Math.random or time-seeded randomness in shipped code', () => {
  const files = [
    'src/index.html',
    'browser-extension/background.js', 'browser-extension/content.js',
    'browser-extension/fill.js', 'browser-extension/popup.js',
    'browser-extension/confirm.js',
    'src-tauri/src/lib.rs', 'src-tauri/src/instance.rs', 'src-tauri/src/sync.rs',
    'src-tauri/src/vault.rs', 'src-tauri/src/nav.rs',
    'src-tauri/src/browser/mod.rs', 'src-tauri/src/browser/install.rs',
    'src-tauri/gen/android/app/src/main/java/com/havelight/pypasswords/ArgoAutofillService.kt',
    'src-tauri/gen/android/app/src/main/java/com/havelight/pypasswords/AutofillAuthActivity.kt',
    'src-tauri/gen/android/app/src/main/java/com/havelight/pypasswords/WebsiteSave.kt',
    'src-tauri/gen/android/app/src/main/java/com/havelight/pypasswords/PwBio.kt'
  ];
  for (const file of files) {
    const text = source(file);
    assert.ok(!text.includes('Math.random'), file);
    assert.ok(!/\bRandom\(/.test(text), file);
    assert.ok(!text.includes('thread_rng'), file);
  }
  // The pairing code must keep its rejection sampling, not a plain modulo.
  const sync = source('src-tauri/src/sync.rs');
  assert.ok(sync.includes('pairingCodeWith'));
  assert.ok(!sync.includes('next_u32() % 1_000_000'));
  // Every secret-bearing draw names its cryptographic source.
  assert.ok(html.includes('crypto.getRandomValues'));
  assert.ok(source('src-tauri/src/instance.rs').includes('OsRng.fill_bytes'));
  assert.ok(source('src-tauri/src/browser/mod.rs').includes('OsRng.next_u64'));
  assert.ok(source('browser-extension/background.js').includes('crypto.randomUUID'));
});
