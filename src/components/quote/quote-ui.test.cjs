const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const Module = require('node:module');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const root = path.resolve(__dirname, '../../..');
const previous = Module._resolveFilename;
Module._resolveFilename = function(name, parent, ...rest) { return previous.call(this, name.startsWith('@/') ? path.join(root, 'src', name.slice(2)) : name, parent, ...rest); };
const originalLoad = Module._load;
Module._load = function(name, parent, ...rest) {
 if (name === 'lucide-react') {
  const filename = require.resolve('lucide-react'); const m = new Module(filename, parent); m.filename = filename; m.paths = Module._nodeModulePaths(path.dirname(filename)); m._compile(fs.readFileSync(filename, 'utf8'), filename); return m.exports;
 }
 return originalLoad.call(this, name, parent, ...rest);
};
for (const ext of ['.ts', '.tsx']) require.extensions[ext] = (m, name) => m._compile(ts.transpileModule(fs.readFileSync(name,'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText, name);
test('bounded controls advertise server limits and dialog displays validation errors without saving on cancel', () => {
 const source = fs.readFileSync(path.join(__dirname, 'QuoteForm.tsx'), 'utf8');
 const ast = ts.createSourceFile('QuoteForm.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
 const controls = new Map();
 function visit(node) {
  if (ts.isJsxSelfClosingElement(node)) {
   const attrs = node.attributes.properties;
   const id = attrs.find(a => a.name?.text === 'id')?.initializer;
   const max = attrs.find(a => a.name?.text === 'maxLength')?.initializer;
   if (id) controls.set(id.getText(ast), max?.expression?.getText(ast));
  }
  ts.forEachChild(node, visit);
 }
 visit(ast);
 for (const [id, max] of [['"quote-name"', '200'], ['"quote-phone"', '50'], ['"quote-email"', '254'], ['"quote-notes"', '5000'], ['{`voyager-${key}`}', '100'], ['"voyager-number"', '100']]) assert.equal(controls.get(id), max, id);
 assert.match(source, /membershipErrors\(member\)/);
 assert.match(source, /setMemberError\(problems\.join\(' '\)\)/);
 assert.match(source, /onOpenChange=\{open => \{ if \(!open\) setMemberCabin\(null\); \}\}/);
});

test('three-step form renders labelled cruise inputs and unequivocal preview warning', () => {
 const { QuoteForm } = require('./QuoteForm.tsx');
 const html = renderToStaticMarkup(React.createElement(QuoteForm));
 for (const text of ['Cruise details', 'Cabins &amp; drinks', 'Contact &amp; consent', 'Development preview', 'Nothing will be sent', 'Ship', 'Departure port', 'Specific sailing', 'Flexible dates']) assert.ok(html.includes(text), text);
 assert.equal(html.includes('Dining preference'), false);
});
