# 扫雷与复盘 · dsh-minesweeper

**非官方项目，由 [jiling-shenyi](https://github.com/jiling-shenyi) 独立维护。** 在 DeepSeek Harness 侧栏打开「扫雷」。踩雷后可以回到当时那一步，看哪些格子有证据判定安全，再把答案藏起来重试。支持三种难度、逐步回放、DeepSeek 解说和成长曲线。界面使用中文。

[下载安装包 0.2.0](https://raw.githubusercontent.com/jiling-shenyi/dsh-minesweeper/main/release/dsh-minesweeper-0.2.0.tgz) · [SHA-256](https://raw.githubusercontent.com/jiling-shenyi/dsh-minesweeper/main/release/dsh-minesweeper-0.2.0.tgz.sha256) · [更多截图与实测记录](https://github.com/jiling-shenyi/dsh-minesweeper/blob/main/docs/开发与验收.md) · [反馈问题](https://github.com/jiling-shenyi/dsh-minesweeper/issues)

![在 DSH 里查看关键操作和当时依据](https://raw.githubusercontent.com/jiling-shenyi/dsh-minesweeper/main/docs/screenshots/highlights.png)

**兼容范围**　已在 Windows 的 DSH Web `0.4.0-rc.2` 和 Desktop `0.4.0-rc.2` 上测试。包使用 DSH bundle 和 Web Client 模块加载器。程序复盘、存档、练习和统计可离线使用。配置 DSH 官方 DeepSeek 模型后可生成额外解说，使用模型可能产生费用。

## 安装

> **请核对来源。** npm 上已有其他作者维护的同名包。请使用本仓库的安装包或下方的索引，勿直接执行 `dsh plugin add dsh-minesweeper`，也请避免在同一 profile 中混装两个同名插件。

### 从「发现」安装

1. 在支持此功能的 DSH 中打开「插件 → 实验性」，启用「自定义插件索引」。
2. 进入「发现 → 添加索引源」，粘贴下面的完整地址。

   ```text
   https://raw.githubusercontent.com/jiling-shenyi/dsh-minesweeper/main/index.json
   ```

3. 选择此索引中的「扫雷与复盘」，核对作者 `jiling-shenyi`、仓库地址和 Git 提交，确认安装。按宿主提示重启或刷新，从侧栏打开「扫雷」。

这是本项目维护的[第三方索引](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/guide/plugin-market.zh.md)。若宿主没有「发现」或无法访问 GitHub，可使用下面的本地安装包。两种方式任选一种。

### 从本地安装包安装

下载顶部的 `dsh-minesweeper-0.2.0.tgz`，无需解压。可用 PowerShell 的 `Get-FileHash .\dsh-minesweeper-0.2.0.tgz -Algorithm SHA256` 与上面的校验文件比对。将归档留在固定位置，方便 profile 后续重装依赖。安装后无需源码、Codex、额外 HTTP 服务或其他插件项目。

#### Web

先停止要管理的 Web 实例。使用已安装的官方 CLI，在归档所在目录运行以下命令。第一次运行帮助命令可从模板初始化 Web profile。请用同一个系统用户、同一个 `DSH_HOME` 完成安装和启动。

```powershell
dsh --version
dsh --profile web --help
dsh plugin --profile web add ./dsh-minesweeper-0.2.0.tgz
dsh --profile web --dump-config
dsh --profile web
```

配置输出应包含 `# == dsh-minesweeper`。在宿主打开的浏览器中完成 DSH 的本机认证，进入左侧「扫雷」。侧栏较窄时可展开侧栏或查看「更多」。没有模型凭据时可以关闭宿主的模型登录提示。不要分享终端打印的带令牌链接。

新装 CLI 时使用 Node.js `24.22.3` 或满足官方 engines 的版本，并准备 pnpm 11。示例用 `npm install -g @deepseek-ai/dsh@0.4.0-rc.2` 安装固定版本。若系统只有 Desktop，可直接使用下一节的内置命令。不要对已有 profile 使用会重置配置的 `--from-default-profile`。

#### Windows Desktop

首次运行 Desktop 初始化 profile，然后从托盘完全退出 Desktop。使用安装目录内置的 `dsh.cmd`。以下示例适用于按用户安装的标准目录，在归档所在目录执行。

```powershell
$dsh = Join-Path $env:LOCALAPPDATA 'Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd'
& $dsh --version
& $dsh plugin --profile desktop add ./dsh-minesweeper-0.2.0.tgz
& $dsh plugin --profile desktop list
```

重新打开 Desktop，从侧栏进入「扫雷」。npm 版 CLI 不能管理 Desktop 的私有 profile。Desktop 与 Web 的安装及对局彼此独立。

## 玩法和记录

| 难度 | 棋盘 | 雷数 | 参考时间 |
|---|---:|---:|---:|
| 初级 | 9 × 9 | 10 | 60 秒 |
| 中级 | 16 × 16 | 40 | 180 秒 |
| 高级 | 30 × 16 | 99 | 480 秒 |

1. 在「开始游戏」选难度，点「开始游戏」或直接点棋盘。首个有效开格安全，并从这一步开始计时。每个 profile 的当前所有者同时保留一局可继续的游戏。
2. 左键开格，右键插旗或撤旗。双击已打开的数字，邻旗数量吻合时打开其他未插旗邻格。错旗可能引爆地雷。键盘聚焦格子后按 F 插旗，D 快速开格。触屏可切换「插旗模式」。窄窗口可在棋盘内横向滚到 AD 列。
3. 暂停会遮住棋盘并停止计时。切换到其他插件内页时自动暂停。异常退出后，按最后一次成功保存的操作恢复为暂停状态。放弃或重开会保留旧局，放弃局只供回放。
4. 胜局速度分为 `round(1000 × T / (T + t))`，t 为扣除暂停的秒数。失败计入胜率，显示安全格比例，不计速度分。未完成局、放弃局和练习不计正式成绩。
5. 局末可立即复盘，也可先开下一局。再次打开插件会按结束时间补齐跨难度的未复盘正式局和未完成阶段。主动复盘优先排队。相同对局只贡献一次统计。
6. 在「对局与复盘」筛选记录，拖动进度条、逐步前后移动或按时间播放。点卡片标题可回到操作前，橙框为目标，蓝框提示推理数字，绿框显示安全示例。可给步骤加备注，或点击「再试一次」先隐藏结局、原操作和答案，尝试任意可证明安全的格子。
7. 「成长历程」按难度分开。通关速度显示每局胜利用时、速度分及近期中位数。与此前 5 胜中位数相比变化达到 20% 时标注。最近 10 局与紧邻的前 10 局比较胜率与可避免冒险占比，阈值分别是 20 和 10 个百分点。冒险分母只统计可判定的主动单格开格，排除首开、自动展开、无效及未知。点击节点查看样本量、相关证据和原局。样本不足时只显示已有记录。
8. 「长期记忆」跨难度合并知识点，显示正反例、适用操作、时间和近期变化。影响胜负、风险、效率分别计 100、60、30 分，重叠取最大值。重要性为最近 20 局中最高影响分的 70% 加上每个有证据的不同对局 10 分，加分上限 30 分。可纠正、忽略或恢复某条证据。掌握情况单独统计，无法判断的步骤不计好坏。开局提醒可关闭。

## 哪些操作值得回看

在「对局与复盘」点「查看复盘」可直达关键操作。点「回放」仍从头播放全部动作。复盘卡片只列出下列情况，同一步有多个标签也只计一次。

| 标签 | 依据 |
|---|---|
| 冒险成功 | 开格或快速开格没有踩雷，但当时的数字允许目标有雷。区分有安全替代和确实只能猜。求解未完成时不据此推测运气。 |
| 长考 | 有效开格、插旗或快速开格前的用时达到本局门槛。间隔从上一次有效棋盘操作算起，扣除暂停，忽略无效点击。首开前的等待不计。 |
| 踩雷 | 记录实际引爆的那一步。快速开格会标明引爆格并追溯相关错旗。确实需要猜测时，踩雷本身不算判断错误。 |

本局有至少 5 个有效操作间隔时，长考门槛取 5 秒与间隔中位数 3 倍中的较大值，向上取整到 0.1 秒。样本不足时用 5 秒。长考只是回看线索，不代表能力或心理状态。

- 成长曲线保留全局统计口径。点任一节点可读该局关键操作的步号、坐标、标签和判断，默认展示最多 3 步，可展开全部。点击某一行回到那一步。
- 长期记忆只从有判定依据的关键操作中提取知识点。常规操作保留在回放与基础统计中。没有关键操作时不调用模型，不补普通步骤。
- 从 0.1.0 升级后，首次加载按原始操作时间与已保存的程序判定重新筛选，保留对局、备注、纠正和忽略设置。已完成的旧解说只复用仍与所选关键操作对应的内容。需要新解说时点「重新复盘」。未完成的复盘沿用原有补齐机制。

## DeepSeek 解说与对话工具

在 DSH 自己的模型设置里配置官方 DeepSeek API 或账户登录，并将所需的官方 DeepSeek 模型设为默认。插件不接收 API Key。Host 读取 `agentDefaultModel.currentSelection()`，对 `deepseek-official` 或 `deepseek-account` 路由使用 `ctx.llm.prepareCall` 和 `call.stream`。实际模型名、认证与网络设置由宿主提供。其他提供方不会收到对局资料。

- 游戏过程中不调用模型。基础判定只读取操作前可见数字、棋盘大小、总雷数及拟执行动作。旗子也作为未知变量。使用邻域计数、包含差集、全局约束和有限分区枚举。未完成证明时显示「暂时无法判断」，不做选点概率排名。
- 每次需要解说时发起一次独立请求，包含最多 3 个关键片段、已验证的依据、相关历史计数及这些片段对应的玩家备注。备注可能传给模型，请勿填入隐私或密钥。请求不含整局雷图、其他聊天、文件或工具权限，不会插入当前聊天。
- 输出校验证据 ID、判定、知识点与文本。步号和坐标由程序回填。45 秒超时、凭据缺失、模型离线或返回内容未通过校验时显示「解说待补」。可重试未完成项。已保存的基础判定继续驱动记忆和统计。模型文字仅供参考。选择「重新复盘」或在关键操作上保存备注会请求新版本，普通步骤的备注仅在本地保存，校验和落盘成功后才替换旧贡献。
- 有工具服务的本地所有者会话会注册 `minesweeper_history`。可询问「复盘上一局」「我最近中级扫雷变快了吗」「再练上次插错旗的局面」。后一项选中练习后，进入扫雷点击「继续对话练习」。实际调用由宿主的工具策略与模型决定。工具只能查询本用户的已结束正式局。

## 数据位置与安全

Host 以 `ctx.profileContext.home` 为根，通常为 `$DSH_HOME` 或 `~/.dsh`。当前支持 DSH owner，拒绝其他 principal。数据按 profile 名、系统用户名和主目录隔离。两个目录名分别为 profile 名与 `用户名@主目录` 的 UTF-8 十六进制编码。可在 `~/.dsh/dsh-minesweeper/` 中找到对应目录。编码用于路径安全，不提供加密。

```text
dsh-minesweeper/<profile>/<owner>/
  games/{easy,normal,hard}/<uuid>.json
  reviews.jsonl
  memory.json
  growth/{easy,normal,hard}.json
  jobs.json
  practice.json
```

原始对局包含真实雷位，保存在本机。浏览器仅接收可见变化。共享文件由单个 Host 串行写入，同目录临时文件刷盘后原子替换。损坏记录会隔离并提示。成长缓存可由最新复盘重算。升级和重装沿用旧记录，不写入通用记忆。备份时请停止宿主并整体复制对应数据目录。避免同时启动多个进程写同一 profile。

## 升级与卸载

停止对应的宿主实例。在 Web 中运行以下命令。升级时再使用新版本归档的实际路径执行 `add`。重装相同版本使用原始归档即可。

```powershell
dsh plugin --profile web remove dsh-minesweeper
dsh --profile web --dump-config
dsh --profile web
```

Desktop 完全退出后用 `& $dsh plugin --profile desktop remove dsh-minesweeper`，然后重新打开。卸载撤销插件层、入口及工具，保留历史。彻底删除个人数据需在备份后单独移走自己的插件数据目录。

## 从 GitHub 源码构建

在空白副本中使用 Node.js 24.22.3 和 pnpm 11.25.0。无需 Harness 源码。

```sh
git clone https://github.com/jiling-shenyi/dsh-minesweeper.git
cd dsh-minesweeper
pnpm install --frozen-lockfile
pnpm run verify
pnpm pack --pack-destination release
```

产物为 `release/dsh-minesweeper-0.2.0.tgz`。从 `release` 目录按前面的命令安装。`pnpm run verify` 串行执行类型检查、测试与构建。单元测试使用临时目录、可控时钟和测试数据。仓库跟踪两个 `dist/*.js` 入口，索引固定到包含预构建产物的完整 Git 提交，安装时无需执行构建脚本。

可选的 `pnpm run test:web <DSH的lib/bin.js绝对路径>` 需要本机有 Chrome 或设置 `BROWSER_CHANNEL=msedge`。请先打包，另在临时目录准备官方 `@deepseek-ai/dsh@0.4.0-rc.2`。脚本启动隔离的临时 Web profile，检查实际归档、工具注册、游戏、回放、练习、重启、卸载和重装。它移除测试进程继承的 DeepSeek API Key，验证无模型时的行为。临时目录保留截图和测试存档供检查。不要将测试数据提交到 Git。

## 接口和常见问题

- 插件层由 `dsh.bundle.patch` 加载，Host 入口为 `dist/index.js`。Web 通过 `window.__ModuleLoader__.load` 加载 `./client`，React 使用 DSH 共享基座。全局面板 ID 为 `dsh-minesweeper`，注册 `sidebar.panellist` 和 `main`，通过 `ctx.layout.selectPanel(null)` 返回聊天。
- 本版按发布版声明同时依赖 `connection` 与 `webServer`，使用 `ctx.connection.rpc.handle/call`。社区旧版示例中的手写 HTTP 信任检查在此版本已有统一载体负责。参考[官方插件教程](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.4.0-rc.2/docs/user/develop/basic/index.zh.md)、[组合包](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.4.0-rc.2/docs/user/develop/basic/publish.zh.md)、[浏览器模块](https://github.com/deepseek-ai/deepseek-harness/tree/dsh-v0.4.0-rc.2/packages/client/modules)、[布局](https://github.com/deepseek-ai/deepseek-harness/tree/dsh-v0.4.0-rc.2/packages/client/ui-layout)、[模型](https://github.com/deepseek-ai/deepseek-harness/tree/dsh-v0.4.0-rc.2/packages/llm)、[工具](https://github.com/deepseek-ai/deepseek-harness/blob/dsh-v0.4.0-rc.2/docs/user/develop/basic/tool.zh.md)和 [CLI](https://github.com/deepseek-ai/deepseek-harness/tree/dsh-v0.4.0-rc.2/apps/cli)。社区结构参考 [dsh-browser](https://github.com/Plonkloving/dsh-browser) 和 [dsh-context](https://github.com/bowenliang123/dsh-context)，两者均非依赖。
- 看不到入口时，核对 CLI 版本、profile、`--dump-config` 中的插件层和 Web 应用层。若先通过插件命令创建了纯 base profile，可用一个新名称初始化独立 Web 模板。不要覆盖仍在使用的 profile。
- 浏览器资源加载异常时，确认归档包含 `dist/client.js`，重启正确的宿主并刷新页面。出现 401 时使用本次启动打印的认证链接。对局状态冲突时刷新面板，避免同时在两个标签页操作。
- 仅显示程序复盘时，先检查 DSH 的默认模型能否正常使用，再点「重试未完成项」。加载了其他插件或升级宿主后若出现接口差异，请保留版本和脱敏错误，勿公开令牌、玩家数据或密钥。
