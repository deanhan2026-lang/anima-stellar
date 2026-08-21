/**
 * NAS WebDAV 通信模块 (M1)
 * 
 * 提供 NAS WebDAV 读写能力，通过 Node.js 原生 http。
 * 端点与凭据均由用户配置（Settings -> config.json），绝无硬编码（L0 安全规则）。
 * 未配置时返回 NAsNotConfigured 错误，绝不使用默认凭据。
 */

const http = require('http');
const https = require('https');
const path = require('path');
const fs = require('fs');

/**
 * Read NAS credentials from config, with fallback to defaults.
 */
function getConfig() {
  try {
    var cfgFile = path.join(__dirname, '..', '..', 'data', '.anima', 'config.json');
    var altFile = path.join(process.env.APPDATA || process.env.HOME || '.', 'stellar-nyx-desktop', 'config.json');
    var attempts = [cfgFile, altFile];
    for (var i = 0; i < attempts.length; i++) {
      if (fs.existsSync(attempts[i])) {
        var c = JSON.parse(fs.readFileSync(attempts[i], 'utf-8'));
        if (c.llm && c.llm.apiKey) return c;
        if (c.nasAuth) return c;
      }
    }
  } catch (_) {}
  return {};
}

var config = getConfig();

/**
 * NAS 配置热加载：每次请求时重新读取，支持运行中修改地址/凭据
 * 社区模式：未配置 nasUrl/nasAuth 时返回 { configured: false }，调用方应优雅降级
 */
function getNasConfig() {
  var c = getConfig();
  var base = (c.nasUrl || '').replace(/\/$/, '');
  var auth = c.nasAuth || {};
  if (!base || !auth.username || !auth.password) {
    return { configured: false };
  }
  return {
    configured: true,
    base: base + '/',
    authHeader: 'Basic ' + Buffer.from(auth.username + ':' + auth.password).toString('base64')
  };
}

/**
 * 发起 WebDAV 请求（自动跟随 301/302/307/308 重定向）
 * @param {string} method - PROPFIND / GET / PUT / DELETE / MKCOL / MOVE
 * @param {string} relPath - 相对路径（如 memory/2026-07-21.md）
 * @param {string|Buffer} body - 请求体（PUT 时用）
 * @param {object} extraHeaders - 附加请求头（如 MOVE 的 Destination）
 * @param {number} hop - 内部重定向计数
 * @returns {Promise<{status: number, data: any, headers: object}>}
 */
function webdavRequest(method, relPath, body, extraHeaders, hop) {
  hop = hop || 0;
  return new Promise((resolve, reject) => {
    var nc0 = getNasConfig();
    if (!nc0.configured) {
      reject(new Error('NAS 未配置（社区模式）：请在设置页填写 NAS WebDAV 地址与凭据'));
      return;
    }
    if (hop > 4) { reject(new Error('重定向次数过多')); return; }

    // 目录类方法：确保尾部斜杠，避免 301（DELETE 不加：文件与目录通用，目录由重定向处理）
    var p = relPath.replace(/^\/+/, '');
    if ((method === 'PROPFIND' || method === 'MKCOL') && p && !p.endsWith('/')) {
      p = p + '/';
    }

    var nc = nc0;
    const url = new URL(nc.base + p);
    const isHttps = url.protocol === 'https:';
    const mod = isHttps ? https : http;

    const options = {
      hostname: url.hostname,
      port: url.port || (isHttps ? 443 : 80),
      path: url.pathname + url.search,
      method,
      headers: {
        'Authorization': nc.authHeader,
        'Depth': method === 'PROPFIND' ? '1' : undefined,
        'Content-Type': body ? 'application/octet-stream' : undefined
      },
      timeout: method === 'PROPFIND' ? 25000 : 15000
    };

    // 附加请求头（MOVE 等）
    if (extraHeaders) {
      Object.keys(extraHeaders).forEach(function(k) { options.headers[k] = extraHeaders[k]; });
    }

    // 清理 undefined headers
    Object.keys(options.headers).forEach(k => {
      if (options.headers[k] === undefined) delete options.headers[k];
    });

    const req = mod.request(options, (res) => {
      // 跟随重定向
      if ([301, 302, 307, 308].indexOf(res.statusCode) >= 0 && res.headers.location) {
        res.resume();
        var loc = res.headers.location;
        // Location 可能是绝对 URL 或路径
        try {
          var locUrl = new URL(loc, nc.base);
          var newPath = decodeURIComponent(locUrl.pathname.replace(/^\/SOFTWARE\/qclaw\/?/, ''));
          webdavRequest(method, newPath, body, extraHeaders, hop + 1).then(resolve, reject);
        } catch (e) {
          reject(new Error('重定向解析失败: ' + e.message));
        }
        return;
      }

      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => {
        const data = Buffer.concat(chunks);
        resolve({
          status: res.statusCode,
          headers: res.headers,
          data: method === 'PROPFIND' ? data.toString('utf-8') : data
        });
      });
    });

    req.on('error', (e) => reject(e));
    req.on('timeout', () => { req.destroy(); reject(new Error('WebDAV 请求超时')); });

    if (body) req.write(body);
    req.end();
  });
}

/**
 * 读取 NAS 文件
 * @param {string} relPath - 相对路径
 * @returns {Promise<{success: boolean, content?: string, error?: string}>}
 */
async function nasReadFile(relPath) {
  try {
    const result = await webdavRequest('GET', relPath);
    if (result.status === 200) {
      return { success: true, content: result.data.toString('utf-8') };
    }
    return { success: false, error: `HTTP ${result.status}` };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 确保父目录存在（递归 MKCOL）
 */
async function ensureParentDirs(relPath) {
  var parts = relPath.replace(/\/+$/, '').split('/').filter(Boolean);
  parts.pop(); // 去掉文件名
  if (!parts.length) return true;
  var cur = '';
  for (var i = 0; i < parts.length; i++) {
    cur = cur ? cur + '/' + parts[i] : parts[i];
    try {
      var r = await webdavRequest('MKCOL', cur);
      // 201/204/301 = 创建成功或已存在；405 = 已存在
      if (![200, 201, 204, 301, 405].includes(r.status)) {
        // 已存在时部分服务器返回 405 Method Not Allowed，忽略
      }
    } catch (_) {}
  }
  return true;
}

/**
 * 写入 NAS 文件（自动创建父目录）
 * @param {string} relPath - 相对路径
 * @param {string} content - 文件内容
 * @returns {Promise<{success: boolean, error?: string}>}
 */
async function nasWriteFile(relPath, content) {
  try {
    await ensureParentDirs(relPath);
    const result = await webdavRequest('PUT', relPath, Buffer.from(content, 'utf-8'));
    if (result.status === 200 || result.status === 201 || result.status === 204) {
      return { success: true };
    }
    return { success: false, error: `HTTP ${result.status}` };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 列出 NAS 目录（容错解析 Apache mod_dav 的 PROPFIND 响应，兼容 D:/d:/lp1: 命名空间）
 * @param {string} relPath - 相对路径
 * @returns {Promise<{success: boolean, files?: Array, error?: string}>}
 */
async function nasListDir(relPath) {
  try {
    const result = await webdavRequest('PROPFIND', relPath || '');
    if (result.status === 207 || result.status === 200) {
      const xml = result.data.toString('utf-8');
      const files = [];

      // 按 response 块切分，逐个解析（避免命名空间大小写问题）
      const blocks = xml.split(/<\/?[a-zA-Z0-9_]+:response\s*>/).filter(function(b) {
        return b.indexOf(':href') >= 0;
      });

      // 列出目标路径自身（用于过滤 self 条目）——href 为服务器绝对路径，需剥离基础前缀
      var nc = getNasConfig();
      if (!nc.configured) return { success: false, error: 'NAS 未配置（社区模式）' };
      var basePath = new URL(nc.base).pathname.replace(/\/+$/, ''); // /SOFTWARE/qclaw
      var relNorm = '/' + (relPath || '').replace(/^\/+/, '').replace(/\/+$/, '');

      for (var i = 0; i < blocks.length; i++) {
        var b = blocks[i];
        try {
          var hrefM = b.match(/<[a-zA-Z0-9_]+:href>([\s\S]*?)<\/[a-zA-Z0-9_]+:href>/);
          if (!hrefM) continue;
          var href = decodeURIComponent(hrefM[1].trim());
          // 跳过根目录自身
          if (/\/qclaw\/?$/.test(href) && href.split('/').filter(Boolean).length <= 2) continue;
          if (!href || href === '/') continue;
          // 跳过当前目录自身条目
          var hrefRel = href.replace(/\/+$/, '');
          if (basePath && hrefRel.indexOf(basePath) === 0) hrefRel = hrefRel.substring(basePath.length) || '/';
          if (hrefRel === relNorm || (relNorm === '/' && hrefRel === '')) continue;

          var name = href.split('/').filter(Boolean).pop();
          if (!name) continue;

          var isDir = href.endsWith('/');
          var sizeM = b.match(/<[a-zA-Z0-9_]+:getcontentlength>([\s\S]*?)<\/[a-zA-Z0-9_]+:getcontentlength>/);
          var size = sizeM ? parseInt(sizeM[1]) || 0 : 0;

          files.push({ name: name, path: href, size: isDir ? 0 : size, isDir: isDir });
        } catch (_) {}
      }

      return { success: true, files: files };
    }
    return { success: false, error: `HTTP ${result.status}` };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 追加内容到 NAS 文件（用于 MEMORY.md 追加）
 * @param {string} relPath - 相对路径
 * @param {string} content - 追加内容
 * @returns {Promise<{success: boolean, error?: string}>}
 */
async function nasAppendFile(relPath, content) {
  try {
    // 先读取现有内容
    const readResult = await nasReadFile(relPath);
    let existing = '';
    if (readResult.success) {
      existing = readResult.content;
    }
    // 追加后写回
    const combined = existing + '\n' + content;
    return await nasWriteFile(relPath, combined);
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 读取 NAS 文件（二进制，返回 base64）
 */
async function nasReadFileBinary(relPath) {
  try {
    const result = await webdavRequest('GET', relPath);
    if (result.status === 200) {
      return { success: true, base64: result.data.toString('base64'), size: result.data.length };
    }
    return { success: false, error: `HTTP ${result.status}` };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 写入 NAS 文件（二进制，接收 base64，自动创建父目录）
 */
async function nasWriteFileBinary(relPath, base64) {
  try {
    await ensureParentDirs(relPath);
    const buf = Buffer.from(base64, 'base64');
    const result = await webdavRequest('PUT', relPath, buf);
    if (result.status === 200 || result.status === 201 || result.status === 204) {
      return { success: true };
    }
    return { success: false, error: `HTTP ${result.status}` };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 创建 NAS 目录（MKCOL）
 */
async function nasMkdir(relPath) {
  try {
    const result = await webdavRequest('MKCOL', relPath);
    if (result.status === 200 || result.status === 201 || result.status === 204 || result.status === 301) {
      return { success: true };
    }
    return { success: false, error: `HTTP ${result.status}` };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 删除 NAS 文件/目录（DELETE）
 */
async function nasDelete(relPath) {
  try {
    const result = await webdavRequest('DELETE', relPath);
    if (result.status === 200 || result.status === 204 || result.status === 404) {
      return { success: true };
    }
    return { success: false, error: `HTTP ${result.status}` };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 移动/重命名 NAS 文件或目录（MOVE）
 * @param {string} relPath - 源相对路径
 * @param {string} destRelPath - 目标相对路径
 */
async function nasMove(relPath, destRelPath) {
  try {
    var nc = getNasConfig();
    if (!nc.configured) return { success: false, error: 'NAS 未配置（社区模式）' };
    const destUrl = nc.base + destRelPath.replace(/^\/+/, '');
    const result = await webdavRequest('MOVE', relPath, null, {
      'Destination': destUrl,
      'Overwrite': 'T'
    });
    if (result.status === 200 || result.status === 201 || result.status === 204) {
      return { success: true };
    }
    return { success: false, error: `HTTP ${result.status}` };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

module.exports = {
  nasReadFile,
  nasWriteFile,
  nasListDir,
  nasAppendFile,
  nasReadFileBinary,
  nasWriteFileBinary,
  nasMkdir,
  nasDelete,
  nasMove,
  webdavRequest
};
