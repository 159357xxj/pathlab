<!-- AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R1-fix1 -->
# Swagger UI 本地资源

`/docs` 使用本目录的静态文件，运行时不加载任何外部网络资源。

- 来源：npm 包 `swagger-ui-dist` 5.35.1（从 jsDelivr 同名版本下载后放入本目录）
- 许可证：Apache License 2.0，见同目录 `LICENSE`
- 文件：`swagger-ui-bundle.js`、`swagger-ui.css`、`favicon-32x32.png`
- 使用方式：`backend/app/main.py` 的 `/docs` 路由调用 FastAPI `get_swagger_ui_html`，并把 JS、CSS、图标都指向 `/static/swagger-ui/`。
- 已设置 `validatorUrl: None`，避免 Swagger UI 自动请求在线校验服务。
