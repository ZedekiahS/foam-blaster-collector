'use strict';

const path = require('node:path');

module.exports = function appTarget(args) {
  const editions = ['outputs/nerf-miniapp', 'outputs/nerf-miniapp-company'];
  if (!args.length) return path.resolve(__dirname, '../..', editions[0]);
  if (args.length !== 2 || args[0] !== '--app' || !editions.includes(args[1])) {
    throw new Error('Expected --app followed by ' + editions.join(' or '));
  }
  return path.resolve(__dirname, '../..', args[1]);
};
