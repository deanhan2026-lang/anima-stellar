var fs = require('fs');
var fp = 'C:/Users/Administrator/lobsterai/project/stellar-desktop-v3/src/modules/animlink.js';
var content = fs.readFileSync(fp, 'utf-8');

// Replace the SMB Layer 2 block (add proactive net use)
var oldLayer2 = `  // Layer 2: SMB 本地文件系统
  try {
    var fs = require('fs');
    var smb = '\\\\\\\\100.123.195.10\\\\SOFTWARE\\\\qclaw\\\\mesh\\\\registry.json';
    if (fs.existsSync(smb)) return { success: true, nodes: parseRegistry(fs.readFileSync(smb,'utf-8')), via: 'smb' };
  } catch (_) {}`;

var newLayer2 = `  // Layer 2: SMB 本地文件系统（主动认证）
  try {
    var fs = require('fs');
    var execSync = require('child_process').execSync;
    var smb = '\\\\\\\\100.123.195.10\\\\SOFTWARE\\\\qclaw\\\\mesh\\\\registry.json';
    // Ensure SMB credentials are cached for Electron process
    try { execSync('net use \\\\\\\\100.123.195.10\\\\SOFTWARE /user:anima animastellar 2>nul', { timeout: 5000, windowsHide: true, encoding:'utf-8' }); } catch(_){}
    if (fs.existsSync(smb)) return { success: true, nodes: parseRegistry(fs.readFileSync(smb,'utf-8')), via: 'smb' };
  } catch (_) {}`;

if (content.indexOf(oldLayer2) >= 0) {
  content = content.split(oldLayer2).join(newLayer2);
  fs.writeFileSync(fp, content, 'utf-8');
  console.log('Updated SMB layer in animlink.js');
} else {
  console.log('Could not find the exact text. Checking...');
  // Debug: find where the SMB text is
  var idx = content.indexOf('Layer 2');
  if (idx >= 0) {
    console.log('Found at', idx);
    console.log('Context:', content.substring(idx, idx + 250));
  } else {
    console.log('Layer 2 not found at all');
  }
}
