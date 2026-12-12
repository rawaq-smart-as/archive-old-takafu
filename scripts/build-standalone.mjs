import { build } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { mkdir, writeFile, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

// Package in temporary space; inspect before copying to public/downloads or Files.
const root = process.cwd();
const stage = '/tmp/masarat-package';
await mkdir(stage, { recursive: true });
const entry = path.join(stage, 'entry.tsx');
await writeFile(entry, `import React from ${JSON.stringify(path.join(root, 'node_modules/react/index.js'))};
import { createRoot } from ${JSON.stringify(path.join(root, 'node_modules/react-dom/client.js'))};
import { MasaratApp } from ${JSON.stringify(path.join(root, 'src/components/masarat/MasaratApp.tsx'))};
import ${JSON.stringify(path.join(root, 'src/styles.css'))};
createRoot(document.getElementById('root')!).render(<MasaratApp standalone />);`);
await build({
  configFile: false, root, plugins: [react(), tailwind()],
  resolve: { alias: { '@': path.join(root, 'src') }, dedupe: ['react', 'react-dom'] },
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    outDir: path.join(stage, 'bundle'), emptyOutDir: true, cssCodeSplit: false,
    lib: { entry, name: 'Masarat', formats: ['iife'], fileName: () => 'app.js' },
  },
});
const bundleDir = path.join(stage, 'bundle');
const files = await readdir(bundleDir);
const css = await Promise.all(files.filter(f => f.endsWith('.css')).map(f => readFile(path.join(bundleDir, f), 'utf8')));
const js = await readFile(path.join(bundleDir, 'app.js'), 'utf8');
const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>منصة تكافؤ — برنامج يسير: تجسير المهارات</title><style>${css.join('\n').replace(/<\/style/gi, '<\\/style')}</style></head><body><div id="root"></div><noscript>فعّلي JavaScript لفتح المنصة.</noscript><script>${js.replace(/<\/script/gi, '<\\/script')}</script></body></html>`;
await writeFile(path.join(stage, 'masarat.html'), html);
console.log('Standalone file:', path.join(stage, 'masarat.html'), Buffer.byteLength(html), 'bytes');
