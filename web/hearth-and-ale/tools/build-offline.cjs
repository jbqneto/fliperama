// Build the dependency-free demonstration from the SAME simulation modules.
// Requires TypeScript (npm install or NODE_PATH pointing to a global installation).
const fs=require('node:fs');const path=require('node:path');const ts=require('typescript');
const root=path.resolve(__dirname,'..');const modules=['config','grid','engine'];
const bundle=modules.map(n=>{const code=ts.transpileModule(fs.readFileSync(path.join(root,'src/simulation',n+'.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;return `${JSON.stringify('./'+n+'.ts')}:function(require,exports){${code}\n}`;}).join(',\n');
const js=`const modules={${bundle}};const cache={};function require(id){if(cache[id])return cache[id];const exports={};cache[id]=exports;modules[id](require,exports);return exports;}\n${fs.readFileSync(path.join(root,'tools/offline-ui.js'),'utf8')}`;
const css=fs.readFileSync(path.join(root,'src/ui/style.css'),'utf8');const template=fs.readFileSync(path.join(root,'tools/offline-template.html'),'utf8');fs.writeFileSync(path.join(root,'preview/index.html'),template.replace('/*CSS*/',()=>css).replace('/*JS*/',()=>js));
