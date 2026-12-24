/**
 * Vercel Edge Function: GET /api/health
 */
export const config = { runtime: 'edge' };

export default function handler() {
  const hasKey = Boolean(process.env.DEEPSEEK_API_KEY);
  const needCode = Boolean(process.env.ACCESS_CODE);
  const defaultModel = process.env.DEEPSEEK_MODEL || 'deepseek-chat';

  return new Response(
    JSON.stringify({ ok: true, hostedAi: hasKey, needCode, defaultModel }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
    }
  );
}
