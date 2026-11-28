'use strict';
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const root = path.resolve(__dirname, '..');

function run(script, ...args) {
  const result = spawnSync(process.execPath, [script, ...args], { cwd: root, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

for (const app of ['outputs/nerf-miniapp', 'outputs/nerf-miniapp-company']) {
  run('work/build-unified-catalog.js', '--app', app);
  run('work/build-open-image-data.js', '--app', app);
  run('work/build-product-details.js', '--app', app);
}
run('work/build-image-covers.js');
