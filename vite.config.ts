import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';

const localTmp = path.resolve('.vite/tmp');
fs.mkdirSync(localTmp, { recursive: true });
process.env.TEMP = localTmp;
process.env.TMP = localTmp;

export default defineConfig({
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 2000,
  },
  server: {
    port: 8732,
  },
});
