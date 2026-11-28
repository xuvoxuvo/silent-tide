/* Report 04: Breach Slider, Interactive 5-Weapon Mine Destruction Canvas Sandbox, Switchers & Decision Builder */
(function () {
  'use strict';

  var DIRECTIONS = [
    {
      id: 'dir-a',
      tab: '方向 A · 风暴露天矿场',
      title: '方向 A：暴雨海崖阶梯露天矿场（最接近《雨中冒险 2》立体战场）',
      img: '../assets/concept-dir-a-openpit.jpg',
      caption: 'AI 生成概念图 A：阶梯玄武岩露天矿场、水洼镜面倒影、远处巨型采矿吊机剪影与风暴雨雾',
      badge: '100% 吃满天空盒 / 雨夜水洼 / 远景吊机红利',
      pros: [
        '<strong>第一眼视觉震撼最强</strong>：完美保留 Saltline 的闪电乌云天空盒、平面水洼镜像反射与远景巨型吊机剪影，立刻和普通阴暗洞穴游戏拉开代差。',
        '<strong>天然适配 RoR2 式高速跑酷游击</strong>：层层矿坑台阶、钢桁架斜坡与矿脉巨柱支持高速冲刺、高空跳跃与绕柱风筝大规模敌群。',
        '<strong>工程开发最快上手</strong>：室外光照与地形高度场直接继承现有 <code>ground/</code> 管线。'
      ],
      cons: '主要取舍：纯露天缺少“拿重炮一炮炸穿山体钻进矿洞”的幽闭探索感。'
    },
    {
      id: 'dir-b',
      tab: '方向 B · 深渊涌水坑道',
      title: '方向 B：全封闭地下涌水溶洞与工业竖井（偏强压探索与挖穿近路）',
      img: '../assets/concept-dir-b-cavern.jpg',
      caption: 'AI 生成概念图 B：拱形重型钢支护、暖琥珀工作灯与体积雾光柱、湿岩壁发光晶脉与浅水倒影',
      badge: '极高明暗对比 · 房间破壁捷径策略强',
      pros: [
        '<strong>极致明暗光影戏法</strong>：暖琥珀色工作灯穿雾打下丁达尔光束，与黑亮湿岩里的电青/金红矿脉形成电影级冷暖撞色。',
        '<strong>炸墙即改写路线</strong>：矿壁分隔不同溶洞腔室，一炮轰开弱岩壁直接打通近路、避开正面炮火或从侧翼包抄精英怪。',
        '<strong>关卡节点极易控制</strong>：以腔室和竖井为单位递进，方便做精细的房间事件与撤离电梯。'
      ],
      cons: '主要取舍：全封闭场景会放弃现有极高完成度的风暴天空盒、PMREM 天光与远景地平线资产。'
    },
    {
      id: 'dir-c',
      tab: '方向 C · 破壁双幕（推荐）',
      title: '方向 C：暴雨露天矿台 × 可炸穿进入的地下晶窟（吃满双世界反差）',
      dual: true,
      imgA: '../assets/concept-dir-a-openpit.jpg',
      imgB: '../assets/concept-dir-b-cavern.jpg',
      caption: '方向 C = 概念 A（冷蓝暴雨矿台）+ 概念 B（暖琥珀地下晶窟）：炸穿矿壁瞬间无缝切换',
      badge: '强烈推荐 · 同时拿下室外宏大感 + 室内破壁高潮',
      pros: [
        '<strong>100% 触发引擎最强特色 <code>interiorBoxes</code></strong>：在室外暴雨跑酷风筝时定位山壁发微光的晶脉裂隙 → 一炮轰穿钻入地下，瞬间切为溶洞混响 + 暴雨闷声 + 室内暖光 PMREM，感官反差无敌。',
        '<strong>室外游击 + 室内赌博自然分化</strong>：表层露天平台开阔安全适合刷杂兵与机动；地下晶窟密度极高但伴随落石/缺氧压力，迫使玩家限时抢宝破壁突围。',
        '<strong>同时保住现有所有视觉强项</strong>：远景吊机、风暴天空、水洼倒影、体积雾光柱和矿洞压迫感全都要。'
      ],
      cons: '工程注意：需将洞窟入口墙体拆为可破坏岩块并动态同步 interiorBoxes 边界与光柱遮挡（现有空间哈希已支持）。'
    }
  ];

  var WEAPONS = [
    {
      id: 'w-jackhammer',
      tab: '1. 脉冲电磁凿岩机',
      title: '脉冲电磁凿岩机（精准高频剥离 · 点杀破核主力）',
      img: '../assets/show-weapon.png',
      caption: '引擎底座 show-weapon.png：PAC-9 CAD 模型（53k 三角面）将在阶段二改造成带散热线圈的脉冲电磁凿岩枪',
      role: '主手泛用突击步枪定位 · 中远距离稳定剥矿与弱点爆头',
      destruction: [
        '<strong>矿山破坏形态</strong>：在矿壁打出一串火星四溅的蜂窝剥落弹坑，先剥掉外层灰暗废石，暴露出内部高亮发光的“高纯度矿核”。',
        '<strong>操作手感</strong>：射速快、带积热条与“完美时机手动排气”机制（直接扩展现有弹簧姿态动力学）。',
        '<strong>构筑化学反应</strong>：高命中频率是 RoR2 触发流的最佳引擎，配合“击碎矿屑弹射晶刺”瞬间变成全自动清屏弹幕。'
      ],
      tech: '复用 <code>cad-core.ts</code> 精密枪身与换弹弹簧骨架，射线命中矿块触发表面退化材质切换与碎片喷射。'
    },
    {
      id: 'w-cannon',
      tab: '2. 液压震荡重炮',
      title: '液压震荡重炮（大面积坍塌 · 物理轰飞破拆王）',
      img: '../assets/show-fx.png',
      caption: '引擎粒子底座 show-fx.png：零 GC InstancedMesh 粒子池将在阶段二承载重炮破壁碎石、冲击波与震落钟乳石',
      role: '近距重型霰弹/破拆炮定位 · 一炮炸穿洞壁 + 清空贴脸包围圈',
      destruction: [
        '<strong>矿山破坏形态</strong>：一炮将整面 2m~3m 范围矿壁瞬间炸塌出巨大碗状凹坑，并伴随强劲震动将洞顶悬垂钟乳石震落砸杀下方敌人。',
        '<strong>物理冲击</strong>：冲击波直接把碎矿块与轻型敌人轰飞撞墙造成二次碰撞伤害，震屏与低频重低音拉满。',
        '<strong>构筑化学反应</strong>：完美适配“共振链爆流”，一次破拆同时触发十余块相邻矿石多米诺连锁爆炸。'
      ],
      tech: '球形范围查询空间哈希内可破坏矿块批量移除 + <code>fx</code> 大尺寸岩石碎片与冲击波贴花。'
    },
    {
      id: 'w-beam',
      tab: '3. 聚能切割钻束',
      title: '聚能切割钻束（持续熔穿切缝 · 晶体光学折射）',
      img: '../assets/concept-dir-b-cavern.jpg',
      caption: '晶窟照明底座：激光击中溶洞晶簇将分裂为三道光束横扫矿洞并点亮全场景水洼倒影与 Bloom 拉丝',
      role: '持续激光切割武器 · 中距线性能量熔穿 + 地形借镜折射',
      destruction: [
        '<strong>矿山破坏形态</strong>：扫射岩石时实时留下一道发光冒烟的<strong>炽热红热切缝</strong>，热量越高光束越粗、破坏力越恐怖。',
        '<strong>独有晶洞玩法</strong>：用光束刻意射向未打碎的大型水晶簇，水晶会作为棱镜将主光束<strong>折射分裂成 3 道强力激光</strong>横扫背后盲区敌群！',
        '<strong>构筑化学反应</strong>：热量 &gt;70% 触发“赤热超载”，直接把整条溶洞点亮并拉满水平变形光丝 Bloom。'
      ],
      tech: '自发光动态柱体网格 + 命中点高温 Decal + 二次射线检测晶体法线折射方向渲染多段激光。'
    },
    {
      id: 'w-stakes',
      tab: '4. 共振爆破桩发射器',
      title: '共振爆破桩发射器（插桩连线 · 沿整条矿脉连锁殉爆）',
      img: '../assets/show-mats.png',
      caption: '材质系统底座 show-mats.png：利用三档损毁材质状态切换表现共振桩通电过载到整脉殉爆的渐变',
      role: '战术爆破/高价值拆迁定位 · 擅长一次清光整条蜿蜒矿脉与秒杀精英',
      destruction: [
        '<strong>矿山破坏形态</strong>：左键射出钉入岩壁或敌人装甲的发光共振桩；2 根以上自动连成共振电网，右键引爆后沿整条矿脉从头到尾<strong>连续爆破成矿石喷泉</strong>。',
        '<strong>立体战术</strong>：可以预先在洞口周围与天花板柱脚埋桩，等大批敌群冲进晶洞时一键引爆制造塌方。',
        '<strong>构筑化学反应</strong>：配合“矿尘燃爆”将连线区域的粉尘全部二次引燃。'
      ],
      tech: '矿脉邻接图 BFS 延时序列引爆（每跳间隔 60ms），配合音调递增的脉冲音效拉满爽感。'
    },
    {
      id: 'w-magnet',
      tab: '5. 磁暴碎岩炮',
      title: '磁暴碎岩炮（满地碎石即弹药 · 重力吸石成球轰穿）',
      img: '../assets/concept-dir-a-openpit.jpg',
      caption: '露天战场适配：将轰碎矿台产生的满地玄武岩碎块吸卷成炽热岩球轰向远方巨型敌人与壁垒',
      role: '重型物理投射器定位 · 越打碎场地弹药越充足的地形交互武器',
      destruction: [
        '<strong>矿山破坏形态</strong>：长按右键产生强力磁吸旋涡，把战场地面散落的破岩碎块吸到枪口前揉成高速旋转的灼热岩球，左键发射后一头撞穿前方岩石并二次炸裂飞溅。',
        '<strong>地形循环</strong>：前一把武器打得地面越狼藉，切出这把武器就拥有越多免费高伤巨石炮弹。',
        '<strong>构筑化学反应</strong>：完美联动“磁吸永动流”，吸附过程中顺便回收矿石叠盾散热。'
      ],
      tech: '从 <code>fx</code> 碎片池临时接管近距离碎块位置做螺旋插值吸引，发射单一高体积物理弹体。'
    }
  ];

  var state = {
    direction: '方向 C：破壁双幕（暴雨露天表层 + 可炸穿进入地下晶窟，吃满 interiorBoxes 反差）',
    pressure: '混合机制：表层采用 RoR2 震动压力升级 + 深入晶窟触发氧气/塌方限时，信标 Boss 后决定下潜或撤离',
    weapons: [
      '脉冲电磁凿岩机（逐块剥离 + 精密穿孔）',
      '液压震荡重炮（整面塌方 + 震落钟乳石）',
      '聚能切割钻束（炽热切缝 + 晶簇三向折射）'
    ],
    enemies: '晶蚀混合体（重工业矿机核心 + 发光矿晶寄生突变，视觉与弱点反馈最突出）'
  };

  function initBreachSlider() {
    var slider = document.getElementById('breach-slider');
    var overlay = document.getElementById('breach-overlay');
    var divider = document.getElementById('breach-divider');
    if (!slider || !overlay || !divider) return;
    function applyPct(pct) {
      overlay.style.clipPath = 'inset(0 ' + (100 - pct) + '% 0 0)';
      divider.style.left = pct + '%';
    }
    slider.addEventListener('input', function () {
      applyPct(Number(slider.value));
    });
    applyPct(Number(slider.value));
  }

  function renderDirections() {
    var tabsRoot = document.getElementById('dir-tabs');
    var panelRoot = document.getElementById('dir-panel');
    var galleryRoot = document.getElementById('dir-gallery');
    if (!tabsRoot || !panelRoot || !galleryRoot) return;

    function selectDir(idx) {
      var btns = tabsRoot.querySelectorAll('.tab-btn');
      for (var i = 0; i < btns.length; i++) btns[i].classList.toggle('active', i === idx);
      var d = DIRECTIONS[idx];
      var mediaHtml = '';
      if (d.dual) {
        mediaHtml =
          '<div class="dual-shot">' +
            '<figure class="secret-shot" data-zoom-src="' + d.imgA + '" data-zoom-cap="方向 C 表层外景：暴雨露天矿台">' +
              '<img src="' + d.imgA + '" alt="方向 C 表层露天矿台" />' +
              '<figcaption>表层：暴雨露天矿台（点击放大）</figcaption>' +
            '</figure>' +
            '<figure class="secret-shot" data-zoom-src="' + d.imgB + '" data-zoom-cap="方向 C 破壁内部：暖光地下涌水晶窟">' +
              '<img src="' + d.imgB + '" alt="方向 C 地下涌水晶窟" />' +
              '<figcaption>洞内：暖琥珀涌水晶窟（点击放大）</figcaption>' +
            '</figure>' +
          '</div>';
      } else {
        mediaHtml =
          '<figure class="secret-shot" data-zoom-src="' + d.img + '" data-zoom-cap="' + d.caption + '">' +
            '<img src="' + d.img + '" alt="' + d.title + '" />' +
            '<figcaption>' + d.caption + '（点击放大）</figcaption>' +
          '</figure>';
      }
      panelRoot.innerHTML =
        mediaHtml +
        '<div class="secret-body">' +
          '<div class="tag-row"><span class="badge ok">' + d.badge + '</span></div>' +
          '<h3>' + d.title + '</h3>' +
          '<ul>' + d.pros.map(function (p) { return '<li>' + p + '</li>'; }).join('') + '</ul>' +
          '<div class="callout warn" style="margin-top:12px;">' + d.cons + '</div>' +
        '</div>';
      var figs = panelRoot.querySelectorAll('.secret-shot');
      for (var f = 0; f < figs.length; f++) {
        (function (figNode) {
          figNode.addEventListener('click', function () {
            window.VBDocs.openLightbox(figNode.getAttribute('data-zoom-src'), figNode.getAttribute('data-zoom-cap'));
          });
        })(figs[f]);
      }
    }

    DIRECTIONS.forEach(function (d, idx) {
      var btn = window.VBDocs.el('button', 'tab-btn' + (idx === 2 ? ' active' : ''), d.tab);
      btn.type = 'button';
      btn.addEventListener('click', function () { selectDir(idx); });
      tabsRoot.appendChild(btn);

      if (!d.dual) {
        var card = window.VBDocs.el('article', 'shot-card');
        card.innerHTML =
          '<img src="' + d.img + '" alt="' + d.tab + '" />' +
          '<div class="shot-meta"><div class="shot-title"><strong>AI 概念图 · ' + d.tab + '</strong><span class="badge ok">已生成实图</span></div><p>' + d.caption + '</p></div>';
        card.querySelector('img').addEventListener('click', function () {
          window.VBDocs.openLightbox(d.img, d.title + ' — ' + d.caption);
        });
        galleryRoot.appendChild(card);
      }
    });

    selectDir(2);
  }

  function renderWeapons() {
    var tabsRoot = document.getElementById('weapon-tabs');
    var panelRoot = document.getElementById('weapon-panel');
    if (!tabsRoot || !panelRoot) return;

    function selectWeapon(idx) {
      var btns = tabsRoot.querySelectorAll('.tab-btn');
      for (var i = 0; i < btns.length; i++) btns[i].classList.toggle('active', i === idx);
      var w = WEAPONS[idx];
      panelRoot.innerHTML =
        '<figure class="secret-shot" data-zoom-src="' + w.img + '" data-zoom-cap="' + w.caption + '">' +
          '<img src="' + w.img + '" alt="' + w.title + '" />' +
          '<figcaption>' + w.caption + '（点击放大）</figcaption>' +
        '</figure>' +
        '<div class="secret-body">' +
          '<div class="tag-row"><span class="tag"><strong>战斗定位：</strong>' + w.role + '</span></div>' +
          '<h3>' + w.title + '</h3>' +
          '<ul>' + w.destruction.map(function (pt) { return '<li>' + pt + '</li>'; }).join('') + '</ul>' +
          '<div class="callout" style="margin-top:12px;"><strong>引擎实现映射：</strong>' + w.tech + '</div>' +
        '</div>';
      var fig = panelRoot.querySelector('.secret-shot');
      if (fig) fig.addEventListener('click', function () { window.VBDocs.openLightbox(w.img, w.caption); });
    }

    WEAPONS.forEach(function (w, idx) {
      var btn = window.VBDocs.el('button', 'tab-btn' + (idx === 0 ? ' active' : ''), w.tab);
      btn.type = 'button';
      btn.addEventListener('click', function () { selectWeapon(idx); });
      tabsRoot.appendChild(btn);
    });

    selectWeapon(0);
  }

  function initDestructionSandbox() {
    var canvas = document.getElementById('destruction-canvas');
    var controls = document.getElementById('sandbox-controls');
    var descEl = document.getElementById('sandbox-desc');
    var statsEl = document.getElementById('sandbox-stats');
    var detonateBtn = document.getElementById('sandbox-detonate');
    var resetBtn = document.getElementById('sandbox-reset');
    if (!canvas || !controls) return;
    var ctx = canvas.getContext('2d');

    var W = canvas.width;
    var H = canvas.height;
    var CELL = 20;
    var COLS = Math.floor(W / CELL);
    var ROWS = Math.floor(H / CELL);
    var blocks = [];
    var particles = [];
    var beams = [];
    var rings = [];
    var stakes = [];
    var shards = [];
    var currentWeapon = 0;

    var WEAPON_DESCS = [
      '1. 脉冲电磁凿岩机：逐块剥离外层灰岩、露出发光金矿核并自动弹射追踪晶刺（点击左侧岩壁观察）',
      '2. 液压震荡重炮：大面积轰塌岩壁、震落顶部钟乳石并对下方产生强烈水洼震荡波',
      '3. 聚能切割钻束：划出红热熔融轨迹，命中青色晶簇立即光学折射分裂成 3 道强光束！',
      '4. 共振爆破桩：在矿脉上连插多个节点，点“引爆共振桩”（或满 3 根自动触发）沿整条矿脉连锁殉爆',
      '5. 磁暴碎岩炮：将场上打碎的废石碎块强磁吸成灼热岩球砸向前方再次爆破（先用其它武器打碎几块石头再吸更爽！）'
    ];

    function buildMine() {
      blocks = [];
      particles = [];
      beams = [];
      rings = [];
      stakes = [];
      shards = [];
      for (var r = 0; r < ROWS; r++) {
        for (var c = 0; c < COLS; c++) {
          var isFloor = r >= ROWS - 2;
          var isWall = c >= 14 && c <= 35 && r >= 4 && r < ROWS - 2;
          var isStalactite = (c === 18 || c === 28) && r >= 1 && r <= 3;
          var type = 'empty';
          var hp = 0;
          if (isFloor) {
            type = 'bedrock';
            hp = 999;
          } else if (isStalactite) {
            type = 'stalactite';
            hp = 2;
          } else if (isWall) {
            var dCrystal = Math.hypot(c - 22, r - 9);
            var dGold = Math.hypot(c - 31, r - 10);
            if (dCrystal < 2.7) {
              type = 'crystal';
              hp = 4;
            } else if (dGold < 2.2) {
              type = 'gold';
              hp = 3;
            } else {
              type = 'rock';
              hp = 2;
            }
          }
          if (type !== 'empty') {
            blocks.push({ r: r, c: c, x: c * CELL, y: r * CELL, type: type, hp: hp, maxHp: hp, heat: 0 });
          }
        }
      }
    }

    function spawnDebris(x, y, color, count, speed) {
      for (var i = 0; i < count; i++) {
        var ang = Math.random() * Math.PI * 2;
        var sp = (0.35 + Math.random() * 0.85) * speed;
        particles.push({
          x: x,
          y: y,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp - 1.5,
          life: 1,
          size: 2.5 + Math.random() * 3.5,
          color: color,
          grounded: false
        });
      }
    }

    function damageAt(tx, ty, radius, dmg, opts) {
      var broken = 0;
      for (var i = blocks.length - 1; i >= 0; i--) {
        var b = blocks[i];
        if (b.type === 'bedrock') continue;
        var cx = b.x + CELL / 2;
        var cy = b.y + CELL / 2;
        var dist = Math.hypot(cx - tx, cy - ty);
        if (dist <= radius) {
          b.hp -= dmg;
          if (opts && opts.heat) b.heat = Math.min(1, b.heat + 0.8);
          if (b.hp <= 0) {
            broken++;
            var col = b.type === 'crystal' ? '#38bdf8' : b.type === 'gold' ? '#fbbf24' : '#94a3b8';
            spawnDebris(cx, cy, col, b.type === 'rock' ? 4 : 7, opts && opts.speed ? opts.speed : 4.5);
            if (b.type === 'crystal' && opts && opts.spawnShards) {
              for (var s = 0; s < 3; s++) {
                shards.push({
                  x: cx, y: cy,
                  vx: 4 + Math.random() * 4,
                  vy: -2.5 + Math.random() * 5,
                  life: 1
                });
              }
            }
            blocks.splice(i, 1);
          }
        }
      }
      if (opts && opts.dropStalactites) {
        for (var j = blocks.length - 1; j >= 0; j--) {
          if (blocks[j].type === 'stalactite' && Math.abs(blocks[j].x - tx) < radius * 1.4) {
            spawnDebris(blocks[j].x + CELL / 2, blocks[j].y + CELL / 2, '#cbd5e1', 8, 5.5);
            blocks.splice(j, 1);
          }
        }
      }
      return broken;
    }

    function detonateStakes() {
      if (!stakes.length) return;
      for (var i = 0; i < stakes.length; i++) {
        var st = stakes[i];
        damageAt(st.x, st.y, 68, 5, { speed: 6.5, spawnShards: true });
        rings.push({ x: st.x, y: st.y, r: 8, maxR: 88, color: '#fb7185', life: 1 });
      }
      stakes = [];
    }

    function fireWeaponAt(tx, ty) {
      if (currentWeapon === 0) {
        damageAt(tx, ty, 24, 2, { speed: 4, spawnShards: true });
        beams.push({ x1: 60, y1: 230, x2: tx, y2: ty, color: '#fde68a', w: 2.5, life: 0.7 });
      } else if (currentWeapon === 1) {
        damageAt(tx, ty, 66, 4, { speed: 7, dropStalactites: true });
        rings.push({ x: tx, y: ty, r: 10, maxR: 96, color: '#f59e0b', life: 1 });
      } else if (currentWeapon === 2) {
        beams.push({ x1: 60, y1: 230, x2: tx, y2: ty, color: '#38bdf8', w: 5.5, life: 1 });
        damageAt(tx, ty, 28, 2, { heat: 1, speed: 3.5 });
        var hitCrystal = blocks.some(function (b) {
          return b.type === 'crystal' && Math.hypot(b.x + CELL / 2 - tx, b.y + CELL / 2 - ty) < 42;
        });
        if (hitCrystal) {
          var targets = [[tx + 170, ty - 75], [tx + 195, ty + 15], [tx + 150, ty + 90]];
          for (var t = 0; t < targets.length; t++) {
            beams.push({ x1: tx, y1: ty, x2: targets[t][0], y2: targets[t][1], color: '#67e8f9', w: 3, life: 1 });
            damageAt(targets[t][0], targets[t][1], 24, 2, { heat: 1, speed: 4 });
          }
        }
      } else if (currentWeapon === 3) {
        stakes.push({ x: tx, y: ty });
        rings.push({ x: tx, y: ty, r: 4, maxR: 28, color: '#fb7185', life: 0.9 });
        if (stakes.length >= 3) detonateStakes();
      } else if (currentWeapon === 4) {
        var absorbed = Math.min(particles.length, 24);
        particles.splice(0, absorbed);
        damageAt(tx, ty, 52 + absorbed * 1.4, 3 + Math.floor(absorbed / 6), { speed: 6 });
        rings.push({ x: tx, y: ty, r: 12, maxR: 78 + absorbed, color: '#fbbf24', life: 1 });
      }
      if (statsEl) {
        statsEl.textContent = '剩余矿块: ' + blocks.length + ' · 活跃碎片: ' + particles.length + ' · 共振桩: ' + stakes.length;
      }
    }

    function tickAndDraw() {
      ctx.fillStyle = '#090d12';
      ctx.fillRect(0, 0, W, H);

      // Background mine arch & water reflection band
      ctx.strokeStyle = 'rgba(57, 80, 107, 0.35)';
      ctx.lineWidth = 4;
      for (var ax = 120; ax <= 840; ax += 180) {
        ctx.beginPath();
        ctx.arc(ax, 280, 150, Math.PI, 0);
        ctx.stroke();
      }

      // Draw puddle shimmer at bottom
      var waterGrad = ctx.createLinearGradient(0, H - 44, 0, H);
      waterGrad.addColorStop(0, 'rgba(14, 116, 144, 0.14)');
      waterGrad.addColorStop(1, 'rgba(56, 189, 248, 0.25)');
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, H - 44, W, 44);

      // Draw blocks
      for (var i = 0; i < blocks.length; i++) {
        var b = blocks[i];
        if (b.type === 'bedrock') ctx.fillStyle = '#18222f';
        else if (b.type === 'crystal') ctx.fillStyle = '#22d3ee';
        else if (b.type === 'gold') ctx.fillStyle = '#f59e0b';
        else if (b.type === 'stalactite') ctx.fillStyle = '#64748b';
        else ctx.fillStyle = b.hp < b.maxHp ? '#475569' : '#334155';
        ctx.fillRect(b.x + 1, b.y + 1, CELL - 2, CELL - 2);
        if (b.heat > 0.05) {
          ctx.fillStyle = 'rgba(251, 113, 133,' + (b.heat * 0.75).toFixed(2) + ')';
          ctx.fillRect(b.x + 2, b.y + 2, CELL - 4, CELL - 4);
          b.heat *= 0.96;
        }
      }

      // Stakes & resonance web
      if (stakes.length > 1) {
        ctx.strokeStyle = 'rgba(251, 113, 133, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(stakes[0].x, stakes[0].y);
        for (var stIdx = 1; stIdx < stakes.length; stIdx++) ctx.lineTo(stakes[stIdx].x, stakes[stIdx].y);
        ctx.stroke();
      }
      for (var sIdx = 0; sIdx < stakes.length; sIdx++) {
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.arc(stakes[sIdx].x, stakes[sIdx].y, 6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Beams
      for (var bi = beams.length - 1; bi >= 0; bi--) {
        var bm = beams[bi];
        ctx.strokeStyle = bm.color;
        ctx.globalAlpha = Math.max(0, bm.life);
        ctx.lineWidth = bm.w;
        ctx.beginPath();
        ctx.moveTo(bm.x1, bm.y1);
        ctx.lineTo(bm.x2, bm.y2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        bm.life -= 0.04;
        if (bm.life <= 0) beams.splice(bi, 1);
      }

      // Shockwave rings
      for (var ri = rings.length - 1; ri >= 0; ri--) {
        var rg = rings[ri];
        rg.r += (rg.maxR - rg.r) * 0.16;
        rg.life -= 0.045;
        ctx.strokeStyle = rg.color;
        ctx.globalAlpha = Math.max(0, rg.life);
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        if (rg.life <= 0) rings.splice(ri, 1);
      }

      // Homing shards
      for (var shi = shards.length - 1; shi >= 0; shi--) {
        var sh = shards[shi];
        sh.x += sh.vx;
        sh.y += sh.vy;
        sh.life -= 0.03;
        ctx.fillStyle = '#a5f3fc';
        ctx.fillRect(sh.x - 3, sh.y - 1.5, 8, 3);
        if (sh.life <= 0) shards.splice(shi, 1);
      }

      // Debris particles (kept on floor as ammo for Magnet Cannon!)
      for (var pi = particles.length - 1; pi >= 0; pi--) {
        var pt = particles[pi];
        if (!pt.grounded) {
          pt.vy += 0.28;
          pt.x += pt.vx;
          pt.y += pt.vy;
          if (pt.y >= H - 46) {
            pt.y = H - 46;
            pt.vx *= 0.6;
            pt.vy = 0;
            pt.grounded = true;
          }
        }
        pt.life -= 0.008;
        ctx.fillStyle = pt.color;
        ctx.globalAlpha = Math.max(0.25, pt.life);
        ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
        ctx.globalAlpha = 1;
        if (pt.life <= 0 && particles.length > 80) particles.splice(pi, 1);
      }

      // Left-side player cannon silhouette
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(18, 222, 48, 18);
      ctx.fillStyle = '#334155';
      ctx.fillRect(46, 226, 26, 10);

      requestAnimationFrame(tickAndDraw);
    }

    canvas.addEventListener('click', function (ev) {
      var rect = canvas.getBoundingClientRect();
      var x = ((ev.clientX - rect.left) / rect.width) * W;
      var y = ((ev.clientY - rect.top) / rect.height) * H;
      fireWeaponAt(x, y);
    });

    controls.addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-weapon]');
      if (!btn) return;
      var btns = controls.querySelectorAll('[data-weapon]');
      for (var i = 0; i < btns.length; i++) btns[i].classList.remove('active');
      btn.classList.add('active');
      currentWeapon = Number(btn.getAttribute('data-weapon'));
      if (descEl) descEl.textContent = WEAPON_DESCS[currentWeapon];
      // Fire an immediate demo shot matching each weapon's signature target
      var demos = [
        [330, 175],
        [400, 150],
        [450, 185],
        [620, 200],
        [480, 195]
      ];
      fireWeaponAt(demos[currentWeapon][0], demos[currentWeapon][1]);
    });

    if (detonateBtn) detonateBtn.addEventListener('click', detonateStakes);
    if (resetBtn) resetBtn.addEventListener('click', buildMine);

    buildMine();
    if (descEl) descEl.textContent = WEAPON_DESCS[0];
    fireWeaponAt(450, 185);
    requestAnimationFrame(tickAndDraw);
  }

  function renderDecisionBuilder() {
    var root = document.getElementById('decision-builder');
    var out = document.getElementById('decision-output');
    var copyBtn = document.getElementById('copy-decision');
    if (!root || !out || !copyBtn) return;

    function refreshSummary() {
      var wText = state.weapons.length ? state.weapons.join(' + ') : '（请至少选择 1 把武器）';
      out.textContent =
        '【Vein Breaker 阶段二立项拍板】\n' +
        '1) 场景方向：' + state.direction + '\n' +
        '2) 压力机制：' + state.pressure + '\n' +
        '3) 切片武器：' + wText + '\n' +
        '4) 敌人风格：' + state.enemies + '\n' +
        '下一步：请按以上选型撰写 docs/design/ 设计圣经，并启动阶段二首个垂直切片开发。';
    }

    var groups = root.querySelectorAll('.chip-group');
    for (var i = 0; i < groups.length; i++) {
      (function (grp) {
        var key = grp.getAttribute('data-group');
        var isMulti = grp.getAttribute('data-multi') === 'true';
        grp.addEventListener('click', function (ev) {
          var btn = ev.target.closest('.chip-btn');
          if (!btn || !grp.contains(btn)) return;
          var val = btn.getAttribute('data-value');
          if (isMulti) {
            btn.classList.toggle('active');
            var activeBtns = grp.querySelectorAll('.chip-btn.active');
            var vals = [];
            for (var j = 0; j < activeBtns.length; j++) vals.push(activeBtns[j].getAttribute('data-value'));
            state[key] = vals;
          } else {
            var siblings = grp.querySelectorAll('.chip-btn');
            for (var k = 0; k < siblings.length; k++) siblings[k].classList.remove('active');
            btn.classList.add('active');
            state[key] = val;
          }
          refreshSummary();
        });
      })(groups[i]);
    }

    copyBtn.addEventListener('click', function () {
      var text = out.textContent || '';
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          copyBtn.textContent = '已复制，直接粘贴发给 AI 即可 ✓';
          setTimeout(function () { copyBtn.textContent = '复制确认单发给 AI'; }, 2200);
        });
      } else {
        copyBtn.textContent = '请手动框选上方确认单复制';
      }
    });

    refreshSummary();
  }

  document.addEventListener('DOMContentLoaded', function () {
    initBreachSlider();
    renderDirections();
    initDestructionSandbox();
    renderWeapons();
    renderDecisionBuilder();
  });
})();
