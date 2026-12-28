# Blade Forge 领域记录

Blade Forge 是 Blade Core 的开发者实验室。主站负责作者信息、实验发现与导航。各单元可直接访问和刷新，独立管理输入、参数、结果和错误。智能问数通过同源接口提交问题和查询条件，桌上小熊默认启用已配置的 Agent，用户发送时才提交对话。工作流配置支持显式保存和恢复数据库中的工作区。其余文件、模型和画布仅在浏览器内处理。本站不保存对话历史。

## 首页与导航

- 首页 `/` 先展示内置资料，再从同源接口 `/api/v1/site` 更新定位、作者简介和邮箱。请求超时、失败或资料无效时保留内置内容。实验页不依赖该接口。
- `/#experiments` 按站点配置的顺序展示可用单元，支持按「视觉实验」和「实用工具」筛选。各类单元分别按展示顺序循环跳转。
- `/#about` 提供作者介绍和邮件联系入口。各页共用导航和备案页脚。图标按钮提供可访问名称、悬停提示和键盘焦点。
- 默认使用暗色主题。浏览器记住主题偏好，也可缓存五十音的公共读音和补充讲解。禁用存储时只在当前页面复用。切换主题保留输入和操作状态，不改变画布与导出配色。

单元路径由[站点配置](./front/src/config/site.ts)中的 `units` 定义。[入口](./front/src/main.tsx)按路径加载页面，[Vite](./front/vite.config.ts)为各路径生成独立页面。首页卡片和单元页共用英文标签，标签前不加编号。增改单元时同步核对封面 `/studios/`、[图标](./front/src/components/UnitMark.tsx)、[强调色](./front/src/styles/base.css)和[同类导航](./front/src/components/ToolShell.tsx)。

## 铸剑台

首页按需加载 Three.js 查看器。轻点台面或剑身可触发联动，拖动只旋转视角，场景下方提供等效按钮。暂停或启用减少动态效果后只保留短暂发光。WebGL 2 不可用或内置模型加载失败时展示静态图。

放大视图可临时打开资源内嵌、未压缩的本地 GLB。联动仅用于内置模型。更换模型或离开首页时释放相应资源。

## 视觉实验

都市暮轨支持拖动、方向键调整及播放控制，开启减少动态效果时默认暂停。可调整配色、随机生成、重置、查看大图和导出 2000 × 1200 PNG。画布不可见时暂停连续绘制。

[都市暮轨](./front/src/lib/studios/skyline/index.ts) 位于 `/tools/skyline`，默认场景每 40 秒循环一次。可调整行车速度、水波强度和流萤数量。聚焦画布后按空格键播放或暂停。大图铺满窗口，拖动可平移取景，移动指针或轻点画面可唤回工具栏，按 Esc 退出。导出保留完整横幅构图。

[魔女之旅 · 伊蕾娜](./front/src/components/ElainaStudio.tsx) 位于 `/tools/elaina`。打开后可直接切换六组旅途场景、播放或暂停、查看大图和导出图片。点击「调整画面」可组合造型和风景、水平翻转人物、调整色温、背景虚化及花瓣、流萤、落雪的数量。点击「返回场景」保留当前画面。选择「人物」或「风景」后拖动取景，双指或聚焦后用滚轮缩放。键盘方向键移动，按住 Shift 加大步幅，加减键缩放。恢复取景只作用于当前图层和画幅，大图按 Esc 退出。

打开、刷新或重置实验时默认播放[云上飞行](./front/src/lib/studios/elaina/flight.ts)。保留原画的侧脸、虹膜、睫线和张嘴的笑容。可调整人物光彩并选择自然眨眼或单眼轻眨。[云海动效](./front/src/lib/studios/elaina/flight-sky.ts)控制远近云层、逆光和两只白鸟，调到零可恢复画中原有的天空。半身、面部和全幅取景共用当前光色。[52 个选区](./front/src/lib/studios/elaina/flight-parts.ts)导出当前设置下的睁眼原尺寸插画。

云上飞行的横幅进入大图后按窗口比例[重新取景](./front/src/lib/studios/elaina/flight-view.ts)。半身和面部以眼睛为定位点。全幅可从 `/tools/elaina#full` 直接打开。[全幅绘制](./front/src/lib/studios/elaina/flight-panorama.ts)在 1672 × 941 的扩绘画稿上合成原画五官，单独驱动发束、帽檐和白鸟。全幅的「飞行摆幅」控制[双腿、脚踝、扫帚和行李](./front/src/lib/studios/elaina/flight-ride.ts)，调到零可固定这些部位。「云海动效」独立控制[远云、脚下的云海和近处的薄雾](./front/src/lib/studios/elaina/panorama-clouds.ts)以及白鸟和逆光。横屏保留完整的宽幅构图，窄屏优先保留脸、帽顶和靴底。旋转屏幕时保留播放进度。导出图片仍按所选画幅绘制当前帧，头像、壁纸和明信片在大图中保留完整边界。

「发丝摆幅」和「帽檐摆幅」可独立调节或归零。[魔女帽](./front/src/lib/studios/elaina/flight-hat.ts)在手指和头顶处固定，宽檐、帽带和帽尖随风弯曲。[鬓发、散发和发辫](./front/src/lib/studios/elaina/flight-hair.ts)与[刘海和后发](./front/src/lib/studios/elaina/flight-motion.ts)响应同一阵风，各自的[摆动节奏](./front/src/lib/studios/elaina/flight-wind.ts)随发束长度和重量变化。预览和录制共用八秒循环。

「海风启程」使用「灰之魔女」静态立绘配晴日海港，与其他四组静态预设一样支持分别调整人物和风景。只有在「动画主角」中选择「持杖微动」才会启用持杖全身立绘。人物在正常速度下每八秒循环一次，默认「淡然」，自然眨眼，另可选择「浅笑」或「单眼轻眨」。三种表情均保留原画张嘴的笑容。[动作参数](./front/src/lib/studios/elaina/voyage-motion.ts)只驱动发束、月坠、眼神和领结。头部、躯干、双臂和魔杖保持固定。可切换半身、面部和全身，调整发丝摆幅、呼吸幅度和播放速度。瞳色、背景和透明设置都保留人物微动。

「录制 8 秒」使用开始录制时的参数，预览暂停时也能录制。浏览器支持 WebCodecs 和 VP8 编码时[逐帧导出](./front/src/lib/studios/elaina/voyage-video.ts) 30 帧每秒的 WebM 视频，否则使用浏览器的实时录制格式。录制过程中可再次点击按钮取消，切到其他页签自动取消。需要保留透明背景时使用 PNG 导出。

通过「动画主角」可切换伊蕾娜、纯风景或[晴汐](./front/src/lib/studios/traveler/index.ts)。「角色立绘」固定人物，「人物微动」切回「云上飞行」。

五套立绘的[背景动效](./front/src/lib/studios/elaina/landscape.ts)绘制在人物后方。「海风启程」有海鸥和波光，「落日来信」有夕阳与上升的花瓣，「樱花祭」有落樱与水面反光，「林间灯语」有流萤和暖窗，「初雪之夜」有飘雪与街灯倒影。透明贴纸和自选照片配静态立绘时保持静止。

播放速度可调至 25% 到 200%。点击播放按钮或聚焦画布后按空格键可暂停和继续。「导出图片」将当前帧保存为 PNG。启用系统减少动态效果时默认暂停。画布滚出视口、切到其他页签或打开分层面板时暂停绘制。

「角色造型」支持[瞳色调节](./front/src/lib/studios/elaina/iris.ts)，默认紫罗兰，可选蓝紫或藤紫。仅在四套立绘可见的虹膜区域内调色，冬日可可保持闭眼。切换预设沿用当前瞳色，重置实验恢复默认。首页封面和缩略图使用默认瞳色，画布、面部特写和导出使用所选瞳色。

在「角色造型」中打开[分层与微动](./front/src/components/PortraitParts.tsx)。五套内置立绘提供[静态分层](./front/src/lib/studios/elaina/layers.ts)，每套 23 至 32 层，共 147 层。按头发、表情和服饰分组，[发束和五官轮廓](./front/src/lib/studios/elaina/details.ts)逐套定义，左右以画面方向为准。只划分可见像素，闭眼处保留睫线，不补绘遮挡处。

「持杖微动」的[分层轮廓](./front/src/lib/studios/elaina/voyage-parts.ts)独立于五套静态立绘，按头发 22 层、表情 15 层、服饰 13 层划分。[眼部动画](./front/src/lib/studios/elaina/voyage-face.ts)使用紫色虹膜贴图 `/studios/elaina/voyage-iris.webp`，睫线、眼睑投影和反光随视线与眨眼变化。分层预览和导出采用当前瞳色与无风睁眼的「淡然」姿态，完整保留原画嘴部，省略微动时用于填补遮挡的延展像素。

点选画面或层名可放大单层，再点一次恢复全图。眼睛按钮可组合显示。面部特写、局部放大和半透明原图参照只影响预览。可导出当前可见区域的透明 PNG 或所有图层的 ZIP，云上飞行为 1192 × 1686，持杖微动为 864 × 1152，五套静态立绘为 1536 × 1024。

「导入微动」仅处理用户本地选择的透明 PNG 或 WebP，文件上限 25 MB，预览长边最多 1440 像素。依次标记双眼中心，也可用方向键移动标记、Shift 加速、回车确认。[预览](./front/src/lib/studios/portrait-motion.ts)按眼位估算头颈、躯干和发束。可调整呼吸、发梢摆幅与延迟、眼睑宽高。选择单眼轻眨时，第一次仅眨指定侧，第二次双眼同时眨动。空格播放或暂停，启用系统减少动态效果时默认暂停。支持录制的浏览器可导出 6 秒视频。切换页签会暂停并取消录制，关闭面板即清除导入图和标记。

[插画合成](./front/src/lib/studios/elaina/paint.ts) 按需加载RustFS 的原画图层 `/studios/elaina/`。点击「照片」或拖入一张 25 MB 以内的 JPEG、PNG、WebP 图片可设为风景。[照片处理](./front/src/lib/studios/elaina/photo.ts) 在浏览器中提取环境色，长边超过 2560 像素时等比缩小。每次只保留一张照片，替换失败时保留原图。移除、重置或离开页面即清除。内置风景和照片均可调节晨雾、夕照或月光的强度。

预览和导出的 PNG 共用画布。横幅为 2000 × 1200，头像为 1440 × 1440，可裁成圆形并保留透明四角。手机壁纸为 1080 × 1920，锁屏时间只在预览时显示。[明信片](./front/src/lib/studios/elaina/postcard.ts) 为 2000 × 1400。切换画幅时保留各自的取景，应用预设会重设取景并保留地点、寄语和署名。

勾选「透明背景」只保留人物，可调整[贴纸白边](./front/src/lib/studios/elaina/sticker.ts)，明信片会切回横幅。「完整贴纸」在透明横幅中居中显示整张立绘，四周为描边留白。选择风景或明信片可恢复背景。编辑内容仅在本页会话内有效。

### 桌上小熊

[桌上小熊](./front/src/components/BearStudio.tsx) 位于 `/tools/bear`。轻点麦麦的耳朵、脑袋、鼻子、手臂、肚子和脚掌，分别会跳舞、害羞、点头、挥手、拥抱和跳跃。点蝴蝶结时麦麦会歪头挠脸。左右揉脑袋时麦麦会闭眼跟着蹭。点击或拖动左侧的[爱心抱枕](./front/src/lib/studios/bear/cushion.ts)给麦麦，它会抱紧后放回原处。点击或拖动右侧饼干，它会接住分两口吃完。聚焦画布后用回车或空格互动，方向键切换动作。开启减少动态效果时默认暂停，可切换定格姿势，按播放继续动作序列。大图可按 Esc 退出。

麦麦在对话中会疑惑歪头、抱臂跺脚、惊讶捧脸、委屈擦泪或捧腹大笑。说「我很生气」时麦麦会点头听，想看表演时可以说「假装生气」。

- [场景](./front/src/lib/studios/bear/scene.ts) 默认使用晴日书桌 `/studios/bear/desk.webp`。选择雨夜 `/studios/bear/rain.webp`时才加载夜景，同步切换[毛绒光照](./front/src/lib/studios/bear/plush.ts)，不改变站点主题。背景加载失败可重试。画布不可见时暂停绘制。
- [姿势与节奏](./front/src/lib/studios/bear/motion.ts)控制重心、呼吸和视线。[关节位置](./front/src/lib/studios/bear/rig.ts)由肩膀、爪子和道具的接触点共同确定，绘制与点击使用同一套位置。麦麦自己拿抱枕时先侧身伸爪，拖给它时从松手处接过。跳跃中切换动作，表情和上肢先响应，身体继续落地。
- [音乐和音效](./front/src/lib/studios/bear/sound.ts)默认开启，随页面加载同源素材。浏览器限制自动播放时，首次点击、触摸或按键后开始播放。点音符可开关循环配乐《窗边小调》 `/studios/bear/windowsill.mp3`，音量仅在本次会话有效。点喇叭可开关麦麦的语气音 `/studios/bear/maimai.mp3`和雨声，雨夜再加载窗边细雨 `/studios/bear/showers.mp3`。14 个动作各有一声轻哼、惊叹或笑声，疑惑、生气和委屈各有两种变化。每次动作只发声一次，切换动作时上一声淡出。语气音播放时配乐稍微降低，素材加载失败可点喇叭重试。暂停动作时仍可听音乐，切换标签页或画布滚出可视区域时两路都挂起。全部关闭或离开单元会释放音频资源。
- [聊天](./front/src/components/BearChat.tsx)默认开启 Agent。晴日、雨夜和本地模式提供不同的话题，每次显示三句，点「换一换」浏览下一组。点话题只填入草稿，按 Enter 或发送按钮才提交，Shift + Enter 换行。第一条消息发出后收起话题。麦麦随回复表演[最多三个动作](./front/src/lib/studios/bear/motion.ts)，聊天区保留正文并标出当前步骤。可重播整组或单个动作。触摸、切换场景、换话题、音效和重播均不请求模型。
- 进入页面时只通过 `GET /api/v1/bear/status` 检查[模型配置](#agent-配置)。未配置、检查失败或手动关闭 Agent 时，使用[浏览器内规则](./front/src/lib/studios/bear/chat.ts)回应。Agent 模式下发送才通过 `POST /api/v1/bear/chat` 提交本条消息（最多 300 字符）和最近 4 轮 Agent 对话。重新开启 Agent 会新建会话，不提交本地聊天。请勿输入敏感信息。
- 麦麦的[人格提示词](./backend/app/bear.py)由后端加入每次请求的首条系统消息，沿用后端的 `AGENT_*` 配置。麦麦会用窗边毛绒小熊的口吻接续对话，区分倾诉、求助和动作请求。浏览器只提交当前消息和对话上下文，不能指定模型或改写系统提示词。
- [后端](./backend/app/bear.py)校验回复正文、首个动作 `action` 和可选后续动作 `then`，仅执行预定义动画。停止等待可恢复草稿并忽略迟到的回复，已发送的内容无法撤回。模型不可用、超时或返回无效时切回本地回应。页面内存最多保留 12 轮。新会话、关闭 Agent 或刷新会清空上下文，重新进入或刷新后按配置默认开启 Agent。

## 通用简报

在 `/tools/brief` 中，数据集提供记录，模板定义筛选和排版，稿件保存生成时的结果。三者只在本页会话中有效。

- 数据集可来自内置示例、预设 SQL、JSON 对象数组、CSV 或制表符分隔的表格。每份限 1 至 10,000 条，字段名非空，各行字段一致。每列须统一为非空文本或有限数字。字段可设别名、指定为维度或指标，也可忽略。
- 新导入时，优先选用不超过 40 组的首个维度，都超限时先显示总体。数据预览可按可见字段搜索、点击列名升序、降序或恢复原顺序，均不改变模板的筛选和排序。
- 维度用于筛选和分组。同一维度可多选，不同维度的条件须同时满足。组件可绑定独立数据集，开启同步后按维度编码匹配模板筛选。筛选后最多支持 40 组。
- 合计、平均值、最大值、最小值和计数基于筛选后的原始记录。没有指标时按记录计数。总体平均值按记录计算，数值最多显示四位小数。
- 模板支持标题、正文、摘要、图片、图表和表格。相邻半栏可并排，窄屏折为单列。图片限 PNG、JPEG 和 WebP，单张不超过 5 MB。正文和标题用 `{{范围}}`、`{{结果}}`、`{{最高组}}` 等变量，替换一次，最高值并列时取首组。
- [模板库](./front/src/lib/brief-templates.ts)提供经营概览、分组对比、精简快报和书店经营联报。前三种保留当前报头文字、数据集和筛选。可更换报头插画和配色。聚焦画布组件后用 Alt + ↑ / ↓ 调整位置。
- [指标分析](./front/src/components/BriefAnalysis.tsx)按数据集生成[内置方案](./front/src/lib/brief-metrics.ts)。书店示例默认按月份汇总销售额、订单量和访客数，也可选「区域 × 渠道」交叉分组。每个方案可含一个分组维度、一个细分维度、一个主指标和最多两个对比指标。各指标可独立选择统计方式，共用筛选和分组，点击指标卡即可切换主指标。记录计数单独使用。
- 「保存指标方案」按数据集保存维度、指标、统计方式和排序，仅在本页会话有效。筛选方案单独管理。「应用到简报」将当前数据集、维度指标和筛选用于模板。模板与独立绑定的组件都能选择方案。图表、排序和正文变量使用主指标，已选的对比指标同时进入多指标摘要和明细表。选择「自动匹配指标」时，摘要沿用主指标的统计方式自动补充最多两个指标，明细表仅显示主指标。
- 图表可选折线、柱状或横向条形。只有主指标为合计或计数且总体大于零、各组非负时，表格可显示占比，`{{最高占比}}` 才有数值。`{{分组分析}}` 根据当前统计结果生成文字，`{{指标汇总}}` 在正文或标题中列出主指标和对比指标的统计结果。
- [批量生成](./front/src/components/BriefBatch.tsx)在当前筛选范围内按维度拆分，所选每项生成一份稿件，单次最多 40 份。任一组校验失败时本批次不生成稿件。稿件可复制、修改或删除。修改模板或数据集不会改变已有稿件。
- Word 按组件顺序单栏输出，文字、摘要与表格可编辑，图片和图表内嵌为 PNG。打印保留分栏，使用 A4 版式，可通过浏览器保存为 PDF。「合并预览」按当前顺序导出本次会话中的全部稿件，每份另起一页。

### 简报示例库

[后端](./backend/app/brief_demo.py)启动时在内存 SQLite 中执行[虚构书店迁移](./backend/app/migrations/brief/V001__bookstore.sql)，每次查询从快照建立独立的只读副本。浏览器只发送 `GET /api/v1/brief/sql/{report}`，不提交 SQL、连接串、导入数据或稿件。应用后的快照在本地筛选和导出。重新查询失败时不能应用旧结果，取消编辑仍保留已应用的快照。

| 查询 | 分组 | 一季度核对值 |
| --- | --- | --- |
| [订单汇总 orders](./backend/app/sql/orders.sql) | 月份、渠道、区域，共 8 行 | 9 笔已付订单，101 册，5,038.50 元。线上、华东合计 2,540 元 |
| [品类销售 categories](./backend/app/sql/categories.sql) | 品类、月份、渠道、区域，共 11 行 | 科技 2,210 元，文学 1,528.50 元，少儿 1,300 元 |

两条查询均排除取消订单。「记录数」统计查询返回的行数，已付订单笔数取「订单量」的合计。后端离线时仍可使用内置示例和本地导入。

在「模板库」选择「书店经营联报」并点击「查询并应用」，会同时读取以上两条查询。字段校验、销售额合计核对与试排全部通过后才新增两份数据集并应用模板。订单汇总用于主报表，品类销售排行按月份、渠道和区域同步筛选。

## 智能问数

[智能问数](./front/src/views/AskDataView.tsx) 的入口为 `/tools/ask-data`。默认使用四个内置业务主题。开启[数据库目录](./backend/app/ask_data/registry.py)后，问数、速览、下钻、分析和源表核对均使用 MySQL 登记的字段映射和指标。连接或权限异常时显示错误，不切换到其他数据库。

| 数据源 | 代号 | MySQL 表 | 可问的问题 |
| --- | --- | --- | --- |
| 山野户外 | `outdoor` | `bf_ask_sales_demo_v1` | 华东各渠道销售额占比如何？ |
| 街角咖啡 | `coffee` | `bf_ask_coffee_demo_v1` | 7 月至 8 月湖畔店果茶卖了多少杯？ |
| 光影影院 | `cinema` | `bf_ask_cinema_demo_v1` | 今年上海每月的票房同比如何？ |
| 知行书店 | `books` | `bf_ask_books_demo_v1` | 9 月少儿图书各渠道售出多少册？ |
| 麦穗烘焙 | `bakery` | `bf_ask_bakery_demo_v1` | 今年各门店的平均售价同比如何？ |
| 城市骑行 | `rides` | `bf_ask_public_rides_v1` | 今年各站点平均车费同比如何？ |

1. 在 `backend/.env` 填写已有库的 `MYSQL_HOST`、`MYSQL_PORT`、`MYSQL_DATABASE`、`MYSQL_USER`、`MYSQL_PASSWORD`。后端启动时执行[数据库迁移](#数据库迁移)。日常问数只需 SELECT，填充模拟数据另需 INSERT。
2. 需要模拟数据时，在 `backend/` 运行 `uv run --frozen --env-file .env python -m app.ask_data.seed`。[填数命令](./backend/app/ask_data/seed.py) 先检查迁移，再向四张内置主题空表各写入 43,800 行，合计 175,200 行。已有记录的表跳过写入，行数不符时返回非零。容器环境在项目根目录执行 `docker compose -f docker/docker-compose.yml exec -T api python -m app.ask_data.seed`。
3. 在 `backend/` 运行 `uv run --frozen --env-file .env uvicorn app.main:app --reload`，前端按下文启动。先使用本地规则问「今年各月销售额同比如何」，再追问「只看华东，按品类排名」。2026 年合计 407,255 笔、205,286,078.87 元，同比增加 14.60%。华东合计 65,526,321.96 元。

### 自动选源与多指标分析

智能问数共用一个输入框和结果区。[统一入口](./backend/app/ask_data/unified.py)先根据业务名、字段、别名、维度值和上轮范围匹配已登记数据源或当前可用的关系表。明确提到新业务时不沿用上一业务的筛选。仅提到通用指标时沿用当前参考范围，首次默认山野户外。不同独立业务、重名字段无法消歧或关联路径不可靠时请求澄清。展开结果上方的数据源名称可查看匹配依据和所用表。

- 可先问「今年各城市销售额、订单量、客单价同比如何」，再问「加上毛利率，只看杭州，按品类拆分」，最后问「今年街角咖啡各门店的营业额和订单量同比」。同一会话可在不同业务之间切换。指定新指标会替换上轮指标，「加上」会保留已有指标。查询时间、分组或筛选条件的追问继续沿用原指标。
- [多指标计算](./backend/app/ask_data/multi.py)按当前业务字典和授权列选择指标，保留提问顺序并去重，没有固定的单次指标数量上限。可问「今年各城市全部指标同比，生成图文报告」，也可在「组合提问」中全选。主题数据共用聚合结果，支持成本、成本率、单位均价、每单数量和单均毛利，同名或同代号的登记口径优先。
- 多表查询在同一只读事务内按各指标的粒度聚合，按分组键和日期对齐，缺失值留空。零售示例按订单编号去重，客单价用明细销售额除以去重订单量，毛利率用合计毛利额除以合计销售额，跨品类去重数不能直接相加。要求「全部指标」时只汇总相容的指标，跳过项在报告中标注。明确点名的指标无法安全对齐时先请用户澄清。
- [对比表](./front/src/components/AskMetricMatrix.tsx)支持切换排序、查看计算口径和对比期、导出 CSV 对比表及 Markdown 报告。同比或环比时比较增长方向，销售额和订单量同查时可拆解量价贡献。「深度分析」会查找变动较大的分组，展示主指标下钻、核对过程和查询依据。

### 识别库表与关联

[库表与关联](./front/src/components/AskRelations.tsx)用于浏览当前 MySQL 库的表结构、选择字段或限定范围。自然语言提问无需打开此面板。不同结构的表可直接加入关联分析，无需配置下文的八字段映射。已登记主题保留原指标口径。

1. 开启 `ASK_REGISTRY=1` 并完成主题目录初始化。后端启动时应用 [V004 迁移](./backend/app/migrations/mysql/V004__ask_relations.sql)。在 `backend/` 执行 `uv run --frozen --env-file .env python -m app.ask_data.relations_demo` [填充模拟数据](./backend/app/ask_data/relations_demo.py)。五张表中任意一张已有记录时跳过整套写入。数据包含 8 家门店、600 名客户、12 件商品、12,495 笔订单及 31,114 条明细。
2. 公开视图默认只开放这五张表。可用 `ASK_RELATION_TABLES` 逐个添加允许所有访客查询的脱敏表或视图，英文逗号分隔。字段可能用作筛选和分组并显示具体值。已有的 `ASK_SOURCE_TABLES` 仅用于原主题登记。
3. 「连接库表」使用 `ASK_ADMIN_TOKEN`，持有者可在管理视图查询当前库中运行账号能读取的业务表。元数据表及命中常见敏感名称的字段不参与分析。名称过滤不能代替数据库权限，运行账号应只读获准的数据。通过表范围下拉框聚焦一张表和与之连通的表。关闭面板后可继续在输入框提问。退出管理、离开页面或刷新时清空管理密钥和管理结果。
4. 后端仅在已配置模型、选择模型规划且整个关联范围获准时调用模型。公开视图仅允许五张模拟表，管理视图默认本地规划，另需在服务端用 `ASK_RELATION_MODEL_TABLES` 明确列出允许发给模型的表名。模型接收问题、上轮查询条件和结构字典，模拟表附带筛选样例。关联规划不发送明细和 SQL 执行结果。修改环境变量后重启后端。
5. 在「自选字段」里选择主指标及聚合方式、附加指标、最多三个分组和八个等值条件，输入筛选值后点击「添加筛选」。也可点库表字典中的字段或样例值。支持求和、均值、极值、行数及去重数。金额按字段原单位汇总，列注释可按 `检测费(元)|费用` 定义名称、单位和别名。中文自然语言示例为「今年各城市销售额同比变化」和「城市=杭州，按品类统计销售额」。

[结构扫描](./backend/app/ask_data/schema_graph.py)通过 `GET /api/v1/ask/relations/schema` 读取当前库中的表、列、主键、唯一索引和外键。仅使用目标列有唯一性保障的外键，复合键按顺序连接。对无外键的编码或编号列，检查列名、类型、目标唯一键及所有非空值的匹配情况，歧义或缺失匹配时跳过。全量匹配只能说明当前键值一致，需对照表关系确认业务含义。当前支持最多 100 张表、16 条推断候选和 6 跳关联路径。

页面统一使用 `POST /api/v1/ask` 和 `POST /api/v1/ask/analyze`。保留旧的 `POST /api/v1/ask/relations/query` 单指标接口。[规划](./backend/app/ask_data/relational_agent.py)和[只读执行](./backend/app/ask_data/relational_query.py)分离，拒绝原始 SQL 和未识别字段。聚合以指标所在表为准。按明细条件选整单时用主键半连接，防止重复加总。按明细品类直接分摊整单金额时会提示改用明细销售额。每次分组最多 300 组。主指标探索最多执行 32 条业务查询。附加指标按相同源表、关联方向、时间和筛选条件合并，每批最多投影 32 项，继续分批直到所有指标处理完成。运行超时会提示缩小范围，避免将局部数据当作完整结果。

可独立核对以下结果。

| 示例问题 | 预期结果 |
| --- | --- |
| 2026 年杭州的金卡会员购买数码品类的销售额是多少？ | 五表匹配，695,796.13 元 |
| 今年买过数码的订单总额 | 含数码明细的整单金额 6,599,473.72 元 |
| 今年按城市分析销售额同比变化 | 总计 9,385,935.90 元，杭州 4,035,868.51 元 |

离线测试见 [test_ask_unified.py](./backend/tests/test_ask_unified.py) 和 [test_ask_relations.py](./backend/tests/test_ask_relations.py)。在登记城市骑行且填充多表模拟数据的环境中，按下文 `E2E_ASK_REGISTRY=1` 的命令验证桌面与移动端。

### 登记数据源和指标

1. 在 `backend/` 运行 `uv run --frozen --env-file .env python -m app.ask_data.bootstrap`。[初始化脚本](./backend/app/ask_data/bootstrap.py)先检查迁移，再填充前五个主题并登记缺失的配置。已有配置保留。只需内置四个主题时可沿用上面的 seed 命令。容器内相应地执行 `python -m app.ask_data.bootstrap`。
2. 在本机 `backend/.env` 或部署用的 `docker/.env` 设置 `ASK_REGISTRY=1`，通过 `ASK_ADMIN_TOKEN` 配置独立随机密钥，至少 24 个 ASCII 字符。重启后端或重建 API 容器。日常查询只读，管理功能另需在 `bf_ask_sources_v1` 上 SELECT、INSERT、UPDATE，在 `bf_ask_metrics_v1` 上 SELECT、INSERT、DELETE。不要给运行账号开放其他业务表写权限。仅通过本机或 HTTPS 使用管理入口。
3. 在「数据管理」输入管理密钥。管理接口通过 Bearer 鉴权，前端关闭窗口即释放密钥。数据源列表读取同库授权表和视图的列名、类型、注释。内置演示表、以 `bf_ask_public_` 开头的表及视图可直接登记。其他表须在 `ASK_SOURCE_TABLES` 精确列出，英文逗号分隔，修改环境变量后重启。
4. 选择「新增数据源」，设置代号、名称、表及金额单位，映射日期、三个业务维度、订单量、数量、实收和成本。支持 DATE 或 YYYY-MM-DD 文本、字符维度及整数计数。金额支持整数分、整数元或 DECIMAL 元。每个日期和维度组合只允许一行，检查时会拒绝重复记录。明细表可先用视图汇总。日期在 2000 至 2099 年内，最多 92 个月，每维最多 60 个值。表名与列名使用英文字母、数字和下划线。数据增长后重新检查并发布可更新日期与维度快照。
5. 在「业务语义」配置维度名、指标名、单位、别名及计算指标。先在查询范围内合计，再按分子与可选分母求值。百分比指标自动乘以 100，变化使用百分点，分母为零时返回空值。最多 12 个计算指标。检查映射后保存，服务端再次校验，按版本号提交同一事务。已打开的其他页面需刷新目录。
6. 登记的表可停用，四个内置主题保留。开放查询后，所有能访问本站的人均可获取映射记录、统计结果和 SQL 依据。仅登记可公开的数据或脱敏视图。新建主题默认关闭模型规划，管理员可单独开启。模型会收到该主题的业务字典、可选筛选值、问题和结构化上下文。

可选接表示例：运行 `uv run --frozen --env-file .env python -m app.ask_data.rides_demo`，只准备 17,520 行骑行模拟数据。通过管理面板登记 `rides`，映射 `ride_day / station / pass_type / bike_type`，其余四列同名，金额选分。维度填站点、车型，指标填骑行收入、骑行次数，单位为次。新增 `fare` 次均收入，用实收金额除以售出数量，单位为元，别名填平均车费。勾选模拟数据，检查并发布。

### 问数流程与口径

- [自主分析调度](./backend/app/ask_data/inquiry.py)将问题拆为核对总量、时间走势、维度定位、条件下钻和反向指标复查。已授权的模型可以在计划中提供任务目标 `objective` 和维度优先级 `priority`。实际下钻由后端按每轮查询结果决定，使用本地规则也能运行。模型不需要预先指定重点分组。可问「今年先按城市看销售额、订单量同比，再按品类拆分增长最大的城市，生成报告」。
- 在有完整基期时比较变动额，无基期时按本期规模观察。对于可累加指标，若某一组占各组绝对变化之和的 65% 以上，可提前聚焦。分组取值来自查询结果，下一步复算后再继续拆分，最多深入两层。存在与主指标走势相反的次指标时，会选取对应分组执行额外查询。持平、没有可拆维度或达到分析预算时说明停止原因。结果不支持因果推断。
- [图文报告](./front/src/components/AskStudy.tsx)使用 `report.study` 或 `relation.study` 中的图表数据、查询依据和停止条件。点「深度分析」或在问题中要求报告可直接生成，普通结果可点「生成图文报告」沿用原查询范围。通过「查看完整报告」预览和打印，或下载内嵌样式与 SVG 的独立 HTML。文件可离线打开，包含本轮问题、筛选、聚合结果、表名和指标口径。下载文件由用户自行保管，不上传至服务器。

- 可直接问「请对今年营业收入同比做深度分析」，也可点击「深度分析」。模型可指定优先检查的维度，后端根据实际变动选出需要进一步拆分的分组。试用时可选麦穗烘焙，检查预约渠道中蛋糕的销售变化，再从图表打开对应记录。
- 启用数据库目录后，每个 API 进程最多同时使用 6 条问数读连接。归还前回滚事务，复用前检查连接。遇到可恢复的网络断连时仅重试一次完整的只读操作。模型调用和管理员写入不参与该重试，权限错误直接返回。

- 「深度分析」通过 `POST /api/v1/ask/analyze` 接收与问数相同的问题。模型或规则给出查询计划，[分析模块](./backend/app/ask_data/analysis.py)在同一个只读事务里复算总量、比较趋势、查看可拆维度并追查重点分组。金额变化按订单量和客单价对称分解。缺少基期时只分析分布，分组对账失败时不输出归因建议。可查看各步依据、打开图表、核对源表或在浏览器导出 Markdown 报告。重新打开图表时按同一条件重新读取数据。

- 「经营速览」默认显示测试库最后一年的金额、订单量、售出数量、毛利率和同比，可换到下半年或最后一个月。小图取同一查询返回的月度或每日数据。毛利率的变化单位为百分点，其他指标按对比期数值计算增减百分比。速览加载失败可以单独重试。
- 点速览指标可直接看趋势。在折线、条形或占比图上选择分组，点「核对这组」查看对应的记录，或继续按时间和未限定的维度拆分。「返回上层」恢复选中的分组和图形。拆分继承当前指标、比较方式、筛选条件和所选分组的实际日期范围，查看全部子分组。超过 92 天时按月展开。
- 速览和图表拆分通过 `POST /api/v1/ask/explore` 读取汇总数据，使用与自然语言问数相同的只读查询和数据源校验。此接口不接收问题、SQL 或会话内容，不调用模型。问题框可继续基于当前结果追问，例如在 11 月京东订单量的结果上问「那跟上个月相比呢」。
- 模型连接和问数默认参数见 [Agent 配置](#agent-配置)。
- 「查看测试数据」可按日期和当前数据源的三个维度浏览[日汇总记录](./front/src/components/AskRecords.tsx)。每行对应这四个字段的唯一组合。「按筛选提问」会填入整个筛选范围，「提问」会填入所选行的条件，确认发送后才会问数。
- 回答里的「核对源数据」按本期、对比期或选定分组调用 [只读接口](./backend/app/ask_data/records.py) `POST /api/v1/ask/records`。接口只接收数据源代号、日期、白名单筛选条件和页码，每页 12 行，按日期倒序。复算使用全部匹配行，合计包含排名截取前的全部分组。核对的是相同条件下的指标值，日期和筛选条件是否符合原意仍可对照问题检查。浏览和核对不调用模型。
- [提问页](./front/src/views/AskDataView.tsx)支持直接输入、点选数据字典、示例和追问。[问题库和组合提问](./front/src/components/AskQuestions.tsx)为每个数据源提供 6 类共 24 个基础问题，另为每个计算指标生成排名和深度分析两道问题，优先使用配置的别名。也可以按时间、指标、分组、比较方式和条件生成问题。可先编辑或直接查询。
- 时间趋势支持折线图和条形图，分组完整且各组均有正值和有效占比时还可查看占比环图。切换图形、查看明细、复制 SQL 和导出 CSV 均使用本轮已返回的数据。
- `GET /api/v1/ask/catalog` 返回各数据源的指标、维度、日期范围和模型可用状态。浏览器向 `POST /api/v1/ask` 提交当前问题（最多 400 字符）、规划方式和参考源，使用 `automatic: true`。省略 `dataset` 也启用自动选源，兼容旧客户端显式指定主题。追问附带 `context` 或 `relationContext` 以及 `priorMetrics`，点选字段使用 `direct` 和 `measures`。结果通过 `routing` 展示选源依据，`matrix` 提供多指标数据。手动切换参考源时在页内保留草稿和最近 12 轮成功结果。新会话清空当前会话，刷新清空全部。
- [问数 Agent](./backend/app/ask_data/agent.py) 的模型模式将问题、查询条件和字典交给已配置的模型，必要时提供汇总值和变化幅度以选择下钻维度。请勿输入敏感信息。可直接切换到后端本地规则，模型未配置或失败时也用本地规则。两种方式都按同一白名单校验计划，通过[只读参数化查询](./backend/app/ask_data/query.py)取数，数值与结论由后端计算。结果可切换图表、明细和查询依据，CSV 导出当前所选结果。
- 演示数据覆盖 2025-01-01 至 2026-12-31，相对日期以所选数据源最后一天为准。金额统一换算为分汇总，毛利率和客单价由合计值计算。排名截取前计算总量和占比，毛利率变化用百分点表示。按日最多 92 天。
- 同比取去年同期，环比按完整自然月或等长天数比较上期合计，趋势中的每个点分别与前一月或前一日比较。对比期缺失或分母为零时不计算增速。变化拆分表示各组增减金额或数量，不能据此推断因果关系。
- 常规自动化测试显式设置 `ASK_TEST_FIXTURE=1` 使用隔离内存库，无需远程 MySQL 或模型账号。连接失败时不会自动启用测试库。
- 完成城市骑行示例登记后，在 `front/` 设置 `E2E_GATEWAY` 为已启动的前端地址、`E2E_API=1`、`E2E_ASK_REGISTRY=1`，执行 `pnpm exec playwright test ask-data --workers=2`。动态源用例从问题库选择「平均车费」验证本地规划、指标口径和分组核对。
- 如需验证真实调用，在 `front/` 设置 `E2E_GATEWAY` 为已启动的前端地址、`E2E_ASK_MYSQL=1`，执行 `pnpm exec playwright test ask-data --project=desktop --grep 真实模型`。该用例会向配置的模型发送示例问题，读取服务器上的模拟表，并切换到本地规则继续追问。

## 工作流配置

[工作流配置](./front/src/views/WorkflowView.tsx) 的入口为 `/tools/workflow`。在桌面左下角或「手动触发」里切换优先级，蓝线预览分支。画布提示缺少必填项时可点「定位」修改。点击「模拟运行」后绿线标出实际执行的路径。默认示例先通知产品设计群，高优先级会创建待办，中或低优先级会向发起人发送回执。

- 点画布工具栏右侧的问号，选一个[练习场景](./front/src/lib/workflow-tour.ts)，再点「开始交互引导」。每次从空白画布开始，[提示卡](./front/src/components/WorkflowCoach.tsx)逐步高亮实际控件。运行阶段跟随当前实例、审批记录和回执推进，提交失败时留在当前步骤。完成后点「换个场景」可查看本次已完成的练习，继续体验其他场景。
  - 「基础审批」从填写事项开始，配置审批和结果通知，切换角色审批后回到收件箱标为已读。
  - 「条件分支」设置「优先级 等于 高」，给两条路径分别编写消息。对比试跑后选一种优先级运行，查收命中路径的消息。
  - 「多级审批」指定不同的初审人和复核人，依次切换角色办理，两级都通过后查收消息。
  - 「转交审批」以原审批人的身份选择接手人，确认转交后切换身份完成审批，查收结果通知。
  - 「创建待办」指定执行人，填写标题、时限和说明。流程结束后切换到执行人的任务中心，完成待办。
- 配置阶段可退回修改。按 Esc 或点「退出」恢复原画布与角色，结束时也可选「保留此流程」。仅试跑的练习不会提交配置或保留投递记录。选「保存并运行」后，练习会成为新的配置版本，退出不会撤销已保存的申请、审批或投递。刷新后可从任务中心继续办理，当前引导进度不保存。
- 左侧的[快速配置](./front/src/components/WorkflowBuilder.tsx)提供表单和文本两种入口，随选择预览路径。表单可选初审、按优先级复核、创建待办和通知。应用到画布时替换当前草稿，支持撤销，只有主动保存才写入配置。
- [文本编排](./front/src/lib/workflow-builder.ts)每行一个步骤，例如 `审批 项目经理 确认「{{事项}}」`、`高优先级 审批 唐见微 复核`、`等待 30`、`待办 设计师 4 跟进交付`、`消息 发起人 已安排跟进`。等待用分钟，待办期限用小时，0 表示不限时。可用姓名或职务，群组仅支持消息。行首的优先级限定只作用于该行。首次进入文本模式沿用表单步骤，手动改写后两种模式各自保留编辑，关闭窗口即丢弃未应用内容。
- 后端模拟数据 `data/backend/app/workflow_demo.json` 配置角色、群组、四套模板和六条示例流程，首次创建工作区时写入模板和示例，恢复时不会重复生成。修改模板后重启 API 对新工作区生效。可切换产品经理乔砚秋、设计师闻叙白、项目经理裴照川和测试工程师唐见微。角色用于演示，不提供身份认证，按角色 ID 保留审批权限。旧工作区读取时转换名册引用，已保存的自定义正文保持原样。
- 打开「任务中心」就可以用乔砚秋处理闻叙白提交的「活动页上线」。也可以在模板库应用「上线审批」后运行，由裴照川审批，高优先级还需唐见微复核，全部通过后给闻叙白创建发布检查待办并通知原发起人。可在「人工审批」节点选择审批人、编辑审批标题，主线和条件支路都支持串行审批。
- [任务中心](./front/src/components/WorkflowTasks.tsx) 提供「待我审批」「我发起的」「我处理的」「我的待办」「全部审批」。每个实例有独立编号、发起角色、当前审批人和流转记录。在任务中心或运行结果中可以直接切换到当前审批人，任务详情与流程记录可以互相跳转。
- 流程运行到人工审批时进入待审批状态（`waiting`）。只有当前审批人能通过、驳回或转交。转交只变更当前审批人，旧审批人立即失去该节点的处理权。通过后从下一步继续，遇到下一个审批再次暂停，走完流程进入已完成（`completed`）。只有发起角色能在待审期间撤回。驳回（`rejected`）和撤回（`withdrawn`）都终止当前实例，保留此前的投递。普通待办独立办理，不阻塞流程。
- 在消息和待办节点点击「通讯录」，选择个人、随角色变化的发起人或消息群组。后端只接受模板声明的 `targetKey` 和名册中已有的 ID，例如 `"targets": {"notice": "project-team", "assignee": "qa"}`。待办必须指定个人。模板默认值和其他会话不受改派影响。
- 在运行结果里点击接收人，可直接以对应身份打开那条消息或待办。群消息按人记录已读状态，只有接收角色能处理对应投递。切换角色保留本次执行结果和原始发起人，后续运行使用新角色。收件箱可筛选未读消息、未处理待办，搜索事项、发起人、投递内容或运行编号。搜索只在当前页面进行。
- 「运行结果」支持暂停、逐步查看和回放。回放仅展示已有的事件和当前回执，不会重新投递。系统开启减少动态效果时首次运行直接展示完整结果。
- 「对比试跑」在浏览器内分别预览高、中、低优先级的命中分支、消息、待办、截止时间和累计延时。桌面并排展示三种方案，窄屏点选优先级切换。可以从执行步骤或报错跳到对应节点。只有点击方案下方的运行按钮才会应用该优先级并执行一次模拟，打开预览不会改变收件箱。
- 「大纲」按画布顺序列出节点，可搜索节点类型、分支、接收人或渲染后的文本，按 Enter 打开第一条匹配项。桌面点「适应画布」可以缩小长流程，点缩放百分比回到 100%。
- 「保存配置」可仅保存或保存并运行。输入、名称及节点配置会写入同源后端，每次保存都创建独立版本。在「模板库 → 我的配置」可重新打开，旧实例始终按发起时的版本续跑。后端运行会自动记录角色、优先级、名册选择、实例、回执及审批操作。名册外的消息或待办只提供内容预览。
- 点击「收件箱」打开「流程记录」，可以按角色查看消息和待办，「全部流程」展示每次运行的编号、发起人、执行路径、各人回执和原始记录。[模拟服务](./backend/app/workflow.py) 在 `/api/v1/workflow` 下提供 `GET /catalog` 和六个 POST 接口。`/sessions` 不传参数时创建工作区，带 `sessionId` 时恢复已有工作区，`/configs` 保存新配置版本，`/runs` 执行指定版本，`/decisions` 办理审批，`/receipts` 更新回执，`/snapshot` 刷新当前实例列表。服务端按工作区、实例、节点、角色和版本号校验审批请求，重复或过期操作返回 409。审批动作仅接受 `approve`、`reject`、`transfer`、`withdraw`，转交时指定名册内的另一名角色 `toRoleId`。
- [工作流客户端](./front/src/lib/workflow-api.ts)按角色提交已读或待办的目标状态。只有回执请求收到 HTTP 503 时才会自动重试一次，两次请求共用 20 秒超时。重试仍失败时保留原状态并提示错误。启动流程、保存配置和审批均不自动重试。
- [工作流数据库](./backend/app/workflow_store.py) 默认在 API 启动时迁移 `backend/data/workflow.sqlite3`。可用 `WORKFLOW_DB_PATH` 指向其他可写文件。容器使用 `workflow-data` 卷挂载 `/srv/data`。工作区、配置、实例和逐条审批记录分表保存，审批、实例状态及后续投递在同一事务中提交。重启 API 后继续使用原库，启动时不可写会阻止启动。
- 浏览器只保存工作流专用的随机工作区凭据与角色偏好。刷新后恢复上次保存的配置或上次发起的流程，其他实例在任务中心和流程记录中查看。仅用于模拟，请勿保存敏感信息或分享凭据。清除站点数据、禁用存储或更换浏览器会失去自动恢复入口，数据库中的记录不会随之删除。
- 在连线的「＋」处插入节点，也可以从节点库点击或拖入。聚焦节点后用 Alt + ↑ / ↓ 在同一路径内排序，或用配置面板的上下移按钮。条件分支可在主线上串联，每次只执行命中的一侧，随后回到主线。删除分支会一并删除两侧操作。
- 聚焦节点后按 Ctrl / ⌘ + D 复制节点及其分支，按 Delete 打开删除确认。画布工具栏可撤销或重做最近一次添加、复制、移动、删除或套用模板的操作，也可在非输入框内用 Ctrl / ⌘ + Z 和 Ctrl / ⌘ + Shift + Z。只在本页临时保留一步，修改配置、切换角色或新建会话后释放。
- 消息的接收人和内容、待办的执行人、标题和说明均可插入 `{{事项}}`、`{{发起人}}`、`{{优先级}}`。变量只替换一次。运行前校验模拟输入与命中路径，失败时选中需要修改的节点。
- 未保存的修改和离线试跑只在[本地引擎](./front/src/lib/workflow-runtime.ts)中处理，刷新后清空。自定义审批可选「不保存，仅试跑」或「保存并运行」。两种模式的延时都会快进模拟时钟，均不会真实发送消息或写入外部待办系统。
- 在 `front/` 设置环境变量 `E2E_API=1` 后运行 `pnpm exec playwright test workflow --workers=1`，可联调角色切换、分支执行、投递回执和会话重连。

## 英语单词速记

[英语单词速记](./front/src/views/VocabularyView.tsx) 位于 `/tools/vocabulary`。[词库](./front/src/lib/word-bank.ts)含 5000 个不同的英文词头，其中 180 张精讲词卡、4820 张扩展词卡 `/resources/word-expansion.json`。按旅行出行、日常口语、职场沟通、考试阅读和三个难度分组。默认从旅行基础的 5 个词开始，可选每组 5、8 或 10 词。扩展词卡按词频、考试标签和语义辅助分组，来源及署名 `/vocabulary/sources.txt`随词库发布。

- 不确定从哪里开始时，选择目标后点「6 题摸底」。从每档随机抽取两个当前词卡以外的词。答对 0 至 2 题建议基础，3 至 4 题建议进阶，5 至 6 题建议挑战。仅用于本次选词。
- [词卡](./front/src/components/WordStudy.tsx)支持遮住释义、查看用法提示和双语例句。聚焦词卡区后用左右方向键切词。标完一组自动进入测验，也可随时点「开始测验」。[词库](./front/src/components/WordLibrary.tsx)每页 50 词，可按英文、中文、目标、难度和掌握状态筛选。完整匹配优先，跨页最多自选 10 词。点击「待复习」可跨组查看和练习。
- [单词配图](./front/src/components/WordPicture.tsx)按词头索引 `/resources/word-pictures.json`匹配 5000 个词。数字 0 至 31 依次定位两张 4 × 4 的原创场景图集，字符串对应一至两个可复用的图形或数字标记。图形用于联想，具体词义以释义与例句为准。可从词卡、长难句重点词和判分后的解析放大查看，遮住释义及作答前不显示配图。词库缩略图按需加载，素材说明和许可见图片来源 `/vocabulary/pictures/credits.txt`。
- 方位、数量、分数、趋势和颜色等 164 个词按当前义项使用[内联 SVG 示意图](./front/src/components/WordDiagram.tsx)，不发起图片请求。其余配图的原件仅存于 RustFS 的 `vocabulary/pictures/v1/` 前缀下，包含 `travel.webp`、`life.webp` 和 `objects/` 下的 891 个 WebP 文件。部署时配置后端 `RUSTFS_ENDPOINT`、`RUSTFS_BUCKET`、区域和具有该前缀读取权限的密钥。
- [配图接口](./backend/app/vocabulary_pictures.py)通过 `GET /api/v1/vocabulary/pictures/{name}` 读取固定格式的图片名。使用 `card/scenes/0.webp` 至 `card/scenes/31.webp` 获取单独场景，`card/objects/` 获取压缩图形，放大图形时读取 `objects/` 原件。词库仅请求可见区域及上下 64 像素内的 `thumb/` 缩略图。图形重新编码后更大时沿用原件。服务进程只在内存缓存两张已解码图集及最近 384 份压缩结果，浏览器可缓存 7 天。无需公开桶、分发凭据或把图片写入项目和构建目录。存储不可用时仍可使用文本词卡。普通浏览器测试模拟图片请求，设置 `E2E_RUSTFS=1` 并指定已配置 RustFS 的 `E2E_GATEWAY` 后运行 `pnpm exec playwright test vocabulary-pictures` 可验证实际配图。
- [长难句精读](./front/src/components/WordSentences.tsx)内置 36 句原创材料 `/resources/word-sentences.json`，每个目标和难度组合 3 句，每句 5 个重点词，覆盖 180 个精讲词。切换词单后再进精读，[选句逻辑](./front/src/lib/word-sentences.ts)优先匹配当前词单中的精讲词，没有重合时按学习目标和难度选句。可用「句子目录」按主题和语法选句。点高亮词查用法，点语法名称跳转到主干、分段对译和语法解释。整句常速、慢速和各段朗读共用长难句音轨索引 `/resources/word-sentence-cues.json`。
- 每句练习包含 5 处选词填空和 1 道语法题。填空计入学习报告的语境项，填错或留空的词进入待复习。语法题单独判断，只答错语法时仅标记错句。可点「复习错句」回看或重练，全部答对后该句通过。切回词卡保留本组位置和精读进度，刷新后清空。
- [播放器](./front/src/lib/word-audio.ts)按需加载同源的单词、慢读或例句音轨。精讲词卡使用原音轨索引 `/resources/word-audio.json`，扩展词卡按各组进度交错分成 40 包，使用扩展音轨索引 `/resources/word-audio-packs.json`。请求路径只包含包号和音轨类型，页面最多缓存三条解码音轨。加载失败可重试，听写时会提供中文释义。详见音源说明 `/vocabulary/credits.txt`。
- [测验](./front/src/components/WordQuiz.tsx)提供中英互选、例句填空、拼写、听写和智能混练。混练逐词优先考查薄弱题型，其他词优先练习较少做的题型。选择题和填空可用 A 至 D 作答，选错时可对照误选词的释义和例句。拼写和听写忽略首尾空格与大小写，分别标出多写、漏写和替换的字母。结果页可展开错词查看用法和错误详情。
- 在「本轮进度」中点击题号可自由切题。未提交的拼写、听写和提示状态按题保留，已判分的题可回看解析，每题只计分一次。「下一题」按题号跳到下一道未答题，到末尾后从头查漏，全部作答后才显示「查看结果」。
- [学习报告](./front/src/components/WordReport.tsx)按词义、语境、拼写和听写统计本页作答，含重测。练习结束可直接针对薄弱题型练习，优先练待复习或可复测的词最多的题型，每次最多 10 词。没有薄弱项时可用混练巩固最近通过的词。学习状态只保留在本页内存。
- 点击「记住了」仅作自评。答错、跳过、使用提示或听写播放失败后显示了释义的题计入待复习。各题型分别记录，认出词义不能抵消听写错误。错词立即重测答对标为已订正，练过另外三个不同的词后才进入复测，之后在非重测练习中独立答对原题型才通过该项。
- 常规测验至少 5 题时，独立答对率达到 90% 建议升一档，低于 60% 建议降一档。自选词单、专项练习、错词重测和整组重测不重新定级。点击「学习下一组」应用建议。[选词逻辑](./front/src/lib/vocabulary.ts)优先安排错词并给新词留位置，升档后仍会穿插同一学习目标下较低难度的复习词。
- 点击「Agent 推荐」时只请求无参数的 `GET /api/v1/vocabulary/recommendations`。[后端](./backend/app/vocabulary.py)复用[Agent 配置](#agent-配置)，一次为全部 12 组各挑 5 个优先词并提供练习建议。模型仅收到固定的公开词表和任务说明。浏览器在本地根据目标、水平、词量和表现选词，个人选择和答案不上传。未配置、响应无效或服务离线时沿用本地推荐。公共推荐成功后按进程复用，失败后等 60 秒再试。
- `source=mixed` 表示部分分组未通过校验。该组只使用内置词序和练习建议，其余组仍可使用模型推荐。修改词库时同步更新后端词头 `data/backend/app/vocabulary_terms.json`、相关音频、位置索引和署名。后端每组用空格分隔词头，以缩短模型输入。设置 `E2E_API=1` 后在 `front/` 运行 `pnpm exec playwright test vocabulary --workers=1` 核对两端词表和页面交互。

## 日语五十音

[日语五十音](./front/src/views/KanaView.tsx) 位于 `/tools/kana`。[五十音图](./front/src/lib/kana.ts)包含 46 个基本假名，平假名与片假名共用一套读音。点选或用方向键切换假名即可跟读。点「遮住读音」会隐藏音图罗马字、卡片读音、例词和讲解，切换假名时不自动播放，点「揭晓读音」再核对。わ 行和拨音 ん 合为一组练习。

- [播放器](./front/src/lib/kana-audio.ts)按需缓存两条同源音轨，也可点击「缓存全部读音」一次载入。使用 VOICEVOX Nemo 女声6 预先合成，单音 `/kana/basic-v3.mp3`每段 1 秒，前 46 段为自然读法，后 46 段为单独合成的慢读。例词 `/kana/words-v3.mp3`按整词合成，每段 1.5 秒。整行跟读可选每音 1 至 3 次，第 2 遍慢读，第 3 遍恢复自然读法。自然跟读播放前 0.85 秒，裁去尾部留白。测验使用自然读法。更换音源或调整音表顺序时同步更新两条音轨、播放器中的 `audioVersion`、署名 `/kana/credits.txt`和[音频测试](./front/e2e/kana.spec.ts)。
- 支持 Cache Storage 时刷新后可复用，禁用持久存储时只在本页复用。新版音轨解码并写入缓存成功后，只删除对应的旧版音轨，保留另一条音轨和补充讲解。读音生成工具与模型不随单元发布，浏览器播放不调用业务 API。
- 点击学习卡上的大字进入[笔顺练习](./front/src/components/KanaWriting.tsx)。可演示整字或单笔、描摹、隐藏字帖默写、撤回和重写。[笔画检查](./front/src/lib/kana-writing.ts)按弧长采样，判断起收笔位置、方向和大致轨迹。切换字形会清除笔迹。92 个字形的笔顺数据 `/resources/kana-strokes.json`取自 KanjiVG，见音源和笔顺许可 `/kana/credits.txt`。
- [分行速记](./front/src/components/KanaCourse.tsx)先跟读本行，再看字选音，最后听辨或平片配对。[出题和复练](./front/src/lib/kana-round.ts)按首轮表现安排补题。仅认字答错时补一题，第二轮答错时补两题，每音最多四题。结算分开统计初次作答和复练，可继续下一行或集中巩固未掌握的音。
- [随堂测验](./front/src/components/KanaQuiz.tsx)支持看字选音、听音辨字、平片配对、默写读音和听词补字。选择题按 1 至 4 作答，听力题按 R 重听。听词补字会遮住例词中全部目标假名，答后显示原词和读音。默写接受大小写、全角字母及 si、ti、tu、hu 等拼法。を 标作 wo，通常读 o，听辨题不会同时提供 お 和 を。
- 可选随机 10 题、本行、自选多行、全部、未掌握或错题。「重点练习」优先安排答错和只答对一次的假名。选择题另有[易混辨析](./front/src/lib/kana-contrast.ts)专项。同一音连对两次自动标为掌握，也可手动标记。答错或跳过会转入错题，订正后移出，下一次答对再标为掌握。答题后可对照读音，结算时能只重练错题或换题型巩固。
- 切换学习模式时，分行速记和随堂测验各自保留题目、字形和作答状态。答题后切到学习或笔顺会定位到刚答过的假名。点击「本行测验」或错题入口会替换当前随堂测验。笔迹、草稿、已掌握标记和答题记录只在本页有效，刷新后清空。
- [Agent 讲解](./front/src/components/KanaLesson.tsx)使用[预生成的 46 份教材](./front/src/lib/kana-lessons.ts)。每份包含发音跟读、平片假名记忆、易混音对照、理解题和逐题解析。答错后对照实际混淆的字，听辨、听词和默写优先比较发音，认字和配对优先演示笔顺，圆点标出末笔起点。お 和 を 通常同音，改听整词并结合用法辨别。打开讲解、换音、比较错选项和两步自检均不调用业务 API。自检先核对理解，再听词补字，期间隐藏在线补充，不改变掌握进度。
- 教材直接编入五十音单元，不单独请求讲解文件，不在启动时批量调用模型。生产环境按[静态资源配置](./front/nginx.conf)缓存带内容指纹的构建文件，改动教材重新构建后文件名自动更新。新增假名时同步核对[教材测试](./front/src/lib/kana-teacher.test.ts)与[浏览器测试](./front/e2e/kana-teacher.spec.ts)。
- 展开讲解时自动恢复[本页和浏览器缓存](./front/src/lib/kana-teacher.ts)中的在线补充。仅主动点击「在线换个讲法」或重试且缓存未命中时才请求 `GET /api/v1/kana/lessons/{romaji}`。同页复用进行中的请求，支持 Web Locks 和 Cache Storage 的同源标签页会依次核对缓存，首个写入成功后其余页面直接读取。禁用存储或写入失败时只在本页复用。
- [后端](./backend/app/kana.py)提供每音的教学要点、补充例词、释义和对照字，模型只补充发音自查、记忆练习。个人进度和答案留在页面。同一进程合并同音请求，只缓存通过校验的结果。前端收到响应或读取缓存时再次核对目标音、例词、对照字和练习提示。校验不等同于逐句审校。更新教材或提示词时同步调整 `/kana/supplements/v3/` 的版本，保留同一缓存空间中的读音。未配置、超时或结果无效时继续使用内置讲解，用户可手动重试。

## 运行与连接

前端使用 Node.js 22.13+ 或 24 和 pnpm 11，后端使用 Python 3.11 至 3.13 和 uv。分别在两个终端中运行，默认无需创建 `.env`。

| 目录 | 安装 | 启动 |
| --- | --- | --- |
| [front](./front/) | `pnpm install --frozen-lockfile` | `pnpm dev` |
| [backend](./backend/) | `uv sync --frozen` | `uv run --frozen uvicorn app.main:app --reload` |

[本地首页](http://127.0.0.1:3000/)通过同源 `/api/` 调用 [FastAPI](./backend/app/main.py)。开发和预览时，[前端配置](./front/.env.example)中的 `API_ORIGIN` 默认指向 `http://127.0.0.1:8000`。修改端口后同步更新 `front/.env` 并重启 Vite。后端的 `SITE_TAGLINE`、`SITE_BIOGRAPHY` 和 `SITE_EMAIL` 会公开展示。

### Agent 配置

追光计划、智能问数、桌上小熊、英语单词速记和日语五十音共用三个连接参数。本地填写 `backend/.env`，Docker 部署填写 `docker/.env`。示例见[后端模板](./backend/.env.example)和[容器模板](./docker/.env.example)。以下为 OpenCode Go 示例。

```dotenv
AGENT_BASE_URL=https://opencode.ai/inference/go/openai/v1
AGENT_MODEL=deepseek-v4.1-flash
AGENT_API_KEY=
```

填写原始密钥，无需加 `Bearer`，不要将密钥写入前端、示例文件或版本库。[后端](./backend/app/agent_config.py)自动补上 `/chat/completions`，也接受完整接口地址。远程服务使用 HTTPS，本机回环地址可用 HTTP。

在 `backend/` 运行 `uv run --frozen --env-file .env uvicorn app.main:app --reload`，修改后重启。Docker 部署按[容器部署](#容器部署)第 2 步重新创建 API 容器。未配置时，追光计划返回内置路线，智能问数使用后端本地规则。

其余参数由各功能的代码设置。下表是上例模型的默认值，无需写入 `.env`。

| 功能与默认值位置 | 推理强度 | 上下文预算 | 输出上限 | 读取超时 |
| --- | --- | ---: | ---: | ---: |
| [追光计划 · `light_chase_config()`](./backend/app/light_chase.py) | `low` | 8192 | 4096 | 60 秒 |
| [智能问数 · `ask_config()`](./backend/app/ask_data/agent.py) | `high` | 32768 | 8192 | 12 秒 |
| [桌上小熊 · `bear_config()`](./backend/app/bear.py) | `low` | 16384 | 1024 | 15 秒 |
| [英语单词速记 · `vocabulary_config()`](./backend/app/vocabulary.py) | `low` | 49152 | 4096 | 20 秒 |
| [日语五十音 · 在线补充 `supplement()`](./backend/app/kana.py) | `low` | 8192 | 1024 | 15 秒 |

其他模型组合沿用服务商的推理设置。追光计划连接非 Go 服务时读取超时为 15 秒。各功能都按消息的 UTF-8 字节数估算输入，另预留输出额度。追光计划和智能问数首轮方案校验失败时最多重新规划一次，桌上小熊不自动重发消息。在 `backend/` 运行 `uv run --frozen python -m pytest -q tests/test_agent_config.py tests/test_bear.py` 可离线验证配置、预算和对话接口。

### 追光计划推荐接口

[追光计划](./backend/app/light_chase.py)目前只提供后端接口。打开 [GET /api/v1/light-chase/recommendations](http://127.0.0.1:8000/api/v1/light-chase/recommendations) 一次获取虚构云港在 18:00、18:20、18:40 出发的夜拍路线。接口无输入参数，浏览器可在本地选择对应路线。仅向模型发送内置机位表、规划要求和必要的校验反馈。模型选择机位并给出理由，后端按步行耗时、拍摄时段和停留时间计算日程，确保不晚于 19:00 拍完。

首次请求会触发已配置的模型调用，重试次数见 [Agent 配置](#agent-配置)。成功后同一后端进程复用这份公共结果，直到重启。失败时返回内置路线，等 60 秒后有请求再试。

- `source=agent` 表示模型路线通过校验。`source=builtin` 表示使用内置路线，查看 `fallback_reason` 定位原因。
- `context_limit` 表示输入估算值加上输出额度超出预算。
- `not_configured` 表示三项都留空，`invalid_config` 表示配置不完整或格式错误。`auth_failed`、`rate_limited`、`timeout`、`unavailable` 和 `invalid_response` 分别表示鉴权失败、限流、超时、上游不可用和返回内容无效。

### 数据库迁移

[FastAPI 启动流程](./backend/app/main.py)在接受请求前运行[迁移器](./backend/app/migrations/runner.py)。本地与 Docker 使用同一入口。更新镜像并重新创建 API 容器即可执行新脚本。升级前备份持久库，保留原数据卷。

| 脚本目录 | 执行范围 |
| --- | --- |
| [sqlite](./backend/app/migrations/sqlite/) | 工作流文件库。首版兼容原 `user_version=1` 的库，补齐缺表并检查必需列，保留工作区和审批记录。 |
| [mysql](./backend/app/migrations/mysql/) | 设置 `MYSQL_HOST` 后连接已创建的 `MYSQL_DATABASE`，迁移四个内置主题、目录、指标、烘焙和骑行表。未配置主机或使用 `ASK_TEST_FIXTURE=1` 时跳过。 |
| [brief](./backend/app/migrations/brief/) 和 [ask_fixture](./backend/app/migrations/ask_fixture/) | 简报在启动时生成内存快照，问数测试库只在隔离测试中创建。二者均不写入持久库。 |

MySQL 迁移默认使用业务账号。需要分权时同时设置 `MYSQL_MIGRATION_USER` 和 `MYSQL_MIGRATION_PASSWORD`，仅迁移连接使用这组凭据。首次建表需要 CREATE、REFERENCES 和 SELECT，以及对 `bf_schema_migrations` 的 INSERT、UPDATE 权限。后续按新 SQL 授权。无新版本时只读取历史。启动时不填充问数模拟数据，`seed`、`bootstrap`、`rides_demo` 均可在首次启动前独立执行。

各目录从 `V001__名称.sql` 开始独立连续编号，名称用英文字母、数字和下划线。例如下次修改 MySQL 可新增 `V005__add_index.sql`，工作流可新增 `V002__add_column.sql`。使用 UTF-8 和普通 SQL，不写事务控制语句或客户端命令。不要删除、重命名或修改已发布的脚本。迁移器按数字顺序执行，校验已应用的文件名和统一换行后的 SHA-256。可用以下查询查看每个库的进度。

```sql
SELECT version, filename, checksum, applied_at FROM bf_schema_migrations ORDER BY version;
```

SQLite 使用 `BEGIN IMMEDIATE`，失败时回滚本次升级。MySQL 使用同库会话锁，DDL 可能已部分提交，`applied_at` 为空表示迁移未完成。此时停止重试，核对日志中的脚本和数据库实际状态，恢复升级前备份或由维护人员修复后再启动。不要直接清空历史。各库独立提交，校验失败、版本缺失、数据库版本领先或迁移失败都会阻止 API 启动。

### RustFS 项目资源

下表中的项目素材从 RustFS 读取。云上飞行的[全幅扩绘画稿](./front/src/assets/elaina/flight-panorama.png)和[云海底图](./front/src/assets/elaina/flight-clouds.png)随前端构建，选择全幅后才加载。原画和分层仍从 RustFS 读取。后端使用 `RUSTFS_ENDPOINT`、`RUSTFS_REGION`、`RUSTFS_BUCKET`、`RUSTFS_ACCESS_KEY` 和 `RUSTFS_SECRET_KEY`。业务密钥只需读取下表前缀内的对象，浏览器只访问同源地址。部署到新环境时应配置相同的资源桶，或先完整迁移这些前缀。新建空桶无法提供内置素材。

| 对象前缀 | 内容 | 访问方式 |
| --- | --- | --- |
| `blade-forge/resources/v1/public/` | 图片、音频、模型、来源与许可，共 177 个文件 | 保留原路径，例如 `/forge.glb`、`/studios/kana.svg`、`/kana/basic-v3.mp3` |
| `blade-forge/resources/v1/data/front/src/lib/` | 笔顺、词库、配图映射、音轨索引和长难句，共 7 份 JSON | [学习资料加载器](./front/src/lib/materials.ts)按需请求 `/resources/文件名.json` |
| `blade-forge/resources/v1/data/backend/app/` | 工作流示例与推荐词头，共 2 份 JSON | 仅限后端读取 |
| `vocabulary/pictures/v1/` | 单词原图和图集，共 893 份 WebP | 由单词配图接口按用途提供 |

[资源服务](./backend/app/resources.py)核对 `blade-forge/resources/v1/manifest.json` 的 SHA-256，再按清单限制对象路径，校验每个对象的内容。清单键相对版本前缀，每项包含 `bytes`、`mime` 和 `sha256`。更新时先上传并核对新版本，在同一版本中放置新清单，再同步调整服务的 `PREFIX` 和 `MANIFEST_SHA256`。服务端使用有界内存缓存，支持 HEAD、单段 Range 与 ETag。完整内容校验通过后，大于 64 KiB 的响应按每块最多 64 KiB 发送。存储失联时未缓存的素材不可用，学习页提供重试，首页仍显示内置资料。

开发和预览使用 [Vite 代理](./front/vite.config.ts)，独立部署使用[前端 Nginx](./front/nginx.conf)，公共部署使用 [Nginx 网关](./docker/nginx.conf)。单独启动静态文件服务器无法加载 RustFS 素材。新增根目录文件或一级素材目录时同时更新这三处路由和后端公开路径。

### 外部服务

本地运行时按[后端示例](./backend/.env.example)填写 `backend/.env`。在 `backend/` 下运行 `uv run --frozen --env-file .env uvicorn app.main:app --reload` 加载配置。连接信息只供后端使用。三个服务均可独立检查。已配置的 MySQL 必须在启动时完成迁移，就绪接口本身不重复检查外部服务。

| 服务 | 开启检查的地址 | 只读检查 |
| --- | --- | --- |
| Redis | `REDIS_HOST`，端口默认 6379 | 使用指定用户和库号执行 `PING`。`REDIS_USERNAME` 留空时使用 `default`，认证失败时提示核对连接配置 |
| MySQL | `MYSQL_HOST`，端口默认 3306 | 用业务账号连接 `MYSQL_DATABASE` 并执行 `SELECT 1` |
| RustFS | `RUSTFS_ENDPOINT`，含协议的 S3 API 根地址 | 使用访问密钥签名。有 `RUSTFS_BUCKET` 时检查该桶，否则列举桶，不输出桶名 |

在 `backend/` 运行 `uv run --frozen --env-file .env python -m app.check_services`。地址为空的服务会跳过。至少检查一项且所有已配置服务均通过时退出码为 0。未配置任何地址或有失败时退出码非零。

### 同时发布到 GHCR 和腾讯云个人版

[镜像发布工作流](./.github/workflows/docker-publish.yml)默认只推送 GHCR。设置仓库变量 `TCR_NAMESPACE` 后，前后端各构建一次，同时推送至 GHCR 和腾讯云 TCR 个人版。腾讯云只推送 12 位北京时间标签（年月日时分）。GHCR 使用相同的时间标签，另保留 `sha-<短提交号>` 和发布版本标签。启用后任一仓库登录或推送失败都会导致本次发布失败。

1. 在[腾讯云容器镜像服务](https://console.cloud.tencent.com/tcr)选择个人版实例，初始化登录密码。单击「登录实例」查看登录指令中的用户名。确认命名空间 `blade-forge` 下的前端仓库为 `blade-forge-front`，后端仓库为 `blade-forge-backend`。详见[个人版快速入门](https://cloud.tencent.com/document/product/1141/63910)。
2. 到 GitHub 仓库的 Settings → Secrets and variables → Actions。在 [Secrets](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets) 里新建两个仓库密钥，`TCR_USERNAME` 填个人版登录指令中的账号 ID，`TCR_PASSWORD` 填个人版镜像仓库登录密码。不要填写云 API 密钥或腾讯云网页登录密码。
3. 最后在 [Variables](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-variables) 里新建仓库变量 `TCR_NAMESPACE`，值为 `blade-forge`。移除该变量即可恢复仅推送 GHCR。
4. 打开 Actions → Build and Publish Images → Run workflow，选择 `main` 运行。确认两个发布任务都成功，`result` 中的 `IMAGE_PREFIX` 应为 `ccr.ccs.tencentyun.com/blade-forge`。本流程从启用后开始同步新构建，历史版本不会自动补传。
5. 服务器使用最新的 [docker-compose.yml](./docker/docker-compose.yml)。将同一次 `result` 的 `IMAGE_PREFIX`、`FRONT_IMAGE_NAME`、`BACKEND_IMAGE_NAME` 和 `IMAGE_TAG` 复制到部署用的 `.env`，保留其余业务配置。公有仓库可匿名拉取。若切换为私有，先用运行 Compose 的账号执行 `docker login ccr.ccs.tencentyun.com`，仓库密码无需写入项目的 `.env`。

在独立部署的 `docker-compose.yml` 所在目录执行下列命令。先核对前后端地址都指向腾讯云，再拉取和启动。保留公共网关时请按下节叠加共享网络配置。

```bash
docker compose config --images
docker compose pull
docker compose up -d --wait
```

### 容器部署

从仓库根目录操作。按[容器示例](./docker/.env.example)填写 `docker/.env`。默认只启动前后端，Compose 自动创建项目网络。外部服务填写容器能访问的地址。

| 入口 | 默认宿主机地址 | `docker/.env` 配置 |
| --- | --- | --- |
| 网站和同源 API | `http://127.0.0.1:3000` | `FRONT_BIND_IP`、`FRONT_PORT` |
| 后端直连 | `http://127.0.0.1:8000/api/v1/ready` | `BACKEND_BIND_IP`、`BACKEND_PORT` |

[前端 Nginx](./front/nginx.conf)将 `/api/`、项目素材和教材转发至 `api:8000`。修改宿主机端口后重新执行启动命令即可。使用[宿主机反向代理](./deploy/nginx.conf.example)时将上游指向前端端口。旧版纯静态前端镜像需要更新或重新构建才能独立代理请求。

- 已发布镜像设置 `IMAGE_TAG`，运行 `docker compose -f docker/docker-compose.yml up -d --pull always --wait`。
- 本地构建保留 `IMAGE_TAG=local`，运行 `docker compose -f docker/docker-compose.yml -f docker/docker-compose.build.yml up -d --build --pull never --wait`。
- 配置外部服务后，运行 `docker compose -f docker/docker-compose.yml exec -T api python -m app.check_services` 检查连接。停止应用使用 `docker compose -f docker/docker-compose.yml down`，保留数据卷。

#### 可选的公共网关

保留原有网关或使用自带的 Redis、MySQL、RustFS 时，先启动公共服务，再为应用叠加[共享网络配置](./docker/docker-compose.shared.yml)。此时只发布 `GATEWAY_BIND_IP:GATEWAY_PORT`（默认 `127.0.0.1:8000`），前后端不单独发布端口。

```bash
docker compose -f docker/docker-compose.common.yml up -d --wait
docker compose -f docker/docker-compose.yml -f docker/docker-compose.shared.yml up -d --wait
```

使用自带服务时在第一条命令的 `up` 前加对应的 `--profile redis`、`--profile mysql` 或 `--profile rustfs`，设置凭据，并在后端配置中分别使用 `redis`、`mysql`、`http://rustfs:9000`。停止时先用第二条命令的文件组合执行 `down`，再按需运行 `docker compose -f docker/docker-compose.common.yml --profile "*" down`。

从公共网关切换到独立部署时，若原网关仍占用 8000，先将 `BACKEND_PORT` 改为其他空闲端口。公共网络中的服务名也需换成独立网络可访问的地址。

## 验证

真实资源联调时，后端测试进程须配置上述五项 RustFS 变量。未配置时工作流示例测试跳过，推荐测试使用合成词头。前端设置 `RESOURCE_ORIGIN` 为已启动的后端或网关地址后执行 `pnpm test`，包含真实词库、笔顺、图标与音轨索引检查。Playwright 设置 `E2E_RUSTFS=1` 时默认串行执行，避免同时解码多组图像和模型。可配合 `E2E_GATEWAY` 指定网关，或设置 `E2E_API=1` 从后端环境文件启动测试服务。容器构建不接触存储密钥，未配置资源的 CI 烟测使用 `--without-storage` 验证降级响应。

| 目录 | 命令 | 范围 |
| --- | --- | --- |
| `backend/` | `uv run --frozen python -m pytest -q` | API、数据库迁移、示例库、智能问数、追光计划和服务配置，模型接口使用模拟响应 |
| `front/` | `pnpm test`、`pnpm build` | 单元与组件测试、类型检查和生产构建 |
| `front/` | `pnpm exec playwright test --workers=1` | 桌面和移动端。设置 `E2E_API=1` 启动真实 API，设置 `E2E_PRODUCTION=1` 使用构建产物 |
| 根目录 | `python deploy/smoke.py http://127.0.0.1:3000` | 通过前端入口检查页面、脚本、API 和 404。使用默认容器网关时省略地址 |

首次运行浏览器测试前在 `front/` 执行 `pnpm exec playwright install chromium-headless-shell`。本地联调测试会使用 4173 和 18001 端口。

[MySQL 迁移集成测试](./backend/tests/test_migrations.py)默认跳过。仅在隔离的本机 MySQL 测试实例上设置 `TEST_MYSQL_PORT` 和 `TEST_MYSQL_PASSWORD` 后运行后端测试。测试使用该实例的 root 账号创建和清理随机临时库，不使用项目的数据库名。
