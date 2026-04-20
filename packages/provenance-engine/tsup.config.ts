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
    '@eigenpal/docx-core',
    '@lisa-writer/contract-extensions',
    'prosemirror-model',
  ],
});
