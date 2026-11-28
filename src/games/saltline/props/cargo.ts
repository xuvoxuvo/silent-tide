/**
 * Sculpted cargo & logistics props: drums, pallets, crates, totes, reels, tires, cones, gas cylinders, pipes, tarps, sandbags, boxes.
 * 货运与仓储堆叠类道具：油桶、托盘、木箱、IBC 吨桶、电缆盘、轮胎堆、路锥、气瓶架、管堆、篷布货堆、沙袋与纸箱。
 */

import * as THREE from 'three';
import { $e, Dc, Fn, Ii, Lc, Qi, ot } from '../../../engine/core/geometry.js';
import { il } from '../../../engine/core/rng.js';
import type { GameContext } from '../../../engine/core/types.js';
import type { PropBuilderFn } from './registry.js';
import { $a, h1, ri, RA, mn, Ir, p3, la, Uc, pr, cn, Nc, PA, mr, g1, je, _o, jn, Zg, qi, Mi, Jn } from '../../../engine/procedural/prop-builder.js';
import { At, tt, zi, Za, gn, Mf, us, Ge, eo, to, gr, M1, ev, vn, Mo, vr, _f, UA, ja, Y3, NA, V3, Ja, BA, Kn, wf, j3, $3, w1 } from '../../../engine/procedural/prop-sculpt.js';

function OA(i: any) {
    let t = [
        [0, .016],
        [.262, .016],
        [.262, .016],
        [.268, .002],
        [.288, 0],
        [.295, .008],
        [.295, .022],
        [.284, .034]
    ];
    for (let n of [.305, .595]) t.push([.283, n - .03], [.291, n - .018], [.297, n], [.291, n + .018], [.283, n + .03]);
    return t.push([.284, .866], [.295, .878], [.295, .892], [.288, .9], [.268, .898]), i ? t.push([.268, .898], [.272, .888], [.272, .03], [.272, .03], [0, .03]) : t.push([.262, .884], [.262, .884], [0, .884]), t
}

function HA(i: any, e: any, t: any) {
    let n = new Kn(i, "barrel", t),
        s = n.rng,
        o = 22,
        [r, a] = Ja(e.color, "blue");
    e.lying && n.push({
        p: [-.45, .297, 0],
        r: [0, 0, -tt]
    });
    let l = us(OA(!!e.open), o),
        c = [];
    for (let d = 0; d < 2 + t % 2; d++) c.push([s() * At * 2, s.range(.12, .78), s.range(.07, .13), s.range(.006, .014)]);
    to(l, d => {
        let v = Math.hypot(d.x, d.z);
        if (v < .27) return;
        let g = Math.atan2(d.z, d.x);
        for (let x of c) {
            let y = Math.abs(g - x[0]) % (At * 2);
            y > At && (y = At * 2 - y);
            let b = Math.hypot(y * .285, d.y - x[1]);
            if (b < x[2]) {
                let m = 1 - x[3] * (.5 + .5 * Math.cos(At * b / x[2])) / v;
                d.x *= m, d.z *= m
            }
        }
    }), l.computeVertexNormals();
    let u = l.attributes.normal,
        h = l.attributes.position.count / (o + 1);
    for (let d = 0; d < h; d++) {
        let v = d * (o + 1),
            g = v + o,
            x = u.getX(v) + u.getX(g),
            y = u.getY(v) + u.getY(g),
            b = u.getZ(v) + u.getZ(g),
            m = Math.hypot(x, y, b) || 1;
        u.setXYZ(v, x / m, y / m, b / m), u.setXYZ(g, x / m, y / m, b / m)
    }
    let f = t * 2.37,
        p = e.color === "rust";
    return n.add(r, l, null, (d, v, g) => {
        let x = Math.hypot(d, g),
            y = Math.atan2(g, d);
        if (x < .27) {
            let w = v > .5 ? .62 + .3 * gn(d * 9 + f, g * 9) : .6;
            return [w, w, w]
        }
        let b = Math.pow(gn(y * 2.6 + f, 3.1), 2.2),
            m = v > .6 ? (.88 - v) / .28 : v > .31 ? (.6 - v) / .29 : (.31 - v) / .31,
            A = 1 - .55 * b * (1 - .6 * zi(m, 0, 1)),
            M = (x > .289 ? 1 : 0) * (.35 + .65 * gn(y * 7 + f, v * 20)),
            E = [A * (1 - .25 * M), A * (1 - .42 * M), A * (1 - .55 * M)];
        return typeof a != "number" && (E[0] *= a[0], E[1] *= a[1], E[2] *= a[2]), E
    }), e.open || (n.add("steel_galv", ot(.036, .038, .016, 8), {
        p: [.17, .891, .02]
    }, .8), n.add("steel_galv", ot(.017, .018, .014, 8), {
        p: [-.16, .89, -.08]
    }, .8)), !p && t % 3 !== 2 && n.cdecal(i.mats.decal("hazard_flammable"), .2855, .15, {
        p: [0, .455, 0],
        r: [0, .9 + t, 0]
    }), t % 2 === 0 && n.cdecal(i.mats.label("UN 1202", {
        color: p || e.color === "white" || e.color === "yellow" ? "black" : "white",
        font: "stencil",
        distress: .5
    }), .2855, .2, {
        p: [0, .74, 0],
        r: [0, 2.6 + t, 0]
    }), n.finish(e.lying ? {
        size: [.9, .6, .6]
    } : {})
}

function S1(i: any, e: any, {
    broken: t = !1,
    stamp: n = !0,
    bevel: s = !1
} = {}) {
    let o = s ? (u: any, h: any, f: any) => Ge(u, h, f, .004) : (u: any, h: any, f: any) => $e(u, h, f),
        r = () => {
            let u = e.range(.62, 1),
                h = e.range(.9, 1);
            return [u, u * (.93 + .07 * h), u * (.82 + .18 * h)]
        },
        a = (u = .003) => e.range(-u, u);
    for (let [u, h] of [
            [-.45, .1],
            [0, .145],
            [.45, .1]
        ]) i.add("wood_pallet", o(1.2, .022, h), {
        p: [a(), .011, u + a()],
        r: [0, a(.006), 0]
    }, r());
    let l = (u: any, h: any, f = .012) => [
        [-u / 2 + f, -h / 2],
        [u / 2 - f, -h / 2],
        [u / 2, -h / 2 + f],
        [u / 2, h / 2 - f],
        [u / 2 - f, h / 2],
        [-u / 2 + f, h / 2],
        [-u / 2, h / 2 - f],
        [-u / 2, -h / 2 + f]
    ];
    for (let u of [-.5275, 0, .5275])
        for (let h of [-.45, 0, .45]) i.add("wood_pallet", Mo(l(.145, h === 0 ? .145 : .1), .078, {
            caps: !1,
            soft: 0
        }), {
            p: [u + a(), .061, h + a()],
            r: [-tt, a(.03), 0]
        }, r().map(f => f * .8));
    for (let u of [-.5275, 0, .5275]) i.add("wood_pallet", o(.145, .022, 1), {
        p: [u + a(), .111, a()],
        r: [0, a(.006), 0]
    }, r());
    if ([
            [-.4275, .145],
            [-.215, .1],
            [0, .145],
            [.215, .1],
            [.4275, .145]
        ].forEach(([u, h], f) => {
            t && f === 3 || i.add("wood_pallet", o(1.2, .022, h), {
                p: [a(), .133, u + a(.006)],
                r: [a(.004), a(.008), 0]
            }, r())
        }), n) {
        let u = i.G.mats.label("EUR", {
            color: "black",
            font: "sans",
            distress: .6
        });
        i.decal(u, .085, {
            p: [-.5275, .062, .5015]
        }), i.decal(u, .085, {
            p: [.5275, .062, -.5015],
            r: [0, At, 0]
        })
    }
}

function VA(i: any, e: any, t: any) {
    let n = new Kn(i, "pallet", t);
    return S1(n, n.rng, {
        broken: !!e.broken,
        bevel: !0
    }), n.finish()
}

function WA(i: any, e: any) {
    let t = new Kn(i, "pallet_stack", e.seed || 0),
        n = t.rng,
        s = zi(e.count | 0 || 8, 1, 12);
    for (let o = 0; o < s; o++) {
        let r = o === s - 1;
        t.push({
            p: [o ? n.range(-.028, .028) : 0, o * .144, o ? n.range(-.022, .022) : 0],
            r: [0, n.range(-.035, .035) + (n() < .3 ? At : 0) + (r ? n.range(-.06, .06) : 0), 0]
        }), S1(t, n, {
            broken: !r && n() < .2,
            stamp: o % 3 === 0,
            bevel: r
        }), t.pop()
    }
    return t.finish({
        size: [1.2, s * .144, 1]
    })
}

function E1(i: any, e: any, t: any, n: any, {
    detail: s = !0,
    label: o = "FRAGILE",
    code: r = "B4-117",
    skids: a = !0
} = {}) {
    let l = i.rng,
        c = i.G,
        u = .022,
        h = .07,
        f = a ? .07 : 0,
        p = t - f,
        d = f + p / 2,
        v = (z = 1) => {
            let H = l.range(.7, 1) * z;
            return [H, H * l.range(.92, 1), H * l.range(.82, .95)]
        },
        g = s ? (z: any, H: any, O: any) => Ge(z, H, O, .004) : (z: any, H: any, O: any) => $e(z, H, O);
    if (a)
        for (let z of [-(e / 2 - .13), 0, e / 2 - .13]) i.add("wood_pallet", Ge(.09, f, n - .02, .006), {
            p: [z, f / 2, 0]
        }, v(.6));
    i.add("wood_dark", $e(e - 2 * u - .012, p - u - .012, n - 2 * u - .012), {
        p: [0, f + (p - u - .012) / 2 + .002, 0]
    }, .25);
    let x = Math.max(3, Math.round(p / .125)),
        y = p / x;
    for (let z = 0; z < x; z++) {
        let H = f + y * (z + .5);
        for (let [O, q, U] of [
                ["pz", e, n / 2 - u],
                ["nz", e, n / 2 - u],
                ["px", n, e / 2 - u],
                ["nx", n, e / 2 - u]
            ]) {
            let T = U - l.range(0, .004),
                D = O === "pz" ? [0, H, T] : O === "nz" ? [0, H, -T] : O === "px" ? [T, H, 0] : [-T, H, 0];
            i.add("wood_pallet", $3(q - .03, y - .005, l() * 3, l() * 3), {
                p: D,
                r: w1[O]
            }, v())
        }
    }
    let b = Math.max(3, Math.round(n / .13)),
        m = (n - .02) / b;
    for (let z = 0; z < b; z++) i.add("wood_pallet", $3(e - .03, m - .005, l() * 3, l() * 3), {
        p: [0, t - u - l.range(0, .003), -n / 2 + .01 + m * (z + .5)],
        r: [-tt, 0, 0]
    }, v());
    let A = Math.atan2(p - 2 * h, e - 2 * h),
        _ = Math.hypot(e - 2 * h, p - 2 * h);
    for (let z of [1, -1]) {
        let H = z * (n / 2 - u / 2);
        i.add("wood_pallet", g(e, h, u), {
            p: [0, f + h / 2, H]
        }, v(.85)), i.add("wood_pallet", g(e, h, u), {
            p: [0, t - h / 2, H]
        }, v(.85));
        for (let U of [1, -1]) i.add("wood_pallet", g(h, p - 2 * h, u), {
            p: [U * (e / 2 - h / 2), d, H]
        }, v(.85));
        s && i.add("wood_pallet", Ge(_, h * .85, u * .8, .004), {
            p: [0, d, z * (n / 2 - u * .6)],
            r: [0, 0, z * A]
        }, v(.8));
        let O = z * (e / 2 - u / 2),
            q = n - 2 * u;
        for (let U of [1, -1]) i.add("wood_pallet", g(u, p, h), {
            p: [O, d, U * (q / 2 - h / 2)]
        }, v(.85));
        i.add("wood_pallet", g(u, h, q - 2 * h), {
            p: [O, f + h / 2, 0]
        }, v(.85)), i.add("wood_pallet", g(u, h, q - 2 * h), {
            p: [O, t - h / 2, 0]
        }, v(.85)), i.add("wood_pallet", g(e, u, h), {
            p: [0, t - u / 2, z * (n / 2 - h / 2)]
        }, v(.85)), i.add("wood_pallet", g(h, u, n - 2 * h), {
            p: [z * (e / 2 - h / 2), t - u / 2, 0]
        }, v(.85))
    }
    s && i.add("wood_pallet", Ge(h, u, n - 2 * h, .004), {
        p: [0, t - u / 2, 0]
    }, v(.85));
    let M = .085,
        E = () => {
            let z = l.range(.55, .9);
            return [z, z * .9, z * .8]
        };
    for (let z of [1, -1])
        for (let H of [1, -1])
            for (let O of s ? [1, 0] : [1]) {
                let q = O ? t - M / 2 : f + M / 2,
                    U = E();
                i.add("steel_galv", $e(M, M, .003), {
                    p: [z * (e / 2 - M / 2), q, H * (n / 2 + .0015)]
                }, U), i.add("steel_galv", $e(.003, M, M), {
                    p: [z * (e / 2 + .0015), q, H * (n / 2 - M / 2)]
                }, U), O && i.add("steel_galv", $e(M, .003, M), {
                    p: [z * (e / 2 - M / 2), t + .0015, H * (n / 2 - M / 2)]
                }, U)
            }
    let w = n / 2 - u + .003,
        S = Math.min(.11, p * .15);
    o && (i.label(o, {
        color: "black",
        font: "stencil",
        distress: .25
    }, e * .4, S, {
        p: [-e * .2, t - h - S * .95, w]
    }), i.label(o, {
        color: "black",
        font: "stencil",
        distress: .25
    }, e * .4, S, {
        p: [e * .2, t - h - S * .95, -w],
        r: [0, At, 0]
    }), i.decal(c.mats.decal("arrow"), Math.min(.14, p * .2), {
        p: [e * .27, f + h + p * .16, w],
        r: [0, 0, tt]
    })), r && i.label(r, {
        color: "black",
        font: "stencil",
        distress: .3
    }, n * .5, S * .9, {
        p: [e / 2 - u + .003, d + p * .12, 0],
        r: w1.px
    }), s && i.decal(c.mats.decal("logo_b"), Math.min(.2, p * .25), {
        p: [-(e / 2 - u + .003), d - p * .05, 0],
        r: w1.nx
    })
}

function GA(i: any, e: any) {
    let t = new Kn(i, "crate_wood", e.seed || 0);
    return E1(t, 1.1, 1, .9, {
        label: e.label === void 0 ? ["FRAGILE", "THIS SIDE UP", "KEEP DRY", "MACHINE PARTS"][t.seed % 4] : e.label,
        code: e.code || "B4-" + [117, 204, 318][t.seed % 3]
    }), t.finish()
}

function qA(i: any, e: any) {
    let t = new Kn(i, "crate_stack", e.seed || 0),
        n = t.rng;
    E1(t, 1.2, .95, 1, {
        label: "HEAVY",
        code: "SLT 04" + t.seed % 2
    });
    let s = {
        x: n.range(-.1, .02),
        z: n.range(-.05, .05),
        th: (n() < .5 ? -1 : 1) * n.range(.1, .16),
        L: .86,
        W: .72
    };
    t.push({
        p: [s.x, .95, s.z],
        r: [0, s.th, 0]
    }), E1(t, s.L, .6, s.W, {
        detail: !1,
        skids: !1,
        label: "FRAGILE",
        code: "B4-204"
    }), t.pop();
    let o = {
        x: s.x + n.range(-.05, .05),
        z: s.z + n.range(-.04, .04),
        th: n.range(-.12, .12)
    };
    t.push({
        p: [o.x, 1.55, o.z],
        r: [0, o.th, 0]
    }), E1(t, .55, .35, .45, {
        detail: !1,
        skids: !1,
        label: "",
        code: ""
    }), t.pop();
    let r = (a: any, l: any, c: any, u: any, h: any) => {
        let f = (a - l.x - h * u * Math.sin(c)) / Math.cos(c);
        return l.z - f * Math.sin(c) + h * u * Math.cos(c)
    };
    for (let a of [-.2, .17]) {
        let c = [],
            u = (h: any) => [
                [a, .09, h * .506],
                [a, .956, h * .506],
                [a, 1.556, r(a, s, s.th, s.W / 2, h) + h * .006],
                [a, 1.906, r(a, o, o.th, .225, h) + h * .006]
            ];
        c.push(...u(1), ...u(-1).reverse()), t.add("paint_orange", vr(c, [.02, 0, 0]), null, [1, .8, .5]), t.add("steel_worn", Ge(.06, .09, .025, .006), {
            p: [a, .62, .5 + .016]
        }, .8), t.add("steel_dark", vn([a - .035, .66, .53], [a + .035, .66, .53], .008, 6, !0), null, .8)
    }
    return t.finish()
}

function XA(i: any, e: any) {
    let t = new Kn(i, "ibc_tote", e.seed || 0),
        n = t.rng,
        s = () => n.range(.75, 1);
    for (let y of [-.44, 0, .44]) t.add("steel_galv", $e(1.2, .028, .1), {
        p: [0, .014, y]
    }, s());
    for (let y of [-.54, 0, .54])
        for (let b of [-.44, 0, .44]) t.add("steel_galv", Ge(.12, .074, .1, .008), {
            p: [y, .065, b]
        }, s() * .85);
    for (let y of [-.48, .48]) t.add("steel_galv", Ge(1.2, .03, .04, .006), {
        p: [0, .115, y]
    }, s());
    for (let y of [-.58, .58]) t.add("steel_galv", Ge(.04, .03, .92, .006), {
        p: [y, .115, 0]
    }, s());
    t.add("steel_galv", $e(1.12, .012, .92), {
        p: [0, .124, 0]
    }, .6);
    let o = 1.1,
        r = .95,
        a = .9,
        l = .13 + r / 2,
        c = eo(o, r, a, .07, 8, 6, 8);
    to(c, y => {
        let b = y.x / (o / 2),
            m = y.y / (r / 2),
            A = y.z / (a / 2),
            _ = Math.cos(tt * m) * Math.cos(tt * A),
            M = Math.cos(tt * b) * Math.cos(tt * A),
            E = Math.cos(tt * b) * Math.cos(tt * m);
        Math.abs(b) > .9 && (y.x += Math.sign(b) * (.016 * _ + .004 * Math.abs(Math.sin(y.y * At / .22)) * _)), Math.abs(A) > .9 && (y.z += Math.sign(A) * (.016 * E + .004 * Math.abs(Math.sin(y.y * At / .22)) * E)), m > .9 && (y.y += .012 * M - .01 * Math.max(0, 1 - Math.hypot(y.x, y.z) / .3))
    }), gr(c);
    let u = .13 + r * n.range(.45, .8),
        h = t.seed * 1.3,
        f = t.mat("plastic_grey", {
            color: 14278096
        });
    t.add(f, c, {
        p: [0, l, 0]
    }, (y, b, m) => {
        let A = j3(u - .03, u + .03, b + .02 * gn(y * 3 + h, m * 3)),
            _ = .9 + .1 * gn(y * 6, b * 6 + h, m * 6);
        return [_ * (.52 + .48 * A), _ * (.6 + .4 * A), _ * (.66 + .34 * A)]
    }), t.add(f, ot(.12, .125, .03, 14), {
        p: [0, .13 + r + .005, 0]
    }, .9), t.add("plastic_red", us([
        [.105, 0],
        [.105, .042],
        [.105, .042],
        [.09, .05],
        [0, .05]
    ], 14), {
        p: [0, .13 + r + .015, 0]
    }, .9);
    for (let y = 0; y < 8; y++) {
        let b = y * At / 4;
        t.add("plastic_red", $e(.012, .04, .02), {
            p: [Math.cos(b) * .108, .13 + r + .036, Math.sin(b) * .108],
            r: [0, -b, 0]
        }, .8)
    }
    let p = .575,
        d = .475,
        v = .13,
        g = 1.1,
        x = .011;
    for (let y of [.2, .42, .64, .86, g]) {
        let b = y === g ? .014 : x;
        for (let m of [1, -1]) t.add("steel_galv", vn([-p, y, m * d], [p, y, m * d], b, 5), null, s()), t.add("steel_galv", vn([m * p, y, -d], [m * p, y, d], b, 5), null, s())
    }
    for (let y of [1, -1]) {
        for (let b = -.46; b <= .461; b += .184) t.add("steel_galv", vn([b, v, y * (d - .012)], [b, g, y * (d - .012)], x, 5), null, s());
        for (let b = -.36; b <= .361; b += .18) t.add("steel_galv", vn([y * (p - .012), v, b], [y * (p - .012), g, b], x, 5), null, s());
        t.add("steel_galv", vn([y * .28, g + .01, -d], [y * .28, g + .01, d], .013, 5), null, s())
    }
    return t.add("aluminium", Ge(.42, .3, .004, .0015), {
        p: [-.1, .72, d + .014]
    }, .85), t.label("IBC 1000 L", {
        color: "black",
        font: "sans",
        distress: .2
    }, .36, .06, {
        p: [-.1, .8, d + .0175]
    }), t.decal(i.mats.decal(["hazard_flammable", "hazard_general"][t.seed % 2]), .15, {
        p: [-.19, .67, d + .0175]
    }), t.decal(i.mats.decal("numbers_0_9"), .2, {
        p: [0, .66, d + .0175]
    }), t.decal(i.mats.decal("leak_stain"), .3, {
        p: [p + .004, .3, .02],
        r: w1.px
    }), t.add("polymer_black", vn([.52, .2, 0], [.575, .2, 0], .05, 10, !0), null, 1), t.add("plastic_red", vn([.575, .2, 0], [.598, .2, 0], .045, 10, !0), null, .9), t.add("plastic_red", Ge(.02, .022, .13, .005), {
        p: [.55, .262, .02],
        r: [0, .4, 0]
    }, .9), t.add("polymer_black", ot(.012, .012, .03, 6), {
        p: [.55, .245, 0]
    }), t.finish()
}

function Z3(i: any, e: any, t: any, n = 0) {
    let s = [],
        o = 2 * i / e;
    for (let r = 0; r < e; r++) {
        let a = -i + r * o + .003,
            l = -i + (r + 1) * o - .003,
            c = [a, (a + l) / 2, l],
            u = [],
            h = [],
            f = [],
            p = [],
            d = (y: any) => Math.sqrt(Math.max(0, i * i - y * y)),
            v = t() * 2,
            g = t() * 2;
        for (let y of c) u.push(y, -d(y), 0, y, d(y), 0), h.push(0, 0, 1, 0, 0, 1), f.push(-d(y) + v, y + g, d(y) + v, y + g);
        p.push(0, 2, 3, 0, 3, 1, 2, 4, 5, 2, 5, 3);
        let x = new THREE.BufferGeometry;
        x.setAttribute("position", new THREE.BufferAttribute(new Float32Array(u), 3)), x.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(h), 3)), x.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(f), 2)), x.setIndex(p), s.push(x)
    }
    return s
}

function YA(i: any, e: any) {
    let t = new Kn(i, "cable_reel", e.seed || 0),
        n = t.rng,
        s = .65,
        o = s,
        r = .4,
        a = .045,
        l = (y = 1) => {
            let b = n.range(.7, 1) * y;
            return [b, b * n.range(.93, 1), b * n.range(.85, .97)]
        },
        c = n.range(-.5, .5);
    t.push({
        p: [0, o, 0],
        r: [0, 0, c]
    });
    for (let y of [1, -1]) {
        for (let b of Z3(s - .004, 9, n)) t.add("wood_dark", b, {
            p: [0, 0, y * (r + n.range(0, .003))],
            r: [0, y > 0 ? 0 : At, 0]
        }, l());
        for (let b of Z3(s - .004, 9, n)) t.add("wood_dark", b, {
            p: [0, 0, y * (r - a)],
            r: [0, y > 0 ? At : 0, tt]
        }, l(.8));
        t.add("wood_dark", ot(s, s, a, 24, !0), {
            p: [0, 0, y * (r - a / 2)],
            r: [tt, 0, 0]
        }, l(.75)), t.add("steel_dark", ot(.105, .105, .008, 12), {
            p: [0, 0, y * (r + .006)],
            r: [tt, 0, 0]
        }, .9), t.add("polymer_black", ot(.04, .04, .004, 10), {
            p: [0, 0, y * (r + .0105)],
            r: [tt, 0, 0]
        }, .3);
        for (let b = 0; b < 6; b++) {
            let m = b * At / 3 + .3;
            t.add("steel_galv", ot(.017, .017, .014, 6), {
                p: [Math.cos(m) * .3, Math.sin(m) * .3, y * (r + .006)],
                r: [tt, 0, 0]
            }, n.range(.5, .9))
        }
        t.label(y > 0 ? "NYY-J 4x95 mm2  500 m" : "SALTLINE TERMINAL", {
            color: "white",
            font: "stencil",
            distress: .45
        }, .7, .085, {
            p: [0, .4, y * (r + .006)],
            r: [0, y > 0 ? 0 : At, 0]
        }), y > 0 && t.decal(i.mats.decal("arrow"), .2, {
            p: [.36, -.2, r + .006],
            r: [0, 0, -1.2]
        })
    }
    let u = 16,
        h = r - a,
        f = 2 * h / u,
        p = .47,
        d = [];
    for (let y = 0; y <= u; y++) d.push([p - .017, -h + y * f]), y < u && d.push([p, -h + (y + .5) * f]);
    let v = t.seed * .7;
    t.add("rubber", us(d, 20), {
        r: [tt, 0, 0]
    }, (y, b, m) => .7 + .5 * gn(Math.atan2(b, y) * 2 + v, m * 30)), t.pop();
    let g = .2,
        x = [];
    for (let y = 1.9; y >= -.25; y -= .36) x.push([Math.cos(y) * (p + .012), o + Math.sin(y) * (p + .012), g + (1.9 - y) * .02]);
    x.push([.53, .3, g + .05], [.56, .08, g + .06], [.5, .024, g + .02], [.3, .022, g - .1], [.05, .022, g - .02], [-.2, .022, g + .06], [-.38, .022, g - .05]), t.add("rubber", Fn(x, .02, 6, !1, .5), null, .9), t.add("brass", vn([-.38, .022, g - .05], [-.41, .022, g - .07], .014, 6, !0), null, .9);
    for (let y of [r - a / 2, -(r - a / 2)]) t.add("wood_pallet", Mo([
        [.14, 0],
        [.37, 0],
        [.37, .1]
    ], .1, {
        soft: 0
    }), {
        p: [0, 0, y]
    }, l(.8)), t.add("wood_pallet", Mo([
        [-.37, 0],
        [-.14, 0],
        [-.37, .1]
    ], .1, {
        soft: 0
    }), {
        p: [0, 0, y]
    }, l(.8));
    return t.finish()
}

export function tv(i: any, e: any, t: any, n = 20) {
    let s = i - t,
        o = Math.min(.011, s * .08),
        r = [
            [t, e * .18],
            [t + s * .45, e * .035],
            [i - s * .2, e * .02],
            [i - s * .06, e * .07],
            [i, e * .17],
            [i, e * .17],
            [i, e * .355],
            [i - o, e * .385],
            [i, e * .415],
            [i, e * .585],
            [i - o, e * .615],
            [i, e * .645],
            [i, e * .83],
            [i, e * .83],
            [i - s * .06, e * .93],
            [i - s * .2, e * .98],
            [t + s * .45, e * .965],
            [t, e * .82],
            [t, e * .82],
            [t, e * .18]
        ],
        a = us(r, n),
        l = a.attributes.uv,
        c = r.length,
        u = [0];
    for (let v = 1; v < c; v++) u.push(u[v - 1] + Math.hypot(r[v][0] - r[v - 1][0], r[v][1] - r[v - 1][1]));
    let h = (u[8] + u[9]) / 2,
        f = h - u[4],
        p = u[4] - u[0],
        d = Math.max(1, Math.round(2 * At * i / .5)) * .5;
    for (let v = 0; v < c; v++) {
        let g = v >= c - 2 ? -(f + p) : u[v] - h,
            x = Math.abs(g),
            y = Math.sign(g) * (x <= f + 1e-6 ? x / f * .126 : .126 + Math.min(1, (x - f) / p) * .022);
        for (let b = 0; b <= n; b++) l.setXY(v * (n + 1) + b, b / n * d, y)
    }
    return a
}

function $A(i: any, e: any) {
    let t = new Kn(i, "tire_stack", e.seed || 0),
        n = t.rng,
        s = zi(e.count | 0 || 4, 1, 5);
    for (let o = 0; o < s; o++) {
        let r = tv(.39, .25, .215, s > 4 ? 16 : 20),
            a = {
                p: [o ? n.range(-.022, .022) : 0, o * .25 - (o ? .004 : 0), o ? n.range(-.022, .022) : 0],
                r: [0, n() * 6, 0]
            },
            l = n.range(.75, 1),
            c = o * 3.1;
        t.add("tire", r, a, (u, h, f) => {
            let p = Math.hypot(u - a.p[0], f - a.p[2]);
            return l * (p < .23 ? .5 : .8 + .2 * gn(Math.atan2(f, u) * 3 + c, p * 30))
        })
    }
    return t.finish({
        size: [.8, s * .25, .8]
    })
}

function ZA(i: any, e: any, t: any) {
    let n = new Kn(i, "jerry_can", t),
        [s, o] = Ja(e.color, "olive"),
        r = eo(.336, .36, .156, .022, 3, 3, 3, "bottom"),
        a = (x: any, y: any) => y > .3 && x > .04 ? y - (x - .04) * .5 : y;
    to(r, x => {
        x.y = a(x.x, x.y), Math.abs(x.z) > .07 && Math.abs(x.x) < .14 && x.y > .04 && x.y < .3 && (x.z *= 1.02)
    }), r.computeVertexNormals(), n.add(s, r, null, o), n.add(s, Mo([
        [-.172, 0],
        [.172, 0],
        [.172, .297],
        [.045, .364],
        [-.172, .364]
    ], .007, {
        soft: 0
    }), null, typeof o == "number" ? .8 : o.map(x => x * .8));
    let l = .24,
        c = .2,
        u = -.025,
        h = .165,
        f = Math.hypot(l, c) - .02,
        p = Math.atan2(c, l);
    for (let x of [1, -1]) {
        let y = x * .079;
        for (let b of [1, -1]) n.add(s, Ge(l, .016, .007, .003), {
            p: [u, h + b * c / 2, y]
        }, o);
        for (let b of [1, -1]) n.add(s, Ge(.016, c, .007, .003), {
            p: [u + b * l / 2, h, y]
        }, o);
        for (let b of [1, -1]) n.add(s, Ge(f, .018, .008, .003), {
            p: [u, h, y],
            r: [0, 0, b * p]
        }, o)
    }
    for (let x of [-.042, 0, .042]) n.add(s, Fn([
        [-.135, .35, x],
        [-.125, .42, x],
        [-.09, .44, x],
        [-.02, .44, x],
        [.01, .42, x],
        [.02, .35, x]
    ], .0105, 5, !1, .5), null, o);
    let d = [.1, .33, 0],
        v = [.42, .9, 0],
        g = (x: any) => [d[0] + v[0] * x, d[1] + v[1] * x, 0];
    return n.add(s, vn(g(-.02), g(.07), .03, 8, !0), null, o), n.add("steel_dark", vn(g(.07), g(.1), .036, 8, !0), null, .9), n.add("steel_galv", Ge(.07, .008, .02, .002), {
        p: g(.108),
        r: [0, 0, -.44]
    }, .8), n.decal(i.mats.decal("hazard_flammable"), .055, {
        p: [.125, .25, .0795]
    }), n.decal(i.mats.decal("hazard_flammable"), .055, {
        p: [-.125, .25, -.0795],
        r: [0, At, 0]
    }), n.finish()
}

function jA(i: any, e: any, t: any) {
    let n = new Kn(i, "traffic_cone", t),
        s = n.rng,
        o = t * 4.1;
    e.lying && (n.push({
        p: [-.34, .18, 0],
        r: [0, s() * 6, 0]
    }), n.push({
        r: [0, 0, -tt + .16]
    }));
    let r = (h: any) => .128 + (.031 - .128) * (h - .05) / (.685 - .05);
    n.add("rubber", Ge(.36, .03, .36, .008, "bottom"), null, .9);
    let a = (h: any, f: any, p: any) => {
            let d = gn(Math.atan2(p, h) * 3 + o, f * 14);
            return d > .68 ? .45 : .85 + .15 * d
        },
        l = (h: any, f: any, p: any[] = [], d: any[] = []) => us([...p, [r(h), h],
            [r(f), f], ...d
        ], 16),
        c = n.mat("plastic_red", {
            color: 12734234
        }),
        u = n.mat("plastic_grey", {
            color: 13224386
        });
    return n.add(c, l(.05, .36, [
        [.165, .03],
        [.15, .04],
        [.136, .05]
    ]), null, a), n.add(u, l(.36, .5), null, (h, f, p) => .85 * a(h, f, p)), n.add(c, l(.5, .56), null, a), n.add(u, l(.56, .61), null, (h, f, p) => .85 * a(h, f, p)), n.add(c, l(.61, .685, [], [
        [.028, .696],
        [.018, .7],
        [.018, .7],
        [0, .7]
    ]), null, a), e.lying && (n.pop(), n.pop()), n.finish(e.lying ? {
        size: [.72, .36, .36]
    } : {})
}

function JA(i: any, e: any) {
    let t = new Kn(i, "gas_cylinders", e.seed || 0),
        n = t.rng,
        s = 12,
        o = () => n.range(.6, .9);
    t.add("diamond_plate", Ge(.9, .016, .5, .004, "bottom"), null, .8);
    for (let u of [-.43, .43]) t.add("steel_dark", Ge(.04, 1.14, .04, .005), {
        p: [u, .585, -.225]
    }, o()), t.add("steel_dark", Ge(.036, .036, .43, .005), {
        p: [u, 1.06, -.01]
    }, o()), t.add("steel_dark", Ge(.036, .036, .43, .005), {
        p: [u, .3, -.01]
    }, o()), t.add("steel_dark", Ge(.036, .32, .036, .005), {
        p: [u, .16, .19]
    }, o()), t.add("steel_galv", ja(.016, .004, 4, 8), {
        p: [u - Math.sign(u) * 0, 1.06, .215],
        r: [0, tt, 0]
    }, .8);
    for (let u of [.45, 1.06]) t.add("steel_dark", Ge(.9, .04, .036, .005), {
        p: [0, u, -.225]
    }, o());
    t.add("paint_yellow", Ge(.3, .2, .004, .001), {
        p: [0, .76, -.245]
    }, .9), t.decal(i.mats.decal("hazard_flammable"), .15, {
        p: [0, .76, -.2475],
        r: [0, At, 0]
    });
    let r: Array<[string, any]> = [
            ["paint_red", 1],
            ["paint_white", 1],
            ["paint_blue", 1],
            ["paint_yellow", 1],
            ["paint_grey", .5]
        ],
        a: Array<[string, any]> = [
            ["paint_grey", .75],
            ["paint_grey", .55],
            ["paint_red", [.55, .4, .4]],
            ["paint_blue", .8]
        ];
    for (let u = 0; u < 3; u++) {
        let h = (u - 1) * .272,
            f = 1 - n.range(0, .05),
            p = .115,
            d = r[(t.seed + u * 2) % r.length],
            v = a[(t.seed + u) % a.length],
            g = u * 5.3 + t.seed,
            x = n() * 6;
        t.push({
            p: [h, .016, .015 + n.range(-.01, .01)],
            r: [0, x, 0],
            s: [1, f, 1]
        }), t.add(v[0], us([
            [0, .012],
            [.095, .012],
            [.095, .012],
            [.1, 0],
            [.111, 0],
            [p, .008],
            [p, .4],
            [p, .8],
            [p, 1.22]
        ], s), null, (y, b, m) => {
            let A = gn(Math.atan2(m, y) * 3 + g, b * 5),
                _ = A > .7 ? .55 : 1,
                M = typeof v[1] == "number" ? [v[1], v[1], v[1]] : v[1];
            return [M[0] * _, M[1] * _ * (A > .7 ? .85 : 1), M[2] * _ * (A > .7 ? .7 : 1)]
        }), t.add(d[0], us([
            [p, 1.22],
            [.111, 1.285],
            [.098, 1.34],
            [.075, 1.385],
            [.052, 1.41],
            [.04, 1.42]
        ], s), null, d[1]), t.add("steel_dark", us([
            [.04, 1.42],
            [.057, 1.42],
            [.057, 1.42],
            [.057, 1.448],
            [.057, 1.448],
            [.05, 1.452],
            [.053, 1.53],
            [.046, 1.565],
            [.026, 1.585],
            [0, 1.588]
        ], s), null, .8);
        for (let y of [0, At]) t.add("polymer_black", ot(.016, .016, .004, 6), {
            p: [Math.cos(y) * .052, 1.5, Math.sin(y) * .052],
            r: [0, -y, tt]
        }, .2);
        u !== 1 && t.cdecal(i.mats.decal(u ? "hazard_general" : "hazard_flammable"), p + .0015, .1, {
            p: [0, 1.08, 0],
            r: [0, n.range(-.5, .5) - x, 0]
        }), t.cdecal(i.mats.label(["ACETYLENE", "OXYGEN", "ARGON", "PROPANE"][(t.seed + u) % 4], {
            color: "white",
            font: "stencil",
            distress: .4
        }), p + .0015, .2, {
            p: [0, .86, 0],
            r: [0, n.range(-.4, .4) - x, 0]
        }), t.pop()
    }
    let l = 19,
        c = (u: any) => {
            let h = .215;
            for (let f = -1; f <= 1; f++) {
                let p = u - f * .272;
                Math.abs(p) < .115 && (h = Math.max(h, .015 + Math.sqrt(.123 * .123 - p * p) + 0))
            }
            return Math.max(h, .1)
        };
    for (let u = 0; u < l; u++) {
        let h = u / (l - 1),
            f = -.425 + .85 * h,
            p = Math.max(c(f), c(f - .03), c(f + .03)) + .004,
            d = 1.05 - .035 * Math.sin(At * (h * 3 % 1)) - .01;
        t.add("steel_galv", ja(.017, .0045, 3, 6), {
            p: [f, d, p],
            r: [u % 2 ? tt : .15, 0, 0],
            s: [1.35, 1, 1]
        }, n.range(.6, .95))
    }
    return t.finish()
}

function KA(i: any, e: any) {
    let t = new Kn(i, "pipe_stack", e.seed || 0),
        n = t.rng,
        s = .1365,
        o = .012,
        r = .08,
        a = 14,
        l = (h = 1) => {
            let f = n.range(.6, .95) * h;
            return [f, f * .95, f * .86]
        };
    for (let h of [-2.2, 0, 2.2]) {
        t.add("wood_dark", Ge(.11, r, 1.2, .008), {
            p: [h + n.range(-.1, .1), r / 2, 0],
            r: [0, n.range(-.03, .03), 0]
        }, l());
        for (let f of [1, -1]) t.add("wood_pallet", Mo(f > 0 ? [
            [0, 0],
            [.158, 0],
            [.158, .1]
        ] : [
            [-.158, 0],
            [0, 0],
            [-.158, .1]
        ], .1, {
            soft: 0
        }), {
            p: [h, r, f * .44],
            r: [0, -tt, 0]
        }, l(.9))
    }
    let c = [4, 3, 2],
        u = 2 * s * Math.sin(At / 3);
    c.forEach((h, f) => {
        for (let p = 0; p < h; p++) {
            let d = (p - (h - 1) / 2) * 2 * s,
                v = r + s + f * u,
                g = n.range(5.78, 5.92),
                x = n.range(-3, 3 - g) * .999 + 0,
                y = Math.max(-3, Math.min(3 - g, x)) + g / 2,
                b = n() < .7 ? "steel_rust" : "steel_dark",
                m = n() * 50,
                A = n.range(.75, 1),
                _ = new THREE.CylinderGeometry(s, s, g, a, 4, !0);
            {
                let w = _.attributes.uv,
                    S = _.attributes.position;
                for (let z = 0; z < w.count; z++) w.setXY(z, w.getX(z) * 2 * At * s, S.getY(z))
            }
            let M = {
                p: [y, v, d],
                r: [n() * 6, 0, tt]
            };
            t.add(b, _, M, (w, S, z) => A * (.75 + .35 * gn(w * 1.3 + m, z * 9, S * 9)));
            let E = M1(ot(s - o, s - o, g - .002, a, !0));
            t.add("steel_rust", E, M, w => .16 + .5 * j3(g / 2 + Math.abs(y) - .9, g / 2 + Math.abs(y) + .2, Math.abs(w - y) + Math.abs(y)));
            for (let w of [1, -1]) t.add(b, us(w > 0 ? [
                [s, 0],
                [s - o, 0]
            ] : [
                [s - o, 0],
                [s, 0]
            ], a), {
                p: [y + w * g / 2, v, d],
                r: [0, 0, -tt]
            }, A * 1.1)
        }
    });
    for (let h of [-1.35, 1.5]) {
        let p = 2 * s,
            d = r + s + 2 * u + s + .004,
            v = [],
            g = [
                [-(1.5 * p + s + .004), r + s],
                [-(.5 * p + s * .5 + .004), r + s + 2 * u + s * .87],
                [-.5 * p, d],
                [.5 * p, d],
                [.5 * p + s * .5 + .004, r + s + 2 * u + s * .87],
                [1.5 * p + s + .004, r + s],
                [1.5 * p, r - .004],
                [-1.5 * p, r - .004],
                [-(1.5 * p + s + .004), r + s]
            ];
        for (let x of g) v.push([h, x[1], x[0]]);
        t.add("steel_dark", vr(v, [.016, 0, 0]), null, .7), t.add("steel_galv", Ge(.04, .012, .05, .003), {
            p: [h, d + .005, .03]
        }, .8)
    }
    return t.cdecal(i.mats.label("API 5L X52  273.1 x 12.5  HEAT 40719", {
        color: "white",
        font: "stencil",
        distress: .5
    }), s + .002, .2, {
        p: [.9, r + s + 2 * u, s],
        r: [-tt + .9, 0, tt]
    }, 1.6), t.finish()
}

function J3(i: any) {
    i("barrel", (e: any, t: Record<string, any> = {}) => {
        let n = Math.abs(t.seed | 0) % 4;
        return wf(`barrel|${t.color}|${!!t.lying}|${!!t.open}|${n}`, () => HA(e, t, n))
    }), i("pallet", (e: any, t: Record<string, any> = {}) => {
        let n = Math.abs(t.seed | 0) % 4;
        return wf(`pallet|${!!t.broken}|${n}`, () => VA(e, t, n))
    }), i("pallet_stack", (e: any, t: Record<string, any> = {}) => WA(e, t)), i("crate_wood", (e: any, t: Record<string, any> = {}) => GA(e, t)), i("crate_stack", (e: any, t: Record<string, any> = {}) => qA(e, t)), i("ibc_tote", (e: any, t: Record<string, any> = {}) => XA(e, t)), i("cable_reel", (e: any, t: Record<string, any> = {}) => YA(e, t)), i("tire_stack", (e: any, t: Record<string, any> = {}) => $A(e, t)), i("jerry_can", (e: any, t: Record<string, any> = {}) => {
        let n = Math.abs(t.seed | 0) % 2;
        return wf(`jerry|${t.color}|${n}`, () => ZA(e, t, n))
    }), i("traffic_cone", (e: any, t: Record<string, any> = {}) => {
        let n = Math.abs(t.seed | 0) % 3;
        return wf(`cone|${!!t.lying}|${n}`, () => jA(e, t, n))
    }), i("gas_cylinders", (e: any, t: Record<string, any> = {}) => JA(e, t)), i("pipe_stack", (e: any, t: Record<string, any> = {}) => KA(e, t))
}

var Q3 = (i: any, e: any, t: any) => {
    let n = zi((t - i) / (e - i), 0, 1);
    return n * n * (3 - 2 * n)
};

function nv(i: any, e: any, t = 0, n = 0) {
    let s = new THREE.PlaneGeometry(i, e),
        o = s.attributes.uv,
        r = s.attributes.position;
    for (let a = 0; a < o.count; a++) o.setXY(a, r.getX(a) + t, r.getY(a) + n);
    return s
}

function QA(i: any, e: any) {
    let t = new Kn(i, "tarp_cargo", e.seed || 0),
        n = t.rng,
        s = t.seed * 1.7,
        o = .144,
        r = [
            [-1.06, -.12, -.58, .58, n.range(.98, 1.12)],
            [-.06, 1.06, -.58, .12, n.range(1.32, 1.42)],
            [.02, .62, .16, .58, n.range(.72, .86)],
            [.66, 1.06, .18, .56, n.range(.5, .62)]
        ];
    for (let N of [-.6, .6]) t.push({
        p: [N, 0, 0],
        r: [0, 0, 0]
    }), S1(t, n, {
        stamp: !1
    }), t.pop();
    for (let N of r) {
        let Q = N[1] - N[0],
            K = N[3] - N[2],
            ie = N[4] - o,
            F = (N[0] + N[1]) / 2,
            X = (N[2] + N[3]) / 2,
            ne = n.range(.7, .95);
        t.add("wood_pallet", Ge(Q, ie, K, .006), {
            p: [F, o + ie / 2, X]
        }, [ne, ne * .95, ne * .88]), t.add("wood_pallet", $e(Q + .012, .07, K + .012), {
            p: [F, o + .04, X]
        }, ne * .75)
    }
    let a = 1.9,
        l = 22,
        c = 14,
        u = -1.125,
        h = 1.125,
        f = -.645,
        p = .645,
        d = 5,
        v = (N: any, Q: any) => {
            let K = .3;
            for (let ie of r) {
                let F = Math.max(ie[0] - N, 0, N - ie[1]),
                    X = Math.max(ie[2] - Q, 0, Q - ie[3]),
                    ne = Math.hypot(F, X);
                K = Math.max(K, ie[4] - .95 * ne - .9 * ne * ne)
            }
            return K + .016 + .022 * gn(N * 5 + s, Q * 5) + .008 * Math.sin(N * 23 + Q * 7 + s) + .006 * Math.sin(Q * 31 - N * 5)
        },
        g = [],
        x = [],
        y = [],
        b = (N: any, Q: any) => Q * (l + 1) + N;
    for (let N = 0; N <= c; N++)
        for (let Q = 0; Q <= l; Q++) {
            let K = u + (h - u) * Q / l,
                ie = f + (p - f) * N / c;
            g.push(K, v(K, ie), ie), x.push(K * a, ie * a)
        }
    for (let N = 0; N < c; N++)
        for (let Q = 0; Q < l; Q++) {
            let K = b(Q, N),
                ie = b(Q + 1, N),
                F = b(Q + 1, N + 1),
                X = b(Q, N + 1);
            y.push(K, X, ie, ie, X, F)
        }
    let m = [];
    for (let N = 0; N < l; N++) m.push([N, 0, 0, -1]);
    for (let N = 0; N < c; N++) m.push([l, N, 1, 0]);
    for (let N = l; N > 0; N--) m.push([N, c, 0, 1]);
    for (let N = c; N > 0; N--) m.push([0, N, -1, 0]);
    let A = m.length,
        _ = (l + 1) * (c + 1),
        M = new Map,
        E = n() * A;
    m.forEach((N, Q) => {
        M.set(N[0] + "," + N[1], Q);
        let K = (N[0] === 0 || N[0] === l) && (N[1] === 0 || N[1] === c),
            ie = N[2],
            F = N[3];
        K && (ie = N[0] === 0 ? -.707 : .707, F = N[1] === 0 ? -.707 : .707);
        let X = b(N[0], N[1]),
            ne = g[X * 3],
            re = g[X * 3 + 1],
            $ = g[X * 3 + 2],
            ue = Math.abs(Q - E);
        ue = Math.min(ue, A - ue);
        let me = .17 + .07 * Math.sin(Q * .55 + s) + .07 * gn(Q * .31 + s, 2.2) + .3 * Math.exp(-ue * ue / 14),
            ee = n() * 6;
        for (let B = 1; B <= d; B++) {
            let P = B / d,
                V = re + (me - re) * (.25 * P + .75 * P * P) - (B === 1 ? .02 : 0),
                Y = (N[0] === 5 || N[0] === 16) && N[2] === 0 ? .035 * Math.sin(Math.PI * P) : 0,
                L = P * (.04 * Math.sin(Q * 1.7 + ee * .2) + .028 * Math.sin(Q * .83 + 1.3 + s)) + .02 * P * gn(Q * .8, B * .9 + s) - Y,
                Z = (B === 1 ? .028 : .04 + .03 * P) + L + (K ? .012 * P : 0),
                J = zi(ne + ie * Z, -1.2, 1.2),
                oe = zi($ + F * Z, -.7, .7),
                fe = re - V;
            g.push(J, V, oe), x.push((ne + ie * (Z + fe)) * a, ($ + F * (Z + fe)) * a)
        }
    });
    let w = (N: any, Q: any) => Q === 0 ? b(m[N][0], m[N][1]) : _ + N * d + (Q - 1);
    for (let N = 0; N < A; N++)
        for (let Q = 0; Q < d; Q++) {
            let K = (N + 1) % A,
                ie = w(N, Q),
                F = w(K, Q),
                X = w(K, Q + 1),
                ne = w(N, Q + 1);
            y.push(ie, F, ne, F, X, ne)
        }
    let S = new THREE.BufferGeometry;
    S.setAttribute("position", new THREE.BufferAttribute(new Float32Array(g), 3)), S.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(x), 2)), S.setIndex(y), S.computeVertexNormals();
    let z = S.attributes.normal,
        H = S.attributes.position,
        O = (N: any, Q: any) => [H.getX(N) + z.getX(N) * Q, H.getY(N) + z.getY(N) * Q, H.getZ(N) + z.getZ(N) * Q],
        q = [];
    for (let N of [5, 16]) {
        let Q = [],
            K = M.get(N + ",0"),
            ie = M.get(N + "," + c);
        Q.push([H.getX(w(K, d)), .11, -.52]);
        for (let F = d; F >= 1; F--) Q.push(O(w(K, F), .007));
        for (let F = 0; F <= c; F++) Q.push(O(b(N, F), .007));
        for (let F = 1; F <= d; F++) Q.push(O(w(ie, F), .007));
        Q.push([H.getX(w(ie, d)), .11, .52]), q.push(Q)
    }
    let U = 6,
        T = [],
        D = M.get("0," + U),
        C = M.get(l + "," + U);
    T.push([-1.1, .1, H.getZ(w(D, d))]);
    for (let N = d; N >= 1; N -= 2) T.push(O(w(D, N), .012));
    for (let N = 0; N <= l; N += 2) T.push(O(b(N, U), .012));
    for (let N = 1; N <= d; N += 2) T.push(O(w(C, N), .012));
    T.push([1.1, .1, H.getZ(w(C, d))]), t.add(t.mat("tarp", {
        doubleSide: !0
    }), S, null, (N, Q, K) => {
        let ie = gn(N * 2.3 + s, Q * 2.3, K * 2.3),
            F = gn(N * 11, Q * 11, K * 11 + s);
        return (.72 + .28 * ie) * (.9 + .1 * F) * (.8 + .2 * Q3(.15, .6, Q))
    });
    for (let N of q) {
        t.add("paint_orange", vr(N, [.024, 0, 0]), null, [1, .82, .5]);
        let Q = N[N.length - 4];
        t.add("steel_worn", Ge(.065, .1, .03, .006), {
            p: [Q[0], Q[1], Q[2] + .014],
            r: [.25, 0, 0]
        }, .8), t.add("steel_dark", Ge(.02, .09, .012, .003), {
            p: [Q[0] + .03, Q[1] + .06, Q[2] + .04],
            r: [.9, 0, 0]
        }, .8)
    }
    t.add("rope", Fn(T, .009, 4, !1, .5), null, .85);
    let G = [2.4, 1.5, 1.4],
        j = Math.max(...r.map(N => N[4])) + .04;
    return t.finish({
        size: G,
        colliders: [{
            min: [-1.2, 0, -.7],
            max: [1.2, j, .7],
            surface: "dirt"
        }]
    })
}

function eR(i: any, e: any, t: any, n: any) {
    let s = ev(eo(i, e, t, Math.min(e * .46, .075), 3, 3, 3), 3),
        o = n() * 9,
        r = n.range(-.05, .05),
        a = n.range(.4, 1);
    return to(s, l => {
        let c = l.x / (i / 2),
            u = l.z / (t / 2),
            h = l.y / (e / 2),
            f = 1 - .22 * Math.pow(Math.abs(c), 2.5);
        l.z *= f * (h < 0 ? 1.05 : 1), l.y = (l.y + e / 2) * (1 - .3 * Math.pow(Math.abs(c), 3)) - e / 2, h > 0 && (l.y += .016 * Math.cos(tt * c) * Math.cos(tt * u)), l.y -= a * .018 * Math.abs(c) * Math.abs(c) * (h > -.9 ? 1 : 0) + r * l.x * .3;
        let p = gn(l.x * 9 + o, l.y * 9, l.z * 9 + o) - .5;
        l.x += p * .014, l.z += p * .016, h > -.9 && (l.y += p * .014)
    }), gr(s)
}

function tR(i: any, e: any) {
    let t = new Kn(i, "sandbags", e.seed || 0),
        n = t.rng,
        s = .18,
        o = zi(e.courses | 0 || 5, 1, 7),
        r = t.mat(K3[0] as any, K3[1] as any),
        a = (l: any, c: any, u: any, h: any) => {
            let f = s * n.range(1.02, 1.12),
                p = n() < .3 ? n.range(.55, .75) : n.range(.82, 1),
                d = n() * 30,
                v = {
                    p: [u[0] + n.range(-.012, .012), u[1] + f / 2 - .004, u[2] + n.range(-.012, .012)],
                    r: [n.range(-.03, .03), h + n.range(-.06, .06), 0]
                };
            t.add(r, eR(l, f, c, n), v, (g, x, y) => {
                let b = gn(g * 7 + d, x * 7, y * 7);
                return [p * (.85 + .15 * b), p * (.84 + .15 * b), p * (.8 + .16 * b)]
            });
            for (let g of [1, -1]) t.add(r, vr([
                [g * (l / 2 - .004), n.range(-.008, .008), -c * .27],
                [g * (l / 2 - .002), n.range(-.008, .008), c * .27]
            ], [g * .009, .001, 0]), v, p * .9)
        };
    for (let l = 0; l < o; l++) {
        let c = l * s,
            u = l === o - 1;
        if (l % 2 === 0)
            for (let h = 0; h < 3; h++)
                for (let f of [1, -1]) u && h === 2 && f === 1 && o > 2 || a(.655, .3, [(h - 1) * .655, c, f * .148], 0);
        else
            for (let h = 0; h < 5; h++) u && h === 0 && o > 2 || a(.585, .385, [(h - 2) * .392, c, 0], tt)
    }
    return t.finish({
        size: [2, o * s, .6],
        surface: "dirt"
    })
}

var K3 = ["glove_fabric", {
    color: 9207134
}];

function Oc(i: any, e: any, t: any, n: any, s: any, {
    crush: o = 0,
    damp: r = .3,
    open: a = !1,
    tape: l = !0,
    label: c = "",
    arrow: u = !1,
    tint: h = 1
} = {}) {
    let f = i.rng,
        p = i.G,
        d = f() * 40;
    i.push(s);
    let v = (_: any) => {
            if (!o) return;
            let M = zi(_.y / t, 0, 1),
                E = M * M;
            _.y -= o * t * .32 * E * (.55 + .45 * Math.cos(At * _.x / e * .9 + .5)) * (.8 + .2 * Math.cos(At * _.z / n)), _.z *= 1 + .1 * o * Math.sin(At * M), _.x += .12 * o * t * M + .02 * o * Math.sin(At * M) * Math.sign(_.x)
        },
        g = eo(e, t, n, .007, 4, 5, 4, "bottom");
    a && ev(g, 2), o && (to(g, v), gr(g));
    let x = r * t,
        y = (_: any, M: any, E: any) => {
            let w = gn(_ * 6 + d, M * 3, E * 6 + d),
                S = Q3(x - .03, x + .04, M + .08 * (w - .5)),
                z = (.86 + .14 * gn(_ * 13, M * 13 + d, E * 13)) * h;
            return [z * (.5 + .5 * S), z * (.47 + .53 * S), z * (.42 + .58 * S)]
        };
    {
        let _ = g.attributes.position,
            M = new Float32Array(_.count * 3);
        for (let E = 0; E < _.count; E++) {
            let w = y(_.getX(E), _.getY(E), _.getZ(E));
            M[E * 3] = w[0], M[E * 3 + 1] = w[1], M[E * 3 + 2] = w[2]
        }
        g.setAttribute("color", new THREE.BufferAttribute(M, 3))
    }
    i.add("cardboard", g);
    let b = .0025;
    if (a) {
        let _ = Math.min(.16, t * .6);
        i.add("cardboard", nv(e - .012, n - .012), {
            p: [0, t - _, 0],
            r: [-tt, 0, 0]
        }, .45 * h);
        for (let [E, w, S] of [
                [0, e, n / 2],
                [At, e, n / 2],
                [tt, n, e / 2],
                [-tt, n, e / 2]
            ]) i.add("cardboard", M1(nv(w - .012, _)), {
            p: [Math.sin(E) * (S - .006), t - _ / 2, Math.cos(E) * (S - .006)],
            r: [0, E, 0]
        }, .55 * h);
        let M = (E: any, w: any, S: any) => {
            let z = Math.sin(S),
                H = Math.cos(S);
            return [E, w, z, H]
        };
        for (let E of [1, -1]) {
            let w = f.range(.3, 1.9),
                S = n / 2 - .01;
            i.add("cardboard", vr([
                [0, t, E * n / 2],
                [0, t + Math.sin(w) * S * .5, E * (n / 2 + Math.cos(w) * S * .5)],
                [0, t + Math.sin(w) * S, E * (n / 2 + Math.cos(w) * S + .01)]
            ], [e / 2 - .004, 0, 0]), null, .9 * h)
        }
        for (let E of [1, -1]) {
            let w = f.range(.9, 2.3),
                S = n / 2 - .02;
            i.add("cardboard", vr([
                [E * e / 2, t, 0],
                [E * (e / 2 + Math.cos(w) * S), t + Math.sin(w) * S, 0]
            ], [0, 0, n / 2 - .004]), null, .82 * h)
        }
    } else if (l) {
        let M = [];
        M.push([-e / 2 - b, t - .075, 0]);
        for (let w = 0; w <= 8; w++) M.push([(-.5 + w / 8) * (e + 2 * b), t + b, 0]);
        M.push([e / 2 + b, t - .075, 0]);
        let E = new THREE.Vector3;
        for (let w of M) E.set(w[0], w[1], w[2]), v(E), w[0] = E.x, w[1] = E.y + (o ? .004 : 0), w[2] = E.z;
        i.add("polymer_tan", vr(M, [0, 0, .025], !1), null, .9)
    }
    let m = n / 2 + b,
        A = Math.min(.055, t * .2);
    if (c && !o && (i.label(c, {
            color: "black",
            font: "sans",
            distress: .3
        }, e * .6, A, {
            p: [-e * .1, t * .62, m]
        }), i.add("paint_white", nv(.11, .075), {
            p: [e * .26, t * .3, m - .001]
        }, .9, {
            cast: !1
        }), i.decal(p.mats.decal("numbers_0_9"), .095, {
            p: [e * .26, t * .3, m + 6e-4]
        })), u && !o)
        for (let _ of [1, -1]) i.decal(p.mats.decal("arrow"), Math.min(.09, t * .3), {
            p: [_ * (e / 2 + b), t * .55, _ * n * .2],
            r: [0, _ * tt, tt]
        });
    i.pop()
}

function nR(i: any, e: any) {
    let t = new Kn(i, "cardboard_boxes", e.seed || 0),
        n = t.rng,
        s = () => n.range(-.015, .015),
        o = () => n.range(.82, 1);
    return Oc(t, .5, .38, .44, {
        p: [-.23 + s(), 0, -.16 + s()],
        r: [0, n.range(-.05, .05), 0]
    }, {
        damp: .45,
        label: "FRAGILE",
        arrow: !0,
        tint: o()
    }), Oc(t, .42, .33, .4, {
        p: [.26 + s(), 0, -.17 + s()],
        r: [0, n.range(-.08, .08), 0]
    }, {
        damp: .5,
        label: "KEEP DRY",
        tint: o()
    }), Oc(t, .46, .28, .4, {
        p: [-.24 + s(), .38, -.15 + s()],
        r: [0, n.range(-.2, .2), 0]
    }, {
        crush: 1,
        damp: .75,
        tint: o() * .92
    }), Oc(t, .33, .26, .32, {
        p: [.27 + s(), .33, -.18 + s()],
        r: [0, n.range(-.3, .3), 0]
    }, {
        open: !0,
        damp: .1,
        label: "",
        arrow: !0,
        tint: o()
    }), Oc(t, .3, .16, .24, {
        p: [-.26 + s(), .565, -.16 + s()],
        r: [.03, n.range(-.5, .5), -.09]
    }, {
        damp: .2,
        label: "HX-2291",
        tint: o()
    }), Oc(t, .36, .26, .3, {
        p: [.06 + s(), .105, .2],
        r: [.62, n.range(-.25, .25), 0]
    }, {
        damp: .9,
        crush: .25,
        tint: o() * .85
    }), t.finish()
}

function eb(i: any) {
    i("tarp_cargo", (e: any, t = {}) => QA(e, t)), i("sandbags", (e: any, t = {}) => tR(e, t)), i("cardboard_boxes", (e: any, t = {}) => nR(e, t))
}

export function registerCargo(registerProp: (name: string, fn: PropBuilderFn) => void): void {
  J3(registerProp);
  eb(registerProp);
}
