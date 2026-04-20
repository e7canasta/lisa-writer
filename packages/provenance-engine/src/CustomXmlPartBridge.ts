import type { Document } from '@eigenpal/docx-core/types/document';
import type { ProvenanceEvent } from './types';

export const CONTRACT_GRAPH_PART_PATH = 'customXml/contractGraph.xml';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function unescapeXml(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

export class CustomXmlPartBridge {
  buildCustomXmlPart(log: ProvenanceEvent[]): string {
    const payload = escapeXml(JSON.stringify({ version: 1, events: log }));
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><contractGraph version="1"><payload>${payload}</payload></contractGraph>`;
  }

  parseCustomXmlPart(xml: string): ProvenanceEvent[] {
    const match = xml.match(/<payload>([\s\S]*?)<\/payload>/);
    if (!match) return [];

    const decoded = JSON.parse(unescapeXml(match[1])) as { events?: ProvenanceEvent[] };
    return decoded.events ?? [];
  }

  readLogFromDocument(document: Document): ProvenanceEvent[] {
    const xml = document.package.customXmlParts?.get(CONTRACT_GRAPH_PART_PATH);
    return xml ? this.parseCustomXmlPart(xml) : [];
  }

  writeLogToDocument(document: Document, log: ProvenanceEvent[]): Document {
    const nextParts = new Map(document.package.customXmlParts ?? []);
    nextParts.set(CONTRACT_GRAPH_PART_PATH, this.buildCustomXmlPart(log));
    document.package.customXmlParts = nextParts;
    return document;
  }
}
