import { describe, expect, test } from 'bun:test';
import JSZip from 'jszip';
import { createEmptyDocument } from '../utils/createDocument';
import { createDocx } from './rezip';
import { RELATIONSHIP_TYPES } from './relsParser';

describe('custom XML round-trip packaging', () => {
  test('adds customXml parts and document relationships when saving a new docx', async () => {
    const document = createEmptyDocument();
    document.package.customXmlParts = new Map([
      ['customXml/contractGraph.xml', '<contractGraph version="1"/>\n'],
    ]);

    const buffer = await createDocx(document);
    const zip = await JSZip.loadAsync(buffer);
    const relsXml = await zip.file('word/_rels/document.xml.rels')?.async('text');
    const customXml = await zip.file('customXml/contractGraph.xml')?.async('text');

    expect(customXml).toContain('<contractGraph');
    expect(relsXml).toContain(RELATIONSHIP_TYPES.customXml);
    expect(relsXml).toContain('Target="../customXml/contractGraph.xml"');
  });
});
