#!/usr/bin/env node
/** Build a fully offline, single-file V-NAND explainer (Windows/macOS/Linux). */
const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');
const postcss = require('postcss');
const tailwindcss = require('tailwindcss');

const root = path.resolve(__dirname, '..');
const templatePath = path.join(root, 'src', 'template.html');
const outPath = path.resolve(root, process.argv[2] || 'dist/vnand_explainer.html');

const theme = {
  '--background': '#f8fafc',
  '--card': '#ffffff',
  '--border': '#e2e8f0',
  '--foreground': '#0f172a',
  '--muted-foreground': '#64748b',
  '--primary': '#2563eb',
  '--primary-foreground': '#ffffff',
  '--chart-1': '#2563eb',
  '--chart-2': '#16a34a',
  '--chart-3': '#f59e0b',
  '--chart-4': '#db2777',
  '--chart-5': '#7c3aed',
  '--chart-6': '#0891b2',
};

async function main() {
  process.chdir(root);
  const js = await esbuild.build({
    entryPoints: ['src/main.js'],
    bundle: true,
    minify: true,
    format: 'iife',
    target: ['es2020'],
    write: false,
    legalComments: 'inline',
  });
  const css = await postcss([
    tailwindcss({
      content: [path.join(root, 'src/template.html'), path.join(root, 'src/main.js')],
      theme: { extend: {} },
      plugins: [],
    }),
  ]).process('@tailwind base;\n@tailwind components;\n@tailwind utilities;', { from: undefined });

  const vars = ':root{' + Object.entries(theme).map(([key, val]) => `${key}:${val}`).join(';') + '}';
  let html = fs.readFileSync(templatePath, 'utf8');
  html = html.replace(/<script\s+src=["']https:\/\/www\.gstatic\.com\/antigravity\/web\/dev\/tailwindcss\.min\.js["']><\/script>\s*/i, '');
  if (!html.includes('<!--BUNDLE-->')) throw new Error('Template is missing <!--BUNDLE-->');
  html = html.replace('</head>', () => `<style>${vars}\n${css.css.replace(/<\/style/gi, '<\\/style')}</style>\n</head>`);
  html = html.replace('<!--BUNDLE-->', () => `<script>${js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}</script>`);
  const threeLicense = fs.readFileSync(path.join(root, 'node_modules', 'three', 'LICENSE'), 'utf8').trim();
  html = html.replace('</body>', () => `<!-- Three.js MIT license
${threeLicense.replace(/-->/g, '--&gt;')}
-->
</body>`);
  // The compiled output must not depend on any hosted CSS/JS URLs.
  if (/<script[^>]+src\s*=/i.test(html) || /<link[^>]+href\s*=\s*["']https?:/i.test(html)) {
    throw new Error('External runtime dependency found in generated HTML');
  }
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html, 'utf8');
  console.log(`Wrote ${outPath} (${(Buffer.byteLength(html) / 1024).toFixed(0)} KiB)`);
}
main().catch(error => { console.error(error); process.exitCode = 1; });
