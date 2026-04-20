import type { PlaybookRule } from '@lisa-writer/knowledge-adapter';
import type { ClauseSnapshot, ContractContext, Evaluation } from './types';

function createEvaluationId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  return `eval-${Math.random().toString(36).slice(2, 10)}`;
}

export const DEFAULT_PILOT_RULES: PlaybookRule[] = [
  {
    id: 'payment_terms_cap',
    version: '1.0.0',
    name: 'Payment terms cap',
    clauseType: 'payment_terms',
    defaultSeverity: 'fail',
    metadata: { maxDays: 45 },
  },
  {
    id: 'liability_cap_required',
    version: '1.0.0',
    name: 'Liability cap required',
    clauseType: 'liability_cap',
    defaultSeverity: 'fail',
  },
  {
    id: 'governing_law_match',
    version: '1.0.0',
    name: 'Governing law matches parent contract',
    clauseType: 'governing_law',
    defaultSeverity: 'fail',
  },
  {
    id: 'ip_ownership_standard',
    version: '1.0.0',
    name: 'IP ownership uses the approved baseline',
    clauseType: 'ip_ownership',
    defaultSeverity: 'warn',
    metadata: {
      standardSnippet: 'owned by buyer upon creation',
    },
  },
  {
    id: 'auto_renewal_warning',
    version: '1.0.0',
    name: 'Automatic renewal over 12 months warns',
    clauseType: 'term',
    defaultSeverity: 'warn',
  },
];

function createEvaluation(
  clauseId: string,
  ruleId: string,
  state: Evaluation['state'],
  message: string,
  suggestion?: string
): Evaluation {
  return {
    evaluationId: createEvaluationId(),
    clauseId,
    ruleId,
    state,
    message,
    suggestion,
  };
}

function extractNumber(text: string, unit: 'day' | 'month'): number | null {
  const pattern = unit === 'day' ? /(\d+)\s+day/i : /(\d+)\s+month/i;
  const match = text.match(pattern);
  return match ? Number.parseInt(match[1], 10) : null;
}

export class RuleEngine {
  evaluateClause(
    clause: ClauseSnapshot,
    context: ContractContext,
    rules: PlaybookRule[] = context.rules ?? DEFAULT_PILOT_RULES
  ): Evaluation[] {
    const evaluations: Evaluation[] = [];
    const clauseText = clause.text.toLowerCase();

    for (const rule of rules) {
      if (rule.clauseType && clause.clauseType && rule.clauseType !== clause.clauseType) {
        continue;
      }

      switch (rule.id) {
        case 'payment_terms_cap': {
          const maxDays = Number(rule.metadata?.maxDays ?? 45);
          const days = extractNumber(clause.text, 'day');
          if (days == null) {
            evaluations.push(
              createEvaluation(
                clause.clauseId,
                rule.id,
                'warn',
                'Payment terms clause has no explicit number of days.',
                'Add explicit payment days to allow policy validation.'
              )
            );
          } else if (days > maxDays) {
            evaluations.push(
              createEvaluation(
                clause.clauseId,
                rule.id,
                'fail',
                `Payment terms exceed the allowed ${maxDays} day cap.`,
                'Replace the clause with the standard 30-day payment terms language.'
              )
            );
          } else {
            evaluations.push(
              createEvaluation(clause.clauseId, rule.id, 'pass', 'Payment terms are within the allowed cap.')
            );
          }
          break;
        }

        case 'liability_cap_required':
          evaluations.push(
            clauseText.includes('liability') && !clauseText.includes('shall not exceed')
              ? createEvaluation(
                  clause.clauseId,
                  rule.id,
                  'fail',
                  'Liability clause is missing an explicit cap.',
                  'Reference fees paid in the prior 12 months or approved fallback language.'
                )
              : createEvaluation(
                  clause.clauseId,
                  rule.id,
                  'pass',
                  'Liability clause contains an explicit cap.'
                )
          );
          break;

        case 'governing_law_match': {
          const parentLaw = context.parentContract?.governingLaw?.toLowerCase();
          if (!parentLaw) break;
          evaluations.push(
            clauseText.includes(parentLaw)
              ? createEvaluation(clause.clauseId, rule.id, 'pass', 'Governing law matches the parent contract.')
              : createEvaluation(
                  clause.clauseId,
                  rule.id,
                  'fail',
                  `Governing law does not match the parent contract (${context.parentContract?.governingLaw}).`,
                  'Use the same governing law as the parent agreement or add an explicit override.'
                )
          );
          break;
        }

        case 'ip_ownership_standard': {
          const standardSnippet = String(rule.metadata?.standardSnippet ?? 'owned by buyer upon creation');
          evaluations.push(
            clauseText.includes(standardSnippet)
              ? createEvaluation(clause.clauseId, rule.id, 'pass', 'IP ownership clause matches the approved baseline.')
              : createEvaluation(
                  clause.clauseId,
                  rule.id,
                  clause.hasJustification ? 'warn' : 'fail',
                  clause.hasJustification
                    ? 'IP ownership diverges from standard but has an attached justification.'
                    : 'IP ownership diverges from the approved standard without justification.',
                  'Replace with the approved clause or attach a justification.'
                )
          );
          break;
        }

        case 'auto_renewal_warning': {
          const months = extractNumber(clause.text, 'month');
          const hasAutoRenewalLanguage =
            clauseText.includes('automatic renewal') ||
            clauseText.includes('automatically renew') ||
            clauseText.includes('auto-renew') ||
            clauseText.includes('auto renew');

          if (hasAutoRenewalLanguage) {
            evaluations.push(
              months != null && months > 12
                ? createEvaluation(
                    clause.clauseId,
                    rule.id,
                    'warn',
                    'Automatic renewal exceeds 12 months.',
                    'Shorten the renewal term or escalate for legal approval.'
                  )
                : createEvaluation(
                    clause.clauseId,
                    rule.id,
                    'pass',
                    'Automatic renewal term is within tolerance.'
                  )
            );
          }
          break;
        }
      }
    }

    return evaluations;
  }

  evaluateDocument(
    clauses: ClauseSnapshot[],
    context: ContractContext,
    rules: PlaybookRule[] = context.rules ?? DEFAULT_PILOT_RULES
  ): Evaluation[] {
    return clauses.flatMap((clause) => this.evaluateClause(clause, context, rules));
  }
}
