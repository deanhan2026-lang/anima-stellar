var fs = require('fs');
var path = require('path');

var root = 'C:/Users/Administrator/lobsterai/project/stellar-desktop-v3';
var files = [
  'src/ipc/endpoints.js',
  'src/modules/nas_webdav.js',
  'src/pages/settings/settings.html'
];
var OLD = 'http://100.123.195.10:5005/qclaw/';
var NEW = 'http://100.123.195.10:5005/SOFTWARE/qclaw/';

files.forEach(function(f) {
  var fp = path.join(root, f);
  var c = fs.readFileSync(fp, 'utf-8');
  if (c.indexOf(OLD) >= 0) {
    c = c.split(OLD).join(NEW);
    fs.writeFileSync(fp, c, 'utf-8');
    console.log('UPDATED: ' + f);
  } else {
    console.log('SKIP (no match): ' + f);
  }
});
console.log('Done.');
