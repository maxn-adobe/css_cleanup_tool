import path from 'path';

/**
 * Returns the output path for a given input file.
 * Appends _cleanedup before the extension (e.g. file.css -> file_cleanedup.css)
 * @param {string} filePath - Input file path
 * @returns {string} Output file path
 */
export function getOutputPath(filePath) {
  const { dir, name, ext } = path.parse(filePath);
  return path.join(dir, `${name}_cleanedup${ext}`);
}
