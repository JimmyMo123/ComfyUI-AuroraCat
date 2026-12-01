# closerAI 极光猫 · Aurora Cat

极光猫住在 ComfyUI 画布的角落。点头、鼻子、下巴或尾巴会触发不同反应。拖起它时，它会收起爪子，放下时会轻轻落地。

- 右键点桌宠或点它旁边的「···」打开动作菜单。可以连续试多个动作，试完点菜单右上角的「×」关闭。喂食和收星是独立的互动。
- 待机时，极光猫会舔爪、伸懒腰、打哈欠，再抱着尾巴睡着。工作流启动会叫醒它。
- 鼠标移到桌宠上，点头顶快捷栏的「⇄」即可切换极光猫和大肥鱼。控制节点和 closerAI 设置也可以切换。大肥鱼能整理刘海、伸手追光、在键盘旁打盹，并在跳到执行节点时收手、落地时回弹。直接点她的键盘或鼠标也能触发对应动作。
- 把桌宠拖到画布左边缘或右边缘后松开，它会收进去，只露出一部分。点击露出的角色可恢复。可以在侧栏关闭「贴边折叠」。

### 定制大肥鱼

- 在 ComfyUI 的「设置 → closerAI → 极光猫」里，可以调整桌宠尺寸、大肥鱼动作幅度，以及开关水花和爱心特效。开启「模仿画布键鼠动作」后，画布里的按键和鼠标点击也会驱动角色。
- 要换立绘，请替换 `web/assets/dafeiyu/` 中的四张透明 WebP，保持原来的 224×278 和头、眼、腰的位置。原版渲染器用这些坐标计算瞳孔偏移、手臂关节和鲸尾根部。外形变化较大时，需要一起调整 `kurocat-dafeiyu.js` 的眼睛轮廓与身体锚点。
- 要改键盘、鼠标位置、按键节奏或工作流触发的动作，可以编辑 `web/aurora-dafeiyu.js`。该文件把 ComfyUI 的采样、指针和触摸动作转换成 KuroCat 渲染器的输入。立绘、键鼠道具和手臂分层绘制，手脚和眼睛在每帧根据状态计算。
- 工作流运行时，它会跳到当前执行节点旁边。节点移出视野时，它会回到原位。采样时它会追光，工作流成功一次就会收下一颗星。工作流失败时，点击桌宠下方的状态可看节点和错误详情。
- 在 closerAI 的设置里开启「模仿画布键鼠动作」后，桌宠会跟着画布点击或按键做动作。此功能默认关闭。

## 安装

1. 从 [GitHub Releases](https://github.com/JimmyMo123/ComfyUI-AuroraCat/releases/latest) 下载 `ComfyUI-AuroraCat.zip`，将其中的 `closerAI-AuroraCat` 文件夹解压到 `ComfyUI/custom_nodes/`。
2. 重启 ComfyUI 并刷新浏览器。桌宠默认出现在页面左下角。点击 ComfyUI 左侧导航的「桌宠」图标，上方可切换角色、调节尺寸、管理节点跟随与动作，下方是 Agent。再次点击图标即可隐藏面板和桌宠。
3. 在节点菜单搜索「closerAI 极光猫」。控件节点提供桌宠显示、节点跟随和动作菜单入口。全局开关也可以在 ComfyUI 设置的 closerAI 分类中调整。

移动位置和收星计数保存在当前浏览器。采样步数来自当前节点上报的进度，工作流成功由 ComfyUI 的执行结束事件确认。扩展使用 ComfyUI 自带的前端和执行接口，无需安装 Python 或 JavaScript 依赖。

## 工作流 Agent

从左侧导航的「桌宠」、桌宠的 ✦ 按钮或控制节点的「打开极光猫 Agent」进入。可以询问执行进度、工作流连接和最近一次执行错误，或输入「定位 KSampler」。对话里发出运行请求后，点「运行当前工作流」即可提交到 ComfyUI 队列。

Agent 默认显示聊天。点击右上角的「⚙」可打开设置，配置连接和执行模式。点击「←」可回到聊天。连接支持自动发现、第三方 API、本地 Codex、Hermes 本地 Agent 和 Ollama。自动发现依次检查 Hermes、Ollama、已配置的 API 和本地 Codex。进度、工作流结构、报错与节点定位可直接使用。

### 配置连接

- **第三方 API**：在运行 ComfyUI 的电脑上用本机地址打开页面，展开 Agent 的「第三方 API 配置」，填写 OpenAI Chat Completions 兼容服务的 Base URL、模型 ID 和 API Key。Windows 使用当前系统账户加密已保存的 Key。启动环境也可通过 `AURORACAT_API_BASE_URL`、`AURORACAT_API_KEY` 和 `AURORACAT_API_MODEL` 覆盖。
- **本地 Codex**：在 Agent 的「连接」选择「本地 Codex」。插件从 PATH 和 Windows 桌面版常用位置寻找 CLI，沿用当前 Codex 模型与服务配置。「已发现」代表找到程序，收到回复后显示「已回复」。
- **Hermes 本地 Agent**：启动 Hermes 的 API Server。默认地址为 `http://127.0.0.1:8642/v1`。用配置文件的 `hermes.api_key` 或 ComfyUI 启动环境的 `AURORACAT_HERMES_API_KEY` 提供 Hermes 网关的 `API_SERVER_KEY`。可用 `hermes.base_url` 或 `AURORACAT_HERMES_BASE_URL` 指定本机地址。
- **Ollama**：启动本机 Ollama 并安装对话模型。可在 closerAI 设置中指定模型，留空使用发现的第一个本地对话模型。

配置文件修改后，在 Agent 设置里点「检测连接」。使用 API 时，服务会收到本次问题、近期对话，以及当前图的节点、连接、执行错误和部分数值或模型选项，以便生成计划。

### 搭建和修复

输入「搭建一个 512×512 的纯色图片工作流，并保存结果」即可试用。默认「先看改动」，可展开计划查看新增节点、参数和连线，选择「应用改动」或「应用并运行」。选择「自动执行」后，明确的搭建和修复请求会直接应用并提交运行。收到校验或执行错误时，Agent 会尝试生成修复并重跑一次。画布版本未变时，可以在对话里撤销这次改动。

## 许可证与致谢

closerAI 极光猫原有代码采用 [GNU GPL v3.0](LICENSE)。

[KuroCat](https://github.com/qianyiai/KuroCat) 的 2D Canvas 渲染、分区触摸和待机行为启发了这一版。极光猫角色、动作动画、追光收星和 ComfyUI 事件适配均为本项目实现。

大肥鱼渲染器改编自 KuroCat 的 `src/dafeiyuRenderer.ts`，原 MIT 声明保留在 [渲染器文件](web/kurocat-dafeiyu.js)。 [上游源码](https://github.com/qianyiai/KuroCat/blob/14d04e0bd1b74aadb44ed316d3f1411fef287e5f/src/dafeiyuRenderer.ts)

大肥鱼的四张立绘源自 PC2005-cloud / dsh-pet，经 KuroCat 提供的 MIT 素材目录引入。 [素材版权与许可](web/assets/dafeiyu/LICENSE-MIT.txt)

连接选择和服务检测参考 closerAI OpenFilm 的本地 Agent 与自带 API 配置方式。
