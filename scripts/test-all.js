'use strict';
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
for(const file of ['tests/editions.test.js','outputs/nerf-miniapp/tests/run.js','outputs/nerf-miniapp-company/tests/run.js']) {
  const result=spawnSync(process.execPath,[file],{cwd:root,stdio:'inherit'});
  if(result.status!==0) process.exit(result.status||1);
}
