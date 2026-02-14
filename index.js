import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { parseCSS } from './lib/parse-css.js';
import { runInfo } from './commands/info.js';
import { runNestSelectors } from './commands/nest-selectors.js';
import { runCombine } from './commands/combine.js';
import { runMergeMQ } from './commands/mergeMQ.js';
import { getOutputPath } from './lib/output.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const COMMANDS = {
  info: 'Output basic info about the CSS file (default)',
  'nest-selectors': 'Transform flat selectors to nested structure and write _cleanedup file',
  combine: 'Merge duplicate selectors into a single nested structure (no duplicates)',
  mergeMQ: 'Merge duplicate media queries and move them to end of file (smallest to largest)',
  pipeline: 'Run nest-selectors → combine → mergeMQ sequentially (full cleanup)',
};

function parseArgs() {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    return { command: 'info', file: null };
  }
  if (args.length === 1) {
    return { command: 'info', file: args[0] };
  }
  return { command: args[0], file: args[1] };
}

function runPipeline(filePath) {
  const outputPath = getOutputPath(filePath);
  let currentFile = filePath;

  ['nest-selectors', 'combine', 'mergeMQ'].forEach((cmd) => {
    const cssContent = fs.readFileSync(currentFile, 'utf8');
    const parseResult = parseCSS(cssContent, currentFile);

    if (!parseResult.success) {
      console.error(`Parse error at step ${cmd}:`, parseResult.error?.reason);
      process.exit(1);
    }

    const { root } = parseResult;

    switch (cmd) {
      case 'nest-selectors':
        runNestSelectors(root, currentFile, outputPath);
        break;
      case 'combine':
        runCombine(root, currentFile, outputPath);
        break;
      case 'mergeMQ':
        runMergeMQ(root, currentFile, outputPath);
        break;
      default:
        break;
    }

    currentFile = outputPath;
  });

  console.log(`\nPipeline complete. Final output: ${outputPath}`);
}

function main() {
  const { command, file } = parseArgs();

  if (!file) {
    const scriptName = path.basename(__dirname);
    console.log(`Usage: node ${scriptName}/index.js [command] <file.css>`);
    console.log('\nCommands:');
    Object.entries(COMMANDS).forEach(([cmd, desc]) => {
      console.log(`  ${cmd.padEnd(16)} ${desc}`);
    });
    console.log('\nSee README.md for pipeline example and full documentation.');
    process.exit(1);
  }

  const cssContent = fs.readFileSync(file, 'utf8');
  const parseResult = parseCSS(cssContent, file);

  if (!parseResult.success) {
    console.error('Parse error:', parseResult.error?.reason);
    process.exit(1);
  }

  const { root } = parseResult;

  switch (command) {
    case 'info':
      runInfo(root, file);
      break;
    case 'nest-selectors':
      runNestSelectors(root, file);
      break;
    case 'combine':
      runCombine(root, file);
      break;
    case 'mergeMQ':
      runMergeMQ(root, file);
      break;
    case 'pipeline':
      runPipeline(file);
      break;
    default:
      console.error(`Unknown command: ${command}`);
      console.log('Available commands:', Object.keys(COMMANDS).join(', '));
      process.exit(1);
  }
}

main();
