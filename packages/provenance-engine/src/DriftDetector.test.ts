import { describe, expect, test } from 'bun:test';
import { ProvenanceStore } from './ProvenanceStore';
import { DriftDetector } from './DriftDetector';
import { hashText } from './hash';

const actor = {
  id: 'word-import',
  kind: 'system' as const,
  name: 'Word Import',
};

describe('DriftDetector', () => {
  test('ignores clauses whose imported text matches the provenance log', () => {
    const store = new ProvenanceStore([
      {
        id: 'clause-a-inserted',
        kind: 'clause_inserted',
        clauseId: 'clause-a',
        at: '2026-04-20T12:00:00.000Z',
        actor,
        origin: 'template',
        contentHash: hashText('Stable clause text'),
      },
    ]);

    const findings = new DriftDetector().scanClauses(
      [{ clauseId: 'clause-a', text: 'Stable clause text' }],
      store,
      actor
    );

    expect(findings).toHaveLength(0);
    expect(store.exportLog()).toHaveLength(1);
  });

  test('records external drift when imported text no longer matches the log', () => {
    const store = new ProvenanceStore([
      {
        id: 'clause-a-inserted',
        kind: 'clause_inserted',
        clauseId: 'clause-a',
        at: '2026-04-20T12:00:00.000Z',
        actor,
        origin: 'template',
        contentHash: hashText('Stable clause text'),
      },
    ]);

    const findings = new DriftDetector().scanClauses(
      [{ clauseId: 'clause-a', text: 'Stable clause text changed in Word.' }],
      store,
      actor
    );

    expect(findings).toHaveLength(1);
    expect(findings[0]).toEqual({
      clauseId: 'clause-a',
      previousHash: hashText('Stable clause text'),
      currentHash: hashText('Stable clause text changed in Word.'),
    });
    const log = store.exportLog();
    expect(log[log.length - 1]?.kind).toBe('external_edit_detected');
  });
});
