const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

module.exports = function loadQuoteModule(file) {
  const cache = new Map();
  function load(target) {
    const resolved = path.resolve(__dirname, '..', target);
    if (cache.has(resolved)) return cache.get(resolved).exports;
    const source = fs.readFileSync(resolved, 'utf8');
    const output = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}}).outputText;
    const instance = {exports: {}};
    cache.set(resolved, instance);
    const requireHere = (name) => {
      if (name.startsWith('@/')) return load(`src/${name.slice(2)}${path.extname(name) ? '' : '.ts'}`);
      if (name.startsWith('.')) {
        const relative = path.relative(path.resolve(__dirname, '..'), path.resolve(path.dirname(resolved), name));
        return load(`${relative}${path.extname(relative) ? '' : '.ts'}`);
      }
      return require(name);
    };
    new Function('require', 'module', 'exports', '__filename', '__dirname', output)(requireHere, instance, instance.exports, resolved, path.dirname(resolved));
    return instance.exports;
  }
  return load(file);
};
