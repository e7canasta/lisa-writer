import { createMarkExtension } from '@eigenpal/docx-core/prosemirror/extensions/create';

export const ConstraintRefMark = createMarkExtension({
  name: 'constraintRef',
  schemaMarkName: 'constraintRef',
  markSpec: {
    attrs: {
      ruleId: { default: null },
      evaluationState: { default: 'pass' },
      message: { default: null },
    },
    parseDOM: [
      {
        tag: 'span[data-constraint-rule]',
        getAttrs(dom) {
          const el = dom as HTMLElement;
          return {
            ruleId: el.dataset.constraintRule ?? null,
            evaluationState: el.dataset.constraintState ?? 'pass',
            message: el.dataset.constraintMessage ?? null,
          };
        },
      },
    ],
    toDOM(mark) {
      const attrs = mark.attrs as Record<string, unknown>;
      return [
        'span',
        {
          'data-constraint-rule': String(attrs.ruleId ?? ''),
          'data-constraint-state': String(attrs.evaluationState ?? 'pass'),
          'data-constraint-message': String(attrs.message ?? ''),
          class: 'docx-contract-constraint',
        },
        0,
      ];
    },
  },
});
