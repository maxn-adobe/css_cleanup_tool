import selectorParser from 'postcss-selector-parser';

/**
 * Parses a selector string into parts suitable for nesting.
 * Returns an array of parts arrays - one per selector in a comma-separated list.
 * Each parts array: [{ compound: string, combinator?: string }, ...]
 */
export function parseSelectorParts(selectorStr) {
  const root = selectorParser().astSync(selectorStr);
  const allParts = [];

  root.each((selector) => {
    const parts = [];
    const groups = selector.split((node) => node.type === 'combinator');
    groups.forEach((group) => {
      const lastNode = group[group.length - 1];
      const isCombinatorLast = lastNode?.type === 'combinator';
      const compoundNodes = isCombinatorLast ? group.slice(0, -1) : group;
      const combinator = isCombinatorLast ? String(lastNode) : undefined;
      const compound = compoundNodes.map((n) => String(n)).join('');
      parts.push({ compound: compound.trim(), combinator });
    });
    allParts.push(parts);
  });

  return allParts;
}

/**
 * Breaks down a compound selector into base + additional classes/ids + pseudos.
 * Example: ".content.columns-xl-heading" -> { base: ".content", additional: [".columns-xl-heading"], pseudos: [] }
 * Example: ".section:first-child" -> { base: ".section", additional: [], pseudos: [":first-child"] }
 */
export function parseCompound(compoundStr) {
  const root = selectorParser().astSync(compoundStr);
  const segments = [];

  root.each((selector) => {
    selector.each((node) => {
      if (node.type === 'combinator') return;
      segments.push({ type: node.type, value: String(node) });
    });
  });

  const selectors = segments.filter((s) => ['class', 'id', 'tag', 'attribute'].includes(s.type));
  const pseudos = segments.filter((s) => s.type === 'pseudo').map((s) => s.value);
  const base = selectors[0]?.value || pseudos[0] || compoundStr;
  const additional = selectors.slice(1).map((s) => s.value);
  const additionalPseudos = selectors.length > 0 ? pseudos : pseudos.slice(1);
  return { base, additional, pseudos: additionalPseudos };
}

/**
 * Extracts the sequence of selector "steps" from parts - each step is the selector
 * string for one level of nesting. Used for combine transform to match/merge.
 */
export function getSelectorSteps(parts) {
  const steps = [];
  parts.forEach((part, i) => {
    const { compound, combinator } = part;
    const { base, additional, pseudos } = parseCompound(compound);

    if (i === 0) {
      steps.push(base);
    }
    additional.forEach((cls) => {
      const mod = cls.startsWith('.') || cls.startsWith('#') ? cls : `.${cls}`;
      steps.push(`&${mod}`);
    });
    pseudos.forEach((pseudo) => {
      steps.push(`&${pseudo}`);
    });
    if (i < parts.length - 1 && combinator) {
      const nextPart = parts[i + 1];
      const { base: nextBase } = parseCompound(nextPart.compound);
      const combTrimmed = combinator?.trim() || ' ';
      const combStr = combTrimmed === ' ' ? ' ' : ` ${combTrimmed} `;
      steps.push(`&${combStr}${nextBase}`);
    }
  });
  return steps;
}

/**
 * Builds nested CSS structure from parsed selector parts with declarations.
 * Handles multiple classes (e.g. .content.columns-xl-heading) and pseudos.
 * Optional nestedContent is inserted at innermost level (for preserving nested rules).
 */
export function buildNestedStructure(parts, declarations = [], nestedContent = '') {
  if (parts.length === 0) return '';

  const lines = [];
  let depth = 0;

  parts.forEach((part, i) => {
    const { compound, combinator } = part;
    const { base, additional, pseudos } = parseCompound(compound);
    const indent = () => '  '.repeat(depth);

    if (i === 0) {
      lines.push(`${indent()}${base} {`);
      depth += 1;
    }

    additional.forEach((cls) => {
      const mod = cls.startsWith('.') || cls.startsWith('#') ? cls : `.${cls}`;
      lines.push(`${indent()}&${mod} {`);
      depth += 1;
    });

    pseudos.forEach((pseudo) => {
      lines.push(`${indent()}&${pseudo} {`);
      depth += 1;
    });

    if (i < parts.length - 1 && combinator) {
      const nextPart = parts[i + 1];
      const { base: nextBase } = parseCompound(nextPart.compound);
      const combTrimmed = combinator?.trim() || ' ';
      const combStr = combTrimmed === ' ' ? ' ' : ` ${combTrimmed} `;
      lines.push(`${indent()}&${combStr}${nextBase} {`);
      depth += 1;
    }
  });

  const declIndent = '  '.repeat(depth);
  declarations.forEach((d) => {
    const important = d.important ? ' !important' : '';
    lines.push(`${declIndent}${d.prop}: ${d.value}${important};`);
  });

  if (nestedContent) {
    const nestedIndent = '  '.repeat(depth);
    const indentedNested = nestedContent
      .split('\n')
      .map((line) => (line.trim() ? `${nestedIndent}${line}` : ''))
      .filter(Boolean)
      .join('\n');
    if (indentedNested) lines.push(indentedNested);
  }

  while (depth > 0) {
    depth -= 1;
    lines.push(`${'  '.repeat(depth)}}`);
  }

  return lines.join('\n');
}
