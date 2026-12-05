const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Load the same two plain scripts that run when someone opens index.html.
const scripts = ['catalog.js', 'finder.js'].map(file =>
  fs.readFileSync(path.join(__dirname, '..', 'docs', file), 'utf8')
);
const { finder, catalog } = vm.runInNewContext(scripts.join('\n') + '\n;({ finder: Vrutham, catalog: meterCatalog })');

test('all 277 catalog entries retain valid patterns and syllable counts', () => {
  assert.equal(catalog.length, 277);
  for (const meter of catalog) {
    assert.match(meter.pattern, /^[v-]{1,26}$/);
    assert.equal(meter.pattern.length, meter.letters);
    assert.ok(meter.name);
  }
});

test('Malayalam scanning matches the original C# on signs, conjuncts and chillus', () => {
  for (const [verse, pattern] of [
    ['കവി', 'vv'], ['മാല', '-v'], ['മകൾ', 'v-'], ['അമ്മ', '-v'], ['കാക്ക', '-v'],
    ['ശ്രീ', '-'], ['കവി പാടും', 'vv--'], ['മലയാളം', 'vv--'], ['അവൻ പാടുന്നു', 'v---v'],
    ['മലരേ മലരേ മലരേ മലരേ', 'vv-vv-vv-vv-']
  ]) assert.equal(finder.scan(verse), pattern, verse);
  assert.equal(finder.scan('മൻമ', true), 'vv');
  assert.equal(finder.scan('മൻ', true), '-');
});

test('pattern input supports spaces and group separators', () => {
  assert.equal(finder.readPattern('vv- || vv- vv- | vv-'), 'vv-vv-vv-vv-');
  assert.equal(finder.identify('vv-vv-vv-vv-').name, 'തോടകം');
});

test('meter identification preserves the source catalog order and flexible final syllable', () => {
  assert.equal(finder.identify('vv').name, 'ശിവം');
  assert.equal(finder.identify('v-').name, 'ശിവം');
  assert.equal(finder.identify('-').name, 'ഖഗ');
  assert.equal(finder.identify('vv--'), undefined);
});

test('letter-group search includes overlapping occurrences and uses one-based positions', () => {
  const rows = pos => finder.groups('--', pos).filter(row => row.meter.name === 'കന്യ' && row.meter.letters === 4);
  assert.equal(rows('any').map(x => x.start).join(','), '1,2,3');
  assert.equal(rows('start')[0].end, 2);
  assert.equal(rows('end')[0].start, 3);
});

test('nearby meters carry ordered edits and respect an explicit zero or positive limit', () => {
  const nearby = finder.nearby('v---', 1);
  const match = nearby.find(row => row.meter.name === 'കന്യ' && row.meter.letters === 4);
  assert.ok(match);
  assert.equal(match.edits.length, 1);
  assert.equal(match.edits[0].position, 1);
  assert.equal(match.edits[0].to, '-');
  assert.ok(nearby.every(row => row.edits.length === 1));
  assert.equal(finder.nearby('vv--', 0).length, 0);
});

test('malformed input returns a validation error, including isolated vowel signs and viramas', () => {
  for (const text of ['', '!!!', '്', 'ാ', '൧', '123', 'കb']) assert.throws(() => finder.scan(text));
  for (const pattern of ['', '||', 'vX-', 'v'.repeat(27)]) assert.throws(() => finder.readPattern(pattern));
  assert.equal(finder.readPattern('-'.repeat(26)).length, 26);
});
