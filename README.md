<!-- AI 辅助修改：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R3A；修改：R3A-fix1 2026-11-21；修改：R3B 2026-11-22；修改：R4A 2026-11-22；修改：R4B 2026-11-23；修改：R5A 2026-11-24；修改：R5B 2026-11-25；修改：R5B-fix1 2026-11-25；修改：R6A 2026-11-26；修改：R6A-fix1 2026-11-26；修改：R7 2026-11-28 -->

# PathLab

PathLab 是面向计算机视觉初学者的盲道障碍识别与 YOLO 交互教学网站。
以校园照片为场景，逐步讲解目标检测、区域判断和模型局限。
当前完成 R7：检测、练习、教学、IoU 量尺、错误案例和互动测验全部可用。教学页最后一节是 8 道题的互动测验，一次一题，答完立刻判对错并给出解释；答错可以就地展开对应知识点卡片，全部做完显示答对题数和需要复习的知识点，可以重新测验（题目和选项顺序都会打乱，判断题选项不动）。本轮还逐项核对了上传格式、假图片、未标注盲道、空结果、后端离线/超时/模型缺失、盲道边线交叉、图片方向、示例 JSON 损坏、直接打开 /learn 或 /practice、404 等异常提示，并加了全局错误边界：页面组件崩溃时显示“页面出错了”和“回到首页”，不会白屏。给不懂代码的组员准备了 [内容填写指南](docs/内容填写指南.md)。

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

## 前端页面（R4B）

- `/`：首页，右侧直接渲染一个 featured 预设示例（盲道、检测框和原图），点击后进入检测页并自动载入该示例。
- `/detect`：检测页。“选择示例”打开示例画廊，图片、盲道、冻结检测结果和标准答案全部从 `public/samples/` 读取，关闭后端也能使用；示例上用红色 ✕ 标出 AI 与标准答案不一致的目标，并在旁边显示可折叠的知识点卡片，漏检目标补深灰虚线框。上传图片仍按原流程请求后端，检测结果和底部提供“我觉得 AI 错了”入口。
- `/practice`：先猜后看练习页。检测页的“先猜后看练习”沿用当前示例；首页入口用 `?featured=1` 载入精选示例。左侧画布高亮当前 AI 框，右侧按 0.25 阈值逐个出题：先判断框，再判断占用，揭晓时显示三栏对比、标准答案虚线框、IoU 和反馈；完全漏检的目标最后单独补题。可退出回检测页、再练一次或换一张示例。
- `/learn`：原理教学页。左侧 220px 吸顶目录会随滚动高亮当前小节，顶部显示当前案例缩略图和更换图片入口；占位示例的缩略图另有“教学示意 · 占位预设数据”标签。没有当前案例时自动载入 featured 示例并提示“正在使用示例图片”。`#steps` 五步讲解、`#threshold` 置信度阈值、`#polygon` 盲道判断、`#iou` IoU 量尺、`#errors` 错误案例和 `#quiz` 互动测验都已实现。640×640 仅作为方形补边示意，页面给出实测的 640×480 / 480×640 输入尺寸；讲解正文在 `src/content/lessons.json`，测验题在 `src/content/quiz.json`，都标为草稿。
- `/about`：网站说明页，含 YOLO11n、12 个类别表、隐私与免责声明。
- `/styleguide`：组件展示页，只在开发模式出现，不放进导航；生产构建访问会显示 404。
- `/author`：组员用的示例制作工具，只在开发模式出现，不放进导航；生产构建访问会显示 404。完整步骤见 [示例制作指南](docs/示例制作指南.md)。

所有页面共用顶部导航（含后端状态小圆点，每 30 秒刷新一次）和固定页脚免责声明，不使用网络字体或 CDN 资源。

上传图片只在当前页面内存中以浏览器对象 URL 使用：不写入磁盘、不存 localStorage，刷新页面后丢失。画布内部统一使用 EXIF 方向校正后的原图像素坐标，显示时按窗口大小换算。
检测完成后，修改盲道顶点只会用 `occupancy.ts` 重新判断状态，不会再次调用模型；滑块也只过滤同一次推理的结果。
检测返回后会核对浏览器显示的 `naturalWidth/naturalHeight` 与后端校正方向后的宽高；不一致时提示“图片方向可能有误”，并在控制台输出两组数值。
`frontend/src/lib/__fixtures__/exif-orientation-6.jpg` 是 EXIF Orientation=6 的测试图（物理尺寸 800×600，浏览器应显示为 600×800）。

## 预设示例（R4A）

`frontend/public/samples/` 保存示例列表 `index.json`、每张示例的 JSON 和图片。每份示例包含：

- `polygons`：盲道多边形；
- `detections`：与 `/api/detect` 返回项相同格式的冻结结果；
- `groundTruth`：标准框、类别、`occupies`（`yes` / `no` / `unsure`）和说明；
- 可选的 `feedback`、`cardOverrides`，R5A 的自动知识点卡片会优先使用覆盖值；
- `placeholder` 与 `errorCase`：占位示例和后续错误案例的标记。

前端用 `frontend/src/content/schema.ts` 的 zod schema 校验数据，用 `frontend/src/lib/compare.ts` 在运行时按“IoU ≥ 0.5 且类别相同 → 画得对；类别不同 → 类别错；0.1 ≤ IoU < 0.5 → 位置偏；IoU < 0.1 → 误检”比对。标准框没有任何 IoU ≥ 0.5 的 AI 框时记为漏检；类别不在 COCO 白名单时加标“模型不认识的物体”。阈值只筛选 AI 框，不改变标准答案。

组员准备数据后运行内容校验：

```powershell
Set-Location D:\PathLab\frontend
npm run check:content
```

校验内容包括 schema、图片存在性、图片真实宽高、id 唯一性，以及 `index.json` 与示例文件的一致性；错误信息会指出文件名和字段。同一命令还会检查 `frontend/src/content/cards.json` 的字段、字数上限、教学页锚点，以及 `compare.ts` 和“我觉得 AI 错了”引用的卡片 id 是否都存在；R5B 起还会检查 `feedback_templates.json` 的结构、字数和 `{label}`、`{reason}`、`{iou}` 占位符；R6A 起检查 `lessons.json` 是否标为草稿、六节教学文案和五个分步条目是否齐全。

### 知识点卡片（R5A）

10 张草稿卡片保存在 `frontend/src/content/cards.json`，包含错误类和概念类，正文由组员和老师继续审核。预设示例的卡片由 `frontend/src/lib/compare.ts` 的比对结果触发；同一时间最多展开一张，其余缩成小胶囊。上传图片没有标准答案，因此只在用户主动点击“我觉得 AI 错了”后显示相关知识卡片。

### 先猜后看练习（R5B）

练习的出题和判分在 `frontend/src/lib/practice.ts`：只使用预设示例，按 0.25 阈值把 AI 框从左到右排序，每个框先出检测框题，标准答案不是“这里根本没有障碍物”时再出占用题；最后给完全漏检的标准目标补一道占用题。框判断来自 `compare.ts`，占用判断和标准答案比，不和 AI 结果比。

反馈文字优先读示例 JSON 的 `feedback`，没有时读 `frontend/src/content/feedback_templates.json`。模板按“题目类型 × 正确答案 × 学生对错”组织，正文可以用 `{label}`、`{reason}`、`{iou}` 占位符，文件标了 `"draft": true`，由组员和老师继续修改。`npm run check:content` 会校验模板结构、字数和占位符。

练习页支持数字键 1 到 4 选择、回车看答案或进入下一题；揭晓有一次 180ms 的轻微动画，并遵守系统“减少动态效果”设置。总结页显示答对题数和本图涉及的卡片，成绩不写入 localStorage 或后端。

R5B-fix1 起，总结页三档分数文案放在 `feedback_templates.json` 的 `summary` 中；占用反馈使用示例 `groundTruth.note` 的 `{reason}`，不再从 `yes`/`no`/`unsure` 反推“接地点在盲道内/外”。总结页不再使用固定视口高度，展开卡片滚到底时正文和“去教学页看详细讲解”链接位于固定页脚上方。

### 互动测验（R7）

教学页最后一节是 `#quiz` 互动测验。题库在 `frontend/src/content/quiz.json`，8 道题（选择题与判断题混合），每题带 `stem`、`options`、`answer`（必须是选项原文）、`explanation` 和 `cardId`；标了 `useCurrentCase: true` 的题会显示“结合当前案例”标签。判分和打乱逻辑在 `frontend/src/lib/quiz.ts`：每次开始或“重新测验”都会打乱题目顺序，选择题的选项也打乱，判断题的“正确／错误”顺序保持不变；答案存的是选项原文，所以打乱后判分依然正确。答错时显示“查看知识点：……”入口，就地展开 `cards.json` 里的卡片；全部完成后汇总答对题数、需要复习的知识点胶囊（点开即卡片）和“重新测验”按钮。支持数字键选择、回车进入下一题；成绩只在当前页面显示，不保存。界面文案在 `lessons.json` 的 `sections.quiz`。

### 异常提示与错误边界（R7）

检测页的所有失败情况都有中文提示，并尽量给出下一步：非 JPG/PNG 和超过 10MB 在前端拦截；改了扩展名的假图片由后端返回 400，前端直接显示后端给出的说明；未标注盲道先弹确认框，结果全部为“未判定”；没有检测到任何目标时显示空状态说明和“模型不认识的物体”卡片入口；后端离线、20 秒超时、模型文件缺失分别提示可以改用预设示例或把 `yolo11n.pt` 放到 `backend/models/`。示例画廊里某张示例的 JSON 损坏时，只有那张卡片标“数据有误”，其他示例照常可用。直接打开 `/learn` 或 `/practice` 而没有当前案例时，会自动载入 featured 示例并在页面上说明。`AppLayout` 里的 `ErrorBoundary` 在任何页面组件崩溃时显示“页面出错了”“回到首页”和“刷新页面”，导航和免责声明保留。

### 可访问性（R7）

上传、画盲道、检测、目标列表、练习选项和测验选项都能用 Tab 走完。画布上的顶点只能用鼠标拖，所以“已画区域”一栏里为选中区域的每个顶点提供一个可聚焦按钮：方向键移动 1 像素，Shift + 方向键移动 10 像素，越界或边线交叉时和鼠标拖动一样被阻止，并读出提示。图标按钮都有 `aria-label`，状态和对错都是图标加文字；系统开启“减少动态效果”时动画时长压到 0.01ms（等效关闭）。

### 内容填写指南（R7）

[内容填写指南](docs/内容填写指南.md) 写给不懂代码的组员：每个内容文件在哪、管什么，字段含义和字数建议，完整示例，安全修改 JSON 的规则，`npm run check:content` 的常见中文报错，以及把 `draft` 改成 `false` 的审核流程和一张内容审核清单。

### 用 `/author` 制作示例（R4B）

先启动后端和前端开发服务器，再打开 <http://localhost:5173/author>。依次选择已打码照片、画盲道、运行检测、采纳或手画标准框、填写类别/占用/备注，右侧会实时显示误检、漏检、位置偏了和可讲的知识点。最后导出 `sample-XX.json` 并复制 `index.json` 条目。

导出的图片和 JSON 放进 `frontend/public/samples/` 后运行 `npm run check:content`。详细步骤、类别选择、占用判断和常见错误见 [示例制作指南](docs/示例制作指南.md)。

`/author` 只在开发模式注册，不进导航，生产构建访问会显示 404。当前 `data/samples_blurred/` 还没有照片，因此本轮没有生成草稿示例；放入照片后可按指南制作。

重新生成两张 Pillow 占位示意图（会覆盖 `sample-01.*` 和 `sample-02.*`，组员换成真实照片后不要运行）：

```powershell
Set-Location D:\PathLab
backend\.venv\Scripts\python.exe backend\scripts\make_placeholder_samples.py
```

截图脚本使用系统 Edge（Playwright `channel: "msedge"`），不需要下载浏览器：

```powershell
Set-Location D:\PathLab\frontend
npm run screenshots
```

脚本会自动启动前端和后端。R3A、R3B、R4A 的脚本放在 `frontend/src/testing/`，分别用各自专用配置运行：

```powershell
Set-Location D:\PathLab\frontend
npm run check:r3a        # R3A 回归：单击/双击、闭合、自交、拖拽、键盘选中、教学页共用案例
npm run screenshots:r3a  # R3A 双分辨率截图
npm run check:r3b        # R3B：真实检测、阈值、实时重判、错误/超时/离线、EXIF 方向
npm run screenshots:r3b  # R3B 检测结果、选中目标、阈值 0.6 的双分辨率截图
npm run check:r4a        # R4A：关闭后端，走通首页示例、画廊、阈值、图层、错误徽标和练习入口
npm run screenshots:r4a  # R4A 首页、画廊、示例检测页与阈值变化的双分辨率截图
npm run check:r4b        # R4B：真实后端下完整制作、预览、手画锥桶、导出 JSON
npm run screenshots:r4b  # R4B 作者工具双分辨率截图
npm run check:r4b-prod   # R4B：先 npm run build，再检查生产构建 /author 显示 404
npm run check:r5a        # R5A：关闭后端，检查自动卡片、漏检框、展开互斥和“我觉得 AI 错了”
npm run screenshots:r5a  # R5A 双分辨率截图
npm run check:r5b        # R5B：关闭后端，完整走两张示例的练习、四种反馈、键盘和总结页
npm run screenshots:r5b  # R5B 练习题目、揭晓和总结页双分辨率截图
npm run check:r5b-fix1   # R5B-fix1：总结页页脚避让、遮挡型 unsure 和低分总结文案
npm run screenshots:r5b-fix1 # R5B-fix1 双分辨率截图，含展开卡片滚到底
npm run check:r6a        # R6A：关闭后端，检查自动载入、五步讲解、阈值、盲道拖拽和知识点卡片锚点
npm run screenshots:r6a  # R6A 三节各两种分辨率的截图
$env:PATHLAB_ROUND='R6A-fix1'; npm run screenshots:r6a  # fix1 截图写到 docs/screenshots/R6A-fix1/
npm run e2e              # R7 冒烟：关闭后端，首页 → 练习做完 → 教学页 → 测验做完
npm run screenshots:r7   # R7 截图：测验答题/总结、404、错误边界、离线检测页
```

`check:r4b` 会启动后端和前端；`check:r4b-prod` 使用 `vite preview`，不需要后端。R4B 截图输出到 `docs/screenshots/R4B/`。
`check:r6a` / `screenshots:r6a` 只启动前端，关闭后端也能完整运行；截图默认输出到 `docs/screenshots/R6A/`，设置 `PATHLAB_ROUND='R6A-fix1'` 后输出到 `docs/screenshots/R6A-fix1/`。

`check:r4a` / `screenshots:r4a` 和 `check:r5a` / `screenshots:r5a` 的配置只启动前端，专门验证离线示例；运行前请确认 8000 端口没有后端。R5A 的上传流程截图使用本地示例图片和内存里的假检测响应，不依赖真实后端。R4A、R5A 截图分别输出到 `docs/screenshots/R4A/`、`docs/screenshots/R5A/`，文件名带时间标签；R3A、R3B 截图分别写到各自目录。

`npm run screenshots` 仍是前几轮脚本的入口（用根目录 `playwright.config.ts`），不带文件名的 `npm run screenshots` 会连同 R2 的截图脚本一起运行。

## 安装依赖（在新电脑上）

需要 Python 3.11 和 Node.js 20.19+ 或 22.12+；本项目已用 Node.js 24.19.0 验证。
`npm run check:content` 使用 Node 自带的 TypeScript 类型剥离功能，需要 Node.js 22.6 或更高版本；如果只是启动网站，Node 20.19+ 仍可用。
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
npm run check:content
```

R7 前端有 215 条单元测试：R4A 的“标准答案 vs AI 结果”比对和真实占位示例测试仍在，R4B 的示例制作测试仍在，R5A 的卡片内容/映射校验和卡片避让定位测试仍在；R5B 新增练习出题、漏检、四种反馈分支和反馈模板测试，R5B-fix1 再增加遮挡型 unsure、占用模板不编造空间事实和三档总结文案测试；R6A 新增教学文案 schema、Sobel 边缘检测和固定阈值说明测试，fix1 再增加占位/真实来源判断、透视几何和真实输入尺寸文案测试；R7 新增测验题库 schema 校验，以及打乱顺序后答案仍正确、判分和复习知识点汇总的测试。比对逻辑在 `frontend/src/lib/compare.ts`，练习出题和反馈在 `frontend/src/lib/practice.ts`，测验逻辑在 `frontend/src/lib/quiz.ts`，示例 schema 在 `frontend/src/content/schema.ts`，卡片正文在 `frontend/src/content/cards.json`，反馈模板在 `frontend/src/content/feedback_templates.json`，测验题在 `frontend/src/content/quiz.json`。浏览器自查：R5A 5 项、R5B 4 项、R6A-fix1 9 项（关闭后端），截图分别写到 `docs/screenshots/R5A/`、`docs/screenshots/R5B/` 和 `docs/screenshots/R6A-fix1/`；R7 另有 `npm run e2e` 2 项冒烟和 5 类截图，写到 `docs/screenshots/R7/`。

## 目录说明

- `backend/app/`：FastAPI 应用；R1 提供健康检查和盲道障碍检测接口（`config.py`、`detect.py`、`occupancy.py`、`schemas.py`、`main.py`）。
- `backend/models/`：本地模型权重目录，权重不提交 Git；用 `backend/scripts/download_model.py` 在准备阶段下载，运行时不联网。
- `backend/scripts/download_model.py`：准备步骤，下载 YOLO11n 权重到 `backend/models/`。
- `backend/scripts/try_yolo.py`：批量试跑照片并生成 `docs/R1_YOLO试跑报告.md`。
- `backend/scripts/make_placeholder_samples.py`：用 Pillow 生成两张占位示例、冻结检测结果和标准答案。
- `backend/tests/`：占用规则测试（读取 `shared/occupancy_cases.json`）和接口测试。
- `shared/occupancy_cases.json`：前后端共用的占用判断用例，R3 前端实现也必须全部通过。
- `frontend/src/`：React + TypeScript 前端，使用 Vite 和 Tailwind CSS。R4A 新增 `content/schema.ts`、`lib/compare.ts`、`lib/samples.ts`、首页精选示例和示例画廊；R4B 新增 `pages/AuthorPage.tsx`、`components/author/`、`lib/authorSample.ts`；R5A 新增 `content/cards.json`、`components/knowledge/KnowledgeCard.tsx`、`components/results/CorrectionFlow.tsx` 和卡片定位逻辑；R5B 新增 `components/practice/`、`lib/practice.ts`、`content/feedback_templates.json` 和 `content/feedbackTemplates.ts`，并重写 `pages/PracticePage.tsx`；R6A 新增 `components/learn/`、`content/lessons.json`、`content/lessonSchema.ts`、`lib/edgeDetection.ts`，并重写 `pages/LearnPage.tsx` 和教学页目录高亮；R6A-fix1 增加 `lib/detectionSource.ts`、`lib/perspectiveDiagram.ts` 和 `components/learn/DetectionSourceTag.tsx`，修正占位/真实来源、透视几何和真实输入尺寸说明；R7 新增 `content/quiz.json`、`content/quizSchema.ts`、`content/quiz.ts`、`lib/quiz.ts`、`components/learn/QuizSection.tsx`、`components/layout/ErrorBoundary.tsx`，并给已画区域加了键盘微调顶点。
- `frontend/public/samples/`：预设示例列表、示例 JSON、图片；用 `npm run check:content` 校验。
- `frontend/src/testing/`：R3A、R3B、R4A、R4B、R5A、R5B、R5B-fix1、R6A、R7 的 Playwright 交互自查、冒烟与截图脚本，以及各自的专用配置。
- `frontend/scripts/check-content.ts`：预设示例、知识点卡片、反馈模板、教学文案和测验题库的内容校验入口，由 `npm run check:content` 调用。
- `docs/内容填写指南.md`：写给不懂代码的组员的内容修改说明和审核清单。
- `data/`：照片与试跑输出，提交规则见 `data/README.md`。
- `docs/`：需求文档与 UI 设计规范，开发时不修改原文。
