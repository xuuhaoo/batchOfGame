# 六号游戏厅

[在线开玩](https://xuuhaoo.github.io/batchOfGame/) · [按实机录像片段试玩](https://xuuhaoo.github.io/batchOfGame/output/实机与试玩.html) · [下载离线合集](https://xuuhaoo.github.io/batchOfGame/output/六款小游戏-离线合集.zip) · [玩法调研图鉴](https://xuuhaoo.github.io/batchOfGame/output/抖音小游戏广告图鉴.html)

从大厅选一款游戏，或点骰子随机开玩。五款游戏共 **148 个手工关**，全部开放，各自提供无尽挑战。**《帝国之冬》持续经营同一座王城**，从大厅进入即可建城，已有存档会直接续玩。

离线游玩请先完整解压合集，保留游戏目录和 `studio/art` 的相对位置，打开 [index.html](index.html)。也可以单独复制一款游戏的整个文件夹，打开其中的 `index.html`。游戏脚本、图像、模型和交互音效都随包提供，无需联网或注册。

## 选一个开局

| 在线入口 | 手工关 | 第一次操作 | 继续探索 |
| --- | ---: | --- | --- |
| [01 峡谷造桥局](https://xuuhaoo.github.io/batchOfGame/01-load-bridge/index.html?arcade=1) | 56 | 连起两组三角架下方的亮点，放行车队 | 八种工具混搭，比较连续箱梁、预应力梁和拱索结构 |
| [02 小车飞越记](https://xuuhaoo.github.io/batchOfGame/02-ink-road/index.html?arcade=1) | 20 | 从左岸路面画到右岸，松手发车 | 调节八段车速，避开锯片，控制冰面打滑和终点速度 |
| [03 柴柴别怕](https://xuuhaoo.github.io/batchOfGame/03-honey-rescue/index.html?arcade=1) | 20 | 一笔画出保护罩，让两端站稳 | 对付蜂群合力冲撞、多蜂巢、双犬与活动平台 |
| [05 火力突围](https://xuuhaoo.github.io/batchOfGame/05-arsenal-run/index.html?arcade=1) | 28 | 打开中间的机枪箱，沿中路救人，再走右侧三倍门 | 全队换装，应对侧翼伏击、重甲尸潮与巨尸 |
| [11 拆板救援队](https://xuuhaoo.github.io/batchOfGame/11-bolt-rescue/index.html?arcade=1) | 24 | 把螺丝移到空孔，让板转开救出小猫 | 解开叠层、回转、导轨、保险扣和孔位组合 |
| [15 帝国之冬](https://xuuhaoo.github.io/batchOfGame/15-frost-camp/index.html?arcade=1) | 持续建城 | 在城镇中心训练村民，派人伐木、采矿、捕鱼 | 修筑城防、研究科技、训练舰队，与大陆城邦贸易结盟 |

## 值得一试

### 峡谷造桥局

- 从[第 16 关](01-load-bridge/index.html?arcade=1&level=16)学架拱，到[第 23 关](01-load-bridge/index.html?arcade=1&level=23)修三跨拱桥。[第 41 关](01-load-bridge/index.html?arcade=1&level=41)起可放大到四倍，最后在[第 56 关](01-load-bridge/index.html?arcade=1&level=56)完成 24 格跨海桥。[观看跨海总工程实录](https://xuuhaoo.github.io/batchOfGame/output/峡谷造桥局-跨海总工程.mp4)
- 连续车流达标后点**验收**，也可以留下来继续加压。支撑断裂后，剩余构件重新分担荷载。只要桥面还能通行，车队会继续前进，车轮遇到无法通过的缺口或塌陷才停。打开**记录**回看断件、轴力、弯矩、剪力和轮载，试试拉开车距对峰值的影响。
- 在[自由造桥](01-load-bridge/index.html?arcade=1&build=1)选择七个工地之一，改路面坡高、升降岩床、留出深水区。在单轮对照中设置 1 至 5 辆车和每辆 4 至 40 吨载重。用相同车流比较加墩前后的受力。详见[施工与验收](01-load-bridge/README.md)。

### 小车飞越记

在[第 9 关「飞驰峡湾」](02-ink-road/index.html?arcade=1&level=9)，试着从高岸边沿往下画。墨线会在两端贴合平台，逐渐起坡、收平。正画、反画、逐点和拖动改线共用同一条接坡曲线，预览、墨水消耗和轮胎碰撞都按这条曲线计算。

发车前点下方第 1 至 8 段，在普通、加速和减速之间切换。第一关可试试前两段加速、第五和第六段制动。过快会冲出终点，刹得太狠会停在路上。点**改线**可保留路段设置。[画路与调速说明](02-ink-road/README.md)

### 帝国之冬

- 标准难度开工后有 **10 分钟**准备，先修墙、捕鱼或训练村民。保护期内按 **D** 可免费延长 5 分钟，或选**提前接敌**，让敌军 3 秒后出兵。保护覆盖南岸和航道，越过冬河进入北岸仍会遇到守军。
- 沿冬河发展四个时代，选择地标路线。34 种建筑各有分工，磨坊能让附近农田增产，熏鱼房和冰窖让渔获带来额外食物与黄金。村民伐木、采矿、捕鱼、施工和背货各有动作，行走步幅随负重变化。
- 闲置村民默认会接手抢修、施工和采集。点左上角队列或按 **Shift + U** 查看全城训练和研究进度，定位建筑或撤回订单。提示「缺人口」时，补建民居或腾出人口。
- 选城墙后横拖、竖拖或斜拖，沿途已有的己方墙、门和塔楼会自动接入，只为新增墙段付费。完工后可加固或改门。烽火台能延长 8 秒预警并扩大附近塔楼的射程。按 **G** 敲响警钟或复工。
- 用长矛兵掩护弓弩手和火枪手，派骑兵绕袭，用火炮破城、运兵船登陆。附近城镇受袭时，处于「警戒」或「进攻」的待命部队会驰援，战后回到原位。
- 双指点按具体敌人或敌方建筑，部队会持续追击该目标。按住 **Shift** 追加命令，前一个目标被摧毁后再执行下一条。骑兵、战船和火炮先转向瞄准，再出手。
- 按 **M** 查看大陆。16 个城邦各有物产和需求。运送物资能帮助邻邦发展，遭袭的商路可以派兵巡防。签约后还要等首批盟约物资到城，才能满足晋入帝国时代的贸易条件。
- Mac 触控板单指点选、按住拖动框选、双指点按下令、双指滑动平移、捏合缩放。手机先点选，再点目标下令。按逗号键或打开设置可查看和修改快捷键。这里列出的是默认键位。

按 **D** 也能切换难度。下表按游戏内时钟计算，预警发生在保护期结束前。首批人数为计划出兵数。

| 难度 | 开局保护 | 基础预警 | 首批敌军 |
| --- | ---: | ---: | ---: |
| 休闲 | 15 分钟 | 48 秒 | 2 人 |
| 标准 | 10 分钟 | 36 秒 | 3 人 |
| 困难 | 6 分钟 | 24 秒 | 4 人 |
| 统帅 | 4 分钟 | 16 秒 | 5 人 |

准备页会显示加载进度。王城共有 15 张游戏图集，默认新局先准备 7 张，读档时按保存的视野选择。当前画面所需的图集解码完成后即可进入。建造船坞、训练部队、商队在途时，游戏会提前准备相应图像和模型。

[城建与指挥手册](15-frost-camp/README.md) · [冬河王城实录](https://xuuhaoo.github.io/batchOfGame/output/帝国之冬-冬河王城.mp4) · [单文件版](https://xuuhaoo.github.io/batchOfGame/output/单文件版/15-帝国之冬.html)

### 火力突围

首关救到第一名队友，再走三倍门，队伍就从 2 人变成 6 人。接着向左拿激光炮，再向右拿火焰喷射器。开箱后全队换装，后加入的队员也会跟上。注意侧翼井盖的伏击预告，优先应对冲到近处的重甲敌人。详见[武器搭配和数字门](05-arsenal-run/README.md)。

三维模式会在准备页加载三份模型脚本，就绪后显示战场。角色按真人比例持枪待命，开始操作后才会跑动、开火。五张贴图按 1、2、2 分批下载，第一批没到也能开战。贴图就绪后利用空闲时间预载试射界面。

暂停后选**武器试射**可切换模型、拖动旋转、双击放大和慢放观察后坐。**角色图鉴**可定格和切换近景。兼容模式跳过精细模型与贴图，部分近景功能不可用。

### 柴柴别怕与拆板救援队

蜜蜂会找缝、招同伴、退后蓄力和持续顶推。失守后点**调一调**，橙线显示被推走的保护罩，红线标出入侵路线。[第 13 关](03-honey-rescue/index.html?arcade=1&level=13)可以比较单层与往返画三层的效果。拆板时先看哪一颗螺丝会成为转轴，为下一步留出空孔。[拆板操作说明](11-bolt-rescue/README.md)

## 存档和暂停

《帝国之冬》在浏览器中自动保存王城、军队、生产队列、盟约与在途商队。默认 **P** 暂停，**F9** 快速存档，**F10** 读取快存。页面关闭期间敌军不会推进。旧版营地存档与当前王城分开保存，首次进入新版会建立新王城。

另外五款游戏分别保存关卡成绩和无尽记录。输入相同局号可重玩同一组条件，例如[第 42 局火力突围](05-arsenal-run/index.html?arcade=1&endless=42)。暂停页可换局，选关页可挑局号。重新打开游戏时从记录关卡的开头开始。

建议使用近期版本的浏览器，允许 JavaScript、本地存储和硬件加速。进度保存在本机，没有云同步。请尽量使用同一浏览器和同一入口。线上、单文件版和文件夹版的记录可能不同，禁用存储、清除数据、换设备或移动文件都可能影响进度。

## 设计与边界

游戏借鉴常见的建造承重、画线防守、兵团增减和即时战略玩法。关卡、角色、武器外观、插画和交互音效为本项目创作。武器参考真实类别的造型与运动关系，型号均为虚构。桥梁和武器模拟仅用于游戏。项目支持 GitHub Pages 在线游玩和离线运行，未接入抖音小游戏平台或提交审核。

- [玩法参考、动机研究与体验设计](studio/设计与验收.md)
- [《帝国时代》系列玩法、建筑与参数对照](studio/帝国时代建筑与玩法调研.md)
- [各款观察场景与真人试玩提纲](studio/试玩观察.md)
- [车桥接触、结构求解与失效模型](01-load-bridge/力学模型.md)
- [武器建模与动态部件](studio/武器美术.md)

每个游戏文件夹都有 README 和独立入口。编号沿用调研图鉴，05 与 06 的玩法共用 05 这一个目录。各目录内的第三方库许可随游戏保留。浏览器自动回放可验证操作和规则，实际手感、难度偏好和手机表现仍需结合真人试玩判断。

## 在开发工作区更新

`main` 分支包含源码、开发工具和调研材料。`gh-pages` 分支发布游戏、实机录像、按章节跳转的试玩页和下载文件。离线合集包含运行文件、美术资源、许可与说明，录像可在线查看。

修改游戏时编辑其 `levels.js`、`game.js` 和专用场景文件。共用界面、模型、音效和入口通过 `studio/catalog.mjs` 与 `studio/sync.mjs` 维护。同步前先确认改动位于源文件，以免被覆盖。

```sh
cd studio
npm ci
node sync.mjs
npm test -- --screenshots --seconds 235
node tests/launcher.mjs --screenshots
node tests/armory.mjs --screenshots
node tests/squad.mjs
node tests/defense.mjs
node tests/bridge-flow.mjs
node package.mjs --smoke
npm test -- --single --seconds 235
```

从仓库根目录运行专项检查。浏览器测试需要安装对应的浏览器和 `studio` 开发依赖。

```sh
node 01-load-bridge/test.cjs
node 01-load-bridge/structures-test.mjs --chromium
node 01-load-bridge/dynamics-test.cjs --samples 0 --spacing --convoys 64 --trucks 10000
node 02-ink-road/verify.cjs --shots --jitter
node 05-arsenal-run/verify.mjs --loading
node 05-arsenal-run/verify.mjs --samples=4096 --screenshots
node 15-frost-camp/test.mjs
node 15-frost-camp/persistence-test.mjs
node 15-frost-camp/persistence-test.mjs --webkit
```

更新贴图使用 `node studio/sync.mjs 05 --textures`。重制实机页使用 `node studio/showcase.mjs`，需要本地六段录像、单文件版和 cwebp。分别运行 `node studio/tests/showcase.mjs` 和 `node studio/package.mjs --smoke` 检查试玩页与离线包。打包产物位于 `output`。
