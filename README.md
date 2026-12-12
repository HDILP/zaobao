# 每日早报

一个每天自动更新的早报站点：`/` 是滚动阅读页，`/poster.html` 是给 App 用的 3:4 海报页。

## 结构

```
public/index.html    主站（滚动阅读页）
public/styles.css
public/app.js
public/poster.html   海报页：固定 1080×1440（3:4），一天一页
public/poster.css
public/poster.js
api/zaobao.js        服务端代理 ALAPI，token 只在环境变量里
vercel.json          SPA 回退（/api 除外）
```

## 数据

前端只请求同源的 `/api/zaobao`，由 `api/zaobao.js` 转发到 ALAPI 接口 67（每日早报）。
token 存在 Vercel 环境变量 `ALAPI_TOKEN` 中，**不写进代码、不进前端**。

```
POST /api/zaobao        取当天的早报（服务端缓存 10 分钟）
POST /api/zaobao?fresh=1  跳过缓存，海报页用这个
```

接口返回里除了文档写明的字段，还会有 `head_title`（今日题）、`image`、`audio`，站点用到了 `head_title`。

## 海报页约定（给抓图脚本用）

- 画布固定 `1080×1440` CSS px（3:4），不滚动、不溢出。
- 数据渲染完成且 `document.fonts.ready` 之后设置 `window.__POSTER_READY__ = true`
  与 `document.documentElement.dataset.posterReady = "1"`。
- 抓取失败时设置 `window.__POSTER_ERROR__`。
- 建议抓取参数：viewport 1080×1440、`device_scale_factor=2` → 2160×2880 PNG。

## 本地开发

```
npm i -g vercel   # 或 npx vercel
vercel dev        # 需要在 .env.local 里放 ALAPI_TOKEN
```

部署由 Vercel Git 集成完成：推送到 `main` 即发布 Production。
