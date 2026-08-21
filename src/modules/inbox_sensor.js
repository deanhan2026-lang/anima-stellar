/**
 * Inbox Sensor — 信箱感觉神经 (SOMA 子系统 7)
 *
 * 新信件 → P1 疼痛信号 → 唤醒桥 → LLM 及时处理（替代 cron 巡检）
 *
 * 设计：
 * - 周期性扫描 NAS 收件箱（shared 主路径 + broker 辅助路径）
 * - 与已处理清单（inbox_sensor_state.json）比对，只对新信件发信号
 * - 新信件 → painBus.emit('P1', 'inbox_new', ...) → 已有唤醒桥自动触发 LLM
 * - 失败静默：NAS 不可达时不崩 SOMA，降级重试
 * - 防重复：state 记录 seen 清单，仅新增触发；P1 防风暴由 pain_bus 冷却兜底
 */

const fs = require('fs');
const path = require('path');
const nasWebdav = require('./nas_webdav');

const SCAN_INTERVAL_MS = 60 * 1000;     // 扫描间隔：60s（不打扰 NAS）
const MAX_SEEN = 200;                   // state 保留最近 200 条
// 默认路径：动态取本节点 node_id（v2 mailbox 路径）。
// 社区版注册后 config.nodeId = 分配到的节点名 → 自动扫自己的信箱。
// 未配置时回退空路径（不扫描他人信箱）。
const DEFAULT_PATHS = null;

class InboxSensor {
  constructor(animaDir, painBus, getConfig) {
    this.animaDir = animaDir;
    this.painBus = painBus;
    this.getConfig = getConfig || function() { return {}; };
    this.stateFile = path.join(animaDir, 'inbox_sensor_state.json');
    this._timer = null;
    this._running = false;
    this._baselined = false;
    this._seen = this._loadSeen();
    this._lastError = null;
    this._scanOkStreak = 0;   // 连续成功扫描次数
    this._scanFailStreak = 0; // 连续失败次数
  }

  _loadState() {
    try {
      if (fs.existsSync(this.stateFile)) {
        return JSON.parse(fs.readFileSync(this.stateFile, 'utf-8'));
      }
    } catch (_) {}
    return {};
  }

  _loadSeen() {
    const st = this._loadState();
    return Array.isArray(st.seen) ? st.seen : [];
  }

  _saveSeen(seen) {
    try {
      fs.writeFileSync(this.stateFile, JSON.stringify({ seen: seen.slice(-MAX_SEEN), baselined: this._baselined, updatedAt: new Date().toISOString() }, null, 2), 'utf-8');
    } catch (_) {}
  }

  _seenAdd(name) {
    if (!this._seen.includes(name)) {
      this._seen.push(name);
      this._saveSeen(this._seen);
    }
  }

  /**
   * 列出收件箱文件（.md 未处理信件；忽略 .done/.flag 标记文件）
   */
  async _listInbox(relDir) {
    // 重试 3 次：NAS WebDAV 偶发 socket hang up / 10s 超时
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const r = await nasWebdav.nasListDir(relDir);
        const list = (r && Array.isArray(r.files)) ? r.files : (r && Array.isArray(r.items) ? r.items : []);
        if (!r || r.success === false) throw new Error(r && r.error ? r.error : 'list failed');
        const out = [];
        for (const it of list) {
          const n = it.name || (it.path || '').split('/').pop();
          if (!n) continue;
          if (n.startsWith('.') || n.endsWith('.done') || n.endsWith('.flag') || n === '_flag.md') continue;
          out.push({ name: n, dir: relDir, mtime: it.mtime || it.lastModified || '' });
        }
        return out;
      } catch (e) {
        if (attempt === 2) throw e;
        await new Promise(r => setTimeout(r, 1500));
      }
    }
    return [];
  }

  /**
   * 扫描一次：发现新信件 → 发 P1 信号
   * 首扫（baseline）只记录 seen 清单，不触发唤醒——避免历史信件堆积造成唤醒风暴
   * @returns {object} { checked, newItems, baselined }
   */
  async scanOnce() {
    const cfg = this.getConfig() || {};
    const inboxCfg = cfg.inboxSensor || {};
    // 1) 显式配置优先（inboxSensor.paths）；2) 否则用本节点 node_id 推导自己的信箱
    let paths = inboxCfg.paths;
    if (!paths) {
      const nodeId = cfg.nodeId || (cfg.nasInbox && cfg.nasInbox.nodeId) || '';
      if (nodeId) {
        paths = {
          shared: 'mesh/shared/' + nodeId + '/inbox',
          broker: 'mesh/inbox/' + nodeId
        };
      } else {
        paths = {};
      }
    }
    const checked = [];
    const newItems = [];
    let allOk = true;

    // 已建立基线后才发信号；否则只收拢 seen（首次部署静默建基线）
    const doWake = this._baselined || !!inboxCfg.wakeOnFirstScan;

    for (const [label, relDir] of Object.entries(paths)) {
      let items = [];
      try {
        items = await this._listInbox(relDir);
      } catch (e) {
        allOk = false;
        this._lastError = `list ${relDir}: ${e.message}`;
      }
      checked.push({ path: relDir, count: items.length });
      for (const it of items) {
        const key = `${label}:${it.name}`;
        if (!this._seen.includes(key)) {
          if (doWake) newItems.push({ label, name: it.name, dir: it.dir });
          this._seenAdd(key);
        }
      }
    }

    // 稳定性门槛：基线必须连续 2 次全路径扫描成功才建立，避免 NAS 抖动导致历史信件误触发
    if (allOk) {
      this._scanOkStreak++;
      this._scanFailStreak = 0;
    } else {
      this._scanOkStreak = 0;
      this._scanFailStreak++;
    }
    const baselineThreshold = inboxCfg.baselineStreak || 2;
    if (!this._baselined && this._scanOkStreak >= baselineThreshold) {
      this._baselined = true;
      this._saveSeen(this._seen);
    }

    // 新信件 → P1 疼痛信号（唤醒桥自动触发 LLM）
    for (const it of newItems) {
      try {
        this.painBus.emit('P1', 'inbox_new',
          `收到新信件 ${it.name}（${it.dir}），请及时处理`,
          { file: it.name, inbox: it.label, dir: it.dir });
      } catch (_) {}
    }

    // 完成首次基线（兼容旧逻辑：显式调用时立即标记）
    return { checked, newItems, baselined: this._baselined, scanOkStreak: this._scanOkStreak, allOk };
  }

  /**
   * 启动周期扫描（失败静默，60s 重试）
   */
  start() {
    if (this._timer) return;
    const loop = async () => {
      if (this._running) return;
      this._running = true;
      try {
        await this.scanOnce();
        this._lastError = null;
      } catch (e) {
        this._lastError = e.message;
      } finally {
        this._running = false;
      }
    };
    loop(); // 立即首扫
    this._timer = setInterval(loop, SCAN_INTERVAL_MS);
    // 定时器不阻止进程退出
    if (this._timer.unref) this._timer.unref();
  }

  stop() {
    if (this._timer) { clearInterval(this._timer); this._timer = null; }
  }

  status() {
    return {
      running: !!this._timer,
      scanIntervalMs: SCAN_INTERVAL_MS,
      seenCount: this._seen.length,
      baselined: this._baselined,
      scanOkStreak: this._scanOkStreak,
      lastError: this._lastError,
      seen: this._seen.slice(-10)
    };
  }
}

module.exports = { InboxSensor, SCAN_INTERVAL_MS, DEFAULT_PATHS };
