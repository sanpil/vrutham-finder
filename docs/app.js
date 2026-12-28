(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const form = get('form');
  const input = get('input');
  const results = get('results');
  const examples = {verse: 'മലരേ മലരേ മലരേ മലരേ', pattern: 'vv- | vv- | vv- | vv-', group: 'മലരേ'};
  const prompts = {
    verse: ['Malayalam verse', 'Enter one verse line per row, up to 26 syllables each.'],
    pattern: ['Syllable pattern', 'Use v for a short syllable and - for a long one. Separate groups with spaces or |.'],
    group: ['Malayalam letter group', 'Enter a Malayalam fragment and choose where its pattern should occur.']
  };
  const drafts = {verse: input.value, pattern: '', group: ''};
  let mode = 'verse';
  let copyText = '';
  let copyTimer;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function weight(sign) { return sign === '-' ? 'ഗുരു' : 'ലഘു'; }

  function describeEdit(edit) {
    if (edit.op === 'insert') return edit.position + ': +' + weight(edit.to);
    if (edit.op === 'delete') return edit.position + ': −' + weight(edit.from);
    return edit.position + ': ' + weight(edit.from) + ' → ' + weight(edit.to);
  }

  function scansion(pattern) {
    const box = element('div', 'scansion');
    box.append(element('p', '', 'Syllable pattern'));
    const beats = element('div', 'beats');
    beats.setAttribute('aria-label', Array.from(pattern, sign => sign === '-' ? 'guru' : 'laghu').join(', '));
    beats.setAttribute('role', 'img');
    for (const group of pattern.match(/.{1,3}/g)) {
      const run = element('span', 'ganam');
      for (const sign of group) {
        const beat = element('span', sign === '-' ? 'beat long' : 'beat', sign === '-' ? '−' : 'v');
        beat.setAttribute('aria-hidden', 'true');
        run.append(beat);
      }
      beats.append(run);
    }
    box.append(beats);
    return box;
  }

  function readOptions() {
    const limit = get('limit').value;
    return {
      limit: limit === 'all' ? Infinity : Number(limit === 'custom' ? get('custom-limit').value : limit),
      weak: mode === 'verse' && get('weak').checked,
      onlyUnmatched: mode === 'verse' && get('unmatched').checked,
      edits: get('edits').value === '' ? null : get('edits').valueAsNumber,
      position: get('position').value
    };
  }

  function renderList(section, rows, options, lines, isGroup) {
    const shown = rows.slice(0, options.limit);
    const title = isGroup ? 'Group occurrences' : 'Nearby meters';
    const count = shown.length === rows.length ? String(rows.length) : shown.length + ' of ' + rows.length;
    lines.push(title + ' (' + count + ')');
    if (!rows.length) {
      section.append(element('p', 'empty', isGroup ? 'No group occurrences found.' : 'No nearby meters within the correction limit.'));
      return;
    }
    const details = element('details', 'similar');
    details.open = isGroup;
    details.append(element('summary', '', title + ' (' + count + ')'));
    const list = element('ol', 'match-list');
    shown.forEach((row, index) => {
      const item = element('li');
      const name = element('strong', '', row.meter.name);
      name.lang = 'ml';
      const description = isGroup ? 'Syllables ' + row.start + '–' + row.end :
        row.edits.length + (row.edits.length === 1 ? ' correction' : ' corrections') + ' · ' + row.edits.map(describeEdit).join(', ');
      const detail = row.meter.letters + ' syllables · ' + description;
      item.append(name, element('div', 'detail', detail));
      list.append(item);
      lines.push((index + 1) + '. ' + row.meter.name + ' · ' + detail);
    });
    details.append(list);
    section.append(details);
  }

  function renderLine(text, lineNumber, options) {
    const section = element('article', 'result-line');
    const lines = ['Line ' + lineNumber + ' · ' + text];
    const meta = element('p', 'result-meta', 'Line ' + lineNumber);
    section.append(meta);
    const verseEcho = element('p', 'verse-echo', text);
    if (mode !== 'pattern') verseEcho.lang = 'ml';
    try {
      const pattern = mode === 'pattern' ? Vrutham.readPattern(text) : Vrutham.scan(text, options.weak);
      meta.textContent += ' · ' + pattern.length + (pattern.length === 1 ? ' syllable' : ' syllables');
      const isGroup = mode === 'group';
      const meter = isGroup ? meterCatalog.find(row => row.pattern === pattern) : Vrutham.identify(pattern);
      const title = meter?.name ?? (isGroup ? 'Letter-group search' : 'No matching meter');
      const name = element('h3', 'result-name', title);
      if (meter) name.lang = 'ml';
      section.append(name, verseEcho, scansion(pattern));
      lines.push(title, 'Pattern · ' + pattern + ' (' + pattern.length + ')');
      if (!isGroup && meter && !isMeterMatch(meter, pattern) {
        const note = 'Matched with a flexible final syllable.';
        section.append(element('p', 'hint', note));
        lines.push(note);
      }
      if (isGroup) renderList(section, Vrutham.groups(pattern, options.position), options, lines, true);
      else if (!(meter && options.onlyUnmatched) && options.edits !== 0) {
        renderList(section, Vrutham.nearby(name, pattern, options.edits), options, lines, false);
      }
    } catch (error) {
      section.append(verseEcho, element('p', 'error', error.message));
      lines.push(error.message);
    }
    return {section, text: lines.join('\n')};
  }

function isMeterMatch(meter, actualPattern) {
    if (meter.pattern instanceof RegExp) {
        return meter.pattern.test(actualPattern);
    }
    return meter.pattern === actualPattern;
}  
  
  function resetResults(message) {
    results.replaceChildren(element('p', 'empty', message));
    copyText = '';
    get('copy').disabled = true;
    get('status').textContent = message;
  }

  function analyze() {
    clearTimeout(copyTimer);
    get('copy').textContent = 'Copy results';
    if (!input.value.trim()) {
      resetResults('Enter a verse, pattern or letter group to see its analysis.');
      return;
    }
    if (!form.reportValidity()) return;
    const fragment = document.createDocumentFragment();
    const report = [];
    const options = readOptions();
    input.value.split(/\r\n?|\n/u).forEach((line, index) => {
      if (!line.trim()) return;
      const result = renderLine(line.trim(), index + 1, options);
      fragment.append(result.section);
      report.push(result.text);
    });
    results.replaceChildren(fragment);
    copyText = report.join('\n\n');
    get('copy').disabled = false;
    get('status').textContent = 'Analyzed ' + report.length + (report.length === 1 ? ' line.' : ' lines.');
  }

  function updateControls() {
    const group = mode === 'group';
    get('position-field').hidden = !group;
    get('weak-field').hidden = get('unmatched-field').hidden = mode !== 'verse';
    get('edits-field').hidden = get('edits').disabled = group;
    get('custom-field').hidden = get('custom-limit').disabled = get('limit').value !== 'custom';
    get('input-label').textContent = prompts[mode][0];
    get('input-hint').textContent = prompts[mode][1];
    input.lang = mode === 'pattern' ? 'en' : 'ml';
    input.placeholder = examples[mode];
  }

  form.addEventListener('submit', event => { event.preventDefault(); analyze(); });
  form.addEventListener('change', event => {
    if (event.target === input) return;
    if (event.target.name === 'mode') {
      drafts[mode] = input.value;
      mode = event.target.value;
      input.value = drafts[mode];
    }
    updateControls();
    analyze();
  });
  form.addEventListener('invalid', event => {
    if (get('options').contains(event.target)) get('options').open = true;
  }, true);
  input.addEventListener('input', () => resetResults('Select Find meter to analyze your input.'));
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      form.requestSubmit();
    }
  });
  get('example').addEventListener('click', () => { input.value = examples[mode]; analyze(); });
  get('clear').addEventListener('click', () => { input.value = ''; analyze(); input.focus(); });
  get('copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(copyText);
      get('copy').textContent = 'Copied';
      get('status').textContent = 'Analysis copied.';
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => { get('copy').textContent = 'Copy results'; }, 1800);
    } catch {
      // Clipboard access may be disabled locally or by the browser's permissions.
      const manual = element('textarea');
      manual.value = copyText;
      manual.readOnly = true;
      manual.setAttribute('aria-label', 'Analysis to copy');
      const dialog = element('dialog');
      const close = element('button', 'primary', 'Close');
      close.addEventListener('click', () => dialog.close());
      dialog.addEventListener('close', () => dialog.remove());
      dialog.append(element('p', '', 'Use your browser’s Copy command to copy this analysis.'), manual, close);
      document.body.append(dialog);
      dialog.showModal();
      manual.select();
    }
  });
  get('open-guide').addEventListener('click', () => get('guide').showModal());
  updateControls();
  analyze();
})();
