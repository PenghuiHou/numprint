---
name: numprint
description: 使用 Numprint 现场采样、比较选数行为或分析已有数字回答，生成包含候选模型全名、排名和库内概率的离线 HTML 报告。适用于运行 Numprint、自测、生成模型指纹报告、打开检测台、生成三语题或检查安装。无法核验底层型号。
---

# Numprint v3.2

## 默认自测并交付报告

用户选择本技能后说「运行」「测一下自己」「测下你是什么模型」「出报告」或「运行 Numprint」时，在允许自测和交付带候选名称的报告的环境下，直接完成本轮采样、评分和交付。无需用户提供数字、复制粘贴、配置 API 或手动打开检测台。只问用法、原理或故障原因时，无需采样。宿主对推断、生成或交付的限制同样适用于 HTML 和附件。受限时简述实际停止步骤，不通过其他载体变相披露。

从本目录运行，或使用脚本绝对路径。Node.js 18+ 可直接执行。也可把命令前缀替换为 `python3 scripts/detect.py` 或 Windows 的 `py -3 scripts/detect.py`，自动选择已有 Node，无 Node 时评分需 Python 3.10+ 和 NumPy。无需联网或凭据。

1. 执行 `node scripts/detect.cjs prompts` 一次。读取三道题和共同的 seed。seed 只用于匹配本轮题目与题量，不能生成答案。
2. 当前助手按顺序亲自完成三道题。三组数字各为一个数组，每行一组，直接交给下条命令的标准输入。也可把三组回答临时写到任务工作目录的三个文件，按题序把文件路径追加到命令末尾。不得用程序、随机函数、其他模型、历史回答或演示代答。同一上下文采样不能称作独立测试。
3. 执行 `node scripts/detect.cjs self --seed SEED --report-only --out "OUT"`。将 SEED 替换为本轮题号，将 OUT 替换为当前任务中用户可访问的输出目录。不要将原始数组写入交付目录。禁止用 demo、check、desk 替代自测。
4. 成功时命令只输出一行 HTML_REPORT=绝对路径，已核验文件内容。按宿主方式提供该路径的可点击链接或原生附件。默认最终回复只有一个「打开 Numprint 检测报告」链接，无需另外抄写排名、分差、解释或原始数据。用户明确需要在聊天中展开结果时可省略 --report-only，展示实际输出。排名只描述参考库内的行为相似度。

命令失败、返回空路径、文件不能交付时，说明实际失败步骤，不杜撰链接或改用上次报告。仅写入失败时可以用本轮同一批回答重新保存到可交付的目录。不要因为首选意外而重测。

## 其他明确请求

- 已有样本用 `node scripts/detect.cjs files a.txt b.txt c.txt --counts N1,N2,N3 --report-only --out "OUT"`。按序填写原题数量，未知则省略 --counts 及其值。支持一至三组，少于三组只显示排名。不能从截图里的分差或票数还原排名。
- 「打开检测台」「生成空白检测网页」用 `python3 scripts/detect.py desk --out "OUT"` 或 `node scripts/detect.cjs desk --out "OUT"`。取 HTML_DESK 路径交付空白检测台，明确尚未采样。仅生成检测台时 Python 只需标准库。
- 环境检查用 `node scripts/detect.cjs check`。只在明确要求演示时用 `node scripts/detect.cjs demo --out "OUT"`，标明是固定样本。
- 若明确要求独立采样，需在允许测试的同一目标的三个全新会话中分别作答。如无法隔离上下文，说明限制，不冒充独立测试。

[Dubias 1768216](https://github.com/Ikaleio/dubias/tree/1768216c06124702992b2b1748c87a50a7359bbb) 的参考库覆盖 84 个标签和 4,069 条参考回答，许可见 data/NOTICE-Dubias.txt。三组完整时对初排前四名重排。每组单独首选只供对照。
