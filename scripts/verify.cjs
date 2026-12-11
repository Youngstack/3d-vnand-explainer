#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');
const esbuild = require('esbuild');
const root = path.resolve(__dirname, '..');
const js = fs.readFileSync(path.join(root,'src','main.js'),'utf8');
const template = fs.readFileSync(path.join(root,'src','template.html'),'utf8');
if (!template.includes('<!--BUNDLE-->')) throw new Error('Missing bundle marker');
if (!js.includes('const chapters = [') || !js.includes('requestAnimationFrame(frame)')) throw new Error('Missing interactive demo logic');
esbuild.transformSync(js, { loader: 'js', target: 'es2020' });
const out = path.join(root,'dist','vnand_explainer.html');
if (fs.existsSync(out)) {
  const html = fs.readFileSync(out,'utf8');
  if (!html.includes('WebGLRenderer') && html.length < 100000) throw new Error('Unexpectedly small HTML output');
  if (/<script[^>]+src\s*=/i.test(html)) throw new Error('Offline HTML has external JavaScript');
  if (/<link[^>]+href\s*=\s*["']https?:/i.test(html)) throw new Error('Offline HTML has external CSS link');
}
console.log('Static checks passed (not a browser interaction test).');
