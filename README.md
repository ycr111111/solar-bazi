# 向阳历 · SolarBazi（云端免配置 DeepSeek 发布版）

支持一键部署至 **腾讯云 EdgeOne Pages**（国内微信直连秒开）、**Cloudflare Pages** 或 **Vercel**。

## 环境变量配置

在托管平台后台配置以下环境变量后重新部署，朋友打开网址即可免填 Key 直接使用 DeepSeek 流式对话：

- `DEEPSEEK_API_KEY`（必填）：你的 DeepSeek API Key（`sk-...`），安全保存在服务端，绝不暴露给浏览器。
- `ACCESS_CODE`（可选）：好友内测邀请码（如 `sun2027`），设置后只有输入正确邀请码的朋友才能调用你的 DeepSeek 额度。
- `DEEPSEEK_MODEL`（可选）：默认 `deepseek-chat`（V3），也可改为 `deepseek-reasoner`（R1）。
