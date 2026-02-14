import fs from 'fs';
import postcss from 'postcss';
import {
  buildCombinedTree,
  serializeSelectorTree,
  serializeAtRuleContent,
} from '../lib/combine-tree.js';
import { getOutputPath } from '../lib/output.js';

/**
 * Merges duplicate selectors into a single nested structure.
 * No duplicate root-level selectors; shared paths are merged.
 * Writes output to outputPath (default: {filename}_cleanedup.css)
 */
export function runCombine(root, filePath, outputPath = null) {
  const outputParts = [];
  const earlyImports = []; // @import and @charset must be at top

  const rootTree = buildCombinedTree(root);
  const rootBody = rootTree.children
    .sort((a, b) => a.insertOrder - b.insertOrder)
    .map((c) => serializeSelectorTree(c, ''))
    .filter(Boolean)
    .join('\n\n');

  root.each((node) => {
    if (node.type === 'atrule') {
      const params = node.params || '';
      const atRuleHeader = `@${node.name}${params ? ` ${params}` : ''}`;
      if (node.name === 'import' || node.name === 'charset') {
        earlyImports.push(`${atRuleHeader};`);
        return;
      }
      const atBody = serializeAtRuleContent(node);
      outputParts.push(atBody ? `${atRuleHeader} {\n${atBody}\n}` : `${atRuleHeader} {}`);
    }
  });

  const finalParts = [...earlyImports];
  if (rootBody) finalParts.push(rootBody);
  finalParts.push(...outputParts);
  const output = finalParts.join('\n\n');
  const outPath = outputPath ?? getOutputPath(filePath);
  fs.writeFileSync(outPath, output.trimEnd(), 'utf8');
  console.log(`Output written to ${outPath}`);
}
