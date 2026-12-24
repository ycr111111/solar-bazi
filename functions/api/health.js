/**
 * Cloudflare Pages Function: GET /api/health
 * 告诉前端当前托管站点是否已配置好服务端 DeepSeek Key，以及是否开启了测试邀请码
 */
export async function onRequestGet(context) {
  const hasKey = Boolean(context.env && context.env.DEEPSEEK_API_KEY);
  const needCode = Boolean(context.env && context.env.ACCESS_CODE);
  const defaultModel = (context.env && context.env.DEEPSEEK_MODEL) || 'deepseek-chat';

  return new Response(
    JSON.stringify({
      ok: true,
      hostedAi: hasKey,
      needCode,
      defaultModel
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
      }
    }
  );
}
