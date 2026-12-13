#!/usr/bin/env node
/* NEON LEGIONS — tools/assemble.js
 * Bundles tools/template.html + src/*.js into a single self-contained index.html.
 * Usage: node tools/assemble.js [--out <path>]
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const ORDER = ['src/core-pack.js', 'src/sprites.js', 'src/copy-audio.js', 'src/sim-engine.js', 'src/ui-app.js'];
const args = process.argv.slice(2);
let out = path.join(ROOT, 'index.html');
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--out' && args[i + 1]) { out = path.resolve(args[++i]); }
  else if (args[i].startsWith('--out=')) { out = path.resolve(args[i].slice(6)); }
}

function fail(msg) { console.error('[assemble] ERROR: ' + msg); process.exit(1); }

const tplPath = path.join(__dirname, 'template.html');
if (!fs.existsSync(tplPath)) fail('missing tools/template.html');
const tpl = fs.readFileSync(tplPath, 'utf8');
if (tpl.indexOf('<!--NL:SCRIPTS-->') < 0) fail('template.html is missing the <!--NL:SCRIPTS--> marker');

const missing = ORDER.filter((f) => !fs.existsSync(path.join(ROOT, f)));
if (missing.length) fail('missing source files: ' + missing.join(', '));

const blocks = [];
for (const rel of ORDER) {
  const abs = path.join(ROOT, rel);
  try { execFileSync(process.execPath, ['--check', abs], { stdio: 'pipe' }); }
  catch (e) { fail(rel + ' failed node --check:\n' + String(e.stderr || e.message)); }
  let src = fs.readFileSync(abs, 'utf8');
  if (/^\s*(import|export)\s/m.test(src)) fail(rel + ' uses import/export syntax (must be a plain browser script)');
  // make inline-safe: never let source close the script element or open an HTML comment
  src = src.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
  blocks.push('<script>/* ==== ' + rel + ' ==== */\n' + src + '\n<\/script>');
}
blocks.push('<script>window.NL && window.NL.UI && window.NL.UI.boot && window.NL.UI.boot();<\/script>');

const html = tpl.replace('<!--NL:SCRIPTS-->', function () { return blocks.join('\n'); });
const ext = html.match(/\b(?:src|href)\s*=\s*["'](?:https?:)?\/\/[^"']+/gi);
if (ext) fail('external asset reference found: ' + ext.slice(0, 3).join(', '));
fs.writeFileSync(out, html);
console.log('[assemble] wrote ' + path.relative(process.cwd(), out) + ' (' + (Buffer.byteLength(html) / 1024).toFixed(1) + ' KB, ' + ORDER.length + ' modules inlined)');
