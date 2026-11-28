<!-- AI 辅助修改：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R3A；修改：R3A-fix1 2026-11-21；修改：R3B 2026-11-22；修改：R4A 2026-11-22；修改：R4B 2026-11-23；修改：R5A 2026-11-24；修改：R5B 2026-11-25；修改：R5B-fix1 2026-11-25；修改：R6A 2026-11-26；修改：R6A-fix1 2026-11-26；修改：R7 2026-11-28；修改：R8 2026-11-28；修改：R8-fix1 2026-11-28 -->

# PathLab

PathLab 是面向计算机视觉初学者的**盲道障碍识别与目标检测教学网站**，参加中国大学生计算机设计大赛“微课与教学辅助”方向。
用户上传校园盲道照片、手动圈出盲道区域，YOLO11n 检出障碍物，网站判断“疑似占用／需人工复核／未占用／未判定”；
再通过“先猜后看”练习、知识点卡片、IoU 量尺、分步讲解和互动测验，教初学者理解目标检测**怎么看、为什么会错**。

作品的重点是教学设计和交互体验，不是模型精度。

当前版本：**v0.1.0-prototype**（原型版，2026-11-28）。

> 检测结果仅用于教学与辅助分析，不代表盲道安全可通行。

## 功能列表

| 页面 | 功能 |
|---|---|
| 首页 `/` | 作品介绍、三项教学特色、右侧直接渲染精选示例 |
| 检测页 `/detect` | 上传 JPG/PNG（10MB 内）、画多个盲道多边形并拖顶点、真实调用 `/api/detect`、四种占用状态与判断依据、置信度滑块（只筛选同一次推理）、图层开关、目标列表与画布双向联动 |
| 检测页 · 预设示例 | 示例画廊（离线可用）、冻结的检测结果、红色 ✕ 错误徽标与知识点卡片、漏检目标补深灰虚线框、“我觉得 AI 错了”手动纠错入口 |
| 练习页 `/practice` | “先猜后看”：按 0.25 阈值逐框出题（框题 + 占用题）、揭晓三栏对比、四种反馈、漏检补题、总结页；支持键盘操作 |
| 教学页 `/learn` | 五步讲解、置信度阈值实验、盲道判断（拖顶点实时重判）、IoU 手动量尺与两个挑战、AI 错误案例、8 题互动测验 |
| 说明页 `/about` | YOLO11n 是什么、可识别的 12 个类别、模型不认识的常见障碍物、隐私与免责声明、开源组件说明 |
| 示例制作工具 `/author` | 仅开发模式可见：选照片、画盲道、真实检测、编辑标准答案、导出示例 JSON（给组员做内容用） |
| 全站 | 顶部导航与后端状态灯、固定免责声明页脚、404 页面与全局错误边界、断网可用、键盘可访问 |

知识点卡片 10 张、测验 8 道、IoU 挑战 4 组，全部放在 `frontend/src/content/*.json`，组员可直接修改。

## 运行要求

| 项目 | 要求 |
|---|---|
| 操作系统 | Windows 10/11（演示机以此为准） |
| Python | 3.11（`py -3.11` 或 `python`）；已在 3.11.9 验证 |
| Node.js | 20.19+ 或 22.12+；已在 24.19.0 验证 |
| 浏览器 | Microsoft Edge 或 Chrome 最新版；截图与自动化测试用系统自带 Edge |
| 网络 | **首次安装**需要联网；安装完成后运行与演示**完全断网可用** |
| 显卡 | 不需要，纯 CPU 推理 |
| 磁盘 | `backend\.venv` 约 1.9 GB，`frontend\node_modules` 约 222 MB，模型权重 5.4 MB，构建产物 1.2 MB |

实测性能（本机，CPU 推理，图片 `frontend/public/samples/sample-01.jpg`，1600×1200，连续 10 次）：

| 指标 | 数值 |
|---|---|
| 首次检测耗时 | 96 ms |
| 平均耗时（10 次） | 47 ms |
| 平均耗时（跳过首次） | 42 ms |
| 最快 / 最慢 | 38 / 96 ms |
| 模型加载 + 预热（只在启动时一次） | 约 5.0 s |
| 后端内存（加载模型前 → 加载后 → 10 次检测后） | 46 MB → 393 MB → 417 MB |

用 `backend\scripts\measure_perf.py` 可复现这组数字（可传入其他图片和次数）：

```powershell
Set-Location D:\PathLab
backend\.venv\Scripts\python.exe backend\scripts\measure_perf.py
```

说明：这组数字来自仓库里已提交的占位示例图。换成手机拍的 4000×3000 大图，后端会先缩放到模型输入尺寸，耗时主要取决于缩放，通常仍在几百毫秒量级；同一台机器上连续演示 10 张照片不需要重启服务。

## 首次安装（setup.bat）

在**联网**的电脑上，双击项目根目录的 `setup.bat`（或在 PowerShell 里运行 `.\setup.bat`）。它会依次：

1. 检查 Python（`py -3.11` 或 `python`）和 Node.js/npm，缺失时给出下载地址并退出；
2. 创建 `backend\.venv`（已存在则跳过）；
3. 安装 Python 依赖：先从 PyTorch 官方 CPU 源装 `torch/torchvision`，再装 `backend/requirements.txt`（默认源失败时自动改用清华镜像）；
4. 在 `frontend` 下 `npm ci`（失败时改用 npmmirror），再 `npm run build`；
5. 检查 `backend\models\yolo11n.pt`，没有就尝试下载；下载失败会提示手动放到这个位置；
6. 每步都打印成功/失败，最后打印 “Installation finished. From now on, double-click start.bat”。

脚本提示文字全部用英文（cmd 对中文编码容易乱码），内部用 `%~dp0` 定位项目目录，所以项目放在 `D:\我的 文件\PathLab` 这种带空格的路径下也能安装。

手动安装（不想用脚本时）等价于：

```powershell
Set-Location D:\PathLab
py -3.11 -m venv backend\.venv
backend\.venv\Scripts\python.exe -m pip install "torch==2.15.0+cpu" "torchvision==0.29.2+cpu" --index-url https://download.pytorch.org/whl/cpu
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt -i https://pypi.tuna.tsinghua.edu.cn/simple
Set-Location D:\PathLab\frontend
npm ci --registry=https://registry.npmmirror.com
npm run build
Set-Location D:\PathLab
backend\.venv\Scripts\python.exe backend\scripts\download_model.py
```

## 一键启动（start.bat）

双击 `start.bat`。它会：

1. 检查 `backend\.venv`、`frontend\dist`；缺任何一个就提示先运行 `setup.bat`；
2. 模型文件缺失时只警告、不退出（此时只能用预设示例，上传检测会提示模型缺失）；
3. 端口 8000 被占用时提示并退出；
4. 用 uvicorn 启动服务，**只监听 127.0.0.1**，等 `/api/health` 返回后自动用默认浏览器打开 <http://127.0.0.1:8000>；
5. 窗口里提示 “Closing this window stops the website.”——**关掉这个黑窗口网站就停了**。

一个进程、一个地址：后端同时提供网页和接口。演示时不需要再开 Vite。

常用地址：

- 网站：<http://127.0.0.1:8000>
- 健康检查：<http://127.0.0.1:8000/api/health>（模型就绪时返回 `{"status":"ok","model_loaded":true,"model":"yolo11n"}`）
- 接口文档：<http://127.0.0.1:8000/docs>（Swagger UI 的 JS/CSS/图标都是本地文件，断网可用）

## 开发方式

改前端并要热更新时，仍然用 Vite 开发服务器（两个窗口）：

```powershell
# 窗口一：后端
Set-Location D:\PathLab
backend\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --port 8000

# 窗口二：前端（Vite 会把 /api 代理到 8000）
Set-Location D:\PathLab\frontend
npm run dev
```

开发服务器在 <http://localhost:5173>，`/api` 请求代理到 <http://127.0.0.1:8000>。
改了前端代码后，`start.bat` 用的是 `frontend\dist` 里的旧构建，需要重新 `npm run build` 才能看到变化。

## 开发命令

一条命令一次自检（在 `frontend` 目录）：

```powershell
Set-Location D:\PathLab\frontend
npm run typecheck     # TypeScript 严格检查
npm run lint          # ESLint，0 warning
npm run test          # vitest 单元测试
npm run build         # 生产构建到 dist
npm run check:content # 教学内容校验（示例、卡片、反馈语、教学文案、测验、IoU 挑战）
npm run check:offline # 扫描 dist，确认没有外部网络请求
npm run e2e           # Playwright 全流程冒烟（需先 build；自动启动 8000 后端）
npm run screenshots:r8 # R8 全页面双分辨率截图，写到 docs/screenshots/R8/
```

后端测试（在项目根目录）：

```powershell
Set-Location D:\PathLab
backend\.venv\Scripts\python.exe -m pytest backend
```

内容维护相关：

```powershell
# 校验示例与教学内容（错误信息会指出文件名和字段）
Set-Location D:\PathLab\frontend
npm run check:content

# 重新生成两张 Pillow 占位示意图（会覆盖 sample-01.* / sample-02.*，换成真实照片后不要运行）
Set-Location D:\PathLab
backend\.venv\Scripts\python.exe backend\scripts\make_placeholder_samples.py

# 批量试跑照片并生成报告（输出到 data/r1_out/，不提交 Git）
backend\.venv\Scripts\python.exe backend\scripts\try_yolo.py data\raw_photos
```

前几轮留下的专项浏览器自查脚本仍在 `frontend/package.json` 里（`check:r3a` 到 `check:r7-fix1-prod`），每个配置只启动它需要的前端/后端。

`npm run e2e` 使用 `src/testing/playwright.r8.config.ts`：baseURL 指向 <http://127.0.0.1:8000>，与 `start.bat` 启动的版本完全一致（同一个 uvicorn 命令）；如果 8000 已经有服务在跑，会直接复用。`npm run e2e:r7-offline` 是 R7 的“后端完全关闭”版本，用来验证纯离线路径。

## 目录结构

```
PathLab/
├─ setup.bat / start.bat      首次安装 / 每次演示的一键启动
├─ AGENTS.md                  项目开发规则
├─ README.md                  本文件
├─ docs/
│  ├─ PathLab_需求文档_第三版.md   需求（不修改）
│  ├─ UI设计规范.md                界面规范（不修改）
│  ├─ 内容填写指南.md              组员改内容看这份
│  ├─ 示例制作指南.md              组员做预设示例看这份
│  ├─ 验收清单.md                  R8 合并后的全流程人工验收清单
│  ├─ 演示说明.md                  5 分钟演示路线与兜底办法
│  ├─ AI使用记录.md / AI工具使用说明_草稿.md
│  ├─ 开发过程/Rx/                 每轮的提示词、自检输出、汇报
│  └─ screenshots/Rx/              每轮的带时间标签截图
├─ backend/
│  ├─ app/                    main.py（接口 + 托管前端）、config.py、detect.py、occupancy.py、schemas.py
│  ├─ app/static/swagger-ui/  本地 Swagger UI 资源
│  ├─ models/yolo11n.pt       模型权重（不提交 Git）
│  ├─ scripts/                下载模型、批量试跑、生成占位示例、测性能
│  ├─ tests/                  pytest：接口、占用规则、静态托管
│  └─ requirements.txt
├─ frontend/
│  ├─ public/samples/         预设示例：index.json、sample-XX.json、图片
│  ├─ src/components/         通用组件、画布、结果面板、练习、教学、作者工具
│  ├─ src/content/            知识点卡片、测验、反馈语、教学文案、IoU 挑战（JSON + schema）
│  ├─ src/lib/                几何、占用判断、比对、练习出题、测验、内容加载
│  ├─ src/pages/              Home、Detect、Practice、Learn、About、Author
│  ├─ src/store/              zustand 状态
│  └─ src/testing/            Playwright 自查、截图脚本与各自配置
├─ shared/occupancy_cases.json  前后端共用的占用判断用例
└─ data/                      原始照片（不提交）、samples_blurred、试跑输出
```

## 内容维护

教学内容不写在组件里，全部是 JSON，组员可以独立修改：

- 改知识点卡片、测验题、反馈语、教学文案、IoU 挑战 → 看 [内容填写指南](docs/内容填写指南.md)
- 制作新的预设示例（画标准答案、导出 JSON）→ 看 [示例制作指南](docs/示例制作指南.md)

改完一定运行 `npm run check:content`，它会检查字段、字数上限、图片真实宽高、id 唯一性、锚点和引用关系，报错会指出文件名和字段。

**改完怎么看到效果：** 开发模式（`frontend` 下 `npm run dev`，<http://localhost:5173>）保存即热更新；`start.bat` 打开的是 `frontend\dist` 里已经打好的生产包，**不会热更新**，需要先在 `frontend` 目录运行 `npm run build`，再刷新 <http://127.0.0.1:8000>。新增示例图片放进 `frontend/public/samples/` 也一样需要重新构建才会进入生产包。

**目前还是草稿、需要组员替换的内容：**

- 标 `"draft": true` 的内容共 **23 处**，分布在 7 个文件：`cards.json` 10 张卡片、`quiz.json` 8 道题、`lessons.json`（教学文案）、`feedback_templates.json`（反馈语模板）、`iou_challenges.json`（IoU 挑战题）、`practiceSample.json`（练习示例）、`sampleErrorMessages.json`（错误解释模板）各 1 处文件级标记。
- 标 `"placeholder": true` 的预设示例共 **2 张**：`sample-01`（自行车停在盲道上）、`sample-02`（框偏了、还有一个误检）。这两张是用 Pillow 生成的示意图，不是真实照片，正式提交前必须换成 `data/samples_blurred/` 里的真实打码照片。

## 已知局限

1. **模型能识别 80 类，本站只显示其中 12 类。** YOLO11n 是 COCO 预训练模型，可以识别 COCO 的 80 类物体；本站只保留和盲道占用相关的 12 类：行人、自行车、摩托车/电动车、汽车、公交车、卡车、长椅、椅子、盆栽、消防栓、行李箱、狗（英文名见 `backend/app/config.py` 的 `CLASS_WHITELIST`，与“网站说明”页的类别表一致）。**不在 COCO 80 类里的物体，模型确实认不出来**，例如锥桶、石墩、垃圾桶、共享单车的车锁；页面用“模型不认识的物体”标签和知识点卡片明说这一点，绝不假装检出。反过来，COCO 里有但本站没显示的类别（例如猫、背包、手提包）模型是认识的，只是不在教学用的 12 类里，界面上标为“模型认识（COCO 80 类），但网站只展示 12 类”。另外，类别名不等于外形：电动车、电动踏板车通常会被归到 `motorcycle`（摩托车/电动车），是否检出取决于外观、角度和遮挡，不能一概而论。
2. **占用判断是二维规则，不是安全结论。** 规则只看“检测框底边中心点是否落在盲道多边形内”“框与盲道的重叠比例是否达到 0.20”，在透视、遮挡、物体悬空、检测框定位不准时会判断错误；页面把依据文字写在结果旁边，供人复核。
3. **置信度滑块不重新推理。** 滑块只过滤同一次推理的结果，本次没检出的物体，调低阈值也不会出现。
4. **两张预设示例是占位图。** 见上一节，正式提交前要替换；组员的照片先打码（人脸、车牌）再放进 `data/samples_blurred/`。
5. **教学文案与测验题仍是草稿。** 标了 `draft: true`，需要老师和组员审核后改成 `false`。
6. **只优化了桌面分辨率。** 1366×768 和 1920×1080 已逐页截图验证；手机竖屏没有专门适配。
7. **不保存任何数据。** 没有账号、数据库、成绩记录；上传的图片只在内存里处理，不写磁盘、不存 localStorage，刷新即丢。
8. **只做 CPU 推理。** 演示不需要显卡，但首次加载模型需要几秒，`start.bat` 会在服务就绪后才打开浏览器。

## 开源组件与许可证

本项目使用了以下开源组件，感谢作者：

| 组件 | 用途 | 许可证 |
|---|---|---|
| [Ultralytics YOLO](https://github.com/ultralytics/ultralytics)（YOLO11n 官方权重） | 目标检测 | **AGPL-3.0** |
| PyTorch / torchvision | 推理运行时 | BSD-3-Clause |
| FastAPI / Starlette / Uvicorn | 后端接口 | MIT / BSD-3-Clause |
| Pillow | 图片解码与 EXIF 校正 | HPND（Pillow License） |
| Shapely | 多边形几何计算 | BSD-3-Clause |
| React / React Router / zustand | 前端框架与状态 | MIT |
| Vite / Tailwind CSS / Konva / react-konva / motion / zod / lucide-react | 构建、样式、画布、动画、校验、图标 | MIT / Apache-2.0 |

**重要提醒：Ultralytics YOLO 采用 AGPL-3.0 许可证。** 只要把本站网站或包含 Ultralytics 代码的源码公开发布（包括放到公开仓库、公网部署），就必须按 AGPL-3.0 的要求公开完整对应源码并保留版权声明；商用或闭源分发需要另行取得 Ultralytics 的商业授权。当前仓库是私有仓库、仅用于比赛提交，未公开发布；**如果以后要开源或上线，请先确认 AGPL-3.0 的合规方式**，或者改用可替代的检测方案。

本项目自身代码尚未选择开源许可证，公开前需要负责人决定。

## 免责声明

检测结果仅用于教学与辅助分析，不代表盲道安全可通行。

模型输出与占用判断都可能出错，网站的目标是**讲清楚它为什么会错**，而不是替代任何实际的通行安全评估或无障碍设施检查。