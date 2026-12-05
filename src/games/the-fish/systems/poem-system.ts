/**
 * 《What Remains of Edith Finch》-inspired 3D World-Space Floating Poetry System.
 *  - Queries `miniplex` ECS entities with a `poem` component
 *  - Supports `troika-three-text` GPU SDF rendering when a local font is supplied via `/fonts/manifest.json`
 *  - Falls back cleanly (zero external CDN requests!) to supersampled 3D world-space glowing CJK serif planes
 *  - Animates proximity reveal, gentle floating drift, and post-read stardust dissolve with `gsap`
 *
 * 《艾迪芬奇的记忆》式 3D 空间浮空叙事诗句系统（miniplex + gsap + troika-three-text / 零外网中文超采 3D 渲染）。
 */

import gsap from 'gsap';
import * as THREE from 'three';
import { Text as TroikaText } from 'troika-three-text';
import type { LocaleId } from '../../../engine/core/i18n.js';
import type { FishEcsWorld, PoemComponent } from '../core/ecs.js';
import type { FishEventBus } from '../core/events.js';

export interface PoemSystemHandle {
  group: THREE.Group;
  setLocale(locale: LocaleId): void;
  update(dt: number, elapsed: number, playerPos: THREE.Vector3, cameraPos: THREE.Vector3, pulseIntensity: number): void;
  clearChapterPoems(): void;
}

function renderPoemCanvasTexture(text: string, tintHex: number): { tex: THREE.CanvasTexture; aspect: number } {
  const lines = text.split('\n');
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = lines.length > 1 ? 320 : 200;
  const c2d = canvas.getContext('2d')!;
  c2d.clearRect(0, 0, canvas.width, canvas.height);

  const tint = new THREE.Color(tintHex);
  const r = Math.round(tint.r * 255);
  const g = Math.round(tint.g * 255);
  const b = Math.round(tint.b * 255);

  const fontPx = lines.length > 1 ? 54 : 62;
  c2d.font = `600 ${fontPx}px "Songti SC", "STSong", "Noto Serif CJK SC", "Microsoft YaHei", Georgia, serif`;
  c2d.textAlign = 'center';
  c2d.textBaseline = 'middle';

  const startY = canvas.height * 0.5 - ((lines.length - 1) * (fontPx * 1.38)) * 0.5;
  for (let i = 0; i < lines.length; i++) {
    const y = startY + i * fontPx * 1.38;
    // Soft deep indigo shadow for high contrast against twilight mist or morning haze
    c2d.shadowColor = 'rgba(4, 7, 22, 0.92)';
    c2d.shadowBlur = 16;
    c2d.fillStyle = `rgba(${r}, ${g}, ${b}, 0.42)`;
    c2d.fillText(lines[i], canvas.width * 0.5, y);

    // Crisp luminous serif foreground
    c2d.shadowColor = `rgba(${r}, ${g}, ${b}, 0.85)`;
    c2d.shadowBlur = 10;
    c2d.fillStyle = `rgb(${Math.min(255, r + 32)}, ${Math.min(255, g + 30)}, ${Math.min(255, b + 28)})`;
    c2d.fillText(lines[i], canvas.width * 0.5, y);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return { tex, aspect: canvas.width / canvas.height };
}

export function createPoemSystem(
  ecs: FishEcsWorld,
  bus: FishEventBus,
  initialLocale: LocaleId,
): PoemSystemHandle {
  const group = new THREE.Group();
  group.name = 'fish-3d-poems';

  let locale: LocaleId = initialLocale;
  let localTroikaFontUrl: string | null = null;
  const poemQuery = ecs.with('poem');

  // Optional zero-404 check for a user-supplied subsetted local CJK .woff font for Troika SDF
  if (typeof fetch === 'function') {
    fetch('/fonts/manifest.json', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((manifest: { serifFont?: string } | null) => {
        if (manifest?.serifFont) {
          localTroikaFontUrl = manifest.serifFont;
        }
      })
      .catch(() => {});
  }

  const baseYMap = new WeakMap<THREE.Object3D, number>();
  const matMap = new WeakMap<THREE.Object3D, { setOpacity: (v: number) => void; dispose: () => void }>();

  function buildPoemObject(p: PoemComponent): THREE.Object3D {
    const content = locale === 'zh-CN' ? p.zh : p.en;
    const tint = p.tintHex ?? 0xfff0c8;
    const size = p.fontSize ?? 0.21;

    // Use Troika GPU SDF directly whenever a local offline font is installed in public/fonts/
    if (localTroikaFontUrl) {
      const troika = new TroikaText();
      troika.text = content;
      troika.font = localTroikaFontUrl;
      troika.fontSize = size;
      troika.color = tint;
      troika.anchorX = 'center';
      troika.anchorY = 'middle';
      troika.textAlign = 'center';
      troika.lineHeight = 1.4;
      troika.fillOpacity = 0;
      troika.outlineWidth = '4%';
      troika.outlineColor = 0x050818;
      troika.outlineBlur = '12%';
      troika.position.copy(p.position);
      troika.renderOrder = 6;
      troika.sync();

      baseYMap.set(troika, p.position.y);
      matMap.set(troika, {
        setOpacity(v: number) {
          troika.fillOpacity = v;
          troika.outlineOpacity = v * 0.85;
        },
        dispose() {
          troika.dispose();
        },
      });
      group.add(troika);
      return troika;
    }

    // Zero-network crisp supersampled 3D world-space plane (Edith Finch delicate proportions)
    const { tex, aspect } = renderPoemCanvasTexture(content, tint);
    const height = size * (content.includes('\n') ? 2.55 : 1.45);
    const width = height * aspect;
    const geo = new THREE.PlaneGeometry(width, height);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(p.position);
    mesh.renderOrder = 6;
    baseYMap.set(mesh, p.position.y);
    matMap.set(mesh, {
      setOpacity(v: number) {
        mat.opacity = v;
      },
      dispose() {
        geo.dispose();
        tex.dispose();
        mat.dispose();
      },
    });
    group.add(mesh);
    return mesh;
  }

  function ensureMesh(p: PoemComponent): THREE.Object3D {
    if (!p.mesh) {
      p.mesh = buildPoemObject(p);
    }
    return p.mesh;
  }

  function clearChapterPoems(): void {
    for (const ent of [...poemQuery]) {
      if (ent.poem.mesh) {
        gsap.killTweensOf(ent.poem.mesh.position);
        matMap.get(ent.poem.mesh)?.dispose();
        group.remove(ent.poem.mesh);
        ent.poem.mesh = undefined;
      }
    }
  }

  const _lookTarget = new THREE.Vector3();
  const opacityProxyMap = new WeakMap<THREE.Object3D, { alpha: number }>();

  return {
    group,

    setLocale(next: LocaleId): void {
      if (locale === next) return;
      locale = next;
      // Rebuild existing poem textures in new language cleanly
      for (const ent of poemQuery) {
        const p = ent.poem;
        if (p.mesh) {
          const prevAlpha = opacityProxyMap.get(p.mesh)?.alpha ?? (p.revealed && !p.dissolved ? 1 : 0);
          matMap.get(p.mesh)?.dispose();
          group.remove(p.mesh);
          p.mesh = buildPoemObject(p);
          const proxy = { alpha: prevAlpha };
          opacityProxyMap.set(p.mesh, proxy);
          matMap.get(p.mesh)?.setOpacity(prevAlpha);
        }
      }
    },

    update(dt: number, elapsed: number, playerPos: THREE.Vector3, cameraPos: THREE.Vector3, pulseIntensity: number): void {
      for (const ent of poemQuery) {
        const p = ent.poem;
        const obj = ensureMesh(p);
        let proxy = opacityProxyMap.get(obj);
        if (!proxy) {
          proxy = { alpha: 0 };
          opacityProxyMap.set(obj, proxy);
        }

        const dx = playerPos.x - p.position.x;
        const dz = playerPos.z - p.position.z;
        const dist = Math.hypot(dx, dz);

        const pulseGate = !p.requiresPulse || pulseIntensity > 0.35;

        if (!p.revealed && pulseGate && dist <= p.triggerRadius) {
          p.revealed = true;
          p.readTimer = 0;
          bus.emit('poem:revealed', { id: p.id, text: locale === 'zh-CN' ? p.zh : p.en });
          const baseY = baseYMap.get(obj) ?? p.position.y;
          obj.position.y = baseY - 0.28;
          gsap.killTweensOf(proxy);
          gsap.killTweensOf(obj.position);
          gsap.to(proxy, {
            alpha: 1,
            duration: 1.25,
            ease: 'power2.out',
            onUpdate: () => matMap.get(obj)?.setOpacity(proxy!.alpha),
          });
          gsap.to(obj.position, {
            y: baseY,
            duration: 1.35,
            ease: 'power2.out',
          });
        }

        if (p.revealed && !p.dissolved) {
          p.readTimer += dt;
          const baseY = baseYMap.get(obj) ?? p.position.y;
          if (p.readTimer > 1.4) {
            obj.position.y = baseY + Math.sin(elapsed * 1.15 + p.position.x) * 0.04;
          }

          // Smoothly fade when player walks right through the floating text (< 2.4m) so it never blocks camera
          const nearFade = Math.max(0, Math.min(1, (dist - 1.1) / 1.9));
          if (p.requiresPulse && pulseIntensity < 0.25) {
            matMap.get(obj)?.setOpacity(proxy.alpha * nearFade * (0.15 + pulseIntensity * 2.5));
          } else {
            matMap.get(obj)?.setOpacity(proxy.alpha * nearFade);
          }

          // Dissolve gently upward like stardust after reading + walking past (unless persistent)
          if (!p.persist && p.readTimer > 8.5 && dist > p.fadeDistance) {
            p.dissolved = true;
            gsap.to(proxy, {
              alpha: 0,
              duration: 1.4,
              ease: 'power2.in',
              onUpdate: () => matMap.get(obj)?.setOpacity(proxy!.alpha),
            });
            gsap.to(obj.position, {
              y: baseY + 0.55,
              duration: 1.4,
              ease: 'power2.in',
            });
          }
        }

        // Yaw-constrained billboard so floating text stays upright & readable in first-person
        _lookTarget.set(cameraPos.x, obj.position.y, cameraPos.z);
        obj.lookAt(_lookTarget);
      }
    },

    clearChapterPoems,
  };
}
