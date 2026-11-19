# PathLab 项目规则（每一轮都必须遵守）

## 1. 项目是什么

PathLab 是参加中国大学生计算机设计大赛"微课与教学辅助"方向的教学网站。用户上传校园盲道照片，手动圈出盲道区域，YOLO11n 检测障碍物，网站判断"疑似占用／需人工复核／未占用／未判定"，再通过"先猜后看"练习、知识点卡片、IoU 量尺、分步讲解和测验，教初学者理解目标检测。

作品的重点是教学设计和交互体验，不是模型精度。

需求的唯一依据：`docs/PathLab_需求文档_第三版.md`。
界面的唯一依据：`docs/UI设计规范.md`。

## 2. 你的工作方式

- 项目负责人不会写代码，通过分轮提示词（R0 到 R8）驱动你。每次只做他粘贴的那一轮，做完按第 9 节的格式汇报，然后停下。不要提前做后面轮次的内容。
- 遇到需求没写清的细节，选最简单、且不违反需求文档的做法，在汇报里写明。会影响后续轮次结构的重大取舍（比如换技术栈、改数据格式），先停下来问。
- 汇报用中文，写给不懂代码的人看：做了什么、他怎么验证、还有什么问题。不要只贴代码。
- 运行环境是 Windows。命令按 PowerShell 写；不要依赖 `&&`（Windows PowerShell 5.1 不支持），多条命令分开执行或用 `;`。
- 下载依赖慢或超时：pip 加 `-i https://pypi.tuna.tsinghua.edu.cn/simple`，npm 加 `--registry=https://registry.npmmirror.com`。

## 3. 产品硬性边界（任何一轮都不能违反）

1. 不宣称安全通行能力。页面底部固定显示："检测结果仅用于教学与辅助分析，不代表盲道安全可通行。"
2. 所有不是模型真实输出的流程动画、示意图，都要带"教学示意"标签。
3. 置信度滑块只过滤同一次推理的结果，界面必须写明"不会重新运行模型；本次没检出的物体，调低阈值也不会出现"。
4. 首版不训练模型，不做账号系统，不保存练习和测验成绩，不建数据库，不把用户上传的图片写入磁盘。
5. 网站运行时不加载任何外部网络资源（CDN、网络字体、统计脚本、外链图片），保证断网也能演示。
6. "先猜后看"练习和自动知识点卡片只用于有标准答案的预设示例；用户上传的图片只提供"我觉得 AI 错了"入口。
7. 判断对错时和"标准答案"比较，不和 AI 结果比较。

## 4. 技术栈

- 后端：Python 3.11、FastAPI、Uvicorn、ultralytics（YOLO11n 官方 COCO 权重，CPU 推理）、Pillow、shapely、pytest。
- 前端：React + TypeScript（strict）+ Vite、react-router、zustand、react-konva、Tailwind CSS、lucide-react 图标、motion（动画）、zod（数据校验）、vitest。
- 不要引入其他大型 UI 框架（如 Ant Design、MUI）。需要新依赖时，在汇报里说明理由。

## 5. 目录结构

```
PathLab/
├─ AGENTS.md                 本文件（不要修改）
├─ README.md
├─ docs/                     需求、设计规范、报告、截图（需求和规范不要修改）
├─ backend/
│  ├─ app/                   FastAPI 应用：main.py, config.py, detect.py, occupancy.py, schemas.py
│  ├─ models/                yolo11n.pt 放这里（不提交 Git）
│  ├─ scripts/               试跑、生成示例等脚本
│  ├─ tests/
│  └─ requirements.txt
├─ frontend/
│  ├─ public/samples/        预设示例：index.json、sample-XX.json、图片
│  └─ src/
│     ├─ components/ui/      通用组件（按钮、卡片、徽章、滑块…）
│     ├─ components/canvas/  画布相关组件
│     ├─ content/            知识点卡片、测验、反馈语、IoU 挑战等 JSON 内容 + schema
│     ├─ lib/                几何计算、占用判断、答案比对等纯函数
│     ├─ pages/              Home、Detect、Practice、Learn、About、Author
│     └─ store/              zustand 状态
├─ shared/occupancy_cases.json   前后端共用的占用判断测试用例
├─ data/                     raw_photos（原始照片，不提交）、samples_blurred（已打码，可提交）、r1_out（不提交）
├─ setup.bat / start.bat     （R8 制作）
```

## 6. 关键约定

- 坐标：一律使用"按 EXIF 校正方向后的原图像素坐标"，前端绘制时再按显示比例换算。
- 状态名：代码里用英文键，界面显示中文。`suspected`=疑似占用，`review`=需人工复核，`clear`=未占用，`undetermined`=未判定。
- 占用规则：前端（TypeScript）和后端（Python）各有一份实现，两边都必须通过 `shared/occupancy_cases.json` 中的全部用例。修改规则时两边同步修改。
- 规则参数集中放在配置里：置信度推理下限 0.05、滑块默认 0.25、复核重叠比例 0.20、"框画得对"的 IoU 标准 0.5、"位置偏了"的 IoU 下限 0.1。
- 教学内容（知识点卡片、测验、反馈语、IoU 挑战题）放在 `frontend/src/content/*.json`，不要写死在组件里，方便组员修改。草稿内容标 `"draft": true`。
- 界面文案用简体中文，语气简短、具体、友好，不说教。

## 7. 质量要求

- 每轮结束前必须运行并通过：后端（在项目根目录）`backend\.venv\Scripts\python.exe -m pytest backend`；前端 `npm run typecheck`、`npm run lint`、`npm run test`、`npm run build`（在 frontend 目录）。还没建立的命令从建立那一轮开始执行。
- 修改后要顺手确认前面轮次的功能没被改坏，在汇报里写明检查了哪些。
- 不要为了让测试通过而删除或放宽测试。

## 8. Git 与 GitHub 规则

允许的操作：`git status / diff / log / add / commit / tag`、`git push origin main`、`git push origin --tags`、`gh auth status`、`gh repo view`；`gh repo create` 只在 R0 使用一次。

每轮结束：自检全部通过后，`git add -A`，提交信息写成 `R3: 检测页画布与标注` 这种格式，打标签 `r3-done`，然后推送 main 和标签。推送失败就重试一次，仍失败则在汇报里写明原因，不要换别的方式推送。

禁止：
- `git push --force`、`git reset --hard`、`git rebase`、删除分支或标签、改写历史（除非负责人在提示词里明确要求）。
- 修改仓库可见性或任何仓库设置，修改全局 git 配置。
- 提交以下内容：`node_modules/`、`.venv/`、`frontend/dist/`、`*.pt` 模型权重、`data/raw_photos/` 和 `data/r1_out/` 中的照片、`.env`、任何密码或令牌。
- 修改 `AGENTS.md`、`docs/PathLab_需求文档_第三版.md`、`docs/UI设计规范.md`。
- 操作项目文件夹以外的文件。

## 9. 汇报格式（每轮结束必须按此格式回复）

```
## Rx 完成情况：完成 / 部分完成 / 未完成
### 做了什么
（3 到 8 条，用通俗的话）
### 自检结果
（每条命令 + 通过/失败；失败要写原因）
### 请你验收
（照本轮"验收清单"逐条写出具体操作和应看到的结果，含网址）
### 我做的取舍和假设
### 遗留问题和风险
### Git 备份
commit：xxxxxxx　标签：rx-done　推送：成功/失败　仓库：https://github.com/...
```
