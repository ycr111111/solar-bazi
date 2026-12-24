/**
 * Cloudflare Pages & 腾讯云 EdgeOne Pages 通用云函数: POST /api/chat
 * 服务端安全透传 DeepSeek（支持流式 SSE 打字机输出，绝不向浏览器暴露你的 API Key）
 *
 * 平台后台环境变量配置：
 *   DEEPSEEK_API_KEY  = 你的 sk-xxxx（必填）
 *   ACCESS_CODE       = 好友测试邀请码（可选，如 sun2027；不填则免密开放）
 *   DEEPSEEK_MODEL    = deepseek-chat（可选，默认 deepseek-chat，也可设 deepseek-reasoner）
 */
export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    }
  });
}

export async function onRequestPost(context) {
  const env = context.env || {};
  const serverKey = (env.DEEPSEEK_API_KEY || '').trim();
  const requiredCode = (env.ACCESS_CODE || '').trim();

  let body;
  try {
    body = await context.request.json();
  } catch (e) {
    return jsonResp({ error: '请求体 JSON 格式有误' }, 400);
  }

  const useHosted = Boolean(body.useHosted && serverKey);
  if (useHosted && requiredCode) {
    const userCode = String(body.accessCode || '').trim();
    if (userCode !== requiredCode) {
      return jsonResp({ error: '好友测试邀请码不正确，请先输入正确的邀请码' }, 401);
    }
  }

  const targetUrl = useHosted
    ? (env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com/chat/completions')
    : String(body.targetUrl || 'https://api.deepseek.com/chat/completions');
  const apiKey = useHosted ? serverKey : String(body.apiKey || '').trim();

  if (!apiKey) {
    return jsonResp({ error: '服务端尚未配置 DEEPSEEK_API_KEY，请在托管平台后台添加环境变量后重新部署' }, 503);
  }

  const rawPayload = body.payload || {};
  const payload = Object.assign({}, rawPayload);

  // 托管模式下进行基础防刷保护：限制上下文条数与最大生成字数
  if (useHosted) {
    if (!payload.model) payload.model = env.DEEPSEEK_MODEL || 'deepseek-chat';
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
      headers: {
        'Content-Type': ct,
        'Cache-Control': 'no-cache'
      }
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
