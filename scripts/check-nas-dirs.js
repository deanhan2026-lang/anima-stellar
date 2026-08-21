var http = require('http');

var opts = {
  hostname: '100.123.195.10',
  port: 5005,
  method: 'GET',
  path: '/SOFTWARE/qclaw/',
  headers: {
    'Authorization': '***' + Buffer.from('anima:animastellar').toString('base64')
  }
};

var req = http.request(opts, function(res) {
  console.log('Status:', res.statusCode);
  var body = '';
  res.on('data', function(c) { body += c; });
  res.on('end', function() {
    // Extract href links
    var matches = body.match(/href="([^"]+)"/g);
    if (matches) {
      matches.forEach(function(m) {
        console.log(' ', m.replace(/href="/, '').replace(/"$/, ''));
      });
    } else {
      console.log(body.substring(0, 800));
    }
  });
});
req.on('error', function(e) { console.log('Error:', e.message); });
req.end();
