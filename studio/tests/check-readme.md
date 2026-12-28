# 六款小游戏浏览器回归

从项目根目录进入 `studio`。需要 Node.js、系统安装的 Google Chrome 和 `studio` 中的依赖。新环境先在 `studio` 执行 `npm ci`。

```sh
cd studio
npm test
npm test -- 01-load-bridge --screenshots
npm test -- --single --seconds 235
npm test -- --root /path/to/extracted
npm test -- --game 02 --game 03
npm test -- ../15-frost-camp/index.html --cycles 6 --seconds 180 --soak 45
```

不传游戏编号时读取 `catalog.mjs` 的全部目录。可传目录名、入口路径、编号或逗号分隔的多个编号。测试只读取已生成的游戏目录，不自动执行同步。缺文件、初始化异常或任一检查失败均以非零状态结束，后续游戏照常检测。

| 参数 | 含义 |
| --- | --- |
| `--game`、`-g` | 选择目录或编号，可以多次指定 |
| `--single` | 测试 `output/单文件版` 中的 HTML，只允许当前单文件及其内嵌资源 |
| `--root` | 指定解压后的根目录。配合 `--single` 时直接指定存放六个 HTML 的目录 |
| `--screenshots`、`-s` | 保存各组指定的页面截图。省略时仅在失败现场尝试保存 |
| `--cycles` | 默认 3。编号游戏反复加载手工关，王城反复暂停和恢复 |
| `--seconds` | 默认 60。编号游戏快速推进开局和操作后的时钟，结算时提前停止。王城桌面开工后推进指定秒数，触控组推进 3 秒 |
| `--soak` | 默认 0。编号游戏在桌面正式入口额外运行的真实秒数。王城在训练入队后额外快速推进的模拟秒数 |

每次都会启动临时 Chrome 配置，各组使用独立浏览器上下文。同组刷新保留存档，不读写日常使用的 Chrome 配置。控制台打印的 `studio/.work/qa/<本次目录>/` 中包含 `report.json` 和截图。报告逐个游戏写入，包含浏览器版本、参数、通过的分组、异常、警告和耗时。

## 编号游戏的四组检查

01、02、03、05、11 共 148 个手工关，分别为 56、20、20、28、24 关。

- **desktop** 直接以 `file://` 打开 1280×900 页面，验证首屏、说明、键盘暂停与返回、选关、重玩、音效、刷新保留设置和鼠标拖动。用本地 axe-core 检查按钮与对话框名称、ARIA 属性、页面语言等基础规则。
- **touch** 在同一移动浏览器中依次切换 390×844、320×568 和 568×320。检查按钮中心命中、裁切、弹窗滚动与焦点，实际轻触暂停、继续、跳关、重玩、无尽入口，并用触摸轨迹拖动画板。触控边长不足 24 CSS 像素和标题省略作为警告单列。
- **stress** 使用 `?check` 和减少动画偏好，快速推进首关，检查玩家操作前是否意外开始或自动结算。反复加载并重置每一关，验证 H 提示、R 重玩、暂停时钟。按首关布局拖动搭桥、画线、移动小队、移螺丝，确认开始运行或出现可撤回动作。若首关位置改变，请同步调整脚本中的 `openingMoves`。
- **endless** 使用 `?check`，调用公共结算接口模拟最后一关和无尽局胜利。实点进入无尽、继续、历史局号和下一局，验证无效局号 0 会被拒绝。分别用表单和 `endless=42` 参数进入第 42 局，核对刷新、重玩和跨关返回后的局号、关卡数据和星级。

## 帝国之冬的四组检查

15 读取 `catalog.mjs` 的 `session` 标记，使用 `?check` 分别打开 desktop、phone、small 和 landscape。桌面为 1280×900，触控视口依次为 390×844、320×568、568×320。

- 开工前移动镜头，确认王城时钟没走。检查设置和生产快捷键面板，开工后反复暂停，检查暂停菜单只包含适用于持续游玩的操作。
- 打开大陆和使节厅，刷新后核对王城时间和大陆视图。返城造墙并推进施工，桌面额外用 F1 和 Q 将村民加入训练队列。
- 需要检查双指点按对应的下令事件、动作改绑、编队和资源预热时，另跑下面的专项测试。真实手机、Mac 触控板手感和实际网络延迟需单独记录。

## 共同检查

所有分组监听脚本异常、控制台错误、WebGL 上下文丢失、加载失败和目录外请求。页面请求仅允许本目录文件、内嵌数据和本地对象 URL，外部网络请求和 WebSocket 会被拦截并记为失败。报告中的 `requests` 按游戏累计本地文件加载、目录外请求和 WebSocket 次数，重复加载也计入。

画面检查对浏览器合成截图的中央区域采样，过滤顶栏和底栏，报告中的 `colors` 是量化后的颜色数量。该检查只排查明显空白。无尽分组模拟结算，不代表找到了游戏的通关解法。解法、画面质量、真实设备表现、完整无障碍体验和玩家主观感受仍需分别验证。

## 专项复测

以下命令均在项目根目录执行。WebKit 用例需要安装 Playwright 对应浏览器。

```sh
node 01-load-bridge/structures-test.mjs --chromium
node 02-ink-road/verify.cjs --endless=32 --shots
node 05-arsenal-run/verify.mjs --loading
node 15-frost-camp/persistence-test.mjs
node 15-frost-camp/persistence-test.mjs --webkit
```

造桥检查大跨度施工和连续车流。画路检查第 9 关两岸的平滑过渡、正反画、逐点、改线和八段调速。火力突围检查角色贴图分批补全与试射场提前准备。王城用本地响应模拟网络延迟与失败，验证船坞、贸易和城防施工期间对应图集的下载优先级与解码。可在打包后用 `--single` 检查王城单文件的交互和续存。

## 游戏厅与离线交付

在项目根目录运行以下独立检查。

```sh
node studio/tests/launcher.mjs --screenshots
node studio/tests/launcher.mjs --layout-only
node studio/tests/launcher.mjs --root /path/to/extracted
node studio/package.mjs --check --smoke
node studio/package.mjs --only 05 --check --smoke
```

`launcher.mjs` 断网打开大厅，切换桌面与触屏视口，检查卡片文字、按钮命中、封面加载、键盘操作及基础无障碍。每张卡片只带 `?arcade=1`，大厅没有模式选择。五款编号游戏逐款跳到第二关，王城开工后从暂停菜单返回。重进各款时检查各自进度，并核对 01 有 56 关、全厅共 148 关。随机开玩应避开上一款游戏。`--layout-only` 只检查大厅布局、入口和无障碍。`--root` 可指定已解压且含有大厅 `index.html` 的目录。报告写入 `studio/.work/qa/launcher-*/`。

`package.mjs --check --smoke` 在临时目录断网打开本次生成的单文件页面和从 ZIP 解出的文件，核对资源和暂停。五款编号游戏检查第二关和无尽存档，王城开工后推进 8 秒再重进，检查时间保留且页面没有选关和重开控件。05 另查纹理解码、禁用 WebGL 时的兼容渲染和图鉴轮换。`--only` 只检查指定游戏的单文件版。保留 `--check` 可避免写入正式交付目录。

### 按真实时间检查造桥和试玩入口

```sh
node studio/tests/bridge-flow.mjs
node studio/tests/bridge-flow.mjs output/单文件版/01-峡谷造桥局.html
node studio/showcase.mjs
node studio/tests/showcase.mjs
```

`bridge-flow.mjs` 从正式入口打开第 23 关，不接管游戏时钟。浏览器实际拖动铺路、触摸立墩、搭拱，点两倍速并在多车同桥时暂停。沿途读取画布上的车辆数和重量，验证达标后继续加压、超载保留星级、记录页车距对照、刷新后选关记录。可传单文件的路径，也可传解压后造桥目录里的 `index.html`。

后两条命令需要 `output` 中六个已录好的 MP4 和打包后的单文件版。`showcase.mjs` 从视频定位实际画面，生成分段观看页和总览图。`tests/showcase.mjs` 检查音视频的浏览器播放入口、中文字幕、跳转、模拟触摸、键盘、页面布局及各片段指向的游戏入口。
