import fs from 'fs';
import path from 'path';

/**
 * Recursively finds all .css files under a directory.
 * @param {string} dirPath - Directory to search (resolved to absolute)
 * @param {object} options
 * @param {boolean} [options.includeCleanedup=false] - If true, include *_cleanedup.css files
 * @returns {string[]} Absolute paths of matching .css files
 */
export function findCssFiles(dirPath, options = {}) {
  const { includeCleanedup = false } = options;
  const resolved = path.resolve(dirPath);

  if (!fs.existsSync(resolved)) {
    throw new Error(`Directory not found: ${resolved}`);
  }
  const stat = fs.statSync(resolved);
  if (!stat.isDirectory()) {
    throw new Error(`Not a directory: ${resolved}`);
  }

  const results = [];

  function walk(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile() && entry.name.toLowerCase().endsWith('.css')) {
        if (includeCleanedup || !entry.name.endsWith('_cleanedup.css')) {
          results.push(fullPath);
        }
      }
    }
  }

  walk(resolved);
  return results.sort();
}
