/**
 * Hardcoded Saltline procedural music layers, convolution impulse responses & sound catalog.
 * Saltline 硬编码程序化自适应音乐声部、卷积混响脉冲响应与全量声音资产目录。
 */

import {
  Av,
  Jc,
  Kb,
  Ns,
  Q1,
  Qb,
  Qn,
  type RenderedPcm,
  Rv,
  Se,
  type SoundCatalogEntry,
  St,
  type SynthGenerator,
  type SynthResult,
  Us,
  Vo,
  Wo,
  Xt,
  ao,
  at,
  co,
  di,
  dn,
  ei,
  em,
  jc,
  lo,
  ml,
  tn,
  vt,
} from '../../../engine/audio/dsp-core.js';
import {
  KR,
  QR,
  e8,
  t8,
  n8,
  i8,
  s8,
  o8,
  r8,
  a8,
  l8,
  c8,
  u8,
  h8,
  f8,
  d8,
  p8,
  m8,
  g8,
  v8,
  x8,
  y8,
  b8,
  _8,
  M8,
  w8,
  E8,
  S8,
  T8,
  A8,
  R8,
  C8,
  P8,
  I8,
  z8,
  D8,
  L8,
  k8,
  F8,
  U8,
  N8,
  B8,
  O8,
  H8,
  V8,
  W8,
} from './sfx.js';

export const Fr = {
        bpm: 100,
        bar: 2.4,
        loopBars: 8,
        sr: 32e3
    };
const Cv = [{
        root: 38,
        tones: [0, 3, 7, 12, 10],
        base: 50
    }, {
        root: 34,
        tones: [0, 4, 7, 12, 11],
        base: 46
    }, {
        root: 31,
        tones: [0, 3, 7, 12, 10],
        base: 43
    }, {
        root: 33,
        tones: [0, 5, 7, 12, 10],
        base: 45
    }];

function Jb(i: number, e: number, t: number, n: number, s: number, o: number, r: () => number): Float32Array {
    let a = Math.round((t + s) * i),
        l = new Float32Array(a),
        c = [r(), r(), r()],
        u = [1 - o, 1, 1 + o * 1.1];
    for (let h = 0; h < a; h++) {
        let f = h / i,
            p = 0;
        for (let v = 0; v < 3; v++) c[v] += e * u[v] / i, c[v] -= Math.floor(c[v]), p += 2 * c[v] - 1;
        let d = f < t ? 1 - Math.exp(-f / n) : (1 - Math.exp(-t / n)) * Math.exp(-(f - t) / (s * .3));
        l[h] = p * d * .33
    }
    return em(l, i, 0, .1), l
}

export function* G8(i: number, e: () => number): SynthGenerator {
    let t = Fr.bar * 8,
        n = Math.round(t * i),
        s = function*(o: () => number): SynthGenerator<Float32Array> {
            let r = new Float32Array(n);
            for (let a = 0; a < 4; a++) {
                let l = Cv[a],
                    c = a * 4.8;
                for (let [u, h] of [
                        [0, 1],
                        [7, .6],
                        [12, .5],
                        [l.tones[1] + 12, .28]
                    ]) Us(r, Jb(i, Ns(l.root + u), 4.6, 1.3, 1.8, .0035, o), c - .5, h * .3, i), yield
            }
            return Us(r, Jb(i, Ns(26), t - .2, 2.5, .2, .002, o), .1, .16, i), yield, di(r, "lp", a => 560 + 300 * Math.sin(vt * a * 2) + 120 * Math.sin(vt * a * 5 + 1), .9, i, 2), yield, r
        };
    return [yield* s(ao(Math.floor(e() * 1e9))), yield* s(ao(Math.floor(e() * 1e9)))]
}

function n_(i: number, e: number, t: number): Float32Array {
    let n = Math.round(.42 * i),
        s = new Float32Array(n),
        o = 0,
        r = 0,
        a = 0,
        l = 0,
        c = 0;
    for (let u = 0; u < n; u++) {
        let h = u / i;
        o += e / i, o -= Math.floor(o), r += e * .5 / i, r -= Math.floor(r);
        let f = 2 * o - 1 + .4 * (r < .5 ? 1 : -1);
        (u & 15) === 0 && (c = 1 - Math.exp(-vt * (300 + 2600 * t * Math.exp(-h / .06)) / i)), a += (f - a) * c, l += (a - l) * c, s[u] = l * Math.exp(-h / .1) * Math.min(1, u / 40)
    }
    return em(s, i, 0, .03)
}

function* q8(i: number): SynthGenerator {
    let e = Fr.bar * 8,
        t = new Float32Array(Math.round(e * i)),
        n = [0, 0, 2, 0, 1, 0, 2, 0, 3, 0, 2, 0, 1, 0, 4, 2],
        s = [1, .45, .7, .45, .85, .45, .7, .5, 1, .45, .7, .45, .85, .5, .8, .6];
    for (let o = 0; o < 128; o++) {
        let r = Cv[o >> 5 & 3],
            a = o & 15,
            l = n_(i, Ns(r.base + r.tones[n[a]]), s[a]);
        Us(t, l, o * .15, .5 * (.5 + .5 * s[a]), i), Us(t, l, o * .15 + .45, .14, i), (o & 7) === 7 && (yield)
    }
    return t
}

export function* X8(i: number, e: () => number): SynthGenerator {
    let t = Fr.bar * 4,
        n = new Float32Array(Math.round(t * i)),
        s = () => Q1(Math.round(.9 * i), [ei(i, .9, 74, 34, .07, .24, .002), 1], [at(i, e, .4, .07, {
            lp: 240
        }), 1.2], [at(i, e, .05, .008, {
            bp: 1400,
            q: .8
        }), .25]),
        o = (a: number) => Q1(Math.round(.5 * i), [ei(i, .5, a, a * .55, .05, .12, .002), 1], [at(i, e, .1, .02, {
            lp: 600
        }), .5]),
        r = (a: number) => at(i, e, .06, .008 + a * .01, {
            hp: 6500
        });
    for (let a = 0; a < 4; a++) {
        let l = a * 2.4;
        Us(n, s(), l, 1, i), Us(n, o(104), l + 1.5, .55, i), a % 2 === 1 && Us(n, s(), l + 2.1, .6, i);
        for (let c = 0; c < 16; c++) Us(n, r(c % 4 === 2 ? 1 : 0), l + c * .15, c % 4 === 2 ? .34 : c % 2 ? .11 : .2, i);
        yield
    }
    for (let [a, l] of [
            [12, 120],
            [13, 104],
            [14, 88],
            [15, 74]
        ]) Us(n, o(l), 7.2 + a * .15, .6, i);
    return Wo(n, 1.3)
}

function $c(i: number, e: number, t: number): Float32Array {
    let n = Math.round(t * i),
        s = new Float32Array(n),
        o = 0,
        r = 0,
        a = 0,
        l = 0,
        c: [number, number, number, number, number] = [1, 0, 0, 0, 0];
    for (let u = 0; u < n; u++) {
        let h = u / i,
            f = u / n,
            p = Math.pow(Math.sin(Math.PI * Math.pow(f, .8)), 1.5),
            d = 1 + .004 * Math.sin(vt * 5.1 * h) * Math.min(1, h);
        o += e * d / i, o -= Math.floor(o), r += e * 1.004 * d / i, r -= Math.floor(r), (u & 31) === 0 && (c = Av("lp", 240 + 1700 * p * p, 1.1, i));
        let v = 2 * o - 1 + (2 * r - 1),
            g = c[0] * v + a;
        a = c[1] * v - c[3] * g + l, l = c[2] * v - c[4] * g, s[u] = g * p * .5
    }
    return s
}

function* Y8(i: number): SynthGenerator {
    let e = Fr.bar * 8,
        t = new Float32Array(Math.round(e * i));
    for (let n = 0; n < 4; n++) {
        let s = Cv[n];
        for (let [o, r] of [
                [12, 1],
                [19, .7],
                [24 + s.tones[1], .5],
                [24, .4]
            ]) Us(t, $c(i, Ns(s.root + o), 4.7), n * 4.8 + .05, r * .3, i), yield
    }
    return t
}

function Pf(i: number, e: number, t: number): Float32Array {
    let n = dn(i, t, [
            [e, t * .3, 1],
            [e * 2.003, t * .18, .4],
            [e * 3.01, t * .1, .18],
            [e * 4.2, t * .05, .1],
            [e * .5, t * .3, .25]
        ]),
        s = Math.round(.006 * i);
    for (let o = 0; o < s; o++) n[o] *= o / s;
    return em(n, i, 0, .2)
}

function* $8(i: number): SynthGenerator {
    let e = Fr.bar * 8,
        t = new Float32Array(Math.round(e * i)),
        n = (s: number, o: number, r: number): void => {
            let a = Pf(i, Ns(o), 3.2);
            Us(t, a, s, r, i), Us(t, a, s + .45, r * .28, i), Us(t, a, s + .9, r * .1, i)
        };
    for (let [s, o] of [
            [0, 62],
            [.9, 69],
            [1.8, 70],
            [3, 65]
        ]) n(s, o, .5), yield;
    for (let [s, o] of [
            [0, 62],
            [.9, 69],
            [1.8, 72],
            [3, 67]
        ]) n(9.6 + s, o, .42), yield;
    return t
}

function* Z8(i: number): SynthGenerator {
    let e = St(i, 2.8);
    [57, 62, 65, 69].forEach((t, n) => {
        Se(e, Pf(i, Ns(t), 1.6), n * .15, .45 + n * .08, i), Se(e, n_(i, Ns(t), 1), n * .15, .3, i)
    }), Se(e, ei(i, .8, 73.4, 36.7, .1, .25, .002), .45, .7, i);
    for (let t of [50, 57, 62, 64]) Se(e, $c(i, Ns(t), 2.2), .45, .14, i), yield;
    return e
}

function* j8(i: number): SynthGenerator {
    let e = St(i, 4.2);
    Se(e, ei(i, 1, 73.4, 36.7, .1, .3, .002), 0, .9, i), Se(e, ei(i, 1, 73.4, 36.7, .1, .3, .002), .6, .7, i);
    for (let t of [50, 57, 62, 65]) Se(e, $c(i, Ns(t), 1.5), 0, .16, i), yield;
    for (let t of [48, 55, 60, 64]) Se(e, $c(i, Ns(t), 1.4), .6, .16, i), yield;
    for (let t of [50, 57, 62, 65, 69]) Se(e, $c(i, Ns(t), 2.9), 1.2, .17, i), yield;
    return [62, 65, 69, 74].forEach((t, n) => Se(e, Pf(i, Ns(t), 2), 1.2 + n * .15, .4, i)), e
}

function* J8(i: number): SynthGenerator {
    let e = St(i, 6);
    Se(e, ei(i, 1.4, 73.4, 36.7, .15, .4, .003), 0, .9, i);
    for (let [t, n] of [
            [38, 1],
            [50, .8],
            [57, .7],
            [62, .7],
            [66, .7],
            [69, .5]
        ]) Se(e, $c(i, Ns(t), 5.6), 0, .14 * n, i), yield;
    return [62, 66, 69, 74, 78, 81].forEach((t, n) => {
        Se(e, Pf(i, Ns(t), 3), .3 + n * .3, .42, i), Se(e, Pf(i, Ns(t), 3), .75 + n * .3, .12, i)
    }), e
}

export function K8(i: number, e: () => number): SynthResult {
    let t = St(i, 3.8),
        n = t.length,
        s = [0, 0, 0];
    for (let o = 0; o < n; o++) {
        let r = o / i,
            a = Math.pow(2, -1.1 * Math.pow(r / 3.8, .7)),
            l = 0;
        [73.42, 110, 146.83].forEach((c, u) => {
            s[u] += c * a * (1 + u * .002) / i, s[u] -= Math.floor(s[u]), l += (2 * s[u] - 1) * (u === 1 ? .6 : 1)
        }), t[o] = l * .3 * Math.pow(1 - r / 3.8, 1.3) * (1 - Math.exp(-r / .01))
    }
    return di(t, "lp", Vo(1500, 110, .7), 1.2, i), Se(t, ei(i, 1.2, 82, 30, .12, .35, .002), 0, 1, i), Se(t, at(i, e, .3, .06, {
        lp: 300
    }), 0, .8, i), t
}

export function Q8(i: number, e: () => number): SynthResult {
    const t = (n: () => number, s: number): Float32Array => {
        let o = St(i, 1.4),
            r = [
                [.062, .55],
                [.089, .42],
                [.118, .36],
                [.151, .26],
                [.178, .2],
                [.243, .1]
            ];
        for (let [l, c] of r) Se(o, at(i, n, .01, .0018, {
            hp: 700,
            lp: 5500
        }), l * (s ? 1.07 : .96) + Xt(n, 0, .006), c * Xt(n, .6, 1.15), i);
        let a = Qn(i, 1.3, n);
        return tn(a, "hp", 300, .7, i), di(a, "lp", Vo(6e3, 900, .6), .7, i), Se(o, lo(a, i, co(.27, .04)), .04, .045, i), o
    };
    return [t(ao(Math.floor(e() * 1e9)), 0), t(ao(Math.floor(e() * 1e9)), 1)]
}

export function eC(i: number, e: () => number): SynthResult {
    const t = (n: () => number, s: number): Float32Array => {
        let o = St(i, 2.2),
            r = Qn(i, 2.18, n);
        di(r, "lp", Vo(5200, 650, .5), .7, i), Se(o, lo(r, i, co(.33, .006)), .012, .3, i);
        let a = Qn(i, 2.1, n);
        tn(a, "lp", 260, .7, i), Se(o, lo(a, i, co(.4, .01)), .012, .5, i);
        for (let [l, c] of [
                [.018, .7],
                [.031, .55],
                [.047, .45],
                [.093, .3],
                [.139, .2]
            ]) Se(o, at(i, n, .008, .0015, {
            lp: 4500
        }), l * (s ? 1.09 : .95), c, i);
        return o
    };
    return [t(ao(Math.floor(e() * 1e9)), 0), t(ao(Math.floor(e() * 1e9)), 1)]
}

var ki = 44100;
const Xn = 32e3;
const pl = 22050;
export const Go: Record<string, SoundCatalogEntry> = {
        rifle_shot: {
            gen: KR,
            n: 4,
            sr: ki,
            peak: .97,
            bus: "near",
            max: 5,
            pri: 9,
            boot: 1
        },
        rifle_tail_out: {
            gen: QR,
            n: 2,
            sr: Xn,
            peak: .5,
            bus: "dry",
            max: 3,
            pri: 8,
            boot: 1
        },
        rifle_tail_in: {
            gen: e8,
            n: 2,
            sr: Xn,
            peak: .62,
            bus: "dry",
            max: 3,
            pri: 8,
            boot: 1
        },
        rifle_dry: {
            gen: t8,
            n: 1,
            sr: ki,
            peak: .5,
            bus: "near",
            max: 2,
            pri: 6,
            boot: 1
        },
        reload_magout: {
            gen: n8,
            n: 1,
            sr: ki,
            peak: .6,
            bus: "near",
            max: 2,
            pri: 6
        },
        reload_magin: {
            gen: i8,
            n: 1,
            sr: ki,
            peak: .65,
            bus: "near",
            max: 2,
            pri: 6
        },
        reload_bolt: {
            gen: s8,
            n: 1,
            sr: ki,
            peak: .8,
            bus: "near",
            max: 2,
            pri: 6
        },
        shell_bounce: {
            gen: o8,
            n: 3,
            sr: ki,
            peak: .3,
            bus: "world",
            max: 4,
            pri: 1,
            ref: 2,
            roll: 1
        },
        step_concrete: {
            gen: r8,
            n: 4,
            sr: Xn,
            peak: .45,
            bus: "near",
            max: 3,
            pri: 3,
            boot: 1
        },
        step_water: {
            gen: a8,
            n: 3,
            sr: Xn,
            peak: .5,
            bus: "near",
            max: 3,
            pri: 3,
            boot: 1
        },
        step_metal: {
            gen: l8,
            n: 3,
            sr: Xn,
            peak: .5,
            bus: "near",
            max: 3,
            pri: 3,
            boot: 1
        },
        land: {
            gen: c8,
            n: 1,
            sr: Xn,
            peak: .7,
            bus: "near",
            max: 2,
            pri: 4
        },
        jump: {
            gen: u8,
            n: 1,
            sr: Xn,
            peak: .35,
            bus: "near",
            max: 2,
            pri: 3
        },
        hurt: {
            gen: h8,
            n: 1,
            sr: Xn,
            peak: .85,
            bus: "dry",
            max: 2,
            pri: 8
        },
        ear_ring: {
            gen: f8,
            n: 1,
            sr: pl,
            peak: .2,
            bus: "dry",
            max: 1,
            pri: 5
        },
        impact_metal: {
            gen: d8,
            n: 3,
            sr: ki,
            peak: .7,
            bus: "world",
            max: 4,
            pri: 4,
            ref: 4,
            roll: .7
        },
        impact_concrete: {
            gen: p8,
            n: 3,
            sr: ki,
            peak: .7,
            bus: "world",
            max: 4,
            pri: 4,
            ref: 4,
            roll: .7
        },
        impact_wood: {
            gen: m8,
            n: 2,
            sr: ki,
            peak: .7,
            bus: "world",
            max: 3,
            pri: 4,
            ref: 4,
            roll: .7
        },
        impact_water: {
            gen: g8,
            n: 2,
            sr: Xn,
            peak: .6,
            bus: "world",
            max: 3,
            pri: 4,
            ref: 4,
            roll: .7
        },
        impact_enemy: {
            gen: v8,
            n: 3,
            sr: ki,
            peak: .75,
            bus: "world",
            max: 4,
            pri: 5,
            ref: 5,
            roll: .6
        },
        impact_glass: {
            gen: x8,
            n: 1,
            sr: ki,
            peak: .6,
            bus: "world",
            max: 2,
            pri: 4,
            ref: 4,
            roll: .7
        },
        whiz: {
            gen: b8,
            n: 3,
            sr: ki,
            peak: .5,
            bus: "world",
            max: 3,
            pri: 5,
            ref: 2.5,
            roll: .6
        },
        ricochet: {
            gen: y8,
            n: 3,
            sr: ki,
            peak: .4,
            bus: "world",
            max: 2,
            pri: 3,
            ref: 5,
            roll: .6
        },
        gull_fire: {
            gen: E8,
            n: 2,
            sr: ki,
            peak: .85,
            bus: "world",
            max: 5,
            pri: 7,
            ref: 7,
            roll: .55
        },
        hound_fire: {
            gen: S8,
            n: 2,
            sr: ki,
            peak: .95,
            bus: "world",
            max: 5,
            pri: 7,
            ref: 8,
            roll: .5
        },
        hound_step: {
            gen: T8,
            n: 3,
            sr: Xn,
            peak: .7,
            bus: "world",
            max: 4,
            pri: 3,
            ref: 5,
            roll: .8
        },
        gull_die: {
            gen: A8,
            n: 1,
            sr: Xn,
            peak: .85,
            bus: "world",
            max: 3,
            pri: 7,
            ref: 7,
            roll: .5
        },
        hound_die: {
            gen: R8,
            n: 1,
            sr: Xn,
            peak: .9,
            bus: "world",
            max: 3,
            pri: 7,
            ref: 7,
            roll: .5
        },
        telegraph: {
            gen: P8,
            n: 2,
            sr: Xn,
            peak: .42,
            bus: "world",
            max: 4,
            pri: 6,
            ref: 6,
            roll: .6
        },
        alert: {
            gen: C8,
            n: 2,
            sr: Xn,
            peak: .5,
            bus: "world",
            max: 3,
            pri: 6,
            ref: 8,
            roll: .5
        },
        explosion: {
            gen: I8,
            n: 2,
            sr: ki,
            peak: .97,
            bus: "world",
            max: 3,
            pri: 10,
            ref: 12,
            roll: .5
        },
        relay_cut: {
            gen: z8,
            n: 1,
            sr: Xn,
            peak: .75,
            bus: "world",
            max: 2,
            pri: 8,
            ref: 6,
            roll: .5
        },
        thunder: {
            gen: D8,
            n: 2,
            sr: pl,
            peak: .8,
            bus: "dry",
            max: 2,
            pri: 6
        },
        foghorn: {
            gen: L8,
            n: 1,
            sr: pl,
            peak: .5,
            bus: "world",
            max: 1,
            pri: 2
        },
        gull_cry: {
            gen: k8,
            n: 2,
            sr: pl,
            peak: .4,
            bus: "world",
            max: 2,
            pri: 1
        },
        halyard: {
            gen: F8,
            n: 2,
            sr: Xn,
            peak: .3,
            bus: "world",
            max: 2,
            pri: 1
        },
        container_bang: {
            gen: U8,
            n: 1,
            sr: pl,
            peak: .6,
            bus: "world",
            max: 1,
            pri: 2
        },
        ui_click: {
            gen: N8,
            n: 1,
            sr: ki,
            peak: .3,
            bus: "dry",
            max: 2,
            pri: 9
        },
        ui_hover: {
            gen: B8,
            n: 1,
            sr: ki,
            peak: .12,
            bus: "dry",
            max: 2,
            pri: 9
        },
        objective: {
            gen: Z8,
            n: 1,
            sr: Xn,
            peak: .6,
            bus: "music",
            max: 1,
            pri: 9
        },
        objective_all: {
            gen: j8,
            n: 1,
            sr: Xn,
            peak: .65,
            bus: "music",
            max: 1,
            pri: 9
        },
        complete: {
            gen: J8,
            n: 1,
            sr: Xn,
            peak: .7,
            bus: "music",
            max: 1,
            pri: 9
        },
        death: {
            gen: K8,
            n: 1,
            sr: Xn,
            peak: .75,
            bus: "music",
            max: 1,
            pri: 9
        },
        gull_rotor: {
            gen: _8,
            n: 1,
            sr: Xn,
            peak: .6,
            loop: 1,
            ref: 5,
            roll: .9
        },
        hound_servo: {
            gen: M8,
            n: 1,
            sr: Xn,
            peak: .42,
            loop: 1,
            ref: 4,
            roll: 1
        },
        relay_hum: {
            gen: w8,
            n: 1,
            sr: Xn,
            peak: .4,
            loop: 1,
            ref: 2.5,
            roll: 1.4
        },
        rain: {
            gen: O8,
            n: 1,
            sr: Xn,
            peak: .5,
            loop: 1
        },
        rain_interior: {
            gen: H8,
            n: 1,
            sr: Xn,
            peak: .7,
            loop: 1
        },
        wind: {
            gen: V8,
            n: 1,
            sr: pl,
            peak: .5,
            loop: 1
        },
        sea: {
            gen: W8,
            n: 1,
            sr: pl,
            peak: .5,
            loop: 1,
            ref: 10,
            roll: .6
        },
        music_drone: {
            gen: G8,
            n: 1,
            sr: Fr.sr,
            peak: .5,
            loop: 1,
            music: 1
        },
        music_ost: {
            gen: q8,
            n: 1,
            sr: Fr.sr,
            peak: .45,
            loop: 1,
            music: 1
        },
        music_perc: {
            gen: X8,
            n: 1,
            sr: Fr.sr,
            peak: .7,
            loop: 1,
            music: 1
        },
        music_brass: {
            gen: Y8,
            n: 1,
            sr: Fr.sr,
            peak: .45,
            loop: 1,
            music: 1
        },
        music_motif: {
            gen: $8,
            n: 1,
            sr: Fr.sr,
            peak: .45,
            loop: 1,
            music: 1
        },
        ir_outdoor: {
            gen: Q8,
            n: 1,
            sr: ki,
            peak: .9,
            ir: 1
        },
        ir_shed: {
            gen: eC,
            n: 1,
            sr: ki,
            peak: .9,
            ir: 1
        }
    };
export const i_: Record<string, string> = {
        step: "step_concrete",
        impact: "impact_concrete",
        hurt: "hurt",
        objective_done: "objective",
        extraction: "complete",
        enemy_alert: "alert"
    };
export const s_ = (i: unknown): i is SynthGenerator => Boolean(i && typeof (i as { next?: unknown }).next == "function");

export function o_(i: SoundCatalogEntry, e: SynthResult, t: number): RenderedPcm {
    const n: Float32Array[] = Array.isArray(e) ? e : [e];
    if (!i.loop)
        for (let r of n) em(r, t, i.ir ? 0 : 3e-4, i.ir ? .05 : .012);
    let s = 0;
    for (let r of n) s = Math.max(s, Qb(r));
    let o = s > 0 ? i.peak / s : 1;
    for (let r of n) ml(r, o);
    return {
        sr: t,
        ch: n,
        loop: !!i.loop
    }
}

export function r_(i: string, e = 0, t?: number): RenderedPcm | null {
    let n = Go[i];
    if (!n) return null;
    let s = t || n.sr,
        o = e % n.n,
        r = n.gen(s, ao(Kb(i) + o * 7919), o);
    if (s_(r)) {
        let a;
        do a = r.next(); while (!a.done);
        r = a.value
    }
    return o_(n, r, s)
}

export function a_(i: string, e = 0, t?: number): { step(): RenderedPcm | null } | null {
    let n = Go[i];
    if (!n) return null;
    let s = t || n.sr,
        o = e % n.n,
        r = n.gen(s, ao(Kb(i) + o * 7919), o);
    let a: RenderedPcm | null = null;
    return {
        step() {
            if (a) return a;
            if (s_(r)) {
                let l = r.next();
                if (!l.done) return null;
                r = l.value
            }
            return a = o_(n, r, s)
        }
    }
}
