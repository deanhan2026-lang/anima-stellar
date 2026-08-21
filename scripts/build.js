var packager = require('electron-packager');
var path = require('path');

packager({
  dir: '.',
  name: 'STELLAR NYX 3.0',
  platform: 'win32',
  arch: 'x64',
  out: 'dist',
  overwrite: true,
  electronVersion: '28.3.3',
  icon: path.join(__dirname, 'src', 'assets', 'icon.ico'),
  prune: true,
  quiet: false
}).then(function(appPaths) {
  console.log('✅ Build completed:', appPaths.join(', '));
}).catch(function(err) {
  console.error('❌ Build failed:', err.message);
  console.error('  Detail:', err);
  process.exit(1);
});
