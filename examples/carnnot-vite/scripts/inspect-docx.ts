import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import JSZip from 'jszip';

const INSPECTED_PARTS = [
  '[Content_Types].xml',
  'word/document.xml',
  'word/_rels/document.xml.rels',
  'customXml/contractGraph.xml',
] as const;

async function writeZipEntry(zip: JSZip, entryPath: string, outputDir: string): Promise<void> {
  const file = zip.file(entryPath);
  if (!file) return;

  const outputPath = path.join(outputDir, entryPath);
  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, await file.async('nodebuffer'));
}

export async function inspectDocxFile(inputPath: string, outputDir: string): Promise<void> {
  await rm(outputDir, { recursive: true, force: true });
  await mkdir(outputDir, { recursive: true });

  const zip = await JSZip.loadAsync(await readFile(inputPath));
  await Promise.all(INSPECTED_PARTS.map((entryPath) => writeZipEntry(zip, entryPath, outputDir)));
}

