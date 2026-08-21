var fs = require('fs');
var path = require('path');
var archiver = require('archiver');

// Use child_process to zip with tar instead
var { execSync } = require('child_process');

var src = 'C:/Users/Administrator/lobsterai/project/stellar-desktop-v3';
var out = 'C:/Users/Administrator/lobsterai/project/stellar-desktop-v3/STELLAR_NYX_3.0_src.zip';

// Use PowerShell to create a zip excluding node_modules
try {
  execSync('powershell -Command "& { Add-Type -A System.IO.Compression.FileSystem; [System.IO.Compression.ZipFile]::CreateFromDirectory(\'' + src + '\', \'' + out + '\', [System.IO.Compression.CompressionLevel]::Optimal, $false, \'node_modules\') }"', { timeout: 120000, encoding: 'utf-8' });
  console.log('ZIP created:', out);
} catch(e) {
  console.log('Fallback to basic copy...');
  // Simple fallback: just note that zip failed
  console.log(e.message);
}
