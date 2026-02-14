import fs from 'fs';
import { parseSelectorParts, buildNestedStructure } from '../lib/selectors.js';
import { getOutputPath } from '../lib/output.js';

function processRule(rule, indent = '') {
  const nestedRules = rule.nodes.filter((n) => n.type === 'rule');
  const decls = rule.nodes.filter((n) => n.type === 'decl');

  // Already nested (uses &) - pass through verbatim to preserve structure
  if (rule.selector.trim().startsWith('&')) {
    const childIndent = `${indent}  `;
    const nestedOutput = nestedRules.map((nr) => processRule(nr, childIndent)).filter(Boolean).join('\n\n');
    const lines = [];
    lines.push(`${indent}${rule.selector} {`);
    decls.forEach((d) => {
      const imp = d.important ? ' !important' : '';
      lines.push(`${childIndent}${d.prop}: ${d.value}${imp};`);
    });
    if (nestedOutput) lines.push(nestedOutput);
    lines.push(`${indent}}`);
    return lines.join('\n');
  }

  // Flat selector - transform to nested structure (children use indent='' so buildNestedStructure can add it)
  const nestedOutput = nestedRules.map((nr) => processRule(nr, '')).filter(Boolean).join('\n\n');
  const allParts = parseSelectorParts(rule.selector);
  return allParts.map((parts) => buildNestedStructure(parts, decls, nestedOutput)).join('\n');
}

function processNode(node, indent = '') {
  if (node.type === 'rule') {
    return processRule(node);
  }
  if (node.type === 'atrule') {
    const params = node.params || '';
    const atRuleHeader = `@${node.name}${params ? ` ${params}` : ''}`;
    // @import and @charset don't use blocks - output as statement only
    if (node.name === 'import' || node.name === 'charset') {
      return `${indent}${atRuleHeader};\n`;
    }
    const childResults = [];
    node.each((child) => {
      const result = processNode(child, `${indent}  `);
      if (result) childResults.push(result);
    });
    const body = childResults.join('\n\n');
    if (body) {
      const indentedBody = body.split('\n').map((line) => `${indent}  ${line}`).join('\n');
      return `${indent}${atRuleHeader} {\n${indentedBody}\n${indent}}\n`;
    }
    return `${indent}${atRuleHeader} {}\n`;
  }
  if (node.type === 'comment') {
    return `${indent}${node.toString()}\n`;
  }
  return '';
}

/**
 * Transforms flat selectors to nested structure.
 * Writes output to outputPath (default: {filename}_cleanedup.css)
 */
export function runNestSelectors(root, filePath, outputPath = null) {
  let output = '';
  root.each((node) => {
    const result = processNode(node);
    if (result) {
      output += result;
      if (!result.endsWith('\n')) output += '\n';
    }
  });

  const outPath = outputPath ?? getOutputPath(filePath);
  fs.writeFileSync(outPath, output.trimEnd(), 'utf8');
  console.log(`Output written to ${outPath}`);
}
