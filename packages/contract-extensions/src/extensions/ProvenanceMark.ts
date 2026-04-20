import { createMarkExtension } from '@eigenpal/docx-core/prosemirror/extensions/create';

export const ProvenanceMark = createMarkExtension({
  name: 'provenance',
  schemaMarkName: 'provenance',
  markSpec: {
    attrs: {
      refId: { default: null },
      origin: { default: 'unknown' },
      rationaleSnippet: { default: null },
    },
    excludes: 'provenance',
    parseDOM: [
      {
        tag: 'span[data-provenance-ref]',
        getAttrs(dom) {
          const el = dom as HTMLElement;
          return {
            refId: el.dataset.provenanceRef ?? null,
            origin: el.dataset.provenanceOrigin ?? 'unknown',
            rationaleSnippet: el.dataset.provenanceSnippet ?? null,
          };
        },
      },
    ],
    toDOM(mark) {
      const attrs = mark.attrs as Record<string, unknown>;
      return [
        'span',
        {
          'data-provenance-ref': String(attrs.refId ?? ''),
          'data-provenance-origin': String(attrs.origin ?? 'unknown'),
          'data-provenance-snippet': String(attrs.rationaleSnippet ?? ''),
          class: 'docx-contract-provenance',
        },
        0,
      ];
    },
  },
});
