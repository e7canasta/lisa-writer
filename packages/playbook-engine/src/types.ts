import type { ContractSnapshot, DraftingContext, PlaybookRule } from '@lisa-writer/knowledge-adapter';

export interface ClauseSnapshot {
  clauseId: string;
  clauseType?: string | null;
  text: string;
  hasJustification?: boolean;
}

export interface ContractContext extends DraftingContext {
  parentContract?: ContractSnapshot | null;
  playbookVersion?: string;
  rules?: PlaybookRule[];
}

export interface Evaluation {
  evaluationId: string;
  clauseId: string;
  ruleId: string;
  state: 'pass' | 'warn' | 'fail';
  message: string;
  suggestion?: string;
}

export interface Conflict {
  clauseId: string;
  type: 'parent_mismatch' | 'unresolved_override';
  message: string;
}

export interface PlaybookEvaluatorSnapshot {
  version: number;
  evaluationsByClause: Record<string, Evaluation[]>;
}
