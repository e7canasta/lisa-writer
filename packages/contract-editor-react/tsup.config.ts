import { defineConfig } from 'tsup';

export default defineConfig({
  entry: {
    index: 'src/index.ts',
  },
  format: ['cjs', 'esm'],
  dts: true,
  splitting: true,
  sourcemap: false,
  clean: true,
  treeshake: true,
  minify: false,
  external: [
    'react',
    'react-dom',
    '@eigenpal/docx-js-editor',
    '@eigenpal/docx-js-editor/plugin-api',
    '@lisa-writer/contract-extensions',
    '@lisa-writer/knowledge-adapter',
    '@lisa-writer/playbook-engine',
    '@lisa-writer/provenance-engine',
    'prosemirror-view',
  ],
});
