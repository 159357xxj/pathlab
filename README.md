<!-- AI 辅助修改：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R3A；修改：R3A-fix1 2026-11-21；修改：R3B 2026-11-22 -->

# PathLab

PathLab 是面向计算机视觉初学者的盲道障碍识别与 YOLO 交互教学网站。
以校园照片为场景，逐步讲解目标检测、区域判断和模型局限。
当前完成 R3B：检测页已接通后端 YOLO 检测，支持阈值筛选、四类占用状态、目标列表与画布联动、实时重判、错误提示，并可带着当前案例进入教学页。练习和教学页的完整交互仍在后续轮次接入。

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

## 前端页面（R3B）

- `/`：首页，完整的静态介绍和三处入口。
- `/detect`：检测页。支持上传 JPG/PNG（不超过 10MB）或拖拽到画布，按比例居中显示；可画多个盲道多边形、选点闭合、拖动顶点、撤销、删除选中和清除确认；点“开始检测”请求后端，默认阈值 0.25，可拖到 0.05 或 0.95 筛选本次结果；右侧显示四类状态统计、中文目标列表和判断依据，列表与画布双向联动。
- `/practice`：先猜后看练习页；当前是独立页面和静态样例（比嵌入检测页更简单，导航中不单列）。
- `/learn`：原理教学页骨架，含 `#steps`、`#threshold`、`#polygon`、`#iou`、`#errors`、`#quiz` 六个锚点；顶部显示当前案例缩略图（盲道和检测框）与“更换图片”入口。
- `/about`：网站说明页，含 YOLO11n、12 个类别表、隐私与免责声明。
- `/styleguide`：组件展示页，只在开发模式出现，不放进导航；生产构建访问会显示 404。

所有页面共用顶部导航（含后端状态小圆点，每 30 秒刷新一次）和固定页脚免责声明，不使用网络字体或 CDN 资源。

上传图片只在当前页面内存中以浏览器对象 URL 使用：不写入磁盘、不存 localStorage，刷新页面后丢失。画布内部统一使用 EXIF 方向校正后的原图像素坐标，显示时按窗口大小换算。
检测完成后，修改盲道顶点只会用 `occupancy.ts` 重新判断状态，不会再次调用模型；滑块也只过滤同一次推理的结果。
检测返回后会核对浏览器显示的 `naturalWidth/naturalHeight` 与后端校正方向后的宽高；不一致时提示“图片方向可能有误”，并在控制台输出两组数值。
`frontend/src/lib/__fixtures__/exif-orientation-6.jpg` 是 EXIF Orientation=6 的测试图（物理尺寸 800×600，浏览器应显示为 600×800）。

截图脚本使用系统 Edge（Playwright `channel: "msedge"`），不需要下载浏览器：

```powershell
Set-Location D:\PathLab\frontend
npm run screenshots
```

脚本会自动启动前端和后端。R3A、R3B 的脚本放在 `frontend/src/testing/`，分别用 `src/testing/playwright.r3a.config.ts` 和 `src/testing/playwright.r3b.config.ts` 运行：

```powershell
Set-Location D:\PathLab\frontend
npm run check:r3a        # R3A 回归：单击/双击、闭合、自交、拖拽、键盘选中、教学页共用案例
npm run screenshots:r3a  # R3A 双分辨率截图
npm run check:r3b        # R3B：真实检测、阈值、实时重判、错误/超时/离线、EXIF 方向
npm run screenshots:r3b  # R3B 检测结果、选中目标、阈值 0.6 的双分辨率截图
```

R3B 截图输出到 `docs/screenshots/R3B/`，文件名带时间标签；R3A 截图默认写到 `docs/screenshots/R3A/`。

`npm run screenshots` 仍是前几轮脚本的入口（用根目录 `playwright.config.ts`），不带文件名的 `npm run screenshots` 会连同 R2 的截图脚本一起运行。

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

R3B 前端有 60 条单元测试：14 条共享占用用例、17 条几何/IoU 测试、8 条当前案例状态测试、2 条状态映射测试，以及检测结果实时重算/排序统计、错误文案和方向核对测试。占用规则的前端实现在 `frontend/src/lib/occupancy.ts`，与 `backend/app/occupancy.py` 读取同一份 `shared/occupancy_cases.json`。R3B 另有 7 项真实浏览器自查（含双分辨率布局检查）。

## 目录说明

- `backend/app/`：FastAPI 应用；R1 提供健康检查和盲道障碍检测接口（`config.py`、`detect.py`、`occupancy.py`、`schemas.py`、`main.py`）。
- `backend/models/`：本地模型权重目录，权重不提交 Git；用 `backend/scripts/download_model.py` 在准备阶段下载，运行时不联网。
- `backend/scripts/download_model.py`：准备步骤，下载 YOLO11n 权重到 `backend/models/`。
- `backend/scripts/try_yolo.py`：批量试跑照片并生成 `docs/R1_YOLO试跑报告.md`。
- `backend/tests/`：占用规则测试（读取 `shared/occupancy_cases.json`）和接口测试。
- `shared/occupancy_cases.json`：前后端共用的占用判断用例，R3 前端实现也必须全部通过。
- `frontend/src/`：React + TypeScript 前端，使用 Vite 和 Tailwind CSS。R3A 新增 `lib/geometry.ts`、`lib/occupancy.ts`、`lib/image.ts`、`store/caseStore.ts` 和 `components/canvas/` 下的画布与盲道标注组件。
- `frontend/src/testing/`：R3A、R3B 的 Playwright 交互自查与截图脚本，以及各自的专用配置。
- `frontend/public/samples/`：后续预设示例目录。
- `data/`：照片与试跑输出，提交规则见 `data/README.md`。
- `docs/`：需求文档与 UI 设计规范，开发时不修改原文。
