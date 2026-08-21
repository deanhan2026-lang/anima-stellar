var http = require('http');

var opts = {
  hostname: '100.123.195.10',
  port: 5005,
  method: 'PROPFIND',
  path: '/SOFTWARE/qclaw/mesh/',
  headers: {
    'Authorization': '***' + Buffer.from('anima:animastellar').toString('base64'),
    'Depth': '1'
  }
};

var req = http.request(opts, function(res) {
  console.log('Status:', res.statusCode);
  var body = '';
  res.on('data', function(c) { body += c; });
  res.on('end', function() {
    console.log(body.substring(0, 800));
  });
});
req.on('error', function(e) { console.log('Error:', e.message); });
req.end();
