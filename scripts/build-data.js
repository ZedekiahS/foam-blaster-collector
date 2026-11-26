'use strict';
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
for(const app of ['outputs/nerf-miniapp','outputs/nerf-miniapp-company']) {
  const result=spawnSync(process.execPath,['work/build-product-details.js','--app',app],{cwd:root,stdio:'inherit'});
  if(result.status!==0)process.exit(result.status||1);
}
const covers=spawnSync(process.execPath,['work/build-image-covers.js'],{cwd:root,stdio:'inherit'});
process.exit(covers.status === null ? 1 : covers.status);
