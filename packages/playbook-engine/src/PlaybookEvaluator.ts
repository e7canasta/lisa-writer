import { Subscribable } from '@eigenpal/docx-core/managers/Subscribable';
import type { PlaybookRule } from '@lisa-writer/knowledge-adapter';
import { RuleEngine, DEFAULT_PILOT_RULES } from './RuleEngine';
import type {
  ClauseSnapshot,
  ContractContext,
  Evaluation,
  PlaybookEvaluatorSnapshot,
} from './types';

export class PlaybookEvaluator extends Subscribable<PlaybookEvaluatorSnapshot> {
  constructor(
    private readonly engine = new RuleEngine(),
    private rules: PlaybookRule[] = DEFAULT_PILOT_RULES
  ) {
    super({
      version: 1,
      evaluationsByClause: {},
    });
  }

  setRules(rules: PlaybookRule[]): void {
    this.rules = rules;
  }

  evaluateDocument(clauses: ClauseSnapshot[], context: ContractContext): Evaluation[] {
    const evaluations = this.engine.evaluateDocument(clauses, { ...context, rules: this.rules });
    const next: Record<string, Evaluation[]> = {};

    for (const evaluation of evaluations) {
      next[evaluation.clauseId] = [...(next[evaluation.clauseId] ?? []), evaluation];
    }

    const current = this.getSnapshot();
    this.setSnapshot({
      version: current.version + 1,
      evaluationsByClause: next,
    });

    return evaluations;
  }

  invalidateClause(clauseId: string): void {
    const current = this.getSnapshot();
    const next = { ...current.evaluationsByClause };
    delete next[clauseId];
    this.setSnapshot({
      version: current.version + 1,
      evaluationsByClause: next,
    });
  }

  getClauseEvaluations(clauseId: string): Evaluation[] {
    return this.getSnapshot().evaluationsByClause[clauseId] ?? [];
  }
}
