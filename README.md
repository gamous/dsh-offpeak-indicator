# dsh-offpeak-indicator

[dsh (DeepSeek Harness)](https://www.npmjs.com/package/@deepseek-ai/dsh) 的 Web 客户端插件：在模型选择条**左侧**显示两个小徽标，仅在当前会话使用 **`deepseek-official`**（官方 API 路由）时出现。

| 徽标 | 内容 |
|---|---|
| **梁文峰 / 梁文谷** | 当前时刻是否处于 DeepSeek 计费高峰时段（峰/谷 字加粗，绿点=谷、橙点=峰），悬浮显示北京时间与高峰规则 |
| **余额 xx.xxCNY** | 官方 API 账户余额（`GET /user/balance`），60 秒轮询，API Key 只在宿主侧解析，不进浏览器 |

高峰规则（北京时间，UTC+8 换算，不受浏览器时区影响）：**09:00–12:00、14:00–18:00 为高峰**，其余为空闲（谷）。切换到其他 provider（`deepseek-web`、grok、glm 等）时两个徽标自动隐藏。

## 安装

```bash
git clone https://github.com/<you>/dsh-offpeak-indicator.git
cd dsh-offpeak-indicator
node scripts/install.cjs --profile web          # DSH_HOME 未设置时可加 --home "C:\Users\你\.dsh"
# 重启 dsh web --profile web，刷新页面
```

前提：profile 里已配置 `DEEPSEEK_API_KEY`（dsh 凭证体系；余额徽标读取，未配置时显示「未配置 Key」，峰谷徽标不依赖 key）。

## 卸载

删除 `cordis.patch.yml` 中的 `offpeak-indicator` insert 行与
`profiles/<profile>/node_modules/dsh-offpeak-indicator/`，重启。

## 结构

- `lib/index.js` — 宿主半：注册 `/dsh-offpeak/balance` JSON 路由（key 经 credentials seam 解析，永不进浏览器）
- `lib/client.js` — 浏览器半（`window.__ModuleLoader__.load` 格式）：两个组件注册进 `conversation.input.right` 插槽，provider 门控读共享 `modelDirectories` store

## 已知限制

- Loader 行 `config` 不会传到浏览器半（dsh client 插件机制），高峰时段/门控为代码内常量，改规则需改 `lib/client.js` 后重新 install + 刷新
- 余额换算按字符串→数字容错处理（DeepSeek 返回的是字符串金额）

MIT License.
