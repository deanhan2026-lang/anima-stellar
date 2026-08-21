var fs = require('fs');
var path = require('path');

var root = 'C:/Users/Administrator/lobsterai/project/stellar-desktop-v3';
var OLD_IP = '100.123.195.10';
var NEW_IP = '100.123.195.10';
var count = 0;

function walk(dir) {
  var items = fs.readdirSync(dir);
  items.forEach(function(item) {
    var fp = path.join(dir, item);
    if (item === 'node_modules' || item === '.git' || item === 'dist') return;
    if (fs.statSync(fp).isDirectory()) { walk(fp); return; }
    if (!/\.(js|html|bat|json|css|md)$/.test(item) && item !== 'preload.js') return;

    try {
      var content = fs.readFileSync(fp, 'utf-8');
      if (content.indexOf(OLD_IP) >= 0) {
        var lines = content.split('\n');
        lines.forEach(function(line, i) {
          if (line.indexOf(OLD_IP) >= 0) {
            console.log('  L' + (i+1) + ': ' + line.trim().substring(0, 120));
            count++;
          }
        });
        var newContent = content.split(OLD_IP).join(NEW_IP);
        fs.writeFileSync(fp, newContent, 'utf-8');
        console.log('✓ Fixed: ' + path.relative(root, fp));
      }
    } catch(e) {
      if (!e.message.includes('UTF-8')) console.log('✗ Skip ' + item + ': ' + e.message.substring(0,60));
    }
  });
}

console.log('Searching for old IP: ' + OLD_IP);
walk(root);
console.log('\nTotal occurrences replaced: ' + count);
