# 布鲁伊的魔法餐厅 · Bluey's Backyard Bistro (M3)

一款面向 **4.5 岁男孩**的离线过家家美食启蒙游戏（零 npm 运行时依赖，支持桌面浏览器与 iPad WKWebView 横屏触控），深度复原《布鲁伊（Bluey）》**4 个经典餐饮桥段**，采用 **Nano Banana 3 澳洲绘本级 2D 美术 + 矢量兜底混合渲染（`window.ART_DATA`）**、**完整家庭三声线（Ana / William / Natasha）**、**外卖幸运饼干亲子互动彩蛋**、**可点击互动贴纸**与**我的美食点读册**，将英语情景听力与 1–10 精准点数 / 多退少补 / 5 以内具象加法自然融入点餐与做菜心流。

## 4 个可切换经典动画场景

1. **后院露台彩虹沙拉**（`S01 BBQ`）：Heeler 家温暖木质后院露台、小红烧烤炉与大沙拉碗；主厨 Bingo 帮 Bluey / Bandit 搭配红黄绿甜椒、番茄与生菜（颜色 + 1–5 精准点数）。
2. **客厅巴甫洛娃咖啡馆**（`S03E17 Pavlova`）：阳光落地窗与手写咖啡菜单牌；法式高厨帽爸爸 Bandit 随时来一句 *"Bonjour!"*，Bingo 点水果巴甫洛娃（5 以内具象加法，如 `2 + 2 = 4`），偶尔触发 Bluey 点 *Edamame beans* 毛豆彩蛋。
3. **家里的高级餐厅**（`S02E17 Fancy Restaurant`）：格子桌布、玩具花瓶与小蜡烛；先点玩具电话触发 *"Ring ring! Table for two, please!"* 迎接爸爸 Bandit 与妈妈 Chilli（两位轮流点单，启用 Chilli 澳式女声），组装「今日特餐（The Special）」，按上菜铃触发满屏粉红爱心 *"Smoochy Kiss!"* 与 *"Wackadoo!"* 欢呼。
4. **中餐外卖店**（`S01E14 Takeaway`）：红灯笼、木质外卖窗、红塑料凳与门边小水龙头彩蛋；主厨 Bluey 帮 Bandit / Bingo 打包春卷、面条、饺子、米饭与幸运饼干；每完成 1 单弹出**「咔嚓掰开幸运饼干」**，8 条 4.5 岁亲子小任务语音朗读（如 *"Jump like a kangaroo!"*、*"Give Dad a big hug!"*）。

## 核心玩法与学习设计

- **极简触控**：大圆角食材卡片支持**点一下放入**或**拖入盘中**；每放 1 份即时弹跳并英文报数（*"One!"*, *"Two!"*, *"Three!"*）；点一下盘中食材即可拿出并语音减数（多退少补）。
- **无惩罚防挫败**：按错上菜铃绝不清空盘子，顾客温和提示缺什么或多了什么；连续按错 2 次上菜铃，自动为对应食材亮起**柔和金色呼吸高亮圈**。
- **Dollarbucks 激励**：完成订单赚取 Dollarbucks 金币飞入钱罐，可解锁厨师帽与餐厅装饰贴纸（实时显示在厨房中）。
- **3 档学习模式 + 家长面板**（长按右上角齿轮 `1.2 秒` 防误触打开）：
  - `l1`（默认，4.5 岁启蒙）：1–2 种食材，总数 1–5，慢速语音 + 完整圆点数字提示；
  - `l2`（5 岁进阶）：2–3 种食材，总数最高 8，隐藏直白数字鼓励听英文；
  - `free`（自由过家家）：不限订单自由混搭黑暗料理，触发爸爸 Bandit 爆笑试吃反应；
  - 内置「今日战报」与 `localStorage`（键名 `bluey-bistro-v1`）JSON 导出 / 导入校验与失败回滚。

## 文件结构

```text
game/
  index.html         # 开发入口（模块化加载，亦为打包模板）
  style.css          # 昆士兰阳光粉彩视觉与横屏触控样式
  catalog.js         # 3 场景、15 食材、4 角色、3 档模式与 Dollarbucks 解锁词库
  profile.js         # bluey-bistro-v1 离线存档、今日战报、JSON 导入校验与回滚
  order.js           # L1/L2/Free 订单生成、上菜评估、防挫败高亮与防连点锁
  audio.js           # Web Audio 合成 BGM、Ducking、voiceToken 防串音、离线音频与 TTS 降级
  scenes.js          # 手绘风 SVG 场景、4 角色 5 表情、15 食材、餐具与贴纸
  ui.js              # 触控拖拽/点击交互、对话气泡、1.2s 长按家长面板与商店弹窗
  game.js            # 主状态机与场景彩蛋联动
  record_voices.py   # Edge TTS (en-US-AnaNeural + en-AU-WilliamMultilingualNeural) 离线配音脚本
  pack.py            # Python 3 单遍替换 + </script 转义单文件离线打包器
  audio/             # 离线 MP3 语音目录（运行 record_voices.py 后自动生成）
  preview/
    index.html       # 打包产物：单文件 100% 离线可玩版（可直接拖入 Safari / iPad WKWebView）
tests/
  bistro.mjs         # 纯 Node.js 自动化测试（零外部依赖）
```

## 快速运行与打包

```bash
# 1.（可选）联网安装 edge-tts 后生成童声 + 澳式男声离线 MP3（自动检测 ffmpeg 32kbps 压缩）
pip install edge-tts
python3 game/record_voices.py

# 2. 打包为完全离线单文件 HTML -> game/preview/index.html
python3 game/pack.py

# 3. 运行全部自动化测试
node tests/bistro.mjs
```

直接用浏览器打开 `game/preview/index.html`（或嵌入 iPad WKWebView）即可完全离线游玩。
