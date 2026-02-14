import fs from 'fs';
import postcss from 'postcss';
import { getMediaQuerySortKey } from '../lib/media-query.js';
import { getOutputPath } from '../lib/output.js';

/**
 * Merges duplicate media queries and moves them to the end of the file.
 * Sorted from smallest to largest viewport (max-width first, then min-width).
 * Writes output to outputPath (default: {filename}_cleanedup.css)
 */
export function runMergeMQ(root, filePath, outputPath = null) {
  const mediaByParams = new Map();
  const nonMediaNodes = [];

  root.each((node) => {
    if (node.type === 'atrule' && node.name === 'media') {
      const params = (node.params || '').trim();
      const key = params;
      if (!mediaByParams.has(key)) {
        mediaByParams.set(key, postcss.atRule({ name: 'media', params }));
      }
      const merged = mediaByParams.get(key);
      node.each((child) => {
        merged.append(child.clone());
      });
    } else {
      nonMediaNodes.push(node.clone());
    }
  });

  const newRoot = postcss.root();
  nonMediaNodes.forEach((n) => newRoot.append(n));

  const sortedMedia = [...mediaByParams.entries()]
    .sort((a, b) => {
      const keyA = getMediaQuerySortKey(a[0]);
      const keyB = getMediaQuerySortKey(b[0]);
      for (let i = 0; i < Math.max(keyA.length, keyB.length); i += 1) {
        const va = keyA[i] ?? 0;
        const vb = keyB[i] ?? 0;
        if (va !== vb) return va - vb;
      }
      return 0;
    });

  sortedMedia.forEach(([, atRule]) => {
    newRoot.append(atRule);
  });

  const output = newRoot.toString();
  const outPath = outputPath ?? getOutputPath(filePath);
  fs.writeFileSync(outPath, output.trimEnd(), 'utf8');
  console.log(`Output written to ${outPath}`);
}
