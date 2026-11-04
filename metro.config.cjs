const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const repoRoot = __dirname;
const mobileNodeModules = path.join(repoRoot, 'apps', 'mobile', 'node_modules');
const config = getDefaultConfig(repoRoot);

config.maxWorkers = 1;
config.resolver.nodeModulesPaths = [
  path.join(repoRoot, 'node_modules'),
  mobileNodeModules,
];

module.exports = config;
