/**
 * Vercel Edge Function: POST /api/chat（支持流式 SSE 打字机透传 DeepSeek + 防刷保护）
 */
export const config = { runtime: 'edge' };

export default async function handler(req) {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }
  if (req.method !== 'POST') {
    return jsonResp({ error: 'Method Not Allowed' }, 405);
  }

  const serverKey = (process.env.DEEPSEEK_API_KEY || '').trim();
  const requiredCode = (process.env.ACCESS_CODE || '').trim();

  let body;
  try {
    body = await req.json();
  } catch (e) {
    return jsonResp({ error: '请求体 JSON 格式有误' }, 400);
  }

  const useHosted = Boolean(body.useHosted && serverKey);
  if (useHosted && requiredCode) {
    if (String(body.accessCode || '').trim() !== requiredCode) {
      return jsonResp({ error: '好友测试邀请码不正确，请先输入正确的邀请码' }, 401);
    }
  }

  const targetUrl = useHosted
    ? (process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com/chat/completions')
    : String(body.targetUrl || 'https://api.deepseek.com/chat/completions');
  const apiKey = useHosted ? serverKey : String(body.apiKey || '').trim();

  if (!apiKey) {
    return jsonResp({ error: '服务端尚未配置 DEEPSEEK_API_KEY' }, 503);
  }

  const payload = Object.assign({}, body.payload || {});
  if (useHosted) {
    if (!payload.model) payload.model = process.env.DEEPSEEK_MODEL || 'deepseek-chat';
    if (Array.isArray(payload.messages) && payload.messages.length > 11) {
      payload.messages = [payload.messages[0], ...payload.messages.slice(-10)];
    }
    const maxTok = Number(payload.max_tokens) || 2000;
    payload.max_tokens = Math.min(2500, Math.max(200, maxTok));
  }

  try {
    const upstream = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify(payload)
    });
    const ct = upstream.headers.get('content-type') || 'application/json; charset=utf-8';
    return new Response(upstream.body, {
      status: upstream.status,
      headers: { 'Content-Type': ct, 'Cache-Control': 'no-cache' }
    });
  } catch (err) {
    return jsonResp({ error: '上游 DeepSeek 连接失败：' + err.message }, 502);
  }
}

function jsonResp(obj, status) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' }
  });
}
