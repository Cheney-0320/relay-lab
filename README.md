# Relay Lab · 中转场可进化决策多智能体

分拣中心能在发车前多接多少件外单？四个角色先报需求与资源，再根据时效约束补岗、换档或限单。换到训练页，可以直接修改随机起点并观察决策参数的变化。

**快速启动**　下载源码 ZIP 并完整解压，双击 `docs/index.html`。推荐在近期的 Edge 或 Chrome 中打开，支持离线演示。没有 Python 也能调参、重训、导出讲解卡和二维码。备用视频在 [media/demo.mp4](media/demo.mp4)，时长 66 秒，无声，带中文说明。

![促销班次、三线分拣和四方协商的实际动画帧](media/preview.png)

## 先做一次三分钟演示

| 时间 | 点击什么 | 把这个问题讲清楚 |
|---|---|---|
| 0:00–0:45 | 调度现场 → 促销波峰 → 07-04，重播 | 业务申请 8,430 件。设备报 24 段，人力报 14 岗，干线只批 5,326 件。15 岗时还差 80 件，16 岗接满后又能缩短 15 分钟。 |
| 0:45–1:10 | 暂停后拖动到调岗，再点关闭协商 | 黄帽员工 10–16 号去三个作业区。先看同一班首报和最终承诺的差异，再解释调动要花时间。 |
| 1:10–1:40 | 恢复协同 → B 线检修 → 06-30 | 04–06 号转去 A 线，10–12 号转去 C 线。预测偏低 1,880 件，即使调岗也有 195 件外单没能交付。 |
| 1:40–2:25 | 策略进化 → 种子 42 → 半径 1 → 开始重训 | 第一步误班从 3 班减到 2 班，净贡献暂时下降。把任一步带到调度现场，比较该班的排班。 |
| 2:25–3:00 | 对照实验 → 更改额外主件，再回到现场选双重冲击 | 测试期间，协商改善了外单履约。7 月 16 日即使全开仍有 2,370 件主件需转运。指出模型何时应升级处理。 |

现场可按空格暂停，方向键左右各移动 2 秒。控件有焦点时用屏幕上的按钮。修改“实到量”只影响结算，修改“预测量”会重算报价。临时班次不会写入训练集和对照表。

## 怎样复现

- **浏览器**　“开始重训”会在本地逐一评估 112 个训练班次。选择 42–51 中任一种子及 0–3 的固定半径，勾选或取消变异。等 24 步结束后导出轨迹。预设对照另行在训练集上选四个半径中的优胜者，若要逐项对照，请使用“对照实验”表里的对应半径。
- **Python 与 PyCharm**　用 Open 打开本目录，选择完整的 Python 3.10 或更高版本，推荐 3.12。运行根目录的 `run.py`，Windows 也可双击 `run.bat`。没有第三方 Python 依赖，不需要密钥、联网或额外安装库。调试时在 `src/agents.py` 的 `plan` 与 `settle`，以及 `src/evolution.py` 的 `evolve` 中下断点。更新网页请编辑 `web/`，随后重新运行。直接改生成页会在重建时被覆盖。
- **Mathematica**　先重跑 Python，在空白 Notebook 输入 `Get[SystemDialogInput["FileOpen"]]`，按 Shift+Enter 选择 `tools/verify.wl`。脚本独立计算净贡献和人时，复核承诺守恒并画训练曲线。可另存为自己的 .nb。该步骤可选。
- **Obsidian**　点“导出与分享”，填写旧任务笔记名，若重名就填相对库根目录的路径，不加 .md。下载讲解卡，放入原库。在旧节点的局部关系图中显示入链、深度 1 即可查看新分支。未填写时链接至 `[[RelayLab]]`。导出后可补写自己对失败场景的解释。
- **DeepSeek Harness**　有本地终端时可直接下达下段指令，不需要桌面控制。只在解压后的教学目录操作。

> 请在当前项目根目录用本地终端执行 python run.py --check，再执行 python -m unittest discover -s tests -v。逐条保留退出码与真实输出。读取 out/daily.csv 中 2025-07-04 的协同进化和关闭协商两行，比较承诺量、投入人时和模拟净贡献。net 除以 100，hours12 除以 12。不要修改源文件、连接外部数据或虚构运行记录。

在项目根目录运行的命令如下。`--check` 会校验快照并生成输出表，最后一行可选，使用 Node.js 18+ 和内置模块。

```bash
python run.py
python run.py --check
python -m unittest discover -s tests -v
node tests/web.cjs
```

原始合成表在 `data/shifts.csv`。Python 每次从 `src/scenarios.py` 的种子 731 重新生成。更改情景要修改生成器，改动快照会被覆盖。`out/` 下生成 shifts、daily、evolution、paired、stress 五张 CSV。原始列 `net` 以分计，`hours12` 以 5 人分钟为一单位，`extra` 以 15 分钟为一段。网页导出时已换算为元和人时。

## 协调与进化怎样分工

本项目面向中转场的资源配置和发车协同。四个角色是共享团队目标的规则智能体，由协调器选组合。角色不需要独立的大模型。协商发生在单个班次内，进化发生在多个班次之间。训练过程中只改代表参数，实际作业时执行冻结的规则。

1. **接到任务**　业务的申请量取外单意向与 900c 的较小值。设备以满配处理预测主件需要的时段数加 a 报价，人力从 9 岗增加 b 岗。干线按 d 选取 60%、70%、80%、90%、95% 五档正误差经验分位中的一档。参数上界分别为 8、9、10、4。
2. **报价与否决**　单线单段产能为 `floor(min(岗位数 × 单岗效率, 机器上限) × 线速比例)`。三条运行线各需 2–6 人，停机线为 0 人。按最高吞吐、最少调动顺序分配到线。干线仅批准扣除预测主件和保护量后仍有能力兑现的外单。禁止越过发车窗口或虚增岗位。
3. **联合调整**　最多两轮加岗、加时或同时增加。随后在所选半径内双向换档，先最大化可批外单，再最小化含调动人时，平局选时段短、岗位少的方案。每调一人另计班前 5 分钟和 2 元。若仍无法满足主件保底，就调用全部可用资源并停接外单。保底优先于锁定某个角色的试验限制。
4. **独立复算**　Python 对每个岗位数利用产能随时间单调的性质，只需核对满足全量需求的最短时段或区间上界。网页独立遍历相同区间。全域报价在这个班前目标下最优，事后净贡献还受实际到件影响。
5. **事后结算**　实到量只用于计分。主件先分，超出计划时可同岗续作至发车。外单只能使用计划内余量。模拟净贡献（元）为 `0.23 × 兑现外单 − 0.85 × 未兑现外单 − 0.45 × 误班主件 − 2 × 调动人数`。固定工资、折旧、排队和装载率未纳入。动画中的箱体表示批次，角色路径用于解释工号变化，不承担行走避碰或精确工时模拟。
6. **协同进化**　每个子种群 12 个候选，代表一并参评，每步只动一个角色。按主件误班班数、主件未赶上件数、负净贡献、外单缺口、投入人时、保底次数、协商轮数依次最小化。保留 4 个精英，产生 8 个后代，步长取 ±1 或 ±2，越界截断。四个角色轮换 6 遍。页面只预存初始种群、父代索引和随机步长供现场重训使用，训练评分和选择在本机重新计算。另存的默认轨迹用于立即回放。

### 数据和结论边界

224 个班次全部独立合成。九类情景覆盖常规、周末、促销、缺岗、检修、晚到、降速、无外单和双重冲击。每四周的情景频数由教学设计固定，日期顺序、件量和误差由种子生成。前 56 班校准保护量，随后 112 班训练，最后 56 班留出。扰动组样本较少，95% 经验分位可能低于常规组，不宜解释为未来履约保证。

| 56 班留出结果，种子 42 | 模拟净贡献（元） | 外单缺口（件） | 投入人时 |
|---|---:|---:|---:|
| 关闭协商 | 50,568.88 | 4,050 | 4,076.33 |
| 关闭换档 | 61,501.34 | 1,325 | 4,186.92 |
| 协同进化 | 62,353.40 | 830 | 3,934.25 |
| 锁定设备时长 | 62,560.00 | 635 | 4,016.92 |
| 全域报价 | 61,519.92 | 1,661 | 3,788.08 |

相比关闭协商，默认团队多贡献 11,784.52 元。锁定设备时长在这个样本上又多贡献 206.60 元，同时多用约 82.67 人时。十次配对中，变异组按完整评分胜 3 次、负 7 次，平均净贡献低 430.97 元。所有种子共用同一批留出班次。结果显示变异能增加搜索范围，但没有证据证明它在这里稳定占优。对照页的冲击量在执行时加入，事前计划保持不变。

## 上传 GitHub 和导出库码

### 不装 Git 的办法

1. 登录 [GitHub 新建仓库](https://github.com/new)，仓库名可用 `relay-lab`。希望公开演示且有权发布这些文件时可选 Public。用 GitHub Free 发布 Pages 需要公开仓库。若只想自己保存，可选 Private 并使用本地 HTML。
2. 在空仓库选择 **uploading an existing file**，或在已有仓库选择 **Add file → Upload files**。打开电脑上的 `relay-lab` 文件夹，拖入里面的文件和文件夹。仓库首页应能直接看见 `run.py` 和 `docs`，避免只上传 ZIP 或多包一层目录。核对文件名单后点 **Commit changes**。请保留 `.gitignore`、`.gitattributes`、`docs/.nojekyll`。网页若跳过点开头文件，推荐用下面的 Git 命令上传。
3. 进入 **Settings → Pages → Build and deployment**，Source 选择 **Deploy from a branch**，选 `main` 和 `/docs` 后保存。如果分支名不同，按实际分支选择。等待生成完成，点 **Visit site**，在退出登录的浏览器中试开一次再分享。
4. **导出二维码**　复制实际仓库主页或 Pages 首页地址，在实验台“导出与分享”粘贴并点“本地生成 → 下载 PNG”。仓库码用于查看代码，演示码用于打开动画。私有仓库仍需要权限。生成器仅编码输入的地址，不会上传或自动验证网站是否存在。
5. **导出源码 ZIP**　GitHub 仓库主页选择 **Code → Download ZIP**。从本地导出可运行 `python tools/export.py`，通过检查后得到 `out/RelayLab-GitHub.zip`，只收录清单内的发布文件。

### 已装 Git 的办法

在仓库根目录打开 PowerShell。先在 GitHub 创建空仓库，不勾选自动生成 README 或许可证。在下面替换仓库地址中的 USER。提交前检查文件列表，不要携带工作簿、私人笔记、账号密钥或独立研究资料。

```powershell
git init -b main
git add .gitignore .gitattributes README.md run.py run.bat src web tools tests docs media data
git status --short
git commit -m "Add Relay Lab simulation and reproducible experiments"
git remote add origin https://github.com/USER/relay-lab.git
git push -u origin main
```

Git 首次提交可能提示设置用户名和邮箱，按本机提示配置。通过浏览器完成 GitHub 登录。不要把令牌写入仓库地址。之后启用 Pages 的步骤和上面相同。需要**含提交历史的备份**时，在有提交记录的目录执行以下命令。

```powershell
git bundle create ../RelayLab.bundle --all
git bundle verify ../RelayLab.bundle
```

源码 ZIP 只含文件快照，bundle 保留纳入的版本历史，二者都不包括 GitHub 的议题和平台设置。公开发布前请检查项目使用权限，压缩包未替你授予开源许可。

## 研究依据与适用范围

- Smith, R. G. (1980). [The Contract Net Protocol: High-Level Communication and Control in a Distributed Problem Solver](https://doi.org/10.1109/TC.1980.1675516). *IEEE Transactions on Computers*, C-29(12), 1104–1113. 借用任务公告、报价和授标的交互顺序。这里由集中协调器决定最终配置。
- Potter, M. A., & De Jong, K. A. (2000). [Cooperative Coevolution: An Architecture for Evolving Coadapted Subcomponents](https://doi.org/10.1162/106365600568086). *Evolutionary Computation*, 8(1), 1–29. 据此用子种群分别搜索，按团队表现评价。
- Khir, R., Erera, A., & Toriello, A. (2023). [Robust planning of sorting operations in express delivery systems](https://doi.org/10.1016/j.ejor.2022.07.024). *European Journal of Operational Research*. 借鉴到件数量和到达时间不确定性的划分。
- Bertsimas, D., & Sim, M. (2004). [The Price of Robustness](https://doi.org/10.1287/opre.1030.0065). *Operations Research*, 52(1), 35–53. 参考保护成本与经营效果的权衡。本项目使用经验分位试验，未实现原文的鲁棒优化模型。

操作参考　[上传文件](https://docs.github.com/zh/repositories/working-with-files/managing-files/adding-a-file-to-a-repository) · [配置 Pages](https://docs.github.com/zh/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [下载源代码](https://docs.github.com/zh/repositories/working-with-files/using-files/downloading-source-code-archives) · [Git bundle](https://git-scm.com/docs/git-bundle)
