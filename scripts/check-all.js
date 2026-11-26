'use strict';
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
for(const edition of ['nerf-miniapp','nerf-miniapp-company']) {
  console.log(edition);
  const result=spawnSync(process.execPath,['scripts/check.js'],{cwd:path.join(root,'outputs',edition),stdio:'inherit'});
  if(result.status!==0) process.exit(result.status||1);
}
