var fs = require('fs');
var path = '\\\\100.123.195.10\\SOFTWARE\\qclaw\\mesh\\registry.json';
console.log('Testing SMB access...');
try {
  var exists = fs.existsSync(path);
  console.log('File exists:', exists);
  if (exists) {
    var content = fs.readFileSync(path, 'utf-8');
    var data = JSON.parse(content);
    console.log('Nodes:', Object.keys(data.nodes || {}).length);
    console.log('SMB WORKS');
  } else {
    console.log('SMB failed: file not found (auth/no access)');
  }
} catch(e) {
  console.log('SMB error:', e.message);
}
