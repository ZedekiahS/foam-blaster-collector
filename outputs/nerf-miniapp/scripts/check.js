// Static project checks, not a replacement for WeChat DevTools compilation.
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm'), assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'), appRoot=path.join(root,'miniprogram');
const config=JSON.parse(fs.readFileSync(path.join(root,'project.config.json'),'utf8'));
const ignored=new Set(((config.packOptions&&config.packOptions.ignore)||[]).filter(item=>item.type==='file').map(item=>item.value.replace(/\\/g,'/')));
let jsCount=0, wxmlCount=0, bytes=0;
function files(dir) { return fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?files(path.join(dir,entry.name)):[path.join(dir,entry.name)]); }
const allowed=new Set(['view','text','image','button','input','textarea','label','picker','slider','block','scroll-view','navigator']);
for(const file of files(appRoot)) {
  const relative=path.relative(appRoot,file).replace(/\\/g,'/');
  if(!ignored.has(relative)) bytes+=fs.statSync(file).size;
  const source=fs.readFileSync(file,'utf8');
  if(file.endsWith('.js')) {
    new vm.Script(source,{filename:file}); jsCount++;
    for(const match of source.matchAll(/require\(['"](\.[^'"]+)['"]\)/g)) assert.ok(fs.existsSync(path.resolve(path.dirname(file),match[1]+'.js')),'Missing require: '+file+' '+match[1]);
  }
  if(file.endsWith('.json')) JSON.parse(source);
  if(file.endsWith('.wxml')) {
    wxmlCount++;
    const stack=[];
    // Remove expressions before inspecting markup (comparisons can contain >).
    const markup=source.replace(/\{\{[\s\S]*?\}\}/g,'EXPRESSION').replace(/<!--[\s\S]*?-->/g,'');
    for(const match of markup.matchAll(/<(\/?)([\w-]+)([^>]*?)(\/?)>/g)) {
      const [,closing,name,,selfClosing]=match;
      assert.ok(allowed.has(name),'Unsupported component '+name+' in '+file);
      if(closing) assert.equal(stack.pop(),name,'Unbalanced component in '+file);
      else if(!selfClosing) stack.push(name);
    }
    assert.equal(stack.length,0,'Unclosed component in '+file);
    const js=fs.readFileSync(file.replace('.wxml','.js'),'utf8');
    for(const match of source.matchAll(/(?:bind|catch)(?:tap|input|change|error|confirm)="([\w]+)"/g)) assert.ok(new RegExp('\\b'+match[1]+'\\s*(?:\\(|:)').test(js),'Missing handler '+match[1]+' in '+file);
    for(const match of source.matchAll(/src="(\/[^"{]+)"/g)) assert.ok(fs.existsSync(path.join(appRoot,match[1])),'Missing asset '+match[1]);
  }
}
assert.equal(config.miniprogramRoot,'miniprogram/');
const app=JSON.parse(fs.readFileSync(path.join(appRoot,'app.json'),'utf8'));
for(const page of app.pages) for(const extension of ['js','json','wxml','wxss']) assert.ok(fs.existsSync(path.join(appRoot,page+'.'+extension)), 'Missing page '+page+'.'+extension);
app.tabBar.list.forEach(tab=>assert.ok(app.pages.includes(tab.pagePath)));
assert.ok(bytes < 2*1024*1024,'Main package exceeded conservative 2 MiB development budget');
console.log(JSON.stringify({jsFiles:jsCount,wxmlPages:wxmlCount,packageBytes:bytes,ignoredResearchFiles:ignored.size,checks:'syntax, JSON, imports, pages, handlers, assets, markup nesting',nativeCompilation:'not run'},null,2));
