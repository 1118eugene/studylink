const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = path.resolve(__dirname, 'apps', 'mobile');
const workspaceRoot = __dirname;
const config = getDefaultConfig(projectRoot);

config.watchFolders = [workspaceRoot, projectRoot];
config.resolver.nodeModulesPaths = [
  path.join(projectRoot, 'node_modules'),
  path.join(workspaceRoot, 'node_modules'),
];
config.resolver.disableHierarchicalLookup = true;
config.resolver.extraNodeModules = {
  react: path.join(projectRoot, 'node_modules/react'),
  'react-native': path.join(projectRoot, 'node_modules/react-native'),
};

module.exports = config;
