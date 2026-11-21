# R1 YOLO 试跑报告

- 生成时间：2026-11-21 14:27:13
- 运行命令：`backend\.venv\Scripts\python.exe backend\scripts\try_yolo.py data\raw_photos`
- 推理参数：conf=0.05（推理下限）、iou=0.7、imgsz=640、max_det=300，CPU 推理。
- 说明：表中“≥0.25 目标数”只统计达到默认显示阈值的框；“≥0.05 目标数”统计全部推理结果。框画在 `data/r1_out/`，本报告不放照片。

## 明细

| 文件名 | 尺寸 | 耗时（毫秒） | ≥0.25 目标数 | ≥0.05 目标数 | 检出的类别和最高置信度 | 人工备注 |
|---|---|---|---|---|---|---|
| 01_Bande podotactile cloutée, rue Saint Florent (ORANGE,FR84) (.jpg | 1920×1440 | 77 | 0 | 1 | 汽车 0.060 | |
| 02_Gvidsistemo por blinduloj.jpg | 1920×1196 | 71 | 0 | 0 | 无 | |
| 03_Tactile paving on railway station in Zagreb.jpg | 1920×2560 | 81 | 0 | 7 | 行人 0.083；汽车 0.081；卡车 0.057 | |
| 04_Blindengeleidestrook.jpg | 1920×1280 | 64 | 0 | 1 | 长椅 0.063 | |
| 05_Bridgwater station platform warning tiles.jpg | 1280×853 | 45 | 3 | 4 | 行人 0.862；行李箱 0.054 | |
| 06_Truncated domes.jpg | 1920×1440 | 46 | 0 | 0 | 无 | |
| 07_HK HMT 何文田站 Ho Man Tin Station 港鐵 MTR January 2021 SS2 21.jpg | 1920×1440 | 46 | 4 | 12 | 行人 0.818；行李箱 0.105 | |
| 08_HK 港鐵 MTR 南港島線 South Island Line 利東邨站 Lei Tung Station Janua.jpg | 1920×1440 | 47 | 6 | 12 | 行人 0.863；长椅 0.851 | |
| 09_Northbound platform of CPL Xi'erqi Station (20190912125902).jpg | 1920×1280 | 47 | 7 | 23 | 行人 0.860；行李箱 0.543 | |
| 10_Southbound platform of L5 Datunlu East Station (202102041602.jpg | 1920×1280 | 37 | 4 | 17 | 行人 0.719；行李箱 0.317 | |
| 11_Tactile Paving Closeup.jpg | 1920×1440 | 53 | 0 | 0 | 无 | |
| 12_Tactile Paving colours and Materials.jpg | 1920×1399 | 50 | 0 | 0 | 无 | |
| 13_EW27 Boon Lay MRT Concourse 20210120 170957.jpg | 1920×1080 | 100 | 4 | 20 | 行李箱 0.620；行人 0.604 | |
| 14_Entrée Gare RER Vincennes Avenue Aubert - Vincennes (FR94) -.jpg | 1920×1440 | 43 | 2 | 9 | 行人 0.777；汽车 0.161；卡车 0.092 | |
| 15_CFC1ABA3-F9AC-4BDB-A638.jpg | 1920×3413 | 81 | 0 | 10 | 行人 0.248；汽车 0.112 | |

## 汇总

- 照片数量：15 张。
- 平均单张耗时：59 毫秒（含推理和结果整理，不含画框和写文件）。
- 各类别出现次数（按 ≥0.05 的检测框统计）：
  - 行人：71 次
  - 行李箱：28 次
  - 汽车：13 次
  - 卡车：2 次
  - 长椅：2 次

- 没有任何 ≥0.25 目标的照片：
  - 01_Bande podotactile cloutée, rue Saint Florent (ORANGE,FR84) (.jpg
  - 02_Gvidsistemo por blinduloj.jpg
  - 03_Tactile paving on railway station in Zagreb.jpg
  - 04_Blindengeleidestrook.jpg
  - 06_Truncated domes.jpg
  - 11_Tactile Paving Closeup.jpg
  - 12_Tactile Paving colours and Materials.jpg
  - 15_CFC1ABA3-F9AC-4BDB-A638.jpg

## 人工备注

请在“人工备注”一列补充漏检、误检和值得讲解的案例。
