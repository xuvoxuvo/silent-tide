/**
 * Core constants, world bounds, sun/sky colors, player dimensions, render layers & quality presets.
 * 核心常量：世界边界、太阳/天空配色、玩家尺寸、渲染图层与画质档位。
 */

import * as THREE from 'three';

var oi = {
        min: new THREE.Vector3(-40, 0, -30),
        max: new THREE.Vector3(40, 30, 30),
        groundY: 0,
        seaY: -1.6,
        quayX: 30
    },
    Mn = {
        dir: new THREE.Vector3(.916, .225, .331).normalize(),
        color: new THREE.Color(1, .72, .42),
        intensity: 9
    },
    en = {
        zenith: new THREE.Color(.055, .085, .13),
        horizon: new THREE.Color(.95, .55, .28),
        horizonAway: new THREE.Color(.16, .22, .3),
        fog: new THREE.Color(.42, .47, .52)
    },
    Pi = {
        eye: 1.68,
        crouchEye: 1.05,
        radius: .32,
        height: 1.8,
        fov: 74,
        viewFov: 54
    },
    vf = 0,
    zc = 1,
    Pr = {
        test: {
            name: "test",
            scale: 1,
            msaa: 0,
            shadow: 1024,
            tex: 256,
            volSteps: 10,
            ao: !0,
            planar: .5,
            bloom: !0,
            motionBlur: !1,
            rain: .4
        },
        low: {
            name: "low",
            scale: .7,
            msaa: 0,
            shadow: 2048,
            tex: 512,
            volSteps: 12,
            ao: !1,
            planar: 0,
            bloom: !0,
            motionBlur: !1,
            rain: .5
        },
        medium: {
            name: "medium",
            scale: .85,
            msaa: 2,
            shadow: 2048,
            tex: 1024,
            volSteps: 16,
            ao: !0,
            planar: .5,
            bloom: !0,
            motionBlur: !1,
            rain: .8
        },
        high: {
            name: "high",
            scale: 1,
            msaa: 4,
            shadow: 4096,
            tex: 1024,
            volSteps: 24,
            ao: !0,
            planar: .5,
            bloom: !0,
            motionBlur: !0,
            rain: 1
        },
        ultra: {
            name: "ultra",
            scale: 1,
            msaa: 4,
            shadow: 4096,
            tex: 2048,
            volSteps: 40,
            ao: !0,
            planar: 1,
            bloom: !0,
            motionBlur: !0,
            rain: 1
        }
    };

function zy(i) {
    if (i && Pr[i]) return {
        ...Pr[i]
    };
    if (/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 900) return {
        ...Pr.low
    };
    let t = "";
    try {
        let s = document.createElement("canvas"),
            o = s.getContext("webgl2") || s.getContext("webgl");
        if (o) {
            let r = o.getExtension("WEBGL_debug_renderer_info");
            t = String(r ? o.getParameter(r.UNMASKED_RENDERER_WEBGL) : o.getParameter(o.RENDERER));
            let a = o.getExtension("WEBGL_lose_context");
            a && a.loseContext()
        }
    } catch {}
    return {
        .../SwiftShader|llvmpipe|Software|Mali|Adreno|PowerVR/i.test(t) || /Intel/i.test(t) && !/Arc/i.test(t) ? Pr.medium : Pr.high
    }
}

export { Mn, Pi, Pr, en, oi, vf, zc, zy, oi as WORLD, Mn as SUN, en as SKY, Pi as PLAYER_DIMS, vf as LAYER_WORLD, zc as LAYER_VIEW, Pr as QUALITY_PRESETS, zy as pickQuality };
