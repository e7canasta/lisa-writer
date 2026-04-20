import { createNodeExtension } from '@eigenpal/docx-core/prosemirror/extensions/create';

export const ArticleExtension = createNodeExtension({
  name: 'article',
  schemaNodeName: 'article',
  nodeSpec: {
    group: 'block',
    content: 'clause+',
    defining: true,
    isolating: true,
    attrs: {
      articleId: { default: null },
      articleNumber: { default: null },
      title: { default: null },
      sdtBlock: { default: true },
      sdtType: { default: 'group' },
      sdtAlias: { default: null },
      sdtTag: { default: null },
      sdtLock: { default: null },
    },
    parseDOM: [
      {
        tag: 'section.docx-contract-article',
        getAttrs(dom) {
          const el = dom as HTMLElement;
          return {
            articleId: el.dataset.articleId ?? null,
            articleNumber: el.dataset.articleNumber ?? null,
            title: el.dataset.title ?? null,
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
      return [
        'section',
        {
          class: 'docx-contract-article',
          'data-article-id': String(attrs.articleId ?? ''),
          'data-article-number': String(attrs.articleNumber ?? ''),
          'data-title': String(attrs.title ?? ''),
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
