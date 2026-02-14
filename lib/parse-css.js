import postcss from 'postcss';

/**
 * Parses CSS content into a PostCSS AST.
 * @param {string} cssContent - Raw CSS string
 * @param {string} filePath - Path to the file (for source maps)
 * @returns {{ success: boolean, root?: object, error?: object }}
 */
export function parseCSS(cssContent, filePath) {
  try {
    const root = postcss.parse(cssContent, { from: filePath });
    return { success: true, root };
  } catch (err) {
    if (err.name === 'CssSyntaxError') {
      return {
        success: false,
        error: {
          reason: err.reason,
          line: err.line,
          column: err.column,
          source: err.showSourceCode(),
        },
      };
    }
    throw err;
  }
}
