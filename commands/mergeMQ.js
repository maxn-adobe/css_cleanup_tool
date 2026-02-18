import fs from 'fs';
import postcss from 'postcss';
import { getMediaQuerySortKey } from '../lib/media-query.js';
import { getOutputPath } from '../lib/output.js';

/**
 * Merges duplicate media queries and preserves document order (each merged block
 * is emitted at the position of its first occurrence). This avoids cascade bugs
 * where rules that originally appeared after a media query would be overridden
 * when media were moved to the end of the file.
 * Writes output to outputPath (default: {filename}_cleanedup.css)
 */
export function runMergeMQ(root, filePath, outputPath = null) {
  const mediaByParams = new Map(); // params -> { atRule, firstIndex }
  const items = []; // { type: 'rule'|'atrule', index, node }

  root.each((node, i) => {
    if (node.type === 'atrule' && node.name === 'media') {
      const params = (node.params || '').trim();
      if (!mediaByParams.has(params)) {
        const atRule = postcss.atRule({ name: 'media', params });
        mediaByParams.set(params, { atRule, firstIndex: i });
      }
      const merged = mediaByParams.get(params);
      node.each((child) => {
        merged.atRule.append(child.clone());
      });
    } else {
      items.push({ type: node.type === 'rule' ? 'rule' : 'atrule', index: i, node: node.clone() });
    }
  });

  const mediaList = [...mediaByParams.entries()].map(([params, { atRule, firstIndex }]) => ({
    params,
    atRule,
    firstIndex,
  }));

  const byIndex = [
    ...items.map((it) => ({ index: it.index, type: 'node', node: it.node })),
    ...mediaList.map((m) => ({ index: m.firstIndex, type: 'media', atRule: m.atRule })),
  ].sort((a, b) => a.index - b.index);

  const newRoot = postcss.root();
  byIndex.forEach((entry) => {
    if (entry.type === 'media') {
      newRoot.append(entry.atRule);
    } else {
      newRoot.append(entry.node);
    }
  });

  const output = newRoot.toString();
  const outPath = outputPath ?? getOutputPath(filePath);
  fs.writeFileSync(outPath, output.trimEnd(), 'utf8');
  console.log(`Output written to ${outPath}`);
}
