var http = require('http');

var opts = {
  hostname: '100.123.195.10',
  port: 5005,
  method: 'GET',
  path: '/SOFTWARE/qclaw/mesh/registry.json',
  headers: {
    'Authorization': 'Basic ' + Buffer.from('anima:animastellar').toString('base64')
  }
};

console.log('Testing WebDAV GET to:', opts.hostname + ':' + opts.port + opts.path);

var req = http.request(opts, function(res) {
  console.log('Status:', res.statusCode);
  console.log('Headers:', JSON.stringify(res.headers));
  var body = '';
  res.on('data', function(c) { body += c; });
  res.on('end', function() {
    if (res.statusCode < 300) {
      console.log('Content length:', body.length);
      console.log('Content (first 200):', body.substring(0, 200));
    } else {
      console.log('Error body:', body.substring(0, 500));
    }
  });
});
req.on('error', function(e) { console.log('Error:', e.message); });
req.end();
