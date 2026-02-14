# CSS Cleanup Tool

A modular CLI tool for transforming and cleaning up CSS files. Supports nesting selectors, merging duplicates, and consolidating media queries.

## Usage

```bash
node scripts/css-cleanup-tool/index.js [command] <file.css>
```

Or via npm:

```bash
npm run css-cleanup-tool -- [command] <file.css>
```

## Commands

| Command | Description |
|---------|-------------|
| `info` | Output basic info about the CSS file (default when no command specified) |
| `nest-selectors` | Transform flat selectors to nested structure |
| `combine` | Merge duplicate selectors into a single nested structure |
| `mergeMQ` | Merge duplicate media queries and move them to end of file (smallest to largest) |
| `pipeline` | Run all transforms sequentially: nest-selectors → combine → mergeMQ |

## Examples

### Get file info (default)
```bash
node scripts/css-cleanup-tool/index.js express/code/blocks/ax-columns/ax-columns.css
```

### Run a single transform
```bash
node scripts/css-cleanup-tool/index.js nest-selectors express/code/blocks/ax-columns/ax-columns.css
```

Output is written to `{filename}_cleanedup.css` (e.g. `ax-columns_cleanedup.css`).

### Run all transforms sequentially (pipeline)

**Recommended:** Use the `pipeline` command to run all transforms in one go. This is the convenience command that runs each transform in sequence, piping each step's output into the next:

```bash
# Via node
node scripts/css-cleanup-tool/index.js pipeline express/code/blocks/ax-columns/ax-columns.css

# Via npm
npm run css-cleanup-tool -- pipeline express/code/blocks/ax-columns/ax-columns.css
```

This runs nest-selectors → combine → mergeMQ and writes the final result to `ax-columns_cleanedup.css`.

### Run each transform manually

Each command writes to `{filename}_cleanedup.css`. Running steps manually will create nested `_cleanedup` filenames (e.g. `file_cleanedup_cleanedup.css`). For a full cleanup run, use the `pipeline` command instead.

## File Structure

```
scripts/css-cleanup-tool/
├── index.js              # CLI entry point, command dispatch
├── README.md             # This file
├── lib/                  # Shared utilities
│   ├── parse-css.js      # CSS parsing
│   ├── selectors.js      # Selector parsing & nesting logic
│   ├── combine-tree.js   # Selector tree for combine transform
│   ├── media-query.js    # Media query sort keys
│   └── output.js         # Output path helpers
└── commands/             # Command implementations
    ├── info.js
    ├── nest-selectors.js
    ├── combine.js
    └── mergeMQ.js
```

## Transform Details

### nest-selectors
Converts flat CSS selectors to nested form using `&`:
- `.section .ax-columns` → `.section { & .ax-columns { } }`
- Handles multiple classes, pseudos, and combinators

### combine
Merges duplicate selectors so each root-level selector appears only once:
- Multiple `.section { }` blocks become one with all rules nested inside
- Preserves cascade order via insert order

### mergeMQ
- Merges duplicate `@media` rules with the same condition
- Moves all media queries to the end of the file
- Sorts by viewport: max-width (smallest) → ranges → min-width (largest)
