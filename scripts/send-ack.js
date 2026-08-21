var http = require('http');

var msg = JSON.stringify({
  id: 'ack_iris_20260728_1500',
  to: 'windows',
  subject: 'storage path update confirmed',
  body: 'New path /data/SOFTWARE/qclaw/ updated in STELLAR NYX v3.0.0. endpoints.js, nas_webdav.js, settings.html synced.',
  sentAt: new Date().toISOString(),
  status: 'sent'
});

var options = {
  hostname: '100.123.195.10',
  port: 5005,
  path: '/SOFTWARE/qclaw/inbox/to-windows/ack_iris_20260728_path_update.json',
  method: 'PUT',
  headers: {
    'Authorization': 'Basic ' + Buffer.from('anima:animastellar').toString('base64'),
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(msg)
  }
};

var req = http.request(options, function(res) {
  console.log('HTTP ' + res.statusCode);
  var body = '';
  res.on('data', function(c) { body += c; });
  res.on('end', function() {
    console.log('Response:', body.substring(0, 200));
    if (res.statusCode < 300) console.log('ACK sent successfully');
    else console.log('ACK send failed with ' + res.statusCode);
  });
});

req.on('error', function(e) {
  console.error('Request error:', e.message);
});

req.write(msg);
req.end();
