var fs = require('fs');
var fp = 'C:/Users/Administrator/lobsterai/project/stellar-desktop-v3/src/modules/animlink.js';
var content = fs.readFileSync(fp, 'utf-8');

// The SMB auth prefix to inject before each fs.existsSync(smb)
var authLine = `    // Ensure SMB credentials cached\n    try { require('child_process').execSync('net use \\\\\\\\100.123.195.10\\\\SOFTWARE /user:anima animastellar 2>nul', { timeout:5000, windowsHide:true }); } catch(_){}\n`;

// Count how many SMB access blocks need updating
var count = (content.match(/if \(fs\.existsSync\(smb\)\)/g) || []).length;
console.log('Found', count, 'SMB access blocks');

// Add authLine before each fs.existsSync(smb) that doesn't already have it
var lines = content.split('\n');
var result = [];
var added = 0;
for (var i = 0; i < lines.length; i++) {
  if (lines[i].indexOf('if (fs.existsSync(smb))') >= 0) {
    // Check if previous lines already have the auth call
    var prevLine = (i > 0 ? lines[i-1] : '');
    if (prevLine.indexOf('execSync') < 0) {
      result.push(authLine.trimRight());
      added++;
    }
  }
  result.push(lines[i]);
}
console.log('Added auth to', added, 'blocks');

fs.writeFileSync(fp, result.join('\n'), 'utf-8');
console.log('Done');
