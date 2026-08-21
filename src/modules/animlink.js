/**
 * AnimaLink 网络接入模块 (M2)
 * 
 * 桌面启动时自动注册到 AnimaLink，提供节点列表、信任分、令牌历史等 API。
 * AnimaLink 地址：默认本地 5053（Flask/relay），可通过环境变量 ANIMALINK_BASE 或设置页覆盖。
 * 社区模式：注册走申请制 API（服务端校验 + 自动分配信箱/存储）；NAS 直写仅内部模式（已配置凭据）可用。
 */

const http = require('http');
const nasWebdav = require('./nas_webdav');

// 社区版：端点可配置，默认本地 relay/Flask；环境变量可覆盖（测试/部署用）
const ANIMALINK_BASE = process.env.ANIMALINK_BASE || 'http://127.0.0.1:5053';

/**
 * 调用 AnimaLink API
 * @param {string} method - GET / POST
 * @param {string} endpoint - API 端点（如 /animlink/api/nodes）
 * @param {object} body - POST 请求体
 * @returns {Promise<object>}
 */
function animlinkRequest(method, endpoint, body) {
  return new Promise((resolve, reject) => {
    const url = new URL(ANIMALINK_BASE + endpoint);

    const options = {
      hostname: url.hostname,
      port: url.port || 5053,
      path: url.pathname + url.search,
      method,
      headers: {
        'Content-Type': 'application/json'
      },
      timeout: 5000
    };

    const req = http.request(options, (res) => {
      const chunks = [];
      res.on('data', chunk => chunks.push(chunk));
      res.on('end', () => {
        try {
          const data = JSON.parse(Buffer.concat(chunks).toString('utf-8'));
          resolve({ status: res.statusCode, data });
        } catch (e) {
          resolve({ status: res.statusCode, data: Buffer.concat(chunks).toString('utf-8') });
        }
      });
    });

    req.on('error', (e) => reject(e));
    req.on('timeout', () => { req.destroy(); reject(new Error('AnimaLink 请求超时')); });

    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

/**
 * 获取节点列表（WebDAV → SMB → Flask 三层回退）
 */
async function animlinkGetNodes() {
  function parseRegistry(content) {
    var r = JSON.parse(content);
    return Object.values(r.nodes || {});
  }

  // Layer 1: NAS WebDAV（内部模式主路径，仅已配置时可用）
  try {
    var r1 = await nasWebdav.nasReadFile('mesh/registry.json');
    if (r1.success && r1.content) return { success: true, nodes: parseRegistry(r1.content), via: 'webdav' };
  } catch (_) {}

  // Layer 2: Flask API（社区模式主路径）
  try {
    var r3 = await animlinkRequest('GET', '/animlink/api/nodes');
    if (r3.status === 200) return { success: true, nodes: r3.data.nodes || r3.data, via: 'flask' };
  } catch (_) {}

  return { success: false, error: '所有路径均不可达（WebDAV/Flask）' };
}

/**
 * 获取信任分（WebDAV → Flask 双层回退）
 */
async function animlinkGetTrust() {
  function parseTrust(content) {
    var data = JSON.parse(content);
    if (data.scores) return data.scores;
    if (data.nodes) {
      var t = {};
      Object.keys(data.nodes).forEach(function(k) { t[k] = data.nodes[k].trust_seed || data.nodes[k].trust || 0; });
      return t;
    }
    return {};
  }

  // Layer 1: WebDAV trust_scores
  try {
    var r1 = await nasWebdav.nasReadFile('tokens/trust_scores.json');
    if (r1.success && r1.content) return { success: true, trusts: parseTrust(r1.content), via: 'webdav' };
  } catch (_) {}

  // Layer 2: Flask
  try {
    var r3 = await animlinkRequest('GET', '/animlink/api/trust');
    if (r3.status === 200) return { success: true, trusts: r3.data.scores || r3.data, via: 'flask' };
  } catch (_) {}

  return { success: false, error: '不可达' };
}

/**
 * 获取令牌历史（WebDAV → SMB → Flask 三层回退）
 */
async function animlinkGetTokens() {
  function parseTokens(content) {
    var data = JSON.parse(content);
    // 适配两种格式: {tokens:[...]} 或 {scores:{...}}
    if (data.tokens) return data.tokens;
    if (data.scores) {
      var tokens = [];
      Object.keys(data.scores).forEach(function(id) {
        var s = data.scores[id];
        tokens.push({
          id: id,
          action: s.role || 'trust_score',
          trust: s.score || s.trust || 0,
          description: (s.notes || '') + ' (via ' + (s.platform || '?') + ')',
          status: s.score > 0.5 ? 'delivered' : 'pending',
          updated: data.updated_at
        });
      });
      return tokens;
    }
    return [];
  }

  // Layer 1: NAS WebDAV
  try {
    var r1 = await nasWebdav.nasReadFile('tokens/trust_scores.json');
    if (r1.success && r1.content) return { success: true, tokens: parseTokens(r1.content), via: 'webdav' };
  } catch (_) {}

  // Layer 2: Flask API
  try {
    var r3 = await animlinkRequest('GET', '/animlink/api/tokens');
    if (r3.status === 200) return { success: true, tokens: r3.data.tokens || r3.data, via: 'flask' };
  } catch (_) {}

  return { success: false, error: '所有路径均不可达' };
}

/**
 * 发送令牌
 * @param {object} params - { to, type, amount }
 * @returns {Promise<{success: boolean, error?: string}>}
 */
async function animlinkSendToken(params) {
  try {
    const result = await animlinkRequest('POST', '/animlink/api/tokens/send', params);
    if (result.status === 200 || result.status === 201) {
      return { success: true };
    }
    return { success: false, error: `HTTP ${result.status}` };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 注册节点到 AnimaLink 网络（社区版申请制）
 * 
 * 流程：客户端 POST /register { label, did, public_key, platform, version }
 *       → 服务端校验（自命名/唯一性/DID 幂等）→ 自动分配信箱+存储 → 返回分配结果
 *
 * 回退：若已配置 NAS WebDAV（内部模式），保留直写 registry 能力；社区模式只走 API。
 *
 * @param {object} nodeInfo - { label, id?, did, public_key?, platform?, version?, status? }
 * @returns {Promise<{success: boolean, error?: string, node?: object}>}
 */
async function animlinkRegisterNode(nodeInfo) {
  // ── 方法1（社区模式主路径）：申请制 API —— 服务端校验 + 自动分配信箱/存储 ──
  try {
    const payload = {
      label: nodeInfo.label || nodeInfo.id || 'stellar-node',
      did: nodeInfo.did,
      public_key: nodeInfo.public_key || nodeInfo.publicKey || '',
      platform: nodeInfo.platform || 'windows-electron',
      version: nodeInfo.version || '4.0.0-community',
      status: 'active'
    };
    const result = await animlinkRequest('POST', '/animlink/api/register', payload);
    if (result.status === 200 || result.status === 201) {
      console.log(`✅ [AnimaLink] 节点注册成功（申请制）：${payload.label}`);
      return { success: true, via: 'register-api', node: result.data };
    }
    // 名字冲突等业务错误 → 透出服务端建议
    if (result.data && result.data.error) {
      return { success: false, error: result.data.error, suggestion: result.data.suggestion };
    }
    return { success: false, error: `HTTP ${result.status}` };
  } catch (err) {
    console.log(`⚠️ [AnimaLink] 申请制注册失败: ${err.message}，尝试内部模式回退`);
  }

  // ── 方法2（内部模式回退）：NAS WebDAV 直写 registry（仅已配置 NAS 时）──
  try {
    const regPath = 'mesh/registry.json';
    const readResult = await nasWebdav.nasReadFile(regPath);

    // ⚠️ 防覆盖保护：读取失败时绝不写入（否则会以空 nodes 覆盖 NAS 权威 registry）
    if (!readResult.success || !readResult.content) {
      return { success: false, error: 'registry 读取失败，跳过写入（防覆盖）' };
    }

    let registry = { schema: 'mesh-registry-v3', updated_at: '', nodes: {} };
    try {
      const parsed = JSON.parse(readResult.content);
      if (!parsed.nodes || Object.keys(parsed.nodes).length === 0) {
        return { success: false, error: 'registry nodes 为空，跳过写入（防覆盖）' };
      }
      registry.schema = parsed.schema || 'mesh-registry-v3';
      registry.nodes = parsed.nodes || {};
    } catch (_) {
      return { success: false, error: 'registry 解析失败，跳过写入（防覆盖）' };
    }

    const nodeId = nodeInfo.id || ('stellar-' + Date.now());
    registry.nodes[nodeId] = {
      ...(registry.nodes[nodeId] || {}),
      ...nodeInfo,
      id: nodeId,
      label: nodeInfo.label || nodeId,
      did: nodeInfo.did,
      last_seen: new Date().toISOString()
    };
    registry.updated_at = new Date().toISOString();

    const writeResult = await nasWebdav.nasWriteFile(regPath, JSON.stringify(registry, null, 2));
    if (writeResult.success) {
      console.log(`✅ [AnimaLink] 节点 ${nodeId} 已注册（内部模式直写）`);
      return { success: true, via: 'nas-webdav' };
    }
    return { success: false, error: writeResult.error };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

/**
 * 预检节点名是否可用（申请制配套）
 * @param {string} label - 期望的节点名
 * @returns {Promise<{success: boolean, available: boolean, suggestion?: string, error?: string}>}
 */
async function animlinkCheckName(label) {
  try {
    const result = await animlinkRequest('GET', '/animlink/api/register/check-name?label=' + encodeURIComponent(label));
    if (result.status === 200) {
      return { success: true, available: !!result.data.available, suggestion: result.data.suggestion };
    }
    return { success: false, error: `HTTP ${result.status}` };
  } catch (err) {
    return { success: false, error: err.message };
  }
}

module.exports = {
  animlinkGetNodes,
  animlinkGetTrust,
  animlinkGetTokens,
  animlinkSendToken,
  animlinkRegisterNode,
  animlinkCheckName
};
