import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const monorepoRoot = path.resolve(__dirname, '../..');

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      {
        find: '@eigenpal/docx-js-editor/plugin-api',
        replacement: path.join(monorepoRoot, 'packages/react/src/plugin-api/index.ts'),
      },
      {
        find: '@eigenpal/docx-js-editor',
        replacement: path.join(monorepoRoot, 'packages/react/src/index.ts'),
      },
      {
        find: /^@eigenpal\/docx-core\/(.+)/,
        replacement: path.join(monorepoRoot, 'packages/core/src/$1'),
      },
      {
        find: /^@eigenpal\/docx-core$/,
        replacement: path.join(monorepoRoot, 'packages/core/src/core.ts'),
      },
      {
        find: /^@lisa-writer\/contract-editor-react$/,
        replacement: path.join(monorepoRoot, 'packages/contract-editor-react/src/index.ts'),
      },
      {
        find: /^@lisa-writer\/knowledge-adapter$/,
        replacement: path.join(monorepoRoot, 'packages/knowledge-adapter/src/index.ts'),
      },
      {
        find: /^@lisa-writer\/playbook-engine$/,
        replacement: path.join(monorepoRoot, 'packages/playbook-engine/src/index.ts'),
      },
      {
        find: /^@lisa-writer\/provenance-engine$/,
        replacement: path.join(monorepoRoot, 'packages/provenance-engine/src/index.ts'),
      },
      {
        find: /^@lisa-writer\/contract-extensions$/,
        replacement: path.join(monorepoRoot, 'packages/contract-extensions/src/index.ts'),
      },
    ],
  },
  server: {
    port: 5173,
    open: false,
    fs: {
      allow: [monorepoRoot],
    },
  },
  build: {
    outDir: 'dist',
  },
});
