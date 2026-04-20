import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { carnnotCaseOrder, carnnotCases } from '../src/demo-data';
import { inspectDocxFile } from './inspect-docx';

const rootDir = fileURLToPath(new URL('../', import.meta.url));

async function main(): Promise<void> {
  for (const caseId of carnnotCaseOrder) {
    const caseDef = carnnotCases[caseId];
    const inputPath = path.join(rootDir, 'public', caseDef.samplePath.replace(/^\//, ''));
    const outputDir = path.join(rootDir, 'public', caseDef.inspectedBasePath.replace(/^\//, ''));
    await inspectDocxFile(inputPath, outputDir);
  }
}

await main();
