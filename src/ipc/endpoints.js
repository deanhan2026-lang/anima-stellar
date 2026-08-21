/**
 * STELLAR NYX 3.0 — Centralized Endpoint Configuration
 * All hardcoded addresses in one place
 * 
 * v4.0 (Community Edition): no hardcoded credentials / internal IPs.
 * All endpoints are user-configurable; empty = community mode (local + relay).
 */

module.exports = {
  // AnimaLink API — community mode defaults to local/relay endpoint
  animlink: {
    base: 'http://127.0.0.1:5053',
    timeout: 5000
  },

  // NAS WebDAV — credentials are NEVER hardcoded (L0 security rule)
  // Configure via Settings page -> config.json (nasUrl / nasAuth)
  nasWebdav: {
    base: '',
    defaultUsername: '',
    defaultPassword: '',
    timeout: 15000
  },

  // Default LLM — user must provide API key (BYOK)
  llm: {
    defaultEndpoint: 'https://api.deepseek.com/v1/chat/completions',
    defaultModel: 'deepseek-chat',
    timeout: 60000
  },

  // SOMA
  soma: {
    diskCheckInterval: 30000,
    digestInterval: 300000,
    heartbeatStaleMinutes: 15
  }
};
