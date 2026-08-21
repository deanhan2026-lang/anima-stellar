var fs = require('fs');
var path = '\\\\100.123.195.10\\SOFTWARE\\qclaw\\mesh\\registry.json';
console.log('Checking:', path);
if (fs.existsSync(path)) {
  var content = fs.readFileSync(path, 'utf-8');
  console.log('EXISTS! Size:', content.length, 'bytes');
  try {
    var data = JSON.parse(content);
    var nodes = data.nodes || {};
    var nodeIds = Object.keys(nodes);
    console.log('Nodes count:', nodeIds.length);
    nodeIds.forEach(function(id) {
      var n = nodes[id];
      console.log(' -', id, '|', n.label || '?', '|', (n.did || '').substring(0, 20) + '...', '|', n.status || '?');
    });
  } catch(e) {
    console.log('Content (first 500 chars):', content.substring(0, 500));
  }
} else {
  console.log('FILE NOT FOUND');
  // Check if directory exists
  var dir = '\\\\100.123.195.10\\SOFTWARE\\qclaw\\mesh';
  console.log('Dir exists:', fs.existsSync(dir));
}
