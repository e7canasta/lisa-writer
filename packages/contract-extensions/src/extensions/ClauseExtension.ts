import { createNodeExtension } from '@eigenpal/docx-core/prosemirror/extensions/create';

export const ClauseExtension = createNodeExtension({
  name: 'clause',
  schemaNodeName: 'clause',
  nodeSpec: {
    group: 'block',
    content: '(paragraph | table | textBox | horizontalRule | pageBreak)+',
    defining: true,
    isolating: true,
    attrs: {
      clauseId: { default: null },
      clauseType: { default: null },
      locked: { default: false },
      inheritedFrom: { default: null },
      provenanceSummary: { default: null },
      sdtBlock: { default: true },
      sdtType: { default: 'group' },
      sdtAlias: { default: null },
      sdtTag: { default: null },
      sdtLock: { default: null },
    },
    parseDOM: [
      {
        tag: 'article.docx-contract-clause',
        getAttrs(dom) {
          const el = dom as HTMLElement;
          const provenanceRaw = el.dataset.provenanceSummary;
          return {
            clauseId: el.dataset.clauseId ?? null,
            clauseType: el.dataset.clauseType ?? null,
            locked: el.dataset.locked === 'true',
            inheritedFrom: el.dataset.inheritedFrom ?? null,
            provenanceSummary: provenanceRaw ? JSON.parse(provenanceRaw) : null,
            sdtBlock: true,
            sdtType: el.dataset.sdtType ?? 'group',
            sdtAlias: el.dataset.sdtAlias ?? null,
            sdtTag: el.dataset.sdtTag ?? null,
            sdtLock: el.dataset.sdtLock ?? null,
          };
        },
      },
    ],
    toDOM(node) {
      const attrs = node.attrs as Record<string, unknown>;
      const provenanceSummary =
        attrs.provenanceSummary && typeof attrs.provenanceSummary === 'object'
          ? JSON.stringify(attrs.provenanceSummary)
          : '';

      return [
        'article',
        {
          class: 'docx-contract-clause',
          'data-clause-id': String(attrs.clauseId ?? ''),
          'data-clause-type': String(attrs.clauseType ?? ''),
          'data-locked': String(attrs.locked ?? false),
          'data-inherited-from': String(attrs.inheritedFrom ?? ''),
          'data-provenance-summary': provenanceSummary,
          'data-provenance-origin':
            typeof attrs.provenanceSummary === 'object' && attrs.provenanceSummary
              ? String((attrs.provenanceSummary as Record<string, unknown>).origin ?? 'unknown')
              : 'unknown',
          'data-sdt-type': String(attrs.sdtType ?? 'group'),
          'data-sdt-alias': String(attrs.sdtAlias ?? ''),
          'data-sdt-tag': String(attrs.sdtTag ?? ''),
          'data-sdt-lock': String(attrs.sdtLock ?? ''),
        },
        0,
      ];
    },
  },
});
