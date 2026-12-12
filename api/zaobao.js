// 服务端代理：ALAPI 的 token 只存在环境变量里，不进前端
// POST /api/zaobao[?fresh=1]  —— fresh=1 跳过缓存，用于海报页取最新数据
const TOKEN = String(process.env.ALAPI_TOKEN || '').trim();
const UPSTREAM = 'https://v3.alapi.cn/api/zaobao';
const CACHE_TTL_MS = 10 * 60 * 1000; // 同一份早报缓存 10 分钟，避免频繁计费与 429

let cache = null; // { at, payload }

module.exports = async function handler(req, res) {
  const fresh = String((req.query && req.query.fresh) || '') === '1';

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'content-type');

  if (req.method === 'OPTIONS') return res.status(204).end();

  if (!TOKEN) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(500).json({ success: false, code: 500, message: '服务端未配置 ALAPI_TOKEN' });
  }

  if (!fresh && cache && Date.now() - cache.at < CACHE_TTL_MS) {
    res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=600');
    return res.status(200).json(cache.payload);
  }

  try {
    const up = await fetch(UPSTREAM, {
      method: 'POST',
      headers: { 'content-type': 'application/json', token: TOKEN },
      body: JSON.stringify({ format: 'json' })
    });
    const data = await up.json();
    if (data && data.code === 200) cache = { at: Date.now(), payload: data };
    res.setHeader('Cache-Control', fresh ? 'no-store' : 'public, s-maxage=600, stale-while-revalidate=600');
    return res.status(up.status || 502).json(data);
  } catch (err) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(502).json({ success: false, code: 502, message: '上游请求失败：' + err.message });
  }
};
