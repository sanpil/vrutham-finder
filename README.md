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

Verse and pattern searches accept either weight on the final syllable and show each matching name once in catalog order. For example, `--------` matches **വിദ്യുന്മാല**, **മവിപുല (വിഷമപാദം)** and **അനുഷ്ടുപ്പ് (വിഷമപാദം)**. Letter-group search uses literal patterns and includes overlapping occurrences.

Nearby meters are ranked by edit distance. Automatic mode considers catalog lengths within three syllables and uses half the line length, rounded up, as its initial edit limit. An explicit limit above two widens the length window to four syllables. As in the source, a trailing change from laghu to guru is free in a suggested correction.

The app skips all variants of matched names. For each remaining name it shows the variant with the fewest corrections, using the first in catalog order to break ties. The default limit of five suggestions per line applies after this selection. Choose **Show all** or enter a custom limit in **Search options**.

The browser normalizes Malayalam text to NFC, rejects malformed or unsupported input per line, and honors an explicit correction limit.

The catalog stores 277 individual entries and 19 regular-expression rules for eight-syllable families. The browser expands those rules once at startup into 692 entries, giving 969 entries in the original C# order.

## Run the tests

With Node.js 22 or newer, run this command from the repository root. It uses only Node's built-in test runner.

```sh
node --test tests/finder.test.cjs
```

The meter catalog is in `docs/catalog.js`, the scanning and matching rules are in `docs/finder.js`, and the browser interface is in `docs/index.html`, `docs/app.js` and `docs/styles.css`.
