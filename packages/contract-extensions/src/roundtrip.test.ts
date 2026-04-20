import { describe, expect, test } from 'bun:test';
import { createStarterKit } from '@eigenpal/docx-core/prosemirror/extensions/StarterKit';
import { ExtensionManager } from '@eigenpal/docx-core/prosemirror/extensions/ExtensionManager';
import { toProseDoc } from '@eigenpal/docx-core/prosemirror/conversion/toProseDoc';
import { fromProseDoc } from '@eigenpal/docx-core/prosemirror/conversion/fromProseDoc';
import type { Document } from '@eigenpal/docx-core/types/document';
import { createStarterContractKit } from './StarterContractKit';

describe('contract extension round-trip', () => {
  test('maps block SDT clause tags into clause nodes and back', () => {
    const document: Document = {
      package: {
        document: {
          content: [
            {
              type: 'blockSdt',
              properties: {
                sdtType: 'group',
                tag: 'clause:test-clause',
              },
              metadata: {
                clauseType: 'payment_terms',
                provenanceSummary: {
                  origin: 'human',
                },
              },
              content: [
                {
                  type: 'paragraph',
                  content: [
                    {
                      type: 'run',
                      content: [
                        {
                          type: 'text',
                          text: 'Buyer shall pay within 30 days.',
                        },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      },
    };

    const manager = new ExtensionManager([...createStarterKit(), ...createStarterContractKit()]);
    manager.buildSchema();
    manager.initializeRuntime();

    const pmDoc = toProseDoc(document, { schema: manager.getSchema() });
    const clause = pmDoc.firstChild;

    expect(clause?.type.name).toBe('clause');
    expect(clause?.attrs.clauseId).toBe('test-clause');
    expect(clause?.attrs.clauseType).toBe('payment_terms');

    const roundTripped = fromProseDoc(pmDoc, document);
    const firstBlock = roundTripped.package.document.content[0];

    expect(firstBlock?.type).toBe('blockSdt');
    if (firstBlock?.type === 'blockSdt') {
      expect(firstBlock.properties.tag).toBe('clause:test-clause');
      expect(firstBlock.metadata?.clauseType).toBe('payment_terms');
    }
  });
});
