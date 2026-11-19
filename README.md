# PathLab

PathLab 是面向计算机视觉初学者的盲道障碍识别与 YOLO 交互教学网站。
以校园照片为场景，逐步讲解目标检测、区域判断和模型局限。
当前完成 R0：前后端项目骨架与开发环境，尚未实现检测或教学业务。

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

访问 <http://127.0.0.1:8000/api/health>，应返回 `{"status":"ok"}`。

窗口二：启动前端。

```powershell
Set-Location D:\PathLab\frontend
npm run dev
```

访问 <http://localhost:5173>，应看到“PathLab 项目骨架已就绪”及底部免责声明。
前端开发服务器将 `/api` 请求代理到 `http://127.0.0.1:8000`。
关闭服务时，在相应窗口按 `Ctrl+C`。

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

R0 尚无前端业务测试，`test` 使用 Vitest 的 `--passWithNoTests`；后续轮次添加测试后继续使用同一命令。

## 目录说明

- `backend/app/`：FastAPI 应用；R0 只提供健康检查。
- `backend/models/`：本地模型权重目录，权重不提交 Git。
- `backend/scripts/`、`backend/tests/`：脚本与后端测试。
- `frontend/src/`：React + TypeScript 前端，使用 Vite 和 Tailwind CSS。
- `frontend/public/samples/`：后续预设示例目录。
- `shared/`：后续前后端共用测试数据目录。
- `data/`：照片与试跑输出，提交规则见 `data/README.md`。
- `docs/`：需求文档与 UI 设计规范，开发时不修改原文。
