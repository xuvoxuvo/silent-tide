/**
 * Graceful fallback stubs for showcase mode (?show=) or failed optional modules.
 * 模块降级桩：在展台模式或可选模块异常时提供空实现。
 */

import * as THREE from 'three';

var Wt = () => {},
    dr = {
        ground: () => ({
            stub: !0,
            update: Wt,
            wetnessAt: () => .5,
            isPuddle: () => !1
        }),
        backdrop: () => ({
            stub: !0,
            update: Wt
        }),
        fx: () => ({
            stub: !0,
            update: Wt,
            muzzleFlash: Wt,
            tracer: Wt,
            impact: Wt,
            sparks: Wt,
            smoke: Wt,
            explosion: Wt,
            debris: Wt,
            shell: Wt,
            decal: Wt,
            dust: Wt,
            clear: Wt,
            splash: Wt,
            addEmitter: () => ({
                stop: Wt,
                setPos: Wt
            })
        }),
        audio: () => {
            let i = {
                setPos: Wt,
                setGain: Wt,
                setPitch: Wt,
                stop: Wt
            };
            return {
                stub: !0,
                update: Wt,
                resume: Wt,
                play: Wt,
                loop: () => i,
                setIntensity: Wt,
                setInterior: Wt,
                setVolume: Wt,
                setPaused: Wt
            }
        },
        weapon: () => ({
            stub: !0,
            update: Wt,
            reset: Wt,
            setVisible: Wt,
            ammo: 30,
            magSize: 30,
            reserve: 120,
            state: "idle",
            name: "KR-7",
            ads: 0,
            spread: .01
        }),
        enemies: () => ({
            stub: !0,
            list: [],
            update: Wt,
            spawn: () => null,
            raycast: () => null,
            aliveCount: () => 0,
            clear: Wt,
            alert: Wt
        }),
        hud: () => ({
            stub: !0,
            update: Wt,
            show: Wt,
            setObjective: Wt,
            message: Wt,
            hitmarker: Wt
        }),
        mats: () => {
            let i = new Map;
            return {
                stub: !0,
                get: t => (i.has(t) || i.set(t, new THREE.MeshStandardMaterial({
                    color: 7829367,
                    roughness: .7
                })), i.get(t)),
                emissive: (t = 16777215, n = 4) => new THREE.MeshBasicMaterial({
                    color: new THREE.Color(t).multiplyScalar(n)
                }),
                names: [],
                decal: () => ({
                    material: new THREE.MeshBasicMaterial({
                        transparent: !0,
                        opacity: 0
                    }),
                    aspect: 1
                }),
                label: () => ({
                    material: new THREE.MeshBasicMaterial({
                        transparent: !0,
                        opacity: 0
                    }),
                    aspect: 4
                }),
                uniforms: {
                    wet: {
                        value: 1
                    }
                },
                update: Wt
            }
        }
    };

export { Wt, dr, Wt as noop, dr as STUBS };
