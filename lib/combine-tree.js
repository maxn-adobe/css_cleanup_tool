import { parseSelectorParts, parseCompound, getSelectorSteps } from './selectors.js';

function createSelectorNode(selector) {
  return { selector, declarations: [], children: [], insertOrder: 0 };
}

function findChild(node, selector) {
  return node.children.find((c) => c.selector === selector);
}

function findOrCreateChild(node, selector, insertOrder) {
  const existing = findChild(node, selector);
  if (existing) return existing;
  const child = createSelectorNode(selector);
  child.insertOrder = insertOrder;
  node.children.push(child);
  return child;
}

export function findOrCreatePath(tree, steps, insertOrder) {
  let current = tree;
  steps.forEach((step, i) => {
    const order = insertOrder + i / 1000;
    current = findOrCreateChild(current, step, order);
  });
  return current;
}

export function addDeclarations(node, declarations) {
  declarations.forEach((d) => {
    node.declarations.push({ prop: d.prop, value: d.value, important: d.important });
  });
}

export function serializeSelectorTree(node, indent = '') {
  const lines = [];
  const selector = node.selector;
  const hasContent = node.declarations.length > 0 || node.children.length > 0;

  if (!hasContent) return '';

  lines.push(`${indent}${selector} {`);
  node.declarations.forEach((d) => {
    const imp = d.important ? ' !important' : '';
    lines.push(`${indent}  ${d.prop}: ${d.value}${imp};`);
  });
  node.children.forEach((child) => {
    const childOutput = serializeSelectorTree(child, `${indent}  `);
    if (childOutput) lines.push(childOutput);
  });
  lines.push(`${indent}}`);
  return lines.join('\n');
}

export function buildCombinedTree(container) {
  const tree = createSelectorNode('__root__');
  let orderCounter = 0;

  function processRule(rule, parentPath = []) {
    const currentPath = [...parentPath, rule.selector];
    const decls = rule.nodes.filter((n) => n.type === 'decl');
    const hasNestedRules = rule.some((n) => n.type === 'rule');

    // Add declarations to the tree for this rule (whether it has nested rules or not)
    if (decls.length > 0) {
      const steps = parentPath.length > 0
        ? currentPath
        : getSelectorSteps(parseSelectorParts(rule.selector)[0] || []);
      if (steps.length > 0) {
        const leaf = findOrCreatePath(tree, steps, orderCounter);
        addDeclarations(leaf, decls);
        orderCounter += 1;
      }
    }

    rule.each((child) => {
      if (child.type === 'rule') {
        processRule(child, currentPath);
      }
    });
  }

  container.each((node) => {
    if (node.type === 'rule') {
      processRule(node, []);
    }
  });

  return tree;
}

export function serializeAtRuleContent(container, indent = '  ') {
  const parts = [];
  const tree = buildCombinedTree(container);
  const treeOutput = tree.children
    .sort((a, b) => a.insertOrder - b.insertOrder)
    .map((c) => serializeSelectorTree(c, indent))
    .filter(Boolean)
    .join('\n\n');

  container.each((node) => {
    if (node.type === 'atrule') {
      const params = node.params || '';
      const atRuleHeader = `@${node.name}${params ? ` ${params}` : ''}`;
      const innerContent = serializeAtRuleContent(node, `${indent}  `);
      parts.push(`${indent}${atRuleHeader} {\n${innerContent}\n${indent}}`);
    }
  });

  const result = treeOutput ? [treeOutput, ...parts] : parts;
  return result.join('\n\n');
}
