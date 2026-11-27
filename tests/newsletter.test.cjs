const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const Module = require('node:module');
const project = path.resolve(__dirname, '..');

function loadTsx(relative) {
  const filename = path.join(project, relative);
  if (!fs.existsSync(filename)) return null;
  const compiled = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
    fileName: filename,
  });
  const mod = new Module(filename, module);
  mod.filename = filename;
  mod.paths = Module._nodeModulePaths(path.dirname(filename));
  mod.require = function (name) {
    if (name.startsWith('@/')) {
      const target = 'src/' + name.slice(2);
      for (const extension of ['.tsx', '.ts']) {
        if (fs.existsSync(path.join(project, target + extension))) return loadTsx(target + extension);
      }
    }
    return Module.prototype.require.call(this, name);
  };
  mod._compile(compiled.outputText, filename);
  return mod.exports;
}

test('footer provides a newsletter link from every page', () => {
  const { Footer } = loadTsx('src/components/footer.tsx');
  const html = renderToStaticMarkup(React.createElement(Footer));
  assert.match(html, /href="\/newsletter\/?"[^>]*>Newsletter<\/a>/);
});

test('newsletter route renders a real MailerLite container and privacy link', () => {
  const page = loadTsx('src/app/newsletter/page.tsx');
  assert.ok(page, 'The newsletter page must exist');
  const html = renderToStaticMarkup(React.createElement(page.default));
  assert.match(html, /data-form="odsiFp"/);
  assert.match(html, /href="\/privacy\/?"/);
  assert.match(html, /<h1[^>]*>Newsletter<\/h1>/);
  assert.doesNotMatch(html, /<form/); // Vendor owns the actual form, not a fake local duplicate.
});
