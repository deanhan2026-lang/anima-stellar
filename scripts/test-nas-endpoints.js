var http = require('http');
var auth = 'Basic ' + Buffer.from('anima:animastellar').toString('base64');

var tests = [
  { path: '/SOFTWARE/qclaw/', desc: 'root dir listing' },
  { path: '/SOFTWARE/qclaw/mesh/', desc: 'mesh dir listing' },
  { path: '/SOFTWARE/qclaw/tokens/', desc: 'tokens dir listing' },
  { path: '/SOFTWARE/qclaw/inbox/', desc: 'inbox dir listing' },
  { path: '/SOFTWARE/qclaw/mesh/registry.json', desc: 'registry.json file' },
  { path: '/SOFTWARE/qclaw/tokens/trust_scores.json', desc: 'trust_scores.json file' },
];

var completed = 0;

tests.forEach(function(test) {
  var req = http.request({
    hostname: '100.123.195.10',
    port: 5005,
    method: test.path.endsWith('/') ? 'PROPFIND' : 'GET',
    path: test.path,
    headers: {
      'Authorization': auth,
      'Depth': test.path.endsWith('/') ? '0' : undefined
    },
    timeout: 5000
  }, function(res) {
    var body = '';
    res.on('data', function(c) { body += c; });
    res.on('end', function() {
      completed++;
      console.log(test.desc + ': ' + res.statusCode + ' (' + body.substring(0, 80).replace(/\n/g, ' ') + ')');
      if (completed === tests.length) console.log('\nAll done');
    });
  });
  req.on('error', function(e) {
    completed++;
    console.log(test.desc + ': ERROR - ' + e.message);
  });
  req.on('timeout', function() {
    req.destroy();
    completed++;
    console.log(test.desc + ': TIMEOUT');
  });
  req.end();
});
