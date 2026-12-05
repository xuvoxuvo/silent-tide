# WebGL2 / Three.js r180 Low-Poly 三方库、CC0 资产与架构生态深度调研报告

> **调研目标**：在正式启动《The Fish · 黄金之钟》8 章逐章开发前，系统盘点 **Three.js `0.180.0` + Vite + Strict TypeScript** 技术栈下所有高价值第三方 JS 库、CC0 低模 3D 资产包、真实音频采样库与现代 WebGL 架构方案，明确**“哪些该直接引入、哪些用离线管线借力、哪些保持自研”**，避免重复手搓低效造轮子，同时守住风格统一与性能底线。

---

## 一、核心结论：为什么不能纯手搓，也不能直接生搬外部素材？

1. **纯手搓的边界**：程序化代码极其擅长**数学化自然结构**（地形高度场、平面镜水体、极光星空、波浪草场、简单折纸松与水晶），但在**精细分叉古树、建筑遗址细节（村屋/石拱/断桥/神庙神像/黄金巨钟）、角色剪影、真实录制环境音**上，借助成熟三方库与 CC0 资产能瞬间把细节度与制作速度提升 **5–10 倍**。
2. **直接乱拼外部 `.glb` 的致命风险**：直接加载不同作者的 `.glb` 会导致画风割裂、材质塑料感重、贴图臃肿。
3. **最佳实践——「外部几何骨架 + 统一自定义着色器覆写」混合架构**：
   - 用专业程序化库（如 `@dgreenheck/ez-tree`）或顶级 CC0 套件（**KayKit / Quaternius / Kenney**）获取高质量低模拓扑骨架；
   - 加载 `.glb` 后在运行时通过统一转换器 `stylizeLoadedMesh(gltf.scene)`：**强制转平直切面或烘焙垂直渐变色，再统一覆写为我们的《Ori × Fe》自定义 `ShaderMaterial`（实时月光投影 + 逆光次表面透射 + 3 段大气雾 + Bayer 近镜斑点半透）**！
   - 如此一来，**建模细节达到专业美术师水准，同时画面光影与色板保持 100% 统一**。

---

## 二、五大类可利用三方库与生态资源全盘点

### 类别 A：程序化树木、植被与自然地形库

| 库名 / 仓库 | 安装 / 形式 | 核心能力 | 适配《The Fish》评估 | 结论 |
|---|---|---|---|---|
| **`@dgreenheck/ez-tree`**<br/>[github.com/dgreenheck/ez-tree](https://github.com/dgreenheck/ez-tree) / [eztree.dev](https://www.eztree.dev/) | `npm i @dgreenheck/ez-tree` 或网页端导出 `.glb` | 50+ 精细参数（多级分叉、弯曲扭转、树皮、叶簇分布）、15 套内置树种预设、自动生成 `THREE.LOD`、内置风摆、**支持直接从网页导出 `.glb`**。 | **极高价值！** 特别适合生成**序章湖心巨树**、**第二章扭曲古松/枯木**的真实有机枝干骨架。注意其默认叶子偏写实 billboard，推荐**只取其分叉树干/枝条几何，或从 `eztree.dev` 调好造型导出低模 `.glb` 再套用我们的折纸荧光叶团与自定义 Shader**。 | **强烈推荐（离线导出 `.glb` 或按需生成）** |
| **`simplex-noise`** | `npm i simplex-noise`（~3KB gzip） | 极速、零依赖、可设种子的 2D/3D/4D Simplex 噪声。 | 替代我们手写的简单 valueNoise，用于**第四章鱼鳞沙丘风纹、第五章陡峭山脊侵蚀地形、更自然的多频水波与云雾分布**。 | **强烈推荐（直接引入）** |
| **`three.terrain.js`**<br/>`IceCreamYou/THREE.Terrain` | npm / 参考源码 | 菱形广场算法（Diamond-Square）、侵蚀滤波、地形自动撒点 `ScatterMeshes`。 | 老牌 Three.js 库（部分 API 偏旧版），更适合**借鉴其地形侵蚀滤波与坡度撒点算法**，不必整包引入以免与 Three.js r180 冲突。 | **参考算法，不整包引入** |
| **`proctree.js`**<br/>`supereggbert/proctree.js` | 轻量纯 JS 树生成器 | 无贴图纯几何树干与树枝数据输出。 | 维护较老，功能已被 **`@dgreenheck/ez-tree`** 全面超越。 | **已被 `ez-tree` 替代** |
| **Three.js r180 原生内置 (`three/addons/`)** | **已安装，零新增体积！** | `GLTFLoader`、`DRACOLoader`、`MeshoptDecoder`、`BufferGeometryUtils.mergeGeometries`、`CatmullRomCurve3` + `TubeGeometry`、`LatheGeometry`（车削黄金巨钟！）、`InstancedMesh`。 | **被严重低估的宝库！** 黄金巨钟（`LatheGeometry`）、神庙石柱与拱券、倒木管道、`InstancedMesh` 万人级草场与沙海石碑全部零依赖开箱即用。 | **核心主力（立即全面启用）** |

---

### 类别 B：叙事 3D 文字、几何布尔建模与空间加速

| 库名 / 仓库 | 安装 / 形式 | 核心能力 | 适配《The Fish》评估 | 结论 |
|---|---|---|---|---|
| **`troika-three-text`**<br/>[protectwise/troika](https://github.com/protectwise/troika/tree/master/packages/troika-three-text) | `npm i troika-three-text` | **Three.js 界公认的 3D SDF 文字天花板**：Web Worker 异步解析 `.ttf/.woff` 生成锐利 SDF 贴图，支持自定义 Shader 注入（可实现**随玩家靠近浮现、读罢星尘消散**！），原生支持**中文 CJK**、阴影与深度遮挡。 | **本项目的杀手锏！** 直接完美复刻 **《艾迪芬奇的记忆》** 的 3D 空间浮空叙事台词。针对中文字体体积大的痛点，使用**子集化字体（仅打包全游戏 8 章文案用到的 ~600 个汉字，`.woff2`/`.woff` 体积可压到 `< 80KB`！）**。 | **必选核心库（序章 M0 立即接入）** |
| **`three-mesh-bvh`**<br/>`gkjohnson/three-mesh-bvh` | `npm i three-mesh-bvh` | 为任意 `BufferGeometry` 构建高速 BVH 空间树，让复杂地形/建筑的射线检测、胶囊体碰撞与最近点查询提速 **100 倍以上**。 | 当我们制作**第五章陡峭盘山路、第六章神庙立体阶梯、复杂 `.glb` 断桥与村屋**时，现有网格 AABB 盒子会变得繁琐；接入 `three-mesh-bvh` 可让玩家**直接精准踩在任意倾斜折纸/低模网格表面**！ | **强烈推荐（第一章/第五章立体场景启用）** |
| **`three-bvh-csg`**<br/>`gkjohnson/three-bvh-csg` | `npm i three-bvh-csg` | 基于 `three-mesh-bvh` 的实时高精度 3D 布尔运算（并/交/差集）。 | 极其适合程序化挖出**中空倒木洞、神庙巨型石窗与拱门洞口、断桥缺口、鱼鳃沙海裂谷**，无需手算复杂三角面拼接。 | **按需引入（建筑与洞穴关卡利器）** |

---

### 类别 C：免费 CC0 低模 3D 模型库与 `.glb` 压缩管线

| 资源平台 / 工具 | 协议 | 核心内容与亮点 | 在《The Fish》中的最佳落位 |
|---|---|---|---|
| **KayKit（Kay Lousberg）**<br/>[kaylousberg.itch.io](https://kaylousberg.itch.io/) | **100% CC0**（免署名、可商用） | 原生提供极干净的 **`.gltf/.glb`**！包含 *Forest Nature Pack*、*Dungeon Pack*、*Medieval/Village Props*、*Adventurers（带骨骼动画）*。极简规整的低模切面，非常适合覆写我们的折纸着色器。 | **第一章村落建筑/围墙/木屋**、**第三章石桥/护栏**、**第六章神庙立柱与遗迹**、**静态/微动村民剪影**。 |
| **Quaternius**<br/>[quaternius.com](https://quaternius.com/) | **100% CC0** | 行业最全风格化低模合集：*Ultimate Nature Pack（150+ 树/岩/沙漠植物/雪松）*、*Fantasy Props*、*Animals*。在 Poly Pizza 上可直接下载现成 `.glb`。 | **第二章多样树种/枯木/岩石**、**第四章沙海风化骨骸与荒漠石柱**、**第五章雪峰松岩**。 |
| **Kenney**<br/>[kenney.nl](https://kenney.nl/) | **100% CC0** | 风格极度统一的 *Nature Kit*、*Castle/Fantasy Kit*、*Graveyard/Ruins Kit*（社区有现成 GLB 转换包）。 | 村落石径、古井、门楼、灯柱等叙事小件补密度。 |
| **Poly Pizza**<br/>[poly.pizza](https://poly.pizza/) | 多为 **CC0 / CC-BY**（可按协议筛选） | 最大的低模 `.glb` 单件搜索引擎，一键下载单个 `.glb`。 | 快速精准补齐单个核心叙事件（如**古船残骸、古代风铃、鸟类/鱼类精致低模、无面神像参考体**）。 |
| **`@gltf-transform/cli` + `MeshoptDecoder`** | MIT（开发期 CLI 工具） | `gltf-transform optimize` 一键裁剪冗余节点、合并材质并执行 **Meshopt / Draco 几何压缩**（通常将 `.glb` 压缩 **70–85%**）；搭配 `three/addons/libs/meshopt_decoder.module.js` 实现毫秒级加载。 | **标准资产入库门禁**：任何外部 `.glb` 放进 `public/models/` 前先跑一遍 `gltf-transform` 压缩，保证网页首屏秒开。 |

---

### 类别 D：物理、生物 AI 集群、镜头与动画库

| 库名 | 定位 | 是否适合《The Fish》 | 决策 |
|---|---|---|---|
| **`@dimforge/rapier3d-compat`** | Rust 编译的 Wasm 高性能刚体物理引擎 | 《The Fish》是**第一人称步行解谜叙事游戏**，不需要复杂车辆/堆叠刚体碰撞。引入 ~1.5MB Wasm 会显著拖慢网页首屏；反而是 **`three-mesh-bvh` 胶囊体碰撞** 仅几十 KB 就足够精准稳定。 | **暂不引入**（用 `three-mesh-bvh` + 现有 `physics` 替代） |
| **`yuka`** | 纯 TS 游戏 AI 库（Boids 集群、路径跟随、状态机） | 非常适合控制**成群游动的白色光鱼（序章/终章鱼群流！）**、**灵鸟编队**、**黑暗森林巡逻寂静者的视线与听声寻路**。零渲染依赖、体积小、纯 ESM。 | **推荐引入（用于光鱼集群与第二章寂静者 AI）** |
| **`gsap`**（或轻量自研缓动） | 时间轴动画与镜头运镜 | 做《艾迪芬奇的记忆》式的**章节无缝转场、石碑升起、黄金钟摇摆冲击波、3D 文字淡入消散**时间轴极其顺手。也可继续用轻量纯 TS 时间轴保持零外包膨胀。 | **可选（需要复杂多轨剧情演出时引入）** |

---

### 类别 E：音频库与免费真实录音采样来源（解决“80→95 分最大音效短板”）

| 工具 / 来源 | 协议与注意项 | 用途与落位 |
|---|---|---|
| **自研 `fe-audio.ts` 混合引擎**（已具备 2.4s 立体声森林卷积混响 + `manifest.json` 采样加载） | 零依赖，已完全契合本项目 | 无需额外引入 `howler.js`（原生 WebAudio + `ConvolverNode` + `PannerNode` 对 3D 空间化回声捉迷藏更灵活可控）。 |
| **Freesound（严格勾选 CC0 筛选）** | **CC0**（逐条确认标注） | 补齐**最缺的乐器与自然真录音**：空灵竖琴单音（C/D/E/G/A 五声音阶，可一键合成所有共鸣与回唱！）、古刹宏大铜钟声（第七章黄金钟）、真实北欧林风、真实山涧水流。 |
| **Kenney Foley & Impact Packs** | **100% CC0** | 补齐草地、木桥、石阶、踩水等高频拟音脚步底材。 |
| **Sonniss GDC Annual Game Audio Bundles** | **免版税商用（非严格 CC0：不可二次分发原始音频包）** | 3A 级环境音与真实拟音宝库；若项目开源到公开仓库，**优先使用纯 CC0 音频**以免分发协议冲突。 |

---

## 三、《The Fish》推荐最终技术架构（轻量、高美感、零冗余）

```mermaid
flowchart TB
    subgraph Assets["资产来源层（开发期 & 静态资源）"]
      A1["eztree.dev / ez-tree<br/>生成自然分叉古树 .glb"]
      A2["KayKit / Quaternius / Poly Pizza<br/>筛选 CC0 村屋/石桥/遗迹 .glb"]
      A3["gltf-transform CLI<br/>统一 Meshopt 压缩入库 public/models/"]
      A4["Freesound / Kenney CC0<br/>真实录音采样入库 public/audio/fe/"]
      A5["子集化中文字体 (<80KB .woff)<br/>供 3D 空间浮空台词使用"]
    end

    subgraph Runtime["WebGL2 运行时架构（Three.js 0.180.0 + Vite + Strict TS）"]
      R1["通用渲染内核 src/engine/<br/>HDR + 6-Mip Bloom + SSAO + ACES + PCSS"]
      R2["统一风格化覆写管线 fe-stylizer.ts<br/>把外部 .glb 统一转为 Ori x Fe 折纸光影材质"]
      R3["troika-three-text<br/>艾迪芬奇式 3D 空间浮空叙事文字"]
      R4["three-mesh-bvh + simplex-noise<br/>高精度地形/复杂建筑步行碰撞与地貌噪声"]
      R5["yuka（可选）<br/>光鱼 Boids 鱼群流 & 寂静者听声巡逻 AI"]
      R6["真实平面镜水体 + 2.4s 卷积混响音频"]
    end

    A1 & A2 --> A3 --> R2
    A4 --> R6
    A5 --> R3
    R2 & R3 & R4 & R5 & R6 --> R1
```

### 立即采纳优先级清单（ROI 排序）

| 优先级 | 引入项 | 投入成本 | 带来的游戏完成度飞跃 |
|---|---|---|---|
| **P0（序章前立即装）** | **`troika-three-text`** + 子集化中文字体 | 低（~1 小时封装） | 立刻实现 **《艾迪芬奇的记忆》级 3D 空间浮空台词**，告别廉价字幕框。 |
| **P0（序章前立即装）** | **`simplex-noise`** + 原生 `GLTFLoader` + 统一 `stylizeLoadedMesh` 覆写器 | 低（~1.5 小时） | 彻底打通“**外部低模 `.glb` 资产 + 统一 *Ori × Fe* 折纸荧光着色器**”工业化管线。 |
| **P1（第一章/第二章前）** | **`@dgreenheck/ez-tree`**（或 `eztree.dev` 导出）+ **KayKit / Quaternius CC0 资产包** | 中（筛选+压缩 15–20 个核心件） | 树干造型、村屋、石桥、神庙立柱与神像细节度直接从“代码几何”跃升至专业独立游戏水准。 |
| **P1（第一章前）** | **Freesound / Kenney CC0 真实音频采样**（风/水/脚步/竖琴/大钟 12 段） | 低（直接放入 `public/audio/fe/`） | 听觉完成度瞬间从 65 分飙升到 92 分。 |
| **P2（第二/五章立体场景）** | **`three-mesh-bvh`** + **`yuka`** | 中 | 任意斜坡/断桥/螺旋山路精准踩踏碰撞 + 震撼的**百条白色光鱼群流（Boids）**环绕巨树与黄金钟。 |
