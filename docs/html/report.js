/* Interactive logic for Vein Breaker offline architecture & visual polish guide */
(function () {
  'use strict';

  var PIPELINE_PASSES = [
    {
      id: 'pre-planar',
      idx: '00',
      name: 'Pre-Pass：水洼平面反射与阴影视椎拟合',
      input: '主相机视图矩阵 + Apron 水洼高度',
      output: 'planar.target (2D 镜像反射贴图)',
      source: 'src/ground/asphalt.ts · src/render/shadow-patch.ts',
      opengl: 'FBO 绑定镜面反射 ColorTexture，沿 Y=0 平面翻转虚拟相机 Pitch，开启 ClipPlane 裁剪水面以下像素。',
      unity: 'URP ScriptableRenderPass / PlanarReflectionRenderer 在渲染主场景前额外 RenderWithShader。',
      unreal: 'Planar Reflection Actor + Directional Light Stationary Shadow Frustum Fitting。',
      trick: '只在室外地面积水时开启一次半分辨率重绘（跳过阴影与自身水面），再让沥青材质根据 Puddle Mask 采样镜像纹理 + 波纹法线扰动。对视觉真实感的提升远大于 SSR 在掠射角的边缘缺失问题。',
      code: 'gl_reflect: refCam.position.y = -cam.position.y;\nfitSunShadowFrustum(sun, minBounds, maxBounds); // 紧贴场景包围盒最大化阴影纹素密度'
    },
    {
      id: 'hdr-world',
      idx: '01',
      name: '主世界 HDR Pass（PCSS 软阴影 + IBL + PBR 补丁）',
      input: 'scene(LAYER_WORLD) + sun.shadow.map + envMap/interiorEnv',
      output: 'hdrTarget (HalfFloat RGBA + DepthTexture + MSAA)',
      source: 'src/render/index.ts · src/render/shadow-patch.ts · src/mats/surface-patch.ts',
      opengl: '渲染到 RGBA16F Framebuffer；通过修改 Fragment Shader 片段注入世界坐标噪声与接触硬化软阴影。',
      unity: 'URP Deferred/Forward+ HDR CameraTarget；Custom ShadowCaster + Lit Shader Graph World-Space Node。',
      unreal: 'BasePass 写入 SceneColor (FP16) + SceneDepth；Material Function WorldAlignedTexture + Virtual Shadow Maps。',
      trick: '不从头手写 PBR 光照公式，而是用 onBeforeCompile 在 Three.js MeshStandardMaterial 的 #include 锚点精确插入“世界空间污渍、雨水湿润压暗 roughness、边缘磨损与 PCSS 软阴影”。',
      code: 'onBeforeCompile(shader): 在 #include <roughnessmap_fragment> 之后削减粗糙度并叠加雨痕;\n在 #include <shadowmap_pars_fragment> 注入 Blocker Search + Poisson 采样半径缩放。'
    },
    {
      id: 'viewmodel',
      idx: '02',
      name: '第一人称 ViewModel 双相机深度隔离 Pass',
      input: 'viewCamera (LAYER_VIEW) + hdrTarget 同一颜色/深度缓冲',
      output: 'hdrTarget (gl.depthRange(0, 0.05))',
      source: 'src/render/index.ts (L367-L391)',
      opengl: 'glDepthRange(0.0, 0.05) 压缩近裁剪区间，直接把手臂与枪械画在当前 FBO 最前端，绝不清除色彩缓冲。',
      unity: 'Camera Stacking：Overlay Camera 只渲染 ViewModel Layer，或使用 Shader OffsetZ。',
      unreal: 'Foreground Depth Priority Group / Separate FOV Material Offset（防止贴墙穿模）。',
      trick: '共享同一个 HDR Color Target，让枪口火光、金属高光也同样进入后续 Bloom 和 ACES ToneMapping；并根据玩家是否走进棚屋自动切换室外天空与室内烘焙 Probe。',
      code: 'gl.depthRange(0, 0.05);\nrenderer.render(scene, viewCamera);\ngl.depthRange(0, 1);'
    },
    {
      id: 'depth-half',
      idx: '03',
      name: 'Pass 1：Half-Res 深度线性化',
      input: 'hdrDepthTex (非线性硬件 Z)',
      output: 'rt.depthHalf (半分辨率线性 View-Space 深度)',
      source: 'src/render/post-pipeline.ts · src/render/post-glsl.ts (DEPTH_HALF_FRAG)',
      opengl: 'gl_FragDepth 反投影公式：z_view = (near * far) / (far - d * (far - near))，写入 R16F。',
      unity: 'URP DepthNormals / _CameraDepthTexture LinearEyeDepth() 降采样 Pass。',
      unreal: 'DownsampleSceneDepth / ConvertFromDeviceZ。',
      trick: 'SSAO 与 Volumetric Fog 都只需要 1/4 像素量（半宽×半高）就能获得干净平滑的低频效果，先算一次线性深度避免后续两个 Pass 重复解码。',
      code: 'rt.depthHalf = 0.5x Width × 0.5x Height; // 节省 75% 带宽与着色器纹理查找'
    },
    {
      id: 'ssao',
      idx: '04',
      name: 'Pass 2：半分辨率 SSAO + 双边滤波',
      input: 'rt.depthHalf + 法线重建',
      output: 'rt.aoA (去噪后的屏幕空间环境光遮蔽)',
      source: 'src/render/post-pipeline.ts (aoMat + blurAoMat)',
      opengl: '基于深度导数 dFdx/dFdy 重建视图法线，半球随机核采样 + Separable Bilateral Blur。',
      unity: 'URP Screen Space Ambient Occlusion Renderer Feature (Depth Only 模式)。',
      unreal: 'PostProcess Screen Space AO (SSAO) + Temporal/Bilateral Filter。',
      trick: '双边滤波利用深度差权重保留集装箱折角、脚底与地面交界处的硬朗接触阴影，避免常见低分辨率 AO 的“黑边晕染”。',
      code: 'aoMat -> rt.aoA -> blurAoMat(X) -> rt.aoB -> blurAoMat(Y) -> rt.aoA'
    },
    {
      id: 'volfog',
      idx: '05',
      name: 'Pass 3：半分辨率体积雾（Volumetric Fog）',
      input: 'rt.depthHalf + sun.shadow.map + interiorBoxes[0]',
      output: 'rt.volA (阴影感知体积散射 + 室内浮尘)',
      source: 'src/render/post-pipeline.ts (volMat + blurVolMat)',
      opengl: 'Ray-marching 沿视线步进采样 Sun ShadowMap，叠加 Henyey-Greenstein 相函数前向散射。',
      unity: 'HDRP Volumetric Fog / URP Custom Volumetric Light Raymarch Pass。',
      unreal: 'Exponential Height Fog 勾选 Volumetric Fog（受 Directional Light Shadowmap 遮蔽）。',
      trick: '用交错抖动（Interleaved Gradient Noise）隐藏低步数条纹，再用双边滤波抹平；还能针对棚屋包围盒 insideBox 单独注入更浓郁的室内灰尘介质。',
      code: 'if (insideBox) density += TUNE.volInteriorDust;\n// 穿过屋顶破洞的光柱立刻具有“丁达尔体积感”'
    },
    {
      id: 'composite',
      idx: '06',
      name: 'Pass 4：AO 与体积雾 HDR 合成',
      input: 'hdrTarget + rt.aoA + rt.volA',
      output: 'rt.scene (含体积光散射与接触阴影的 HDR 缓冲)',
      source: 'src/render/post-pipeline.ts (COMPOSITE_FRAG)',
      opengl: 'Fullscreen Quad 读取 Half-Res AO/Fog 做双边上采样（Depth-Aware Upsample）混合回场景。',
      unity: 'URP Combine Pass / Custom Blit Shader。',
      unreal: 'Translucency / VolumetricFog Apply onto SceneColor。',
      trick: '先合成体积光再做 Bloom 和 ToneMapping，使得阳光穿雾产生柔和泛光与自然曝光过渡，完全符合摄影物理管线顺序。',
      code: 'hdr = hdr * mix(1.0, ao, aoStrength) * fogTransmittance + fogInscatter;'
    },
    {
      id: 'motion-blur',
      idx: '07',
      name: 'Pass 5：相机重投影动态模糊（Motion Blur）',
      input: 'rt.scene + hdrDepthTex + InvViewProj × PrevViewProj',
      output: 'rt.motion (高速甩枪/冲刺微模糊)',
      source: 'src/render/post-pipeline.ts (MOTION_BLUR_FRAG)',
      opengl: '通过当前片元深度重建世界位置，乘上一帧 ViewProj 得到屏幕空间速度矢量并沿线采样。',
      unity: 'URP Motion Blur (Camera Motion Only 模式)。',
      unreal: 'Camera Velocity Motion Blur (1/190s 快门比例限制)。',
      trick: '用 uShutter = min(0.5, 1/190 / dt) 限制最大拖影，既给转身/后坐带来电影感，又不至于在低帧率下糊成一片影响 FPS 瞄准。',
      code: 'vec4 prevClip = uPrevViewProj * worldPos;\nvec2 vel = (curUV - prevUV) * uShutter;'
    },
    {
      id: 'bloom-streak',
      idx: '08',
      name: 'Pass 6：6 级 Karis Bloom + 变形镜头横向拉丝',
      input: 'rt.scene / rt.motion',
      output: 'rt.up[0] (柔和泛光) + rt.streakB (水平拉丝) + rt.dirt',
      source: 'src/render/post-pipeline.ts (bloomDownMat / bloomUpMat / streakMat)',
      opengl: 'Call of Duty: Advanced Warfare 经典的 13-tap 降采样 + Karis Average 抑制高光闪烁，6 层金字塔上采样叠加。',
      unity: 'URP/HDRP Bloom（13-tap Tent Filter）+ Lens Dirt 贴图。',
      unreal: 'Unreal Bloom Method = Standard + Anamorphic Streak（水平变形镜头高光）。',
      trick: '专门对 down[2] 提取阈值做两次大步长水平模糊产生“宽银幕变形镜头拉丝”，枪口焰和吊灯立刻自带电影感。',
      code: 'for (i = 0..5) bloomDown(rt.down[i]); // Karis average 防萤火虫噪点\nfor (i = 4..0) bloomUp(rt.up[i]);\nstreakMat(rt.down[2]) -> rt.streakA -> rt.streakB;'
    },
    {
      id: 'adapt-grade-fxaa',
      idx: '09',
      name: 'Pass 7~9：自动曝光 + ACES/AgX 调色 + FXAA 锐化颗粒',
      input: 'Bloom 结果 + 1×1 rt.adapt + 太阳屏幕遮挡',
      output: '默认屏幕缓冲 (0) —— 最终 sRGB 图像',
      source: 'src/render/post-pipeline.ts (adaptMat / gradeMat / finalMat)',
      opengl: '1x1 Ping-Pong FBO 计算指数平滑人眼适应；ACES+AgX 曲线压制过曝颜色偏移；最后 FXAA + 胶片颗粒抑制色带。',
      unity: 'PostProcess Eye Adaptation + ACES Tonemapping + Vignette/CA + FXAA。',
      unreal: 'Auto Exposure Histogram/Basic + ACES Filmic Tonemapper + Film Grain / Dither。',
      trick: '最后一步加极轻微的 Unsharp 锐化与 8-bit 抖动颗粒，一扫 WebGL 低分辨率纹理常有的“塑料柔焦感”和暗部色阶断层。',
      code: 'gradeMat: ACES+AgX Tonemap -> LDR target;\nfinalMat: FXAA + Unsharp Mask + Film Grain + Blue-Noise Dither -> Screen'
    }
  ];

  var SECRETS = [
    {
      id: 'wetness',
      tab: '1. 湿润感与水洼反射',
      title: '为什么地面像“湿透的真柏油”而不是一张平贴图？',
      img: 'assets/03-puddle.png',
      caption: '实机截图 03-puddle.png：柏油微颗粒 + Puddle Mask 平滑水洼 + 镜像反射 + 雨滴涟漪法线',
      file: 'src/ground/heightfield.ts · src/ground/asphalt.ts · src/mats/surface-patch.ts',
      points: [
        '<strong>双层高度场掩码（Mask Texture）</strong>：预先在 CPU 算好 1024×1024 积水深度场，低洼处积水抹平表面微凹凸，边缘呈现潮湿渗透渐变。',
        '<strong>物理湿润法则（Porosity / Wetness）</strong>：浸水区域先降低漫反射 Albedo（光线被水膜多次内反射吸收），同时把 Roughness 猛降到接近 0.05，高光骤然锐利。',
        '<strong>真平面反射 + 动态雨点涟漪</strong>：水洼直接采样 Planar Reflector 镜像纹理，并叠加多层同心圆展开的涟漪法线，哪怕站在原地也能看到集装箱倒影被雨点打碎。',
        '<strong>全场景统一淋湿与遮蔽</strong>：在材质注入 Patch 中检查 interiorBoxes，一旦物体/地面位于铁皮棚屋内就自动干燥，屋外则统一被雨水打湿。'
      ],
      takeaway: 'Unity/UE 对应启示：哪怕没有 RTX 光追反射，只要做好“粗糙度下降 + 漫反射压暗 + 局部平面镜像 + 涟漪法线”，玩家第一眼就能感受到强烈环境氛围。'
    },
    {
      id: 'procedural-mats',
      tab: '2. GPU 烘焙材质与三平面补丁',
      title: '零外部 PNG 贴图，靠 GPU 离屏烘焙出 30+ 种 PBR 材质',
      img: 'assets/show-mats.png',
      caption: '实机截图 show-mats.png：?show=mats 展台实拍——混凝土、波纹钢、防滑花纹板、轮胎、漆面、砖墙等全部由 Shader 烘焙',
      file: 'src/mats/baker-glsl.ts · src/mats/index.ts · src/mats/surface-patch.ts',
      points: [
        '<strong>启动时 GPU MRT 一次烘焙</strong>：用程序化噪波 Shader 画出 Albedo + Height/Roughness/Metalness，再用 <code>NORMAL_FROM_HEIGHT_SHADER</code> 从高度图 Sobel 求导生成切线空间法线贴图，运行期零开销。',
        '<strong>onBeforeCompile 世界空间防重复</strong>：建筑与大面积地面都会贴图重复，Patch 按世界坐标叠加大尺度宏变化（Macro Variation）与底部污渍，彻底消灭“贴图平铺网格感”。',
        '<strong>同款材质实例高度复用</strong>：所有容器、护栏、墙壁按材质配方表（<code>MATERIAL_RECIPES</code>）共享着色器变体，避免触发数百次 WebGL 着色器编译卡顿。',
        '<strong>Canvas 程序化工业贴花与钢印字体</strong>：集装箱序列号、危险品标志、铁锈流痕全部用 Canvas2D 缓存生成带磨损噪点的 Decal 贴花。'
      ],
      takeaway: '给 Vein Breaker 挖矿改造的直接价值：不同矿脉损伤档位、矿石表面结晶纹理和洞壁风化都可以走同一套 GPU 烘焙 + 状态档位复用管线，体积几乎为零。'
    },
    {
      id: 'lighting-pcss',
      tab: '3. 大气、IBL 探针与 PCSS 软阴影',
      title: '灰暗雨港却不死黑：天空烘焙 IBL + 室内探针 + 接触硬化阴影',
      img: 'assets/show-render.png',
      caption: '实机截图 show-render.png：阴影接触部分锐利清晰，远离投射物逐渐晕开柔和（PCSS），暗部仍有冷蓝天光回弹',
      file: 'src/render/sky-shader.ts · src/render/shadow-patch.ts · src/render/index.ts',
      points: [
        '<strong>PMREM 天空环境光照（IBL）</strong>：先渲染程序化阴天雷暴穹顶，再用 <code>PMREMGenerator</code> 转成辐射度立方体贴图，让所有金属/湿表面立刻拥有准确的天光高光。',
        '<strong>室内独立环境探针（Interior Probe）</strong>：关卡加载完毕后在棚屋内部拍一张专属 CubeCamera + PMREM，走进室内瞬间从冷蓝天光平滑切换成温暖工业灯光。',
        '<strong>PCSS 接触硬化软阴影</strong>：改造 Three.js 内置 PCF 阴影片元，先做 Blocker Search 找遮挡距离，贴地处半影极细、高处轮廓柔和自然。',
        '<strong>动态雷暴闪光 + 1×1 自动曝光</strong>：闪电瞬间抬高天空亮度与雾效散射，人眼适应 Pass 在 0.1~0.5 秒内慢慢压回曝光，沉浸感拉满。'
      ],
      takeaway: '很多 3D 独立游戏画面“发灰/塑料”，90% 是因为只有一盏平行光 + 常数 AmbientLight。真正撑起立体感的是 PMREM 天光与接触阴影。'
    },
    {
      id: 'procedural-props',
      tab: '4. 雕刻级道具建模与合批优化',
      title: '36 类高精度道具全部代码生成，还能将几百个物件压到低 DrawCall',
      img: 'assets/show-props.png',
      caption: '实机截图 show-props.png：?show=props 展台实拍——集装箱、叉车、柴油发电机、IBC 吨桶、沙袋、轮胎堆全部来自 src/props/',
      file: 'src/props/builder-core.ts · src/props/sculpt-core.ts · src/props/structures.ts · cargo.ts · equipment.ts',
      points: [
        '<strong>倒角盒（BevelBox）与放样曲面（Loft）</strong>：高光抓边缘！哪怕只给立方体棱角加 8mm~12mm 倒角（<code>p3</code> / <code>Ge</code> / <code>eo</code>），高光立刻像真钢板一样出现犀利反光带。',
        '<strong>顶点颜色烘焙 AO + 底部溅泥</strong>：<code>SculptBuilder (Kn)</code> 在合并几何体时遍历顶点法线 Y 分量与离地高度 <code>y &lt; 0.2m</code>，自动把靠近地面的缝隙压暗偏暖褐色，自带永久不耗性能的环境光遮蔽！',
        '<strong>按材质分桶合并（Static Batching）</strong>：同道具内数十个螺栓、钢管、护栏在提交前按材质与阴影标志合批成一个 <code>BufferGeometry</code>，把几千个零件压成几个 DrawCall。',
        '<strong>结构变体与尺寸表契约</strong>：<code>PROP_SIZES</code> 同时驱动建模尺寸与物理 AABB/胶囊碰撞盒生成，杜绝“模型跟碰撞箱对不上”的穿墙 Bug。'
      ],
      takeaway: '高完成度秘诀：写小而精的“倒角/车削/放样/顶色烘焙”几何基元工具库，代码造出来的道具不仅可控可随机，而且天然自带精准碰撞体。'
    },
    {
      id: 'particles-rain',
      tab: '5. 实例化粒子池与零 GC 特效',
      title: '上万滴雨丝、火花、弹壳与碎屑稳定满帧，靠对象池与 InstancedMesh',
      img: 'assets/show-fx.png',
      caption: '实机截图 show-fx.png：?show=fx 展台实拍——火星飞溅、烟雾翻滚、抛壳与地面弹坑统一由实例化粒子池驱动',
      file: 'src/fx/particles.ts · src/fx/textures.ts · src/ground/rain.ts',
      points: [
        '<strong>全池化预分配（Zero-GC Update）</strong>：弹壳、火花、碎石、烟雾全部在初始化阶段建好固定容量的 <code>THREE.InstancedMesh</code>，主循环只原地改写矩阵和颜色缓冲，绝不 <code>new Object3D()</code>。',
        '<strong>程序化软粒子/火花纹理集</strong>：由 2D Canvas 运行期生成径向烟雾图集、火焰火花、十字星芒与水花贴图，避免纹理加载闪烁。',
        '<strong>GPU 跟随玩家区的雨丝</strong>：雨滴只在相机周围固定包围盒内通过顶点着色器做模运算循环下落，并读取地形高度图在撞击地面或棚屋屋顶瞬间隐藏。',
        '<strong>多层次打击微反馈</strong>：一次开火命中包含“枪口光+烟雾+曳光弹+火花+墙面贴花+物理抛壳”至少 5 层叠加，让每次射击都有扎实物理反馈。'
      ],
      takeaway: '做肉鸽挖矿（Vein Breaker）碎石飞溅、磁吸矿石颗粒流与爆破烟尘时，这套 zero-GC InstancedMesh 粒子池可以直接拿来升级使用。'
    },
    {
      id: 'viewmodel-feel',
      tab: '6. 第一人称枪械弹簧手感',
      title: '让武器像拿在真人手里的物理重量：双相机深度层 + 二阶弹簧动力学',
      img: 'assets/04-weapon.png',
      caption: '实机截图 04-weapon.png：金属枪身反射、第一人称战术手套手臂细节与零穿墙近景清晰度',
      file: 'src/weapon/ · src/player/ · src/render/index.ts',
      points: [
        '<strong>独立 ViewCamera + 深度压缩 [0, 0.05]</strong>：第一人称手臂/武器使用窄 FOV 单独绘制并压缩深度范围，贴脸看集装箱也不会“半截枪管插进墙里”。',
        '<strong>多层程序化姿态叠加（Procedural Animation）</strong>：Walk Head-Bob + 鼠标甩动滞后（Sway） + 开镜缩放（ADS Lerp） + 弹簧阻尼后坐力（Recoil Spring）全靠物理弹簧驱动，比死板播放动画片段跟手得多。',
        '<strong>独立手臂手套与换弹动作编排</strong>：在无骨骼绑定的轻量级模型上通过关节锚点插值实现拉栓换弹、倾斜检视与受击晃动。',
        '<strong>可预测的散布与屏幕微震</strong>：配合 Motion Blur 与 Chromatic Aberration 微冲量，不开大屏幕数值就能感到后坐冲击力。'
      ],
      takeaway: 'Vein Breaker 计划将武器改为“电磁凿岩枪 + 磁吸回收模式”，可直接复用这里的 ViewModel 独立深度的弹簧手臂与多层动作叠加体系。'
    },
    {
      id: 'enemies-combat',
      tab: '7. 程序化骨骼敌人与物理受击',
      title: '程序化多节体拼接 + 命中部位判定与肢体响应',
      img: 'assets/show-enemies.png',
      caption: '实机截图 show-enemies.png：?show=enemies 展台实拍——程序化拼装巡逻/突击单位，支持精确命中盒与材质状态切换',
      file: 'src/enemies/ · src/combat/',
      points: [
        '<strong>关节层次驱动行走步态</strong>：利用三角函数步态周期与地形高度探测调整腿部摆动和躯干倾角，无需外部骨骼动画文件。',
        '<strong>多区域 Hitbox 与材质闪白受击</strong>：区分头部暴击倍率与躯干命中，配合命中瞬间微停顿/火花/受击反向倾斜反馈。',
        '<strong>巡逻-警戒-追击状态机</strong>：结合空间哈希障碍检测与视线遮挡判断，在有限 CPU 预算内稳定驱动数十个单位。',
        '<strong>可复用 AI 框架</strong>：状态机与受击反馈机制在 Phase 2 可直接演进为矿洞晶甲虫/自爆钻虫。'
      ],
      takeaway: '对于小型网页团队而言，程序化关节结构 + 精准 Hitbox 迭代速度远快于从零制作 Maya/Blender 骨骼并维护大量动画状态机。'
    },
    {
      id: 'audio-qa',
      tab: '8. 离线音频合成与自动化回归门禁',
      title: '真正的工程质感：Zero-Asset 音效混音台 + Playwright 像素防退化测试',
      img: 'assets/02-apron.png',
      caption: '实机截图 02-apron.png：每次模块拆分后必须经过 13 组固定随机种子帧（diff < 1%, 实际 0.000%）全部通过才可合并',
      file: 'src/audio/ · tools/verify-visual.mjs · src/main.js (?show= / ?bench=1)',
      points: [
        '<strong>OfflineAudioContext 离线预合成波形</strong>：启动时在内存生成枪声瞬态、金属碰撞、脚步湿泥声、海风与雨声白噪滤波、甚至脉冲响应混响（Convolver IR），完全零外部 MP3 下载失败风险。',
        '<strong>5 总线（Master/Music/SFX/Ambience/UI）与闪避侧链</strong>：开火时瞬态压低环境声，走进室内自动拉高混响湿声比。',
        '<strong>?show= 独立子系统展台路由</strong>：把 render / mats / props / ground / fx / weapon / enemies 各自拆成独立可参观测试场景，开发调参效率翻倍。',
        '<strong>Playwright 固定时间步长视觉门禁</strong>：用 <code>?seed=4207&dt=0.016667&noaudio=1</code> 锁定随机性与步长，重构 TypeScript 期间一旦不小心写错某行着色器参数立刻报错拦截。'
      ],
      takeaway: '做复杂工程重构最怕“隐性画面降级”——把测试基础设施先搭建好，才能敢放心大刀阔斧拆模块、升级到 TypeScript。'
    }
  ];

  var GALLERY_SHOTS = [
    {
      src: 'assets/01-title.png',
      title: '01 · 码头开场全景（雨港黄昏主视点）',
      tag: 'HDR + Volumetric Fog',
      desc: '验证天空 PMREM、远景海雾、体积散射光感与大场景层次。'
    },
    {
      src: 'assets/02-apron.png',
      title: '02 · 堆场货区中景（钢构/集装箱集群）',
      tag: 'Static Batching + PCSS',
      desc: '展示集装箱波纹壁、吊机远景、湿沥青车道线与接触硬化软阴影。'
    },
    {
      src: 'assets/03-puddle.png',
      title: '03 · 湿润沥青与水洼平面反射特写',
      tag: 'Planar Reflector + Ripples',
      desc: '核心质感来源：积水高低掩码、倒影清晰度与微粗糙度过渡。'
    },
    {
      src: 'assets/04-weapon.png',
      title: '04 · 第一人称手臂与武器深度隔离视图',
      tag: 'Dual Camera [0, 0.05]',
      desc: '验证 ViewCamera 窄 FOV、室内外 IBL 填充光以及手套金属微反射。'
    },
    {
      src: 'assets/show-render.png',
      title: '05 · 渲染管线展台 (?show=render)',
      tag: 'PCSS + SSAO + Tonemap',
      desc: '标准球体/立方体测试光影对比、SSAO 墙角接触阴影与高光过渡。'
    },
    {
      src: 'assets/show-mats.png',
      title: '06 · GPU 烘焙 PBR 材质墙 (?show=mats)',
      tag: 'MRT Normal + Triplanar',
      desc: '集中对比三十余种程序化材质的 Albedo、Roughness、Metalness 与凹凸细节。'
    },
    {
      src: 'assets/show-ground.png',
      title: '07 · 地面系统展台 (?show=ground)',
      tag: 'Apron + Ocean + Rain',
      desc: '独立检视潮汐海面波形、码头边缘裙边以及降雨涟漪掩码。'
    },
    {
      src: 'assets/show-fx.png',
      title: '08 · 粒子特效展台 (?show=fx)',
      tag: 'InstancedMesh Pool',
      desc: '零 GC 对象池驱动火星、曳光弹轨迹、烟雾与碎屑喷射表现。'
    },
    {
      src: 'assets/show-props.png',
      title: '09 · 程序化道具展台 (?show=props)',
      tag: '36 Procedural Props',
      desc: '全量 36 类港口工业道具同框展示，包含顶色 AO 烘焙与工业贴花。'
    },
    {
      src: 'assets/show-enemies.png',
      title: '10 · 程序化敌人单位展台 (?show=enemies)',
      tag: 'Procedural Rig + Hitbox',
      desc: '无需外部骨骼文件的模块化机器人拼装与多部位碰撞受击检测。'
    }
  ];

  var TS_MODULES = [
    {
      dir: 'src/core/*.ts',
      badge: '底座与契约层',
      files: ['types.ts', 'config.ts', 'events.ts', 'rng.ts', 'stubs.ts', 'geometry.ts'],
      desc: '统一定义 GameContext 接口契约、Mulberry32 确定性 PRNG、静态几何合并 (mergeStaticGroup) 与 ?show= 展台降级桩。'
    },
    {
      dir: 'src/render/*.ts',
      badge: 'WebGL2 渲染管线',
      files: ['index.ts', 'sky-shader.ts', 'shadow-patch.ts', 'post-glsl.ts', 'post-pipeline.ts'],
      desc: '管理双相机 HDR 渲染、PMREM 天空与室内探针、PCSS 软阴影注入、动态分辨率预算与 9-Pass 电影级后处理。'
    },
    {
      dir: 'src/mats/*.ts',
      badge: '材质烘焙与 Patch',
      files: ['index.ts', 'baker-glsl.ts', 'decals.ts', 'surface-patch.ts'],
      desc: '启动期 GPU 烘焙 29 套程序化纹理集、Sobel 法线推导、Canvas 工业贴花缓存，以及向 StandardMaterial 注入世界坐标潮湿/磨损。'
    },
    {
      dir: 'src/ground/*.ts',
      badge: '湿地/水洼/海洋/雨',
      files: ['index.ts', 'heightfield.ts', 'asphalt.ts', 'ocean.ts', 'rain.ts'],
      desc: '生成积水深度场、实时水洼平面反射 Pre-Pass、多频率 Gerstner/复合波海面与相机空间 GPU 循环雨幕。'
    },
    {
      dir: 'src/fx/*.ts',
      badge: '实例化粒子与纹理',
      files: ['index.ts', 'particles.ts', 'textures.ts'],
      desc: '提供弹壳、火星、烟雾、粉尘、弹坑与水花实例化池，零运行时堆内存分配保证流畅战斗帧率。'
    },
    {
      dir: 'src/props/*.ts',
      badge: '程序化道具工厂 (36 种)',
      files: ['registry.ts', 'builder-core.ts', 'sculpt-core.ts', 'structures.ts', 'cargo.ts', 'equipment.ts'],
      desc: '提供倒角盒、放样板、波纹波形、MeshBuilder 合批与 SculptBuilder 顶点 AO 烘焙，覆盖集装箱、叉车、发电机、货架等全场景资产。'
    },
    {
      dir: 'src/backdrop/*.ts',
      badge: '港口远景地平线',
      files: ['index.ts', 'helpers.ts', 'crane.ts', 'ship.ts'],
      desc: '构建远离战斗区的港口集装箱门机吊车（Crane）与停泊散货轮（Ship），大幅拉深场景纵深与规模感。'
    },
    {
      dir: 'src/level/*.ts',
      badge: '关卡组装与交互区域',
      files: ['index.ts', 'env.ts', 'shed.ts', 'quay.ts'],
      desc: '封装铁皮仓库棚屋（室内探针边界）、岸壁码头边界护栏/系缆桩与全局道具布景与物理碰撞体注册。'
    }
  ];

  function el(tag, className, html) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (html !== undefined) node.innerHTML = html;
    return node;
  }

  function renderPipeline() {
    var listRoot = document.getElementById('pipeline-list');
    var detailRoot = document.getElementById('pipeline-detail');
    if (!listRoot || !detailRoot) return;

    function selectPass(idx) {
      var buttons = listRoot.querySelectorAll('.pass-btn');
      for (var i = 0; i < buttons.length; i++) {
        buttons[i].classList.toggle('active', i === idx);
      }
      var p = PIPELINE_PASSES[idx];
      detailRoot.innerHTML =
        '<div class="pass-detail-top">' +
          '<h3>' + p.idx + ' · ' + p.name + '</h3>' +
          '<code>' + p.source + '</code>' +
        '</div>' +
        '<div class="tag-row">' +
          '<span class="tag"><strong>输入：</strong>' + p.input + '</span>' +
          '<span class="tag"><strong>输出：</strong>' + p.output + '</span>' +
        '</div>' +
        '<p style="margin:0 0 12px;color:#e4ebf5;font-size:14.5px;"><strong>工程为什么这样做：</strong>' + p.trick + '</p>' +
        '<div class="engine-map-mini">' +
          '<div class="engine-box"><span class="eng">OpenGL 基础等价物</span>' + p.opengl + '</div>' +
          '<div class="engine-box"><span class="eng">Unity (URP/HDRP)</span>' + p.unity + '</div>' +
          '<div class="engine-box"><span class="eng">Unreal Engine 5</span>' + p.unreal + '</div>' +
        '</div>' +
        '<pre class="code-note">' + p.code + '</pre>';
    }

    PIPELINE_PASSES.forEach(function (p, idx) {
      var btn = el('button', 'pass-btn' + (idx === 0 ? ' active' : ''));
      btn.type = 'button';
      btn.setAttribute('data-pass-idx', String(idx));
      btn.innerHTML = '<span class="pass-idx">' + p.idx + '</span><span>' + p.name.replace(/^Pass \d+(?:~\d+)?：|^Pre-Pass：/, '') + '</span>';
      btn.addEventListener('click', function () {
        selectPass(idx);
      });
      listRoot.appendChild(btn);
    });

    selectPass(0);
  }

  function renderSecrets() {
    var tabsRoot = document.getElementById('secret-tabs');
    var panelRoot = document.getElementById('secret-panel');
    if (!tabsRoot || !panelRoot) return;

    function selectSecret(idx) {
      var btns = tabsRoot.querySelectorAll('.tab-btn');
      for (var i = 0; i < btns.length; i++) {
        btns[i].classList.toggle('active', i === idx);
      }
      var s = SECRETS[idx];
      var listHtml = s.points.map(function (pt) { return '<li>' + pt + '</li>'; }).join('');
      panelRoot.innerHTML =
        '<figure class="secret-shot" data-zoom-src="' + s.img + '" data-zoom-cap="' + s.caption + '">' +
          '<img src="' + s.img + '" alt="' + s.title + '" />' +
          '<figcaption>' + s.caption + '（点击放大）</figcaption>' +
        '</figure>' +
        '<div class="secret-body">' +
          '<div class="tag-row"><span class="tag"><strong>源码模块：</strong>' + s.file + '</span></div>' +
          '<h3>' + s.title + '</h3>' +
          '<ul>' + listHtml + '</ul>' +
          '<div class="callout warn" style="margin-top:12px;">' + s.takeaway + '</div>' +
        '</div>';

      var fig = panelRoot.querySelector('.secret-shot');
      if (fig) {
        fig.addEventListener('click', function () {
          openLightbox(s.img, s.caption);
        });
      }
    }

    SECRETS.forEach(function (s, idx) {
      var btn = el('button', 'tab-btn' + (idx === 0 ? ' active' : ''), s.tab);
      btn.type = 'button';
      btn.addEventListener('click', function () {
        selectSecret(idx);
      });
      tabsRoot.appendChild(btn);
    });

    selectSecret(0);
  }

  function renderGallery() {
    var root = document.getElementById('gallery-grid');
    if (!root) return;

    GALLERY_SHOTS.forEach(function (shot) {
      var card = el('article', 'shot-card');
      card.innerHTML =
        '<img src="' + shot.src + '" alt="' + shot.title + '" />' +
        '<div class="shot-meta">' +
          '<div class="shot-title">' +
            '<strong>' + shot.title + '</strong>' +
            '<span class="badge">' + shot.tag + '</span>' +
          '</div>' +
          '<p>' + shot.desc + '</p>' +
        '</div>';
      var img = card.querySelector('img');
      img.addEventListener('click', function () {
        openLightbox(shot.src, shot.title + ' — ' + shot.desc);
      });
      root.appendChild(card);
    });
  }

  function renderModules() {
    var root = document.getElementById('modules-grid');
    if (!root) return;

    TS_MODULES.forEach(function (m) {
      var card = el('div', 'mod-card');
      var filesHtml = m.files.map(function (f) { return '<code>' + f + '</code>'; }).join('');
      card.innerHTML =
        '<div class="mod-head">' +
          '<strong>' + m.dir + '</strong>' +
          '<span class="badge ok">' + m.badge + '</span>' +
        '</div>' +
        '<div class="mod-files">' + filesHtml + '</div>' +
        '<p style="margin:0;font-size:13.5px;color:#93a4bc;">' + m.desc + '</p>';
      root.appendChild(card);
    });
  }

  var lightbox, lightboxImg, lightboxCap;

  function openLightbox(src, caption) {
    if (!lightbox) return;
    lightboxImg.src = src;
    lightboxCap.textContent = caption || '';
    lightbox.classList.add('open');
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove('open');
  }

  function initLightbox() {
    lightbox = document.getElementById('lightbox');
    lightboxImg = document.getElementById('lightbox-img');
    lightboxCap = document.getElementById('lightbox-cap');
    var closeBtn = document.getElementById('lightbox-close');
    if (closeBtn) closeBtn.addEventListener('click', closeLightbox);
    if (lightbox) {
      lightbox.addEventListener('click', function (ev) {
        if (ev.target === lightbox) closeLightbox();
      });
    }
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') closeLightbox();
    });

    var zoomables = document.querySelectorAll('[data-zoom-src]');
    for (var i = 0; i < zoomables.length; i++) {
      (function (node) {
        node.addEventListener('click', function () {
          openLightbox(node.getAttribute('data-zoom-src'), node.getAttribute('data-zoom-cap'));
        });
      })(zoomables[i]);
    }
  }

  function initScrollSpy() {
    var links = document.querySelectorAll('.toc a');
    var sections = document.querySelectorAll('section.chapter');
    if (!links.length || !sections.length) return;

    function updateActive() {
      var y = window.scrollY + 120;
      var currentId = sections[0].id;
      for (var i = 0; i < sections.length; i++) {
        if (sections[i].offsetTop <= y) currentId = sections[i].id;
      }
      for (var j = 0; j < links.length; j++) {
        var href = links[j].getAttribute('href');
        links[j].classList.toggle('active', href === '#' + currentId);
      }
    }

    window.addEventListener('scroll', updateActive, { passive: true });
    updateActive();
  }

  document.addEventListener('DOMContentLoaded', function () {
    initLightbox();
    renderPipeline();
    renderSecrets();
    renderGallery();
    renderModules();
    initScrollSpy();
  });
})();
