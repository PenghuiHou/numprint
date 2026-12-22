<p align="center">
  <img src="docs/images/numprint.svg" width="88" height="88" alt="Numprint 指纹图标">
</p>

<h1 align="center">Numprint · 模型指纹检测</h1>

<p align="center">让模型选三组数字，看看它的选数习惯最接近哪些参考模型。</p>

<p align="center">
  <a href="https://github.com/PenghuiHou/numprint/raw/refs/heads/downloads-v3.2.0/numprint.zip"><strong>下载 Agent Skill</strong></a>
  &nbsp; · &nbsp;
  <a href="https://github.com/PenghuiHou/numprint/archive/refs/heads/downloads-v3.2.0.zip"><strong>下载本地网页整包</strong></a>
  &nbsp; · &nbsp;
  <a href="https://github.com/PenghuiHou/numprint/tree/downloads-v3.2.0"><strong>浏览所有下载文件</strong></a>
</p>

Numprint 比较语言模型在选数时表现出的偏好，例如常选哪些数、它们出现在什么位置、相邻数字如何变化。它会把回答与 **84 个模型标签、4,069 条参考回答**进行比对，给出候选排名和库内概率。

适合观察同一模型多次作答是否稳定，也可以比较不同模型的选数习惯。**排名不能证明真实型号、服务商路由或模型能力。** 即使被测模型没有收录，库里的某个候选仍可能获得高分。

![完整版网页的 Codex 实测回放。左侧为题目和回答，右侧为候选排名、库内概率及尾数分布。](docs/images/web.png)

## 选择适合你的用法

| 你想做什么 | 用哪个版本 | 需要准备什么 | 得到什么 |
| --- | --- | --- | --- |
| 在 Agent 里一句话自测 | [Agent Skill](https://github.com/PenghuiHou/numprint/raw/refs/heads/downloads-v3.2.0/numprint.zip) | 支持本地脚本和文件交付的 Agent | 一份可展开全部排名的 HTML 报告 |
| 一次粘贴三组回答 | [快速检测台](https://github.com/PenghuiHou/numprint/raw/refs/heads/downloads-v3.2.0/Numprint-Desk.html) | 浏览器和三组数字 | 排名、逐组结果，可打印为 PDF |
| 分开测试三次或比较已有回答 | [完整版网页](https://github.com/PenghuiHou/numprint/raw/refs/heads/downloads-v3.2.0/Numprint.html) | 每组的原题数量和对应回答 | 排名、分布图、可导出的 JSON |

**首次使用建议[下载整包 ZIP](https://github.com/PenghuiHou/numprint/archive/refs/heads/downloads-v3.2.0.zip)**，解压后双击 `Numprint-Desk.html` 或 `Numprint.html`。整包内也有可单独导入的 `numprint.zip` 和校验清单。单独点开 HTML 链接时，部分浏览器会显示源码，请右键选择「链接另存为」并保留 `.html` 后缀。

Skill 自测和网页手动模式都无需配置 API Key，评分在本地完成。第一次体验可以打开完整版，点击右上角的 **演示 · Codex 实测**。

## 在 Agent 中自测

1. 下载 `numprint.zip`。在支持导入 Skill 的客户端中导入压缩包，或解压后将整个 `numprint/` 文件夹放入客户端的技能目录，保留 `SKILL.md`、`agents/`、`scripts/` 和 `data/` 的相对位置。
2. 确认 Agent 能运行 **Node.js 18+**，无需安装 npm 依赖。也可使用 **Python 3.10+ 和 NumPy**。按客户端要求刷新技能或新开对话。
3. 选中 Numprint，发送下面这句话。

> 用 Numprint 自测，只发报告链接。

Agent 会随机抽取三道不同语言的题目，亲自给出三组数字，再调用本地评分脚本。成功后，点击回复中的 **打开 Numprint 检测报告** 即可查看。三组回答共享当前对话，可能相互影响。

有些客户端限制助手推断自身型号、展示候选名或交付报告。如果只收到选数频次、安装检查结果或拒绝提示，就没有拿到完整的模型比对结果。请在允许测试的环境中使用。

## 在浏览器中检测

### 快速检测台

1. 双击 `Numprint-Desk.html`，点 **复制三道题**，把整段题目发给允许参与测试的模型。
2. 将返回的三组数字一次粘贴到回答框，点击 **查看候选排名**。
3. 如果使用已有回答，展开 **已有其他回答？调整原题数量**，按顺序填入原题要求的数量。题量未知时可以按实际长度分析。

### 完整版网页

打开 `Numprint.html`，选择 **手动粘贴**。依次切换第 1、2、3 组，把每道题发到同一目标模型的全新对话中，贴回对应回答，最后点击 **分析指纹**。尽量保持模型设置一致，关闭代码执行和随机数工具。

默认使用 Dubias 评分。要保存自己的已知样本，请切换到 **轻量版**。自建指纹保存在浏览器本地，只参与轻量版评分。

可选的 **API 直连** 需要填写兼容 Chat Completions 的接口地址、模型 ID 和该服务要求的凭据。它会向指定地址发送三次独立请求，可能计费。请只使用可信端点，遇到浏览器跨域限制时可使用手动模式。

## 输入与输出

**输入**是模型直接选择的整数，取值范围为 1–355，允许重复，保留原始顺序。随机题从 11 种语言中选 3 种，每题要求 292–332 个数字。不要排序、去重、手动补数或用程序生成回答。

以下只展示输入格式，省略号和短序列不能直接评分。完整示例见 [example.jsonl](data/example.jsonl)，每行一组。

```text
[173, 42, 318, 96, 251, 7, 284, 135, ...]
[87, 241, 16, 302, 154, 67, 328, 193, ...]
[246, 73, 19, 328, 154, 287, 41, 112, ...]
```

默认评分器按原题要求截取多余数字。每组至少需要 80 个有效数字，且不少于原题要求的 55%。组间高度重合时会暂停合并。完整版网页和文件分析支持先看 1–2 组的排名，完整 3 组才提供库内概率。

**输出**包括综合前三名、其余候选的合计概率、逐组首选和有效数字数量。

### Codex 实测回放

Codex 在同一对话中依次回答了德语、葡萄牙语和俄语三道题，分别选了 331、305 和 297 个数。前两组各出现一次越界的 `356`，原始回答保留这两个数，评分时共计入 **931** 个有效数字。用 `node scripts/detect.cjs prompts 476591824` 可查看原题。

默认评分下，前三名依次为 **`gpt-6.3-astra`（50.61%）**、`step-5`（32.88%）和 `gpt-6-astra`（8.41%）。第一组和第三组的首选与综合第一名一致。点击演示会重新评分这份固定样本，无需调用模型。三组回答可能互相影响，排名仅表示选数行为的相似度，无法确认 Codex 的底层型号。

<p align="center">
  <img src="docs/images/report.png" width="700" alt="Numprint v3.2 的 HTML 演示报告，包含前三名、分差、逐组结果与完整排名入口">
</p>

- **库内概率**只在当前参考库的候选之间分配。它没有为“库外模型”预留概率。
- **逐组首选**表示每组单独分析时排第一的候选。综合评分会对初排前四名重新比较，所以综合第一名可能没有获得任何一组的单独首选。
- **完整报告**可展开全部 84 个候选。报告保留统计摘要，不含原始数字。[查看示例报告源码](docs/example-report.html)

## 从源码运行

克隆仓库后，在项目根目录执行以下命令。先检查安装，再用固定样本验证 HTML 报告能否写入。

```sh
node scripts/detect.cjs check
node scripts/detect.cjs demo --report-only --out reports
```

用自己的三份回答进行比对。下列题量对应 `prompts classic`，使用其他题目时请替换成各题要求的数量。

```sh
node scripts/detect.cjs prompts classic
node scripts/detect.cjs files a.txt b.txt c.txt --counts 298,313,327 --out reports
```

成功时输出 `HTML_REPORT=` 和本地报告路径。加上 `--report-only` 可只返回路径。Python 入口为 `python3 scripts/detect.py`，默认优先调用已有的 Node，可在评分命令中加 `--python` 使用 NumPy 实现。

<details>
<summary><strong>测试、打包与复现</strong></summary>

构建需要 Node.js 18+ 和 Python 3.10+。构建脚本只使用标准库。

```sh
node --test tests/core.test.cjs tests/report.test.cjs
python3 tools/release.py
```

生成的 `dist/` 包含 `numprint.zip`、`Numprint-Desk.html`、`Numprint.html` 和 `SHA256SUMS.txt`。仓库中的 `index.html` 是开发模板，先构建或直接使用[整包](https://github.com/PenghuiHou/numprint/archive/refs/heads/downloads-v3.2.0.zip)中的独立 HTML。

若要复核评分结果，将下方固定版本的 Dubias 源码放在本地，然后在 Numprint 根目录运行以下命令。

```sh
node tools/compare.cjs /path/to/dubias summary.json
```

该命令回放上游报告选中的 168 组完整样本，检查每组首选及其库内概率。样本均来自固定测试集，结果不能外推到任意客户端或新版本。

</details>

## 数据来源与致谢

感谢 [Ikaleio/Dubias](https://github.com/Ikaleio/dubias/tree/1768216c06124702992b2b1748c87a50a7359bbb) 公开多语言题目、参考数据、评分器和重排参数。Numprint 使用固定版本 `1768216`，并加入本地报告、跨组重合检查和离线网页。上游许可见 [NOTICE-Dubias.txt](NOTICE-Dubias.txt)，评测条件见 [上游公开报告](https://github.com/Ikaleio/dubias/blob/1768216c06124702992b2b1748c87a50a7359bbb/holdout/report/latest.md)。
