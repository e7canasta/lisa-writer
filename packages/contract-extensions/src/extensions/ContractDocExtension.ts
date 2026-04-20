import { createNodeExtension } from '@eigenpal/docx-core/prosemirror/extensions/create';

export const ContractDocExtension = createNodeExtension({
  name: 'contractDoc',
  schemaNodeName: 'doc',
  nodeSpec: {
    content: '(article | clause | paragraph | horizontalRule | pageBreak | table | textBox)+',
  },
});
