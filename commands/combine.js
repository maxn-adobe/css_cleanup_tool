import fs from 'fs';
import postcss from 'postcss';
import {
  buildCombinedTree,
  serializeSelectorTree,
  serializeAtRuleContent,
} from '../lib/combine-tree.js';
import { getOutputPath } from '../lib/output.js';

/**
 * Splits root into segments: alternating runs of rules and at-rules in document order.
 * Returns [{ type: 'rules', nodes }, { type: 'atrule', node }, ...].
 */
function segmentByDocumentOrder(root) {
  const segments = [];
  let ruleRun = [];

  root.each((node) => {
    if (node.type === 'atrule') {
      if (ruleRun.length > 0) {
        segments.push({ type: 'rules', nodes: ruleRun });
        ruleRun = [];
      }
      segments.push({ type: 'atrule', node });
    } else if (node.type === 'rule') {
      ruleRun.push(node);
    }
  });
  if (ruleRun.length > 0) {
    segments.push({ type: 'rules', nodes: ruleRun });
  }
  return segments;
}

/**
 * Merges duplicate selectors into a single nested structure.
 * Preserves document order so rules that originally appeared after a media query
 * still override that media query (avoids cascade bugs when mergeMQ moves media).
 * Writes output to outputPath (default: {filename}_cleanedup.css)
 */
export function runCombine(root, filePath, outputPath = null) {
  const outputParts = [];
  const earlyImports = []; // @import and @charset must be at top

  const segments = segmentByDocumentOrder(root);

  for (const seg of segments) {
    if (seg.type === 'atrule') {
      const node = seg.node;
      const params = node.params || '';
      const atRuleHeader = `@${node.name}${params ? ` ${params}` : ''}`;
      if (node.name === 'import' || node.name === 'charset') {
        earlyImports.push(`${atRuleHeader};`);
        continue;
      }
      const atBody = serializeAtRuleContent(node);
      outputParts.push(atBody ? `${atRuleHeader} {\n${atBody}\n}` : `${atRuleHeader} {}`);
      continue;
    }
    if (seg.type === 'rules' && seg.nodes.length > 0) {
      const segmentRoot = postcss.root();
      seg.nodes.forEach((n) => segmentRoot.append(n.clone()));
      const tree = buildCombinedTree(segmentRoot);
      const body = tree.children
        .sort((a, b) => a.insertOrder - b.insertOrder)
        .map((c) => serializeSelectorTree(c, ''))
        .filter(Boolean)
        .join('\n\n');
      if (body) outputParts.push(body);
    }
  }

  const finalParts = [...earlyImports];
  finalParts.push(...outputParts);
  const output = finalParts.join('\n\n');
  const outPath = outputPath ?? getOutputPath(filePath);
  fs.writeFileSync(outPath, output.trimEnd(), 'utf8');
  console.log(`Output written to ${outPath}`);
}
