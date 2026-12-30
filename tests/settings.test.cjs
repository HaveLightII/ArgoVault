const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const html = readFileSync(path.join(__dirname, '..', 'src', 'index.html'), 'utf8');
test('msgBlock setting defaults off and is validated', () => {
  assert.match(html, /msgBlock:false/);
  assert.match(html, /cfg\.msgBlock=!!cfg\.msgBlock/);
  assert.match(html, /chk\("sMsgBlock",cfg\.msgBlock/);
  assert.match(html, /id==="sMsgBlock"\)cfg\.msgBlock=el\.checked/);
});
test('blocking toast only for errors/reminders, queued via dialog', () => {
  assert.match(html, /if\(err&&cfg\.msgBlock\)\{msgQ\.push/);
  assert.match(html, /askDlg\(m,false,"msg"\)/);
  assert.match(html, /\$\("#askNo"\)\.hidden=mode==="msg"/);
});
