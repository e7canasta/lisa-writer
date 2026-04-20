import type { ContractSnapshot } from '@lisa-writer/knowledge-adapter';
import type { ClauseSnapshot, Conflict } from './types';

export class ConflictDetector {
  detectConflicts(clauses: ClauseSnapshot[], parentContract: ContractSnapshot | null): Conflict[] {
    if (!parentContract) return [];

    const conflicts: Conflict[] = [];
    const parentByType = new Map(
      parentContract.clauses
        .filter((clause) => clause.clauseType)
        .map((clause) => [clause.clauseType as string, clause.text.toLowerCase()])
    );

    for (const clause of clauses) {
      if (!clause.clauseType) continue;
      const parentText = parentByType.get(clause.clauseType);
      if (!parentText) continue;

      const text = clause.text.toLowerCase();
      if (text === parentText) continue;

      if (text.includes('notwithstanding')) {
        conflicts.push({
          clauseId: clause.clauseId,
          type: 'unresolved_override',
          message: 'Clause appears to override the parent contract and should be explicitly approved.',
        });
        continue;
      }

      conflicts.push({
        clauseId: clause.clauseId,
        type: 'parent_mismatch',
        message: 'Clause text diverges from the parent contract baseline.',
      });
    }

    return conflicts;
  }
}
