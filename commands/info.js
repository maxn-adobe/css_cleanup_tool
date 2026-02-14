import fs from 'fs';

/**
 * Outputs basic info about the CSS file to the console.
 * Reports: file size, rule count, declaration count, at-rule breakdown.
 */
export function runInfo(root, filePath) {
  let rules = 0;
  let declarations = 0;
  const atRules = {};

  root.walk((node) => {
    if (node.type === 'rule') {
      rules += 1;
      node.walkDecls(() => { declarations += 1; });
    }
    if (node.type === 'atrule') {
      atRules[node.name] = (atRules[node.name] || 0) + 1;
    }
  });

  const stats = fs.statSync(filePath);
  const sizeKB = (stats.size / 1024).toFixed(2);

  console.log(`\nCSS File: ${filePath}`);
  console.log(`Size: ${sizeKB} KB`);
  console.log(`Rules: ${rules}`);
  console.log(`Declarations: ${declarations}`);
  if (Object.keys(atRules).length > 0) {
    console.log('At-rules:');
    Object.entries(atRules).sort((a, b) => b[1] - a[1]).forEach(([name, count]) => {
      console.log(`  @${name}: ${count}`);
    });
  }
  console.log('');
}
