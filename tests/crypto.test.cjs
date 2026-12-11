const { test } = require('node:test');
const assert = require('node:assert/strict');
const nodeCrypto = require('node:crypto');
const { readFileSync } = require('node:fs');
const path = require('node:path');

const html = readFileSync(path.join(__dirname, '..', 'src', 'index.html'), 'utf8');
const between = (a, b) => {
  const i = html.indexOf(a), j = html.indexOf(b, i);
  assert.ok(i >= 0 && j > i, a + ' ... ' + b + ' not found');
  return html.slice(i + a.length, j);
};
const a2 = between('/*A2*/', '/*A2END*/');
const core = between('/*CORE*/', '/*COREEND*/');
const lib = new Function('crypto', a2 + core +
  '\nreturn {argon2id,blake2b,openVault,derive,seal,unseal,hdr};')(nodeCrypto.webcrypto);

const bytes = (n, k) => Uint8Array.from({ length: n }, (_, i) => (i * k + 1) % 256);
const hex = u => Buffer.from(u).toString('hex');
const enc = s => new TextEncoder().encode(s);

test('BLAKE2b-512 matches node blake2b512', () => {
  for (const n of [0, 1, 3, 127, 128, 129, 256, 300, 1024]) {
    const d = bytes(n, 7);
    assert.equal(hex(lib.blake2b(d, 64)), nodeCrypto.createHash('blake2b512').update(d).digest('hex'), 'length ' + n);
  }
});

test('BLAKE2b-256 matches fixed vectors', () => {
  // Generated with: python3 -c "import hashlib; print(hashlib.blake2b(bytes((i*7+1)%256 for i in range(n)), digest_size=32).hexdigest())"
  const vectors = {
    0: '0e5751c026e543b2e8ab2eb06099daa1d1e5df47778f7787faab45cdf12fe3a8',
    3: 'e43d000b0a37d6fcddcd15640107181a908675e1820dd5ae307155ffff196ba5',
    128: '6b89237e0a469a721c700b8bbcb51b6231c48e71ff023e0e3444ec84882ae32e',
    129: '524a9dc9d008a9ce1d9d2a111bcd10d2461a02dadf30ec5a47225501608a87eb',
    300: 'e0cbf7ecc22ef5a0c9570771adfd8b52bd9cdf303fa5a9f66a459ee20ad14564'
  };
  for (const [n, want] of Object.entries(vectors)) assert.equal(hex(lib.blake2b(bytes(+n, 7), 32)), want, 'length ' + n);
});

test('Argon2id matches node crypto.argon2Sync', () => {
  const cases = [
    [enc('correct horse battery staple'), bytes(16, 3)],
    [enc('主碼密碼-測試'), bytes(16, 11)]
  ];
  for (const [pw, salt] of cases) {
    const want = nodeCrypto.argon2Sync('argon2id', { message: pw, nonce: salt, parallelism: 1, tagLength: 32, memory: 19456, passes: 2 });
    assert.equal(hex(lib.argon2id(pw, salt)), hex(want));
  }
});

const recs = [{ id: 'a1b2c3d4', accountType: '網站', accountName: 'user', password: 'p@ss', linkedAccount: '', name: '測試', notes: ['x', 'y'] }];
const salt = bytes(16, 5);

async function roundTrip(fmt, magicLen) {
  const keys = await lib.derive(fmt, enc('master'), salt);
  const raw = await lib.seal(fmt, salt, keys, recs);
  const h = lib.hdr(raw);
  assert.equal(h.fmt, fmt);
  assert.equal(hex(h.salt), hex(salt));
  if (magicLen) assert.equal(Buffer.from(raw.slice(0, 4)).toString(), fmt);
  const v = await lib.openVault(raw, enc('master'));
  assert.equal(v.fmt, fmt);
  assert.deepEqual(v.recs, recs);
  await assert.rejects(lib.openVault(raw, enc('wrong')), /主碼錯誤/);
  return raw;
}

test('PWV1 (Fernet) round trip and wrong password', async () => {
  const raw = await roundTrip('FERNET', false);
  assert.equal(Buffer.from(raw.slice(16, 21)).toString(), 'gAAAA');
});

test('PWV2 round trip and wrong password', async () => {
  const raw = await roundTrip('PWV2', true);
  assert.ok(raw.length >= 4 + 16 + 28);
});

test('PWV3 round trip, header and wrong password', async () => {
  const raw = await roundTrip('PWV3', true);
  assert.equal(raw[4], 1);
  const bad = Uint8Array.from(raw); bad[4] = 2;
  assert.throws(() => lib.hdr(bad), /KDF/);
});

test('legacy layouts stay readable and unknown data is rejected', async () => {
  const kF = await lib.derive('PWV2', enc('pw'), salt);
  const v2 = await lib.seal('PWV2', salt, kF, recs);
  assert.equal((await lib.openVault(v2, enc('pw'))).fmt, 'PWV2');
  assert.throws(() => lib.hdr(enc('not a vault at all, just text')), /無法辨識/);
});
