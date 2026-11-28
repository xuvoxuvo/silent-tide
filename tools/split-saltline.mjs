import fs from 'node:fs';
import path from 'node:path';
import * as acorn from 'acorn';

const ROOT = process.cwd();
const SRC_FILE = path.join(ROOT, 'reference/work/game.pretty.js');
const code = fs.readFileSync(SRC_FILE, 'utf8');
const ast = acorn.parse(code, { ecmaVersion: 'latest', sourceType: 'script', locations: true });
const iifeBody = ast.body[0].expression.callee.body.body;

function collectPatternNames(pat, out) {
  if (!pat) return;
  switch (pat.type) {
    case 'Identifier':
      out.add(pat.name);
      break;
    case 'ObjectPattern':
      for (const p of pat.properties) {
        collectPatternNames(p.type === 'RestElement' ? p.argument : p.value, out);
      }
      break;
    case 'ArrayPattern':
      for (const el of pat.elements) collectPatternNames(el, out);
      break;
    case 'AssignmentPattern':
      collectPatternNames(pat.left, out);
      break;
    case 'RestElement':
      collectPatternNames(pat.argument, out);
      break;
  }
}

function collectFunctionVarDecls(node, out) {
  if (!node || typeof node !== 'object') return;
  if (
    node.type === 'FunctionDeclaration' ||
    node.type === 'FunctionExpression' ||
    node.type === 'ArrowFunctionExpression'
  ) {
    if (node.type === 'FunctionDeclaration' && node.id) out.add(node.id.name);
    return;
  }
  if (node.type === 'ClassDeclaration' || node.type === 'ClassExpression') return;
  if (node.type === 'VariableDeclaration' && node.kind === 'var') {
    for (const d of node.declarations) collectPatternNames(d.id, out);
  }
  for (const k of Object.keys(node)) {
    if (k === 'loc' || k === 'start' || k === 'end') continue;
    const v = node[k];
    if (Array.isArray(v)) {
      for (const x of v) if (x && typeof x.type === 'string') collectFunctionVarDecls(x, out);
    } else if (v && typeof v.type === 'string') {
      collectFunctionVarDecls(v, out);
    }
  }
}

function collectBlockLexicalDecls(stmts, out) {
  for (const s of stmts) {
    if (!s) continue;
    if (s.type === 'VariableDeclaration' && s.kind !== 'var') {
      for (const d of s.declarations) collectPatternNames(d.id, out);
    } else if ((s.type === 'ClassDeclaration' || s.type === 'FunctionDeclaration') && s.id) {
      out.add(s.id.name);
    }
  }
}

function walkLexicalRefs(node, scopeStack, onRef) {
  function isBound(name) {
    for (let i = scopeStack.length - 1; i >= 0; i--) {
      if (scopeStack[i].has(name)) return true;
    }
    return false;
  }

  function visit(n, parent, prop) {
    if (!n || typeof n !== 'object') return;
    if (n.type === 'Identifier') {
      if (parent.type === 'MemberExpression' && prop === 'property' && !parent.computed) return;
      if (parent.type === 'Property' && prop === 'key' && !parent.computed) return;
      if (parent.type === 'MethodDefinition' && prop === 'key' && !parent.computed) return;
      if (parent.type === 'PropertyDefinition' && prop === 'key' && !parent.computed) return;
      if (
        (parent.type === 'BreakStatement' ||
          parent.type === 'ContinueStatement' ||
          parent.type === 'LabeledStatement') &&
        prop === 'label'
      ) {
        return;
      }
      if (
        (parent.type === 'FunctionDeclaration' ||
          parent.type === 'FunctionExpression' ||
          parent.type === 'ClassDeclaration' ||
          parent.type === 'ClassExpression') &&
        prop === 'id'
      ) {
        return;
      }
      if (parent.type === 'VariableDeclarator' && prop === 'id') return;
      if (parent.type === 'CatchClause' && prop === 'param') return;
      if (!isBound(n.name)) {
        onRef(n, parent, prop);
      }
      return;
    }

    if (
      n.type === 'FunctionDeclaration' ||
      n.type === 'FunctionExpression' ||
      n.type === 'ArrowFunctionExpression'
    ) {
      const s = new Set();
      if (n.type === 'FunctionExpression' && n.id) s.add(n.id.name);
      for (const p of n.params) collectPatternNames(p, s);
      if (n.body.type === 'BlockStatement') {
        collectFunctionVarDecls(n.body, s);
        collectBlockLexicalDecls(n.body.body, s);
      }
      scopeStack.push(s);
      for (const p of n.params) {
        if (p.type === 'AssignmentPattern') visit(p.right, p, 'right');
      }
      if (n.body.type === 'BlockStatement') {
        for (const st of n.body.body) visit(st, n.body, 'body');
      } else {
        visit(n.body, n, 'body');
      }
      scopeStack.pop();
      return;
    }

    if (n.type === 'ClassDeclaration' || n.type === 'ClassExpression') {
      const s = new Set();
      if (n.type === 'ClassExpression' && n.id) s.add(n.id.name);
      scopeStack.push(s);
      if (n.superClass) visit(n.superClass, n, 'superClass');
      visit(n.body, n, 'body');
      scopeStack.pop();
      return;
    }

    if (n.type === 'BlockStatement') {
      const s = new Set();
      collectBlockLexicalDecls(n.body, s);
      scopeStack.push(s);
      for (const st of n.body) visit(st, n, 'body');
      scopeStack.pop();
      return;
    }

    if (n.type === 'ForStatement' || n.type === 'ForInStatement' || n.type === 'ForOfStatement') {
      const s = new Set();
      const initNode = n.init || n.left;
      if (initNode && initNode.type === 'VariableDeclaration' && initNode.kind !== 'var') {
        for (const d of initNode.declarations) collectPatternNames(d.id, s);
      }
      scopeStack.push(s);
      for (const k of Object.keys(n)) {
        if (k === 'loc' || k === 'start' || k === 'end') continue;
        const v = n[k];
        if (v && typeof v.type === 'string') visit(v, n, k);
      }
      scopeStack.pop();
      return;
    }

    if (n.type === 'CatchClause') {
      const s = new Set();
      if (n.param) collectPatternNames(n.param, s);
      scopeStack.push(s);
      visit(n.body, n, 'body');
      scopeStack.pop();
      return;
    }

    for (const k of Object.keys(n)) {
      if (k === 'loc' || k === 'start' || k === 'end') continue;
      const v = n[k];
      if (Array.isArray(v)) {
        for (const x of v) if (x && typeof x.type === 'string') visit(x, n, k);
      } else if (v && typeof v.type === 'string') {
        visit(v, n, k);
      }
    }
  }

  visit(node, { type: 'Program' }, 'body');
}

// 1. Extract Three.js symbol mapping from br(lt, {...})
const threeDecls = new Set();
for (let i = 0; i < 332; i++) {
  const s = iifeBody[i];
  if ((s.type === 'FunctionDeclaration' || s.type === 'ClassDeclaration') && s.id) {
    threeDecls.add(s.id.name);
  }
  if (s.type === 'VariableDeclaration') {
    for (const d of s.declarations) collectPatternNames(d.id, threeDecls);
  }
}

const brLt = iifeBody.find(
  (s) =>
    s.type === 'ExpressionStatement' &&
    s.expression.type === 'CallExpression' &&
    s.expression.callee.name === 'br' &&
    s.expression.arguments[0]?.name === 'lt'
);
const threeMap = new Map();
for (const prop of brLt.expression.arguments[1].properties) {
  threeMap.set(prop.value.body.name, prop.key.name);
}
threeMap.set('lt', '__NAMESPACE__');

// 2. Define exact module partition (covers 100% of game statements L23821..50882)
const MODULE_DEFS = [
  {
    file: 'src/core/config.js',
    startLine: 23821,
    endLine: 23939,
    header: '/**\n * Core constants, world bounds, sun/sky colors, player dimensions, render layers & quality presets.\n * 核心常量：世界边界、太阳/天空配色、玩家尺寸、渲染图层与画质档位。\n */',
    aliases: {
      oi: 'WORLD',
      Mn: 'SUN',
      en: 'SKY',
      Pi: 'PLAYER_DIMS',
      vf: 'LAYER_WORLD',
      zc: 'LAYER_VIEW',
      Pr: 'QUALITY_PRESETS',
      zy: 'pickQuality',
    },
  },
  {
    file: 'src/core/events.js',
    startLine: 23940,
    endLine: 23964,
    header: '/**\n * Lightweight synchronous event bus for decoupled cross-module messaging.\n * 轻量同步事件总线（on / off / emit）。\n */',
    aliases: { Dy: 'createEventBus' },
  },
  {
    file: 'src/core/rng.js',
    startLine: 23965,
    endLine: 23981,
    header: '/**\n * Deterministic Mulberry32 PRNG and scalar math helpers (clamp, lerp, saturate, smoothstep, damp).\n * 确定性伪随机数生成器与常用标量数学工具。\n */',
    aliases: { il: 'createRng', Zn: 'clamp', bi: 'lerp', Fo: 'saturate', sl: 'smoothstep', kn: 'damp' },
  },
  {
    file: 'src/core/stubs.js',
    startLine: 23982,
    endLine: 24099,
    header: '/**\n * Graceful fallback stubs for showcase mode (?show=) or failed optional modules.\n * 模块降级桩：在展台模式或可选模块异常时提供空实现。\n */',
    aliases: { Wt: 'noop', dr: 'STUBS' },
  },
  {
    file: 'src/core/geometry.js',
    startLine: 24100,
    endLine: 24360,
    header: '/**\n * Procedural geometry builders, vertex-color merging, bevel boxes, lathes, tubes, and mesh helpers.\n * 程序化几何体工具：多几何体合并、倒角盒、车削柱体、管线、着色与网格创建。\n */',
    aliases: { sa: 'mergeGeometries', Wi: 'bevelBox', ot: 'latheCyl', Fn: 'tubePath', Qi: 'makeMesh', By: 'mergeToMesh' },
  },
  {
    file: 'src/render/sky-shader.js',
    startLine: 24366,
    endLine: 24550,
    header: '/**\n * Procedural volumetric sky shader (SALTLINE_SKY), 2D noise texture, and PMREM environment builder.\n * 程序化天空着色器（云层、太阳光晕、云隙闪电）与 PMREM 环境贴图生成器。\n */',
    aliases: { Hy: 'createSkyDome', Vy: 'buildSkyPmrem' },
  },
  {
    file: 'src/render/shadow-patch.js',
    startLine: 24551,
    endLine: 24655,
    header: '/**\n * Custom PCSS (Percentage-Closer Soft Shadows) ShaderChunk injection for directional sun light.\n * 自定义 PCSS 软阴影 ShaderChunk 注入（16 taps + 8 blocker search taps）。\n */',
    aliases: { Gy: 'setupSunShadow', qy: 'patchPCSS', Xy: 'restoreShadowChunk' },
  },
  {
    file: 'src/render/post-shader.js',
    startLine: 24656,
    endLine: 25744,
    header: '/**\n * Multi-pass HDR post-processing pipeline (SSAO, volumetric fog, motion blur, 6-mip Karis bloom, AgX+ACES, grain, FXAA).\n * 多通道 HDR 后处理管线。\n */',
    aliases: { jy: 'createPostPipeline' },
  },
  {
    file: 'src/render/index.js',
    startLine: 24361,
    endLine: 26258,
    skipSubranges: [
      [24366, 24550],
      [24551, 24655],
      [24656, 25744],
    ],
    header: '/**\n * WebGL2 HDR renderer, dual world/viewmodel cameras, indoor/outdoor probes, and post-processing orchestration.\n * WebGL2 HDR 渲染器、世界/视图模型双相机、室内外环境探针与后处理调度。\n */',
    aliases: { Hg: 'createRenderer', sA: 'showcase' },
  },
  {
    file: 'src/mats/index.js',
    startLine: 26259,
    endLine: 28373,
    header: '/**\n * Procedural PBR texture synthesis and onBeforeCompile surface patches (wetness, paint damage, rust, chain-link).\n * 程序化 PBR 纹理生成与材质着色器补丁（雨滴湿润、掉漆、锈蚀、铁丝网）。\n */',
    aliases: { Gg: 'createMaterials', h3: 'applyPatch', wA: 'showcase' },
  },
  {
    file: 'src/physics/index.js',
    startLine: 28374,
    endLine: 28768,
    header: '/**\n * Spatial-hash AABB collision world, player capsule sweep/resolution, and raycasting.\n * 空间哈希 AABB 碰撞世界、玩家胶囊体碰撞解算与射线检测。\n */',
    aliases: { d3: 'createPhysics' },
  },
  {
    file: 'src/props/index.js',
    startLine: 28769,
    endLine: 34393,
    header: '/**\n * Procedural 3D props catalog (shipping containers, cranes, fences, lamps, crates, first-person hands).\n * 程序化 3D 道具库与第一人称手臂/手套模型构建器。\n */',
    aliases: { Gi: 'PROP_SIZES', Yg: 'createProps', _i: 'registerProp', AA: 'showcase' },
  },
  {
    file: 'src/level/index.js',
    startLine: 34394,
    endLine: 36449,
    header: '/**\n * Berth 4 port level layout, interior shed boxes, 3 uplink relays, extraction zone, and cinematic camera path.\n * 关卡布局、室内棚屋区域、继电器目标、撤离点与巡游相机路径。\n */',
    aliases: { C1: 'createLevel', mR: 'showcase' },
  },
  {
    file: 'src/backdrop/index.js',
    startLine: 36450,
    endLine: 38269,
    header: '/**\n * Distant port backdrop silhouettes (gantry cranes, cargo ships, patrol boats, horizon skyline).\n * 远景环境剪影（龙门吊、货轮、小艇、港口轮廓）。\n */',
    aliases: { pv: 'createBackdrop', MR: 'showcase' },
  },
  {
    file: 'src/ground/index.js',
    startLine: 38270,
    endLine: 39413,
    header: '/**\n * Wet asphalt surface shader, planar puddle reflection with roughness mip blur, and Gerstner sea waves.\n * 湿沥青程序化地表、水洼平面反射与 Gerstner 海面波浪。\n */',
    aliases: { O1: 'createGround', BR: 'showcase' },
  },
  {
    file: 'src/fx/index.js',
    startLine: 39414,
    endLine: 41310,
    header: '/**\n * Instanced GPU/CPU particles (rain streaks/planes, roof drips, splashes, tracers, sparks, smoke).\n * 实例化粒子系统（雨丝/雨幕、屋檐滴水、水花、曳光弹、火花与烟雾）。\n */',
    aliases: { Cf: 'createFx', JR: 'showcase' },
  },
  {
    file: 'src/audio/index.js',
    startLine: 41311,
    endLine: 44526,
    header: '/**\n * OfflineAudioContext 44.1kHz PCM synthesizer, 5-bus mixer, dual convolution IRs, and 5-layer adaptive music.\n * 离线声波合成器、5 总线混音器、双卷积混响与 5 层动态自适应音乐。\n */',
    aliases: { c_: 'createAudio' },
  },
  {
    file: 'src/input/index.js',
    startLine: 44527,
    endLine: 44913,
    header: '/**\n * Unified input abstraction for keyboard + pointer-lock mouse, gamepad, and multi-touch virtual controls.\n * 统一输入层：键鼠（Pointer Lock）、手柄与触屏虚拟摇杆。\n */',
    aliases: { v_: 'createInput' },
  },
  {
    file: 'src/player/index.js',
    startLine: 44914,
    endLine: 45190,
    header: '/**\n * First-person movement, sprint/crouch/ADS, coyote/buffered jump, head-bob, split recoil & tri-sine screen shake.\n * 第一人称角色控制器（移动/冲刺/蹲伏/ADS、跳跃、晃动、分离式后坐与震屏）。\n */',
    aliases: { Mt: 'PLAYER_TUNE', x_: 'createPlayer' },
  },
  {
    file: 'src/combat/index.js',
    startLine: 45191,
    endLine: 45290,
    header: '/**\n * Hitbox registry, raycast hit resolution, damage dispatch, and hitmarker events.\n * 命中判定箱注册表、伤害分发与命中反馈事件。\n */',
    aliases: { zv: 'createCombat' },
  },
  {
    file: 'src/weapon/index.js',
    startLine: 45291,
    endLine: 47572,
    header: '/**\n * Procedural 53k-tri PAC-9 Longshore rifle, spring-damped viewmodel poses, firing/spread, reload & shell ejection.\n * 程序化 PAC-9 步枪模型、弹簧阻尼三姿态、射击/扩散、换弹、抛壳与湿润效果。\n */',
    aliases: { dm: 'createWeapon', PC: 'showcase' },
  },
  {
    file: 'src/enemies/index.js',
    startLine: 47573,
    endLine: 49396,
    header: '/**\n * Procedural skeletal rig (iu), Gull drones & Hound quadrupeds: modeling, procedural animation, and tactical AI.\n * 程序化骨骼系统与敌人（Gull 无人机 / Hound 机器狗）建模、动画与 AI。\n */',
    aliases: { Ui: 'ENEMY_TUNE', Em: 'createEnemies', VC: 'showcase' },
  },
  {
    file: 'src/ui/hud.js',
    startLine: 49397,
    endLine: 49760,
    header: '/**\n * Military-terminal HUD: 2168px scrolling compass tape, objective pips, crosshair/hitmarkers, damage arcs & radio subtitles.\n * 军用终端风格 HUD：顶部滚动罗盘、目标格、准星、受击方向弧、交互圆环与无线电字幕。\n */',
    aliases: { hM: 'createHud' },
  },
  {
    file: 'src/ui/menus.js',
    startLine: 49761,
    endLine: 50064,
    header: '/**\n * Title/pause/dead/debrief screens, settings/controls drawer, and localStorage persistence.\n * 菜单系统（标题/暂停/死亡/结算界面与本地设置持久化）。\n */',
    aliases: { pM: 'createMenus' },
  },
  {
    file: 'src/game/index.js',
    startLine: 50065,
    endLine: 50572,
    header: '/**\n * Core game state machine, uplink relay interaction, enemy wave spawning, radio cues, and extraction logic.\n * 核心游戏状态机、继电器交互、波次调度、无线电对白与撤离结算。\n */',
    aliases: { mM: 'createGame' },
  },
  {
    file: 'src/main.js',
    startLine: 50573,
    endLine: 50882,
    header: '/**\n * Application boot orchestrator, ?show= showcase router, ?bench=1 overlay, and main animation loop.\n * 应用启动入口、?show= 独立展台路由、?bench=1 性能面板与主循环。\n */',
    aliases: {},
  },
];

function isEsbuildNsBoilerplate(stmt) {
  // Matches `var X = {};` or `br(X, { ... });`
  if (
    stmt.type === 'VariableDeclaration' &&
    stmt.declarations.length === 1 &&
    stmt.declarations[0].init?.type === 'ObjectExpression' &&
    stmt.declarations[0].init.properties.length === 0 &&
    ['Vg', 'qg', '$g', 'cv', 'mv', 'vv', 'Sv', 'Xv', 'ex'].includes(stmt.declarations[0].id.name)
  ) {
    return true;
  }
  if (
    stmt.type === 'ExpressionStatement' &&
    stmt.expression.type === 'CallExpression' &&
    stmt.expression.callee.name === 'br'
  ) {
    return true;
  }
  return false;
}

function assignModule(stmt) {
  const ln = stmt.loc.start.line;
  for (const mod of MODULE_DEFS) {
    if (ln >= mod.startLine && ln <= mod.endLine) {
      if (mod.skipSubranges?.some(([a, b]) => ln >= a && ln <= b)) continue;
      return mod;
    }
  }
  return null;
}

const gameStmts = iifeBody.slice(332);
const modStmts = new Map(MODULE_DEFS.map((m) => [m.file, []]));
const symOwner = new Map();

for (const st of gameStmts) {
  if (isEsbuildNsBoilerplate(st)) continue;
  const mod = assignModule(st);
  if (!mod) {
    throw new Error(`Unassigned statement at L${st.loc.start.line}`);
  }
  modStmts.get(mod.file).push(st);
  const decls = new Set();
  if ((st.type === 'FunctionDeclaration' || st.type === 'ClassDeclaration') && st.id) {
    decls.add(st.id.name);
  }
  if (st.type === 'VariableDeclaration') {
    for (const d of st.declarations) collectPatternNames(d.id, decls);
  }
  for (const sym of decls) {
    symOwner.set(sym, mod.file);
  }
}

// Compute ownDecls, cross-module refs, needed exports per module
const modOwnDecls = new Map();
const modNeededExports = new Map(MODULE_DEFS.map((m) => [m.file, new Set()]));
const modImports = new Map(MODULE_DEFS.map((m) => [m.file, new Map()])); // file -> Map(fromFile -> Set(sym))
const modThreeUsed = new Map(MODULE_DEFS.map((m) => [m.file, false]));

for (const mod of MODULE_DEFS) {
  const stmts = modStmts.get(mod.file);
  const own = new Set();
  for (const st of stmts) {
    if ((st.type === 'FunctionDeclaration' || st.type === 'ClassDeclaration') && st.id) own.add(st.id.name);
    if (st.type === 'VariableDeclaration') {
      for (const d of st.declarations) collectPatternNames(d.id, own);
    }
  }
  modOwnDecls.set(mod.file, own);
}

for (const mod of MODULE_DEFS) {
  const stmts = modStmts.get(mod.file);
  const own = modOwnDecls.get(mod.file);
  for (const st of stmts) {
    walkLexicalRefs(st, [own], (idNode) => {
      const name = idNode.name;
      if (threeDecls.has(name)) {
        if (!threeMap.has(name)) {
          throw new Error(`Unmapped Three.js symbol "${name}" in ${mod.file} at L${idNode.loc?.start.line}`);
        }
        modThreeUsed.get(mod.file) || modThreeUsed.set(mod.file, true);
      } else if (symOwner.has(name) && symOwner.get(name) !== mod.file) {
        const owner = symOwner.get(name);
        modNeededExports.get(owner).add(name);
        if (!modImports.get(mod.file).has(owner)) {
          modImports.get(mod.file).set(owner, new Set());
        }
        modImports.get(mod.file).get(owner).add(name);
      }
    });
  }
  // Ensure aliased symbols are also exported
  for (const sym of Object.keys(mod.aliases)) {
    if (own.has(sym)) modNeededExports.get(mod.file).add(sym);
  }
}

function unindent4(str) {
  return str
    .split(/\r?\n/)
    .map((line) => (line.startsWith('    ') ? line.slice(4) : line))
    .join('\n');
}

function relImport(fromFile, toFile) {
  let rel = path.posix.relative(path.posix.dirname(fromFile), toFile);
  if (!rel.startsWith('.')) rel = './' + rel;
  return rel;
}

// Namespace objects removed from boilerplate that main.js references in gM
const NS_REBUILD = {
  Vg: { file: 'src/render/index.js', create: 'Hg', showcase: 'sA' },
  qg: { file: 'src/mats/index.js', create: 'Gg', showcase: 'wA' },
  $g: { file: 'src/props/index.js', create: 'Yg', showcase: 'AA' },
  cv: { file: 'src/level/index.js', create: 'C1', showcase: 'mR' },
  mv: { file: 'src/backdrop/index.js', create: 'pv', showcase: 'MR' },
  vv: { file: 'src/ground/index.js', create: 'O1', showcase: 'BR' },
  Sv: { file: 'src/fx/index.js', create: 'Cf', showcase: 'JR' },
  Xv: { file: 'src/weapon/index.js', create: 'dm', showcase: 'PC' },
  ex: { file: 'src/enemies/index.js', create: 'Em', showcase: 'VC' },
};

// Emit each module
for (const mod of MODULE_DEFS) {
  const stmts = modStmts.get(mod.file);
  const own = modOwnDecls.get(mod.file);
  const needed = modNeededExports.get(mod.file);
  const imports = modImports.get(mod.file);

  // If main.js references removed namespace objects (Vg, qg, ...), redirect them cleanly
  if (mod.file === 'src/main.js') {
    for (const nsInfo of Object.values(NS_REBUILD)) {
      modNeededExports.get(nsInfo.file).add(nsInfo.create);
      modNeededExports.get(nsInfo.file).add(nsInfo.showcase);
      if (!imports.has(nsInfo.file)) imports.set(nsInfo.file, new Set());
      imports.get(nsInfo.file).add(nsInfo.create);
      imports.get(nsInfo.file).add(nsInfo.showcase);
    }
  }

  // Collect AST-exact Three.js replacements inside this module
  const replacements = [];
  for (const st of stmts) {
    walkLexicalRefs(st, [own], (idNode, parent) => {
      const name = idNode.name;
      if (threeDecls.has(name)) {
        const official = threeMap.get(name);
        const text =
          official === '__NAMESPACE__'
            ? parent.type === 'Property' && parent.shorthand
              ? `${name}: THREE`
              : 'THREE'
            : parent.type === 'Property' && parent.shorthand
              ? `${name}: THREE.${official}`
              : `THREE.${official}`;
        replacements.push({ start: idNode.start, end: idNode.end, text });
      }
    });
  }

  // Also strip the final `QC().catch(...)` call in main.js? No, keep it as module entry call (at top level, not IIFE)
  replacements.sort((a, b) => a.start - b.start);

  // Build body text from exact AST spans
  const chunks = [];
  for (let idx = 0; idx < stmts.length; idx++) {
    const st = stmts[idx];
    const stStart = st.start;
    const stEnd = st.end;
    let out = '';
    let cursor = stStart;
    for (const r of replacements) {
      if (r.start >= stStart && r.end <= stEnd) {
        out += code.slice(cursor, r.start) + r.text;
        cursor = r.end;
      }
    }
    out += code.slice(cursor, stEnd);
    chunks.push(unindent4(out));
  }

  const linesOut = [mod.header, ''];
  if (modThreeUsed.get(mod.file)) {
    linesOut.push("import * as THREE from 'three';");
  }

  const sortedImportFiles = [...imports.keys()].sort();
  for (const impFile of sortedImportFiles) {
    const syms = [...imports.get(impFile)].sort();
    linesOut.push(`import { ${syms.join(', ')} } from '${relImport(mod.file, impFile)}';`);
  }

  if (mod.file === 'src/main.js') {
    linesOut.push('');
    for (const [nsName, info] of Object.entries(NS_REBUILD)) {
      linesOut.push(`const ${nsName} = { create: ${info.create}, showcase: ${info.showcase} };`);
    }
  }

  linesOut.push('');
  linesOut.push(chunks.join('\n\n'));

  // Emit named exports + readable semantic aliases
  const exportSpecs = [];
  for (const sym of [...needed].sort()) {
    exportSpecs.push(sym);
  }
  for (const [sym, alias] of Object.entries(mod.aliases)) {
    if (own.has(sym)) {
      exportSpecs.push(`${sym} as ${alias}`);
    }
  }
  if (exportSpecs.length > 0) {
    linesOut.push('');
    linesOut.push(`export { ${exportSpecs.join(', ')} };`);
  }
  linesOut.push('');

  const fullOutPath = path.join(ROOT, mod.file);
  fs.mkdirSync(path.dirname(fullOutPath), { recursive: true });
  fs.writeFileSync(fullOutPath, linesOut.join('\n'), 'utf8');
  console.log(`Wrote ${mod.file.padEnd(26)} (${stmts.length} stmts, exports=${exportSpecs.length})`);
}

// Create src/core/index.js barrel
const coreBarrel = `/**
 * Barrel re-export for core utilities (config, events, rng, stubs, geometry).
 * 核心工具统一导出入口。
 */

export * from './config.js';
export * from './events.js';
export * from './rng.js';
export * from './stubs.js';
export * from './geometry.js';
`;
fs.writeFileSync(path.join(ROOT, 'src/core/index.js'), coreBarrel, 'utf8');
console.log('Wrote src/core/index.js');
