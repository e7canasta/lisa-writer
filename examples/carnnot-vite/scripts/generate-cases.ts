import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDocx, createEmptyDocument } from '@eigenpal/docx-core';
import type { BlockContent, Document, Paragraph, Run } from '@eigenpal/docx-core/types/document';
import { buildSdtTag, type ProvenanceOrigin } from '@lisa-writer/contract-extensions';
import {
  CustomXmlPartBridge,
  hashText,
  type ProvenanceEvent,
} from '@lisa-writer/provenance-engine';
import {
  carnnotCaseOrder,
  carnnotCases,
  type DemoArticleDefinition,
  type DemoCaseDefinition,
  type DemoClauseDefinition,
} from '../src/demo-data';
import { inspectDocxFile } from './inspect-docx';

const rootDir = fileURLToPath(new URL('../', import.meta.url));
const publicDir = path.join(rootDir, 'public');
const bridge = new CustomXmlPartBridge();

function createRun(text: string, options: { bold?: boolean } = {}): Run {
  return {
    type: 'run',
    formatting: options.bold ? { bold: true } : undefined,
    content: [{ type: 'text', text }],
  };
}

function createParagraph(
  text: string,
  options: { bold?: boolean; spaceAfter?: number; spaceBefore?: number } = {}
): Paragraph {
  return {
    type: 'paragraph',
    formatting: {
      spaceAfter: options.spaceAfter,
      spaceBefore: options.spaceBefore,
    },
    content: [createRun(text, { bold: options.bold })],
  };
}

function createClauseBlock(clause: DemoClauseDefinition): BlockContent {
  return {
    type: 'blockSdt',
    properties: {
      sdtType: 'group',
      tag: buildSdtTag('clause', clause.clauseId),
      alias: clause.clauseType ?? clause.displayTitle,
    },
    metadata: {
      clauseType: clause.clauseType,
      provenanceSummary: {
        origin: clause.origin,
        label: clause.displayTitle,
        refId: clause.derivedFrom,
      },
    },
    content: [
      createParagraph(clause.displayTitle, { bold: true, spaceAfter: 100 }),
      createParagraph(clause.text, { spaceAfter: 160 }),
    ],
  };
}

function createArticleHeading(article: DemoArticleDefinition): Paragraph {
  return createParagraph(`Article ${article.articleNumber}. ${article.title}`, {
    bold: true,
    spaceBefore: 180,
    spaceAfter: 80,
  });
}

function createArticleBlock(article: DemoArticleDefinition): BlockContent {
  return {
    type: 'blockSdt',
    properties: {
      sdtType: 'group',
      tag: buildSdtTag('article', article.articleId),
      alias: `Article ${article.articleNumber} - ${article.title}`,
    },
    metadata: {
      articleNumber: article.articleNumber,
      title: article.title,
    },
    content: article.clauses.map((clause) => createClauseBlock(clause)),
  };
}

function eventActor(origin: ProvenanceOrigin) {
  if (origin === 'human') {
    return { id: 'carnnot-legal', kind: 'human' as const, name: 'Carnnot Legal' };
  }
  if (origin === 'ai') {
    return { id: 'carnnot-ai-drafter', kind: 'agent' as const, name: 'Carnnot AI Drafter' };
  }
  return { id: 'carnnot-template-engine', kind: 'system' as const, name: 'Carnnot Template Engine' };
}

function buildCaseLog(caseDef: DemoCaseDefinition): ProvenanceEvent[] {
  const events: ProvenanceEvent[] = [];

  for (const article of caseDef.articles) {
    for (const clause of article.clauses) {
      const insertedAt = `2026-04-${10 + events.length}T10:00:00.000Z`;
      const justificationAt = `2026-04-${10 + events.length}T10:05:00.000Z`;
      events.push({
        id: `${clause.clauseId}-inserted`,
        kind: 'clause_inserted',
        clauseId: clause.clauseId,
        at: insertedAt,
        actor: eventActor(clause.origin),
        origin: clause.origin,
        derivedFrom: clause.derivedFrom,
        contentHash: hashText(`${clause.displayTitle} ${clause.text}`),
      });
      events.push({
        id: `${clause.clauseId}-justification`,
        kind: 'justification_added',
        clauseId: clause.clauseId,
        at: justificationAt,
        actor: eventActor(clause.origin),
        text: clause.justification,
      });
    }
  }

  return events;
}

function createCaseDocument(caseDef: DemoCaseDefinition): Document {
  const document = createEmptyDocument();
  document.package.document.content = [
    createParagraph(caseDef.label, { bold: true, spaceAfter: 140 }),
    createParagraph(caseDef.description, { spaceAfter: 180 }),
    ...caseDef.articles.flatMap((article) => [createArticleHeading(article), createArticleBlock(article)]),
  ];
  document.package.properties = {
    title: caseDef.label,
    creator: 'Carnnot Legal Lab',
    description: caseDef.description,
  };

  return bridge.writeLogToDocument(document, buildCaseLog(caseDef));
}

async function writeCase(caseId: keyof typeof carnnotCases): Promise<void> {
  const caseDef = carnnotCases[caseId];
  const document = createCaseDocument(caseDef);
  const buffer = await createDocx(document);
  const outputPath = path.join(publicDir, caseDef.samplePath.replace(/^\//, ''));
  const inspectedPath = path.join(publicDir, caseDef.inspectedBasePath.replace(/^\//, ''));

  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, new Uint8Array(buffer));
  await inspectDocxFile(outputPath, inspectedPath);
}

async function main(): Promise<void> {
  for (const caseId of carnnotCaseOrder) {
    await writeCase(caseId);
  }
}

await main();
