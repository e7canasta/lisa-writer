import { createMarkExtension } from '@eigenpal/docx-core/prosemirror/extensions/create';

export const BindingMark = createMarkExtension({
  name: 'binding',
  schemaMarkName: 'binding',
  markSpec: {
    attrs: {
      varName: { default: null },
      resolvedValue: { default: null },
      playbookPath: { default: null },
    },
    parseDOM: [
      {
        tag: 'span[data-binding-var]',
        getAttrs(dom) {
          const el = dom as HTMLElement;
          return {
            varName: el.dataset.bindingVar ?? null,
            resolvedValue: el.dataset.bindingResolved ?? null,
            playbookPath: el.dataset.bindingPath ?? null,
          };
        },
      },
    ],
    toDOM(mark) {
      const attrs = mark.attrs as Record<string, unknown>;
      return [
        'span',
        {
          'data-binding-var': String(attrs.varName ?? ''),
          'data-binding-resolved': String(attrs.resolvedValue ?? ''),
          'data-binding-path': String(attrs.playbookPath ?? ''),
          class: 'docx-contract-binding',
        },
        0,
      ];
    },
  },
});
