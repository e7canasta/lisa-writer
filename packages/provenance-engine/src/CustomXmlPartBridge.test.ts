import { describe, expect, test } from 'bun:test';
import type { Document } from '@eigenpal/docx-core/types/document';
import { CustomXmlPartBridge } from './CustomXmlPartBridge';
import { ProvenanceStore } from './ProvenanceStore';

describe('CustomXmlPartBridge', () => {
  test('writes and reads the provenance log from custom XML parts', () => {
    const store = new ProvenanceStore([
      {
        id: 'evt-1',
        kind: 'clause_inserted',
        clauseId: 'clause-1',
        at: '2026-04-20T00:00:00.000Z',
        actor: {
          id: 'system',
          kind: 'system',
        },
        origin: 'human',
        contentHash: 'abc123',
      },
    ]);

    const document: Document = {
      package: {
        document: {
          content: [],
        },
      },
    };

    const bridge = new CustomXmlPartBridge();
    bridge.writeLogToDocument(document, store.exportLog());

    const restored = bridge.readLogFromDocument(document);
    expect(restored).toHaveLength(1);
    expect(restored[0]?.clauseId).toBe('clause-1');
    expect(restored[0]?.kind).toBe('clause_inserted');
  });
});
