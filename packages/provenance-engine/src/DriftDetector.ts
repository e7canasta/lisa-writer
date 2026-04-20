import type { Node as PMNode } from 'prosemirror-model';
import { createStableId, collectClauseNodes, getClauseText } from '@lisa-writer/contract-extensions';
import { ProvenanceStore } from './ProvenanceStore';
import { hashText } from './hash';
import type { Actor } from './types';

export interface DriftFinding {
  clauseId: string;
  previousHash?: string;
  currentHash: string;
}

export interface DriftClauseSnapshot {
  clauseId: string;
  text: string;
}

export class DriftDetector {
  scanDocument(pmDoc: PMNode, store: ProvenanceStore, actor: Actor): DriftFinding[] {
    const findings: DriftFinding[] = [];

    for (const { node } of collectClauseNodes(pmDoc)) {
      const clauseId = typeof node.attrs.clauseId === 'string' ? node.attrs.clauseId : null;
      if (!clauseId) continue;

      const currentHash = hashText(getClauseText(node));
      const projection = store.project(clauseId);

      if (projection.latestHash && projection.latestHash === currentHash) continue;

      findings.push({
        clauseId,
        previousHash: projection.latestHash,
        currentHash,
      });

      store.append({
        id: createStableId(),
        kind: 'external_edit_detected',
        clauseId,
        at: new Date().toISOString(),
        actor,
        previousHash: projection.latestHash,
        currentHash,
      });
    }

    return findings;
  }

  scanClauses(
    clauses: DriftClauseSnapshot[],
    store: ProvenanceStore,
    actor: Actor
  ): DriftFinding[] {
    const findings: DriftFinding[] = [];

    for (const clause of clauses) {
      const currentHash = hashText(clause.text);
      const projection = store.project(clause.clauseId);

      if (projection.latestHash && projection.latestHash === currentHash) continue;

      findings.push({
        clauseId: clause.clauseId,
        previousHash: projection.latestHash,
        currentHash,
      });

      store.append({
        id: createStableId(),
        kind: 'external_edit_detected',
        clauseId: clause.clauseId,
        at: new Date().toISOString(),
        actor,
        previousHash: projection.latestHash,
        currentHash,
      });
    }

    return findings;
  }
}
