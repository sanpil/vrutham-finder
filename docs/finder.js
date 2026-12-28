/* Malayalam scansion and catalog matching, shared by the page and the tests. */
const Vrutham = (() => {
  const maxLength = 26;
  const punctuation = /^[\s|'".,!?():;‘’“”\-]$/u;

  function soundCode(letter) {
    if (/[ആഈഊഏഐഓഔ]/u.test(letter)) return '-';
    if (/[അഇഉഋഌഎഒക-ഹ]/u.test(letter)) return 'v';
    if (/[ിുൃെൊ]/u.test(letter)) return 'S';
    if (letter === '്') return 'U';
    if (/[ംഃഄാീൂേൈോൌൗ]/u.test(letter)) return 'L';
    if (/[ൔ-ൖൺ-ൿ]/u.test(letter)) return 'C';
    if (punctuation.test(letter) || letter === '\u200c' || letter === '\u200d') return 'P';
    throw new Error('Unsupported character “' + letter + '”. Enter a Malayalam verse line.');
  }

  function checkLength(pattern) {
    if (!pattern.length) throw new Error('Enter at least one syllable.');
    if (pattern.length > maxLength) throw new Error('This line has ' + pattern.length + ' syllables. The catalog supports up to 26 per line.');
    return pattern;
  }

  function readPattern(text) {
    const pattern = text.replace(/[\s|]/gu, '');
    if (/[^v-]/u.test(pattern)) throw new Error('Use v for laghu and - for guru. Spaces and | can separate groups.');
    return checkLength(pattern);
  }

  function scan(text, weakChillu = false) {
    let signs = Array.from(text.trim().normalize('NFC'), soundCode).join('');
    // Apply the replacements in the source program's order. A pass may expose
    // another combination. Reject an unresolved sign when a pass makes no progress.
    while (/[SULPC]/u.test(signs)) {
      const next = signs.replace(/^vU/u, '').replaceAll('P', '')
        .replace(/vS?C$/u, '-')
        .replace(/vS?C/gu, weakChillu ? 'v' : '-')
        .replaceAll('vSU', 'v').replaceAll('S', '').replaceAll('C', '')
        .replaceAll('vvU', '-').replaceAll('-vU', '-')
        .replaceAll('vL', '-').replaceAll('-L', '-');
      if (next === signs) throw new Error('A vowel sign or virama could not be attached to a syllable.');
      signs = next;
    }
    return checkLength(signs);
  }

  function identify(pattern) {
    // Either final weight is valid. Set keeps the first occurrence of each name.
    const stem = pattern.slice(0, -1);
    const names = new Set();
    for (const meter of meterCatalog) {
      if (meter.letters === pattern.length && meter.pattern.startsWith(stem)) {
        names.add(meter.name);
      }
    }
    return [...names];
  }

  function groups(pattern, position = 'any') {
    const rows = [];
    if (!pattern.length) return rows;
    for (const meter of meterCatalog) {
      if (meter.letters < pattern.length) continue;
      if (position === 'start' || position === 'end') {
        const offset = position === 'start' ? 0 : meter.letters - pattern.length;
        if (meter.pattern.startsWith(pattern, offset)) {
          rows.push({meter, start: offset + 1, end: offset + pattern.length});
        }
        continue;
      }
      let offset = meter.pattern.indexOf(pattern);
      while (offset !== -1) {
        rows.push({meter, start: offset + 1, end: offset + pattern.length});
        offset = meter.pattern.indexOf(pattern, offset + 1);
      }
    }
    return rows;
  }

  function editsBetween(source, target) {
    const cost = Array.from({length: source.length + 1}, () => new Uint8Array(target.length + 1));
    for (let i = 0; i <= source.length; i++) cost[i][0] = i;
    for (let j = 0; j <= target.length; j++) cost[0][j] = j;
    for (let i = 1; i <= source.length; i++) {
      for (let j = 1; j <= target.length; j++) {
        cost[i][j] = Math.min(cost[i][j - 1] + 1, cost[i - 1][j] + 1,
          cost[i - 1][j - 1] + Number(source[i - 1] !== target[j - 1]));
      }
    }

    const edits = [];
    let i = source.length;
    let j = target.length;
    while (i || j) {
      if (i && j && source[i - 1] === target[j - 1]) {
        i--;
        j--;
      } else if (j && cost[i][j] === cost[i][j - 1] + 1) {
        edits.push({op: 'insert', position: i + 1, to: target[--j]});
      } else if (i && cost[i][j] === cost[i - 1][j] + 1) {
        edits.push({op: 'delete', position: i, from: source[--i]});
      } else {
        edits.push({op: 'replace', position: i, from: source[--i], to: target[--j]});
      }
    }
    return edits.reverse();
  }

  function nearby(pattern, maxEdits = null, matches = identify(pattern)) {
    if (maxEdits === 0) return [];
    const limit = maxEdits ?? Math.ceil(pattern.length / 2);
    const lengthWindow = maxEdits > 2 ? 4 : 3;
    const excluded = new Set(matches);
    const rows = [];
    for (const meter of meterCatalog) {
      if (excluded.has(meter.name)) continue;
      if (Math.abs(pattern.length - meter.letters) > lengthWindow) continue;
      const edits = editsBetween(pattern, meter.pattern);
      // The original automatic threshold is applied before the free final laghu.
      if (maxEdits === null && edits.length > limit) continue;
      const last = edits.at(-1);
      if (last?.op === 'replace' && last.position === pattern.length && last.from === 'v' && last.to === '-') edits.pop();
      if (edits.length > 0 && edits.length <= limit) {
        rows.push({ meter, edits });
      }
    }
    // Stable sorting breaks ties in catalog order, including ties between variants.
    rows.sort((a, b) => a.edits.length - b.edits.length);
    const seen = new Set();
    return rows.filter(({meter}) => {
      if (seen.has(meter.name)) return false;
      seen.add(meter.name);
      return true;
    });
  }

  return Object.freeze({readPattern, scan, identify, groups, nearby});
})();
