import { describe, expect, test } from 'bun:test';
import { RuleEngine } from './RuleEngine';

describe('RuleEngine pilot rules', () => {
  const engine = new RuleEngine();

  test('fails payment terms above the configured cap', () => {
    const evaluations = engine.evaluateClause(
      {
        clauseId: 'clause-1',
        clauseType: 'payment_terms',
        text: 'Buyer shall pay undisputed invoices within 90 days.',
      },
      {
        contractType: 'msa',
      }
    );

    expect(evaluations.some((evaluation) => evaluation.ruleId === 'payment_terms_cap' && evaluation.state === 'fail')).toBe(
      true
    );
  });

  test('fails liability clauses without an explicit cap', () => {
    const evaluations = engine.evaluateClause(
      {
        clauseId: 'clause-2',
        clauseType: 'liability_cap',
        text: 'Supplier liability will be handled under applicable law.',
      },
      {
        contractType: 'msa',
      }
    );

    expect(
      evaluations.some(
        (evaluation) => evaluation.ruleId === 'liability_cap_required' && evaluation.state === 'fail'
      )
    ).toBe(true);
  });

  test('warns on auto renewal longer than twelve months', () => {
    const evaluations = engine.evaluateClause(
      {
        clauseId: 'clause-3',
        clauseType: 'term',
        text: 'This Order Form will automatically renew for 24 months unless terminated.',
      },
      {
        contractType: 'wo',
      }
    );

    expect(
      evaluations.some(
        (evaluation) => evaluation.ruleId === 'auto_renewal_warning' && evaluation.state === 'warn'
      )
    ).toBe(true);
  });
});
