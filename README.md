# PathLab

PathLab 是面向计算机视觉初学者的盲道障碍识别与 YOLO 交互教学网站。
以校园照片为场景，逐步讲解目标检测、区域判断和模型局限。
当前完成 R2：前端设计系统、全部页面框架、首页与网站说明页。检测、练习和教学页已有布局骨架，功能在后续轮次接入。

检测结果仅用于教学与辅助分析，不代表盲道安全可通行。

## 开发环境

2026-11-19 已检查：Git 2.54.0.windows.1、GitHub CLI 2.99.0、Python 3.11.9、Node.js 24.19.0、npm 11.17.0。
GitHub CLI 已登录，Git 提交用户名和邮箱均已配置。

## 启动项目

打开两个 PowerShell 窗口。无需激活虚拟环境。

窗口一：启动后端。

```powershell
Set-Location D:\PathLab
backend\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --port 8000
```

访问 <http://127.0.0.1:8000/api/health>，应返回 `{"status":"ok","model_loaded":true,"model":"yolo11n"}`。
应用启动时只加载本地 `backend/models/yolo11n.pt`，不会联网下载。首次使用前请先执行下面的“准备模型”命令；模型缺失时健康检查返回 `model_loaded: false`，检测接口返回 503。
接口文档：<http://127.0.0.1:8000/docs>（Swagger UI 的 JS、CSS、图标均为本地文件，断网可用）。

窗口二：启动前端。

```powershell
Set-Location D:\PathLab\frontend
npm run dev
```

访问 <http://localhost:5173>，应看到 PathLab 首页及底部免责声明。
前端开发服务器将 `/api` 请求代理到 `http://127.0.0.1:8000`。
关闭服务时，在相应窗口按 `Ctrl+C`。

## 前端页面（R2）

- `/`：首页，完整的静态介绍和三处入口。
- `/detect`：盲道检测页骨架。
- `/practice`：先猜后看练习页；本轮是独立页面和静态样例（比嵌入检测页更简单，导航中不单列）。
- `/learn`：原理教学页骨架，含 `#steps`、`#threshold`、`#polygon`、`#iou`、`#errors`、`#quiz` 六个锚点。
- `/about`：网站说明页，含 YOLO11n、12 个类别表、隐私与免责声明。
- `/styleguide`：组件展示页，只在开发模式出现，不放进导航；生产构建访问会显示 404。

所有页面共用顶部导航（含后端状态小圆点，每 30 秒刷新一次）和固定页脚免责声明，不使用网络字体或 CDN 资源。

截图脚本使用系统 Edge（Playwright `channel: "msedge"`），不需要下载浏览器：

```powershell
Set-Location D:\PathLab\frontend
npm run screenshots
```

脚本会自动启动前端和后端，生成 1366×768 与 1920×1080 的页面截图到 `docs/screenshots/R2/`。

## 安装依赖（在新电脑上）

需要 Python 3.11 和 Node.js 20.19+ 或 22.12+；本项目已用 Node.js 24.19.0 验证。
安装时需要联网，网站运行时的页面资源均来自本地。

```powershell
Set-Location D:\PathLab
py -3.11 -m venv backend\.venv
backend\.venv\Scripts\python.exe -m pip install torch==2.15.0+cpu torchvision==0.29.2+cpu --index-url https://download.pytorch.org/whl/cpu
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt -i https://pypi.tuna.tsinghua.edu.cn/simple
Set-Location D:\PathLab\frontend
npm ci --registry=https://registry.npmmirror.com
```

## 准备模型

模型权重不提交 Git。首次使用前联网执行一次准备脚本，把 YOLO11n 权重下载到 `backend/models/`：

```powershell
Set-Location D:\PathLab
backend\.venv\Scripts\python.exe backend\scripts\download_model.py
```

网站运行时不下载任何外部资源；模型缺失时服务仍能启动，但检测接口返回 503，按提示放入权重即可。

## 检测接口（R1）

`POST /api/detect` 使用 `multipart/form-data`：

- `file`：JPEG 或 PNG 图片，最大 10MB。
- `polygons`：盲道多边形的 JSON 字符串，例如 `[[[100,200],[500,200],[500,800],[100,800]]]`，没有标注时传 `[]`。坐标是 EXIF 方向校正后的原图像素坐标。

返回图片尺寸、模型名、推理参数、耗时，以及按置信度排序的检测结果；每个目标带 `status`（`suspected` / `review` / `clear` / `undetermined`）、中文原因、接地点和重叠比例。

最方便的试法：启动后端后打开 <http://127.0.0.1:8000/docs>，展开 `POST /api/detect`，点 Try it out 上传图片，`polygons` 填 `[]`，再点 Execute。

用 `data/raw_photos/` 中的照片批量试跑并生成报告：

```powershell
Set-Location D:\PathLab
backend\.venv\Scripts\python.exe backend\scripts\try_yolo.py data\raw_photos
```

画框图输出到 `data/r1_out/`（不提交 Git），报告写到 `docs/R1_YOLO试跑报告.md`。

## 自检

在项目根目录运行后端测试：

```powershell
Set-Location D:\PathLab
backend\.venv\Scripts\python.exe -m pytest backend
```

在前端目录逐条运行：

```powershell
Set-Location D:\PathLab\frontend
npm run typecheck
npm run lint
npm run test
npm run build
```

R2 前端有少量状态映射测试；`test` 仍使用 Vitest 的 `--passWithNoTests`，后续轮次添加测试后继续使用同一命令。

## 目录说明

- `backend/app/`：FastAPI 应用；R1 提供健康检查和盲道障碍检测接口（`config.py`、`detect.py`、`occupancy.py`、`schemas.py`、`main.py`）。
- `backend/models/`：本地模型权重目录，权重不提交 Git；用 `backend/scripts/download_model.py` 在准备阶段下载，运行时不联网。
- `backend/scripts/download_model.py`：准备步骤，下载 YOLO11n 权重到 `backend/models/`。
- `backend/scripts/try_yolo.py`：批量试跑照片并生成 `docs/R1_YOLO试跑报告.md`。
- `backend/tests/`：占用规则测试（读取 `shared/occupancy_cases.json`）和接口测试。
- `shared/occupancy_cases.json`：前后端共用的占用判断用例，R3 前端实现也必须全部通过。
- `frontend/src/`：React + TypeScript 前端，使用 Vite 和 Tailwind CSS。
- `frontend/public/samples/`：后续预设示例目录。
- `data/`：照片与试跑输出，提交规则见 `data/README.md`。
- `docs/`：需求文档与 UI 设计规范，开发时不修改原文。
