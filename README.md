# Vrutha Vicharam (വൃത്തവിചാരം)

A browser-based Malayalam poetry meter finder.

[Open Vrutha Vicharam](https://sanpil.github.io/vrutham-finder/)

## Try a verse

Open `https://sanpil.github.io/vrutham-finder/` in a modern browser. The page starts with **മലരേ മലരേ മലരേ മലരേ**. Its 12 syllables scan as `vv- vv- vv- vv-`, matching **തോടകം**. Replace the example with your own verse and select **Find meter**.

- **Verse** scans one Malayalam line per row. **Search options** includes weak internal chillu, the number of results and a correction limit. A correction limit of zero shows the identification alone.
- **Pattern** takes `v` (laghu) and `-` (guru). Spaces and vertical bars are optional separators.
- **Letter group** finds a Malayalam fragment's pattern at the beginning, end or anywhere in a meter. Occurrences may overlap. The reported start and end positions are inclusive and begin at 1.

Each line can contain up to 26 scanned syllables. Expand **Nearby meters** to inspect suggested insertions, deletions and replacements. Use **Copy results** to copy the full displayed analysis, including collapsed suggestions.

## Matching behavior

The identification pass treats the final syllable as flexible and returns the first eligible meter in source order. For example, the one-syllable patterns `v` and `-` both identify as **ഖഗ** under the supplied rule. Group search uses the literal pattern. The catalog retains entries that share a pattern.

Nearby meters are ranked by edit distance. Automatic mode considers catalog lengths within three syllables and uses half the line length, rounded up, as its initial edit limit. An explicit limit above two widens the length window to four syllables. As in the source, a trailing change from laghu to guru is free in a suggested correction.

The browser version normalizes Malayalam text to NFC, rejects malformed or unsupported input per line, and honors an explicit correction limit. The initial display shows up to ten suggestions per line. Choose **Show all** or enter a custom limit in **Search options**.

## Run the tests

With Node.js 22 or newer, run this command from the repository root. It uses only Node's built-in test runner.

```sh
node --test tests/finder.test.cjs
```

The meter catalog is in `docs/catalog.js`, the scanning and matching rules are in `docs/finder.js`, and the browser interface is in `docs/index.html`, `docs/app.js` and `docs/styles.css`.
