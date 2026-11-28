/**
 * Hardcoded Saltline PAC-9 Longshore rifle asset: CAD geometry, receiver markings, reflex lens & muzzle flash.
 * Saltline PAC-9 步枪硬编码资产：CAD 枪身几何、机匣铭文贴花、红点镜片、枪口焰与换弹关键帧配置。
 */

import * as THREE from 'three';
import { Mn, en } from '../../core/config.js';
import { Fn, Ii } from '../../core/geometry.js';
import {
  Cn,
  Dv,
  Fi,
  Rt,
  type Vec2Tuple,
  type Vec3Tuple,
  fC,
  qo,
  sm,
  xr,
} from '../cad-core.js';

export interface Pac9Specs {
  name: string;
  muzzle: Vec3Tuple;
  eject: Vec3Tuple;
  sightY: number;
  lensF: number;
  window: Vec2Tuple[];
  magPos: Vec3Tuple;
  boltTravel: number;
  railTop: number;
  grip: Vec3Tuple;
  handguard: Vec3Tuple;
  handguardR: number;
  handlePos: Vec3Tuple;
  squeeze: number;
}

export interface Pac9Geometries {
  ano: THREE.BufferGeometry;
  gun: THREE.BufferGeometry;
  poly: THREE.BufferGeometry;
  plain: THREE.BufferGeometry;
  bolt: THREE.BufferGeometry;
  mag: THREE.BufferGeometry;
  round: THREE.BufferGeometry;
}

export interface ViewmodelPose {
  p: Vec3Tuple;
  r: Vec3Tuple;
}

export const mi: Pac9Specs = {
  name: 'PAC-9 Longshore',
  muzzle: [0, 0, -0.531],
  eject: [0.023, 0.004, -0.028],
  sightY: 0.069,
  lensF: 0.0285,
  window: [
    [-0.016, 0.057],
    [0.016, 0.057],
    [0.016, 0.0772],
    [0.0122, 0.081],
    [-0.0122, 0.081],
    [-0.016, 0.0772],
  ],
  magPos: [0, -0.02, -0.0665],
  boltTravel: 0.062,
  railTop: 0.0435,
  grip: [0, -0.1, 0.073],
  handguard: [0, 0, -0.255],
  handguardR: 0.021,
  handlePos: [-0.026, 0.007, -0.078],
  squeeze: 0.86,
};

export const PAC9_STATS = {
  magSize: 30,
  reserve: 150,
  rpm: 720,
  damage: 26,
  range: 300,
  reloadTac: 2.1,
  reloadEmpty: 2.72,
} as const;

export const PAC9_POSES: Record<'hip' | 'ads' | 'sprint' | 'reload', ViewmodelPose> = {
  hip: { p: [0.118, -0.122, -0.275], r: [0.034, 0.085, -0.03] },
  ads: { p: [0, -mi.sightY, -0.135], r: [0, 0, 0] },
  sprint: { p: [-0.035, 0.004, 0.03], r: [-0.04, 0.62, 0.26] },
  reload: { p: [-0.03, 0.1, -0.02], r: [0.46, 0.22, -0.8] },
};

export function w_(): Pac9Geometries {
    let i: Vec3Tuple = [1, 1, 1],
        e: Vec3Tuple = [1, 1, 1],
        t: Vec3Tuple = [5.5, 5.5, 5.7],
        n: Vec3Tuple = [.4, .4, .42],
        s: Vec3Tuple = [1, 1, 1],
        o: Vec3Tuple = [.022, .022, .023],
        r: THREE.BufferGeometry[] = [],
        a: THREE.BufferGeometry[] = [],
        l: THREE.BufferGeometry[] = [],
        c: THREE.BufferGeometry[] = [],
        u: THREE.BufferGeometry[] = [],
        h: THREE.BufferGeometry[] = [],
        f: THREE.BufferGeometry[] = [],
        p = 9,
        d = 5,
        v = .6,
        g = [
            [-.1, -.02],
            [.1, -.02],
            [.1, .027],
            [.093, .034],
            [-.088, .034],
            [-.1, .024]
        ];
    r.push(xr(g, 0, .0205, .0014, i, p, [fC(-.012, -.01, .06, .012, .003)])), r.push(xr(g, -.0205, 0, .0014, i, p, [Dv(.032, .007, .112, .0075, 4)])), a.push(Rt(.004, .036, .19, 5e-4, -.0135, .006, 0, n)), a.push(Rt(.004, .012, .19, 5e-4, .0145, .022, 0, n)), a.push(Rt(.004, .008, .19, 5e-4, .0145, -.014, 0, n)), a.push(Cn([
        [0, .058],
        [.0128, .058],
        [.0128, .099],
        [0, .099]
    ], 16, [.8, .8, .82])), r.push(Rt(.009, .02, .018, .003, .0225, .004, -.026, i, p, [0, -.35, 0])), r.push(Cn([
        [0, -.086],
        [.0062, -.086],
        [.0072, -.084],
        [.0072, -.06],
        [.0045, -.057],
        [0, -.057]
    ], 12, i, p, .0215, .012)), a.push(Cn([
        [0, -.094],
        [.0048, -.094],
        [.0055, -.092],
        [.0055, -.086],
        [0, -.086]
    ], 12, t, 0, .0215, .012)), r.push(Rt(.004, .012, .05, .0015, -.0212, -.006, -.055, i, p)), r.push(Rt(.004, .006, .15, .0015, -.0212, .0215, .012, i, p)), r.push(Rt(.003, .01, .03, .001, .0212, .022, .075, i, p)), r.push(qo([
        [-.0078, .0335],
        [.0078, .0335],
        [.0106, .0402],
        [-.0106, .0402]
    ], -.096, .397, 5e-4, i, 0));
    let x = [
        [-.0102, .0398],
        [.0102, .0398],
        [.0106, .0408],
        [.0084, .0435],
        [-.0084, .0435],
        [-.0106, .0408]
    ];
    for (let F = 0; F < 49; F++) {
        let X = -.094 + F * .01;
        r.push(qo(x, X, X + .0048, 8e-4, i, p))
    }
    let y = [
        [-.1, -.021],
        [.099, -.021],
        [.101, -.03],
        [.098, -.088],
        [.036, -.082],
        [.031, -.058],
        [-.03, -.058],
        [-.04, -.066],
        [-.078, -.055],
        [-.1, -.044]
    ];
    l.push(xr(y, -.019, .019, .0014, s, v)), l.push(Rt(.043, .01, .066, .002, 0, -.0835, .0668, s, v, [-.095, 0, 0])), l.push(Rt(.0405, .052, .005, 8e-4, 0, -.052, .0975, s, v)), l.push(Rt(.0405, .04, .005, 8e-4, 0, -.048, .0345, s, v)), a.push(Fi(.0038, .0396, 0, -.031, -.086, t, 12)), a.push(Fi(.0038, .0396, 0, -.029, .087, t, 12)), a.push(Fi(.0022, .0392, 0, -.04, -.012, t, 8)), a.push(Fi(.0022, .0392, 0, -.032, -.032, t, 8));
    for (let F of [-1, 1]) a.push(Fi(.0068, .004, F * .0205, -.036, -.048, e, 14, d)), a.push(Rt(.004, .006, .024, .0015, F * .0228, -.036, -.036, e, d, [.5, 0, 0]));
    a.push(Rt(.0045, .024, .013, .0015, -.0212, -.03, .022, e, d));
    for (let F = 0; F < 4; F++) a.push(Rt(.0012, .002, .012, 5e-4, -.0238, -.021 - F * .0045, .022, e, d));
    a.push(Fi(.0058, .005, .0205, -.042, .016, e, 12, d)), l.push(Rt(.004, .004, .026, 8e-4, .0205, -.051, .016, s, v)), l.push(Rt(.004, .02, .004, 8e-4, .0205, -.043, .027, s, v)), l.push(xr([
        [.033, -.056],
        [.033, -.093],
        [.024, -.1005],
        [-.031, -.1005],
        [-.041, -.09],
        [-.041, -.06]
    ], -.0085, .0085, 8e-4, s, v, [
        [
            [.028, -.059],
            [.028, -.091],
            [.022, -.096],
            [-.029, -.096],
            [-.036, -.088],
            [-.036, -.061]
        ]
    ])), a.push(xr([
        [-.006, -.057],
        [.004, -.057],
        [.003, -.069],
        [.0065, -.079],
        [.01, -.086],
        [.0065, -.088],
        [.001, -.081],
        [-.004, -.07]
    ], -.0032, .0032, 8e-4, t, 0)), l.push(xr([
        [-.038, -.05],
        [-.045, -.074],
        [-.049, -.086],
        [-.049, -.1],
        [-.054, -.112],
        [-.057, -.13],
        [-.064, -.158],
        [-.11, -.152],
        [-.102, -.112],
        [-.096, -.082],
        [-.095, -.064],
        [-.103, -.046],
        [-.08, -.044]
    ], -.0165, .0165, .005, s, v));
    for (let F = 0; F < 9; F++) {
        let X = -.078 - F * .0082,
            ne = -.073 + (X + .078) * .26;
        l.push(Rt(.0345, .0028, .03, .001, 0, X, ne, s, v, [-.25, 0, 0]))
    }
    for (let F = 0; F < 7; F++) {
        let X = -.078 - F * .01,
            ne = -.098 + (X + .078) * .14;
        l.push(Rt(.022, .0045, .006, .0015, 0, X, ne, s, v, [-.14, 0, 0]))
    }
    l.push(Rt(.035, .006, .05, .002, 0, -.157, -.087, s, v, [.13, 0, 0])), a.push(Fi(.003, .034, 0, -.15, -.085, t, 8));
    let b = mi.handguardR,
        m = .00885,
        A = .0028,
        _ = .101,
        M = .398,
        E = [
            [_, -m],
            [M, -m],
            [M, m],
            [_, m]
        ];
    for (let F = 0; F < 8; F++) {
        let X = [];
        if (F === 0 || F === 4 || F === 6)
            for (let $ = 0; $ < 6; $++) X.push(Dv(.13 + $ * .047, 0, .032, .007, 4));
        else if (F !== 2)
            for (let $ = 0; $ < 10; $++) {
                let ue = .124 + $ * .027;
                F === 3 && ue > .3 || X.push(Dv(ue, 0, .013, .0052, 3))
            }
        let ne = xr(E, b - A, b, 9e-4, i, p, X);
        ne.rotateZ(F * Math.PI / 4), r.push(ne);
        let re = (F + .5) * Math.PI / 4;
        r.push(Cn([
            [0, _],
            [.003, _],
            [.003, M],
            [0, M]
        ], 8, i, 0, Math.cos(re) * .0197, Math.sin(re) * .0197))
    }
    r.push(qo([
        [-.0088, .02],
        [.0088, .02],
        [.0106, .029],
        [.0082, .0338],
        [-.0082, .0338],
        [-.0106, .029]
    ], .1012, .3978, .0012, i, p)), r.push(Cn([
        [.016, .096],
        [.0238, .096],
        [.0243, .0966],
        [.0243, .106],
        [.0232, .1075],
        [.016, .1075]
    ], 24, i, p)), r.push(Cn([
        [.018, .3985],
        [.0224, .3985],
        [.0224, .4003],
        [.0218, .401],
        [.018, .401],
        [.018, .3985]
    ], 8, i, p));
    for (let F of [-1, 1])
        for (let X of [.112, .126]) a.push(Fi(.0024, .0024, F * .0212, -.004, X, t, 10));
    for (let F of [.115, .215, .3, .385])
        for (let X of [-1, 1]) a.push(Cn([
            [0, -8e-4],
            [.0017, -8e-4],
            [.002, -4e-4],
            [.002, 6e-4],
            [0, 6e-4]
        ], 8, t, 0, 0, 0).rotateX(Math.PI / 2).translate(X * .0098, .0312, -F));
    {
        let X = [qo([
            [-.0078, .0206],
            [.0078, .0206],
            [.0106, .0242],
            [-.0106, .0242]
        ], .318, .396, 5e-4, i, 0)];
        for (let ne = 0; ne < 8; ne++) {
            let re = .319 + ne * .01;
            X.push(qo(x.map($ => [$[0], $[1] - .016]), re, re + .0048, 5e-4, i, p))
        }
        for (let ne of X) ne.rotateZ(Math.PI / 4), r.push(ne)
    } {
        let F = [];
        for (let X = 0; X < 4; X++) {
            let ne = .352 + X * .01;
            F.push(qo(x.map(re => [re[0], re[1] - .016]), ne, ne + .0048, 5e-4, i, p))
        }
        F.push(qo([
            [-.0078, .0206],
            [.0078, .0206],
            [.0106, .0242],
            [-.0106, .0242]
        ], .35, .392, 5e-4, i, 0));
        for (let X of F) X.rotateZ(Math.PI), r.push(X)
    }
    l.push(xr([
        [.35, -.026],
        [.392, -.026],
        [.388, -.036],
        [.372, -.05],
        [.362, -.05],
        [.354, -.036]
    ], -.011, .011, .003, s, v)), l.push(xr([
        [.2395, -.0215],
        [.2725, -.0215],
        [.2725, -.03],
        [.27, -.092],
        [.2665, -.0965],
        [.2455, -.0975],
        [.242, -.093],
        [.2395, -.03]
    ], -.014, .014, .0045, s, v));
    for (let F = 0; F < 6; F++) l.push(Rt(.0292, .0022, .0315, 8e-4, 0, -.04 - F * .0085, .256 - F * 3e-4, s, v));
    l.push(Rt(.03, .005, .04, .0015, 0, -.024, .256, s, v)), a.push(Fi(.003, .031, 0, -.025, .256, t, 10)), a.push(Cn([
        [.0115, .095],
        [.0115, .15],
        [.0095, .153],
        [.0095, .285],
        [.009, .288],
        [.009, .322],
        [.0086, .326],
        [.0086, .435],
        [.0092, .437],
        [.0092, .453],
        [.0075, .455],
        [.0075, .461]
    ], 20, e, d)), a.push(Cn([
        [.0092, .286],
        [.0135, .286],
        [.0142, .2875],
        [.0142, .3165],
        [.0135, .318],
        [.0092, .318]
    ], 16, e, d)), a.push(Rt(.014, .009, .03, .002, 0, .0145, .302, e, d)), a.push(Cn([
        [0, .1],
        [.0026, .1],
        [.0026, .3],
        [0, .3]
    ], 8, t, 0, 0, .0172)), a.push(Fi(.002, .0145, 0, .012, .308, t, 6)), a.push(Cn([
        [.0075, .459],
        [.0108, .459],
        [.0116, .4605],
        [.0116, .477],
        [.011, .478],
        [.0052, .478]
    ], 20, e, d)), a.push(Cn([
        [.0052, .477],
        [.0052, .517]
    ], 12, n));
    for (let F of [.4865, .4965, .5065]) a.push(Cn([
        [.0052, F - .0019],
        [.011, F - .0019],
        [.0116, F - .0012],
        [.0116, F + .0012],
        [.011, F + .0019],
        [.0052, F + .0019]
    ], 20, e, d));
    a.push(Cn([
        [.0052, .5145],
        [.011, .5145],
        [.0116, .5155],
        [.0116, .527],
        [.0102, .5305],
        [.0048, .5305],
        [.0036, .526],
        [.0036, .495]
    ], 20, e, d, 0, 0, (F, X, ne) => F < .0047 ? [.25, .25, .25] : ne));
    for (let F of [-1, 1]) a.push(Rt(.0125, .0042, .042, .0012, 0, F * .0096, .496, e, d));
    for (let F = 0; F < 3; F++) a.push(Fi(.0016, .0236, 0, 0, .4675 + F * .0035, n, 6));
    r.push(Cn([
        [0, -.292],
        [.0142, -.292],
        [.0148, -.2905],
        [.0148, -.1]
    ], 20, i, p)), r.push(Cn([
        [.0148, -.122],
        [.0185, -.122],
        [.0195, -.1205],
        [.0195, -.1115],
        [.0185, -.11],
        [.0148, -.11]
    ], 12, i, p * 1.5));
    {
        let F = [
                [-.019, -.024],
                [.019, -.024],
                [.021, -.018],
                [.021, .018],
                [.016, .024],
                [-.016, .024],
                [-.021, .018],
                [-.021, .006],
                [-.036, .004],
                [-.04, -.002],
                [-.04, -.014],
                [-.034, -.02],
                [-.021, -.02]
            ],
            X = [
                [-.025, -.014],
                [-.025, -.002],
                [-.033, -5e-4],
                [-.036, -.004],
                [-.036, -.012],
                [-.032, -.016]
            ];
        a.push(qo(F, -.1095, -.1045, 8e-4, [1.6, 1.6, 1.65], d, [X]))
    }
    l.push(xr([
        [-.146, .024],
        [-.3, .024],
        [-.331, .014],
        [-.334, -.086],
        [-.318, -.101],
        [-.29, -.096],
        [-.232, -.04],
        [-.146, -.024]
    ], -.019, .019, .004, s, v, [
        [
            [-.262, -.036],
            [-.306, -.036],
            [-.306, -.074],
            [-.292, -.074]
        ]
    ])), l.push(Rt(.033, .016, .118, .006, 0, .031, -.232, s, v));
    for (let F of [-.196, -.268]) a.push(Fi(.0032, .035, 0, .03, F, t, 8));
    l.push(Rt(.012, .012, .04, .003, 0, -.033, -.19, s, v, [.2, 0, 0])), f.push(Rt(.037, .12, .011, .004, 0, -.04, -.3395, o, 0));
    for (let F = 0; F < 9; F++) f.push(Rt(.031, .004, .003, .001, 0, .004 - F * .011, -.3455, o, 0));
    for (let F of [-1, 1]) a.push(Fi(.0065, .003, F * .0195, -.06, -.318, t, 12));
    let w = mi.sightY,
        S = mi.window,
        z = [.012, .012, .013];
    r.push(Rt(.03, .0092, .04, .0016, 0, .048, .021, i, p)), r.push(Rt(.0045, .0085, .034, .001, -.0162, .0452, .021, i, p));
    for (let F of [.009, .033]) a.push(Fi(.004, .0042, -.02, .0452, F, t, 6)), a.push(Fi(.003, .0022, .016, .0452, F, t, 10));
    let H = [
        [-.0192, .0525],
        [.0192, .0525],
        [.0192, .0788],
        [.0138, .0842],
        [-.0138, .0842],
        [-.0192, .0788]
    ];
    r.push(qo(H, .008, .034, .001, i, p, [S])), f.push(qo(S.map(F => [F[0] * 1.004, (F[1] - w) * 1.004 + w]), .0078, .0342, 0, z, 0, [S.map(F => [F[0] * .982, (F[1] - w) * .982 + w])]));
    let O = [
        [-.0204, .06],
        [-.0204, .0792],
        [-.0143, .0854],
        [.0143, .0854],
        [.0204, .0792],
        [.0204, .06],
        [.0193, .06],
        [.0193, .0788],
        [.0138, .0843],
        [-.0138, .0843],
        [-.0193, .0788],
        [-.0193, .06]
    ];
    r.push(qo(O, .029, .038, 3e-4, i, p)), a.push(Cn([
        [0, -.006],
        [.0052, -.006],
        [.0058, -.0054],
        [.0058, .0036],
        [.0052, .0042],
        [0, .0042]
    ], 14, e, d, 0, 0).rotateY(Math.PI / 2).translate(.0222, .0625, -.021));
    for (let F of [.0165, .0245]) f.push(Rt(.0022, .0055, .0055, 9e-4, -.0196, .064, F, o, 0));
    for (let F of [.012, .03])
        for (let X of [-1, 1]) a.push(Fi(.0016, .0012, X * .0195, .0555, F, t, 8));
    f.push(Rt(.009, .0026, .006, 6e-4, 0, .058, .0115, z));
    for (let [F, X] of [
            [.0128, .0548],
            [-.0128, .0548]
        ]) a.push(Cn([
        [0, -6e-4],
        [.0019, -6e-4],
        [.0022, -2e-4],
        [.0022, 7e-4],
        [0, 7e-4]
    ], 10, t, 0, F, X).translate(0, 0, -.008 + 1e-4).rotateY(0));
    a.push(Cn([
        [0, -.001],
        [.0026, -.001],
        [.003, -5e-4],
        [.003, .0012],
        [0, .0012]
    ], 12, t, 0, 0, 0).rotateX(Math.PI / 2).translate(.009, .0842, -.014)), f.push(Rt(.0012, 2e-4, .0044, 5e-5, .009, .0855, .014, z)), f.push(qo(S, .0304, .0318, 0, z, 0, [S.map(F => [F[0] * .955, (F[1] - w) * .955 + w])]));
    for (let [F, X] of [
            [-.03, 1],
            [.372, -1]
        ]) a.push(Rt(.021, .0075, .03, .0015, 0, .0472, F, e, d)), a.push(Rt(.0125, .004, .036, .001, 0, .0527, F + X * .004, e, d)), a.push(Fi(.0028, .024, 0, .0505, F - X * .013, e, 8)), a.push(Rt(.004, .006, .006, .001, X * .0125, .0475, F, e, d)), a.push(Fi(.0042, .0045, -.0125, .0475, F + .006, t, 8));
    a.push(Cn([
        [.0016, -.0012],
        [.0034, -.0012],
        [.0038, -8e-4],
        [.0038, 8e-4],
        [.0034, .0012],
        [.0016, .0012],
        [.0016, -.0012]
    ], 12, e, d, 0, 0).rotateX(Math.PI / 2).translate(0, .0553, .016)), a.push(Fi(.0048, .005, .015, .049, -.036, e, 12, d));
    for (let F = 0; F < 6; F++) a.push(Rt(.0044, .001, .001, 3e-4, .015, .049 + Math.sin(F * 1.047) * .0046, -.036 + Math.cos(F * 1.047) * .0046, e, d));
    r.push(Rt(.016, .005, .02, .0012, 0, .0355, -.098, i, p)), a.push(Rt(.01, .003, .008, 8e-4, 0, .0392, -.0985, e, d));
    for (let F = 0; F < 4; F++) a.push(Rt(.0092, 8e-4, .001, 3e-4, 0, .0409, -.0958 - F * .0018, e, d));
    let q = -.0267,
        U = .0267;
    a.push(Cn([
        [0, .308],
        [.0095, .308],
        [.0108, .3095],
        [.0108, .322],
        [.0118, .323],
        [.0118, .378],
        [.0128, .38],
        [.0142, .382],
        [.0142, .404],
        [.0136, .406],
        [.0142, .408],
        [.0142, .412],
        [.0128, .4135],
        [.0118, .4135],
        [.0112, .409]
    ], 18, e, d, q, U)), a.push(Cn([
        [.0112, .409],
        [0, .409]
    ], 18, [.35, .4, .45], 0, q, U));
    for (let F = 0; F < 5; F++) a.push(Cn([
        [.0118, .33 + F * .008],
        [.0124, .3305 + F * .008],
        [.0124, .3335 + F * .008],
        [.0118, .334 + F * .008]
    ], 18, e, d, q, U));
    {
        let F = Rt(.02, .008, .04, .0012, 0, .028, .352, e, d);
        F.rotateZ(Math.PI / 4), a.push(F)
    } {
        let F = Fi(.004, .006, .0135, .028, .352, t, 8);
        F.rotateZ(Math.PI / 4), a.push(F)
    }
    f.push(Rt(.0185, .0065, .07, .0025, 0, .0468, .214, o, 0));
    for (let F = 0; F < 6; F++) f.push(Rt(.014, .0012, .004, 5e-4, 0, .0503, .192 + F * .009, o, 0));
    let T = Fn([
        [q, U, -.308],
        [q - .001, U + .002, -.296],
        [-.0265, .0235, -.284],
        [-.0255, .0215, -.272],
        [-.0235, .027, -.262],
        [-.016, .04, -.256],
        [-.007, .0465, -.252],
        [-.002, .047, -.247]
    ], .0018, 6);
    sm(T, o, 0), f.push(T);
    for (let F of [
            [-.0262, .0228, .28],
            [-.0242, .0255, .265]
        ]) {
        let X = Rt(.0065, .0026, .0035, 8e-4, 0, 0, 0, [.03, .03, .03], 0);
        X.rotateZ(Math.PI / 4), X.translate(F[0], F[1], -F[2]), f.push(X)
    }
    c.push(Cn([
        [0, -.058],
        [.0118, -.058],
        [.0124, -.057],
        [.0124, -.01],
        [.0116, -.008],
        [.0116, -.002],
        [.0124, 0],
        [.0124, .046],
        [.0105, .048],
        [.0105, .056],
        [.0062, .056],
        [.0062, .06],
        [0, .06]
    ], 16, [7, 7, 7.2], 0, 0, .001));
    for (let F = 0; F < 5; F++) c.push(Rt(.0015, .008, .003, 5e-4, .0122, .001, .01 + F * .007, [1.2, 1.2, 1.2], 0));
    c.push(Rt(.012, .0055, .014, .0015, -.0165, .007, .078, e, d));
    {
        let F = Cn([
            [0, -.009],
            [.0045, -.009],
            [.0056, -.0078],
            [.0056, -.003],
            [.0048, -.002],
            [.0048, .002],
            [.0056, .003],
            [.0056, .0078],
            [.0045, .009],
            [0, .009]
        ], 12, e, d);
        F.rotateY(Math.PI / 2), F.translate(-.031, .007, -.078), c.push(F)
    }
    const D = (F: number): number => 1.5 * Math.pow(Math.max(0, F - .07), 2),
        C = (F: number): number => 3 * Math.max(0, F - .07),
        G = [1, 1, 1],
        j = [],
        N = .212,
        Q = 12;
    for (let F = 0; F <= Q; F++) {
        let X = -.004 + (N + .004) * F / Q;
        j.push([D(X) + .0298, -X])
    }
    for (let F = Q; F >= 0; F--) {
        let X = -.004 + (N + .004) * F / Q;
        j.push([D(X) - .0298, -X])
    }
    u.push(xr(j, -.0113, .0113, .002, G, .25));
    for (let F = 0; F < 8; F++) {
        let X = .082 + F * .0155;
        u.push(Rt(.0246, .0058, .05, .0016, 0, -X, D(X), G, .3, [Math.atan(C(X)), 0, 0]))
    }
    for (let F = 0; F < 10; F++) {
        let X = .078 + F * .013;
        u.push(Rt(.012, .011, .004, .001, 0, -X, D(X) + .0302, G, .3, [Math.atan(C(X)), 0, 0]))
    }
    u.push(Rt(.027, .009, .068, .003, 0, -N - .003, D(N) + .001, G, .3, [Math.atan(C(N)), 0, 0])), u.push(Rt(.01, .004, .012, .001, 0, -N - .008, D(N) - .01, [.6, .6, .6], 0, [Math.atan(C(N)), 0, 0])), u.push(Rt(.003, .006, .04, .001, -.0085, .0045, .004, G, .3)), u.push(Rt(.003, .006, .04, .001, .0085, .0045, .004, G, .3));
    let K = [1.25, .72, .5];
    h.push(Cn([
        [0, -.02],
        [.004, -.02],
        [.0047, -.019],
        [.0047, .01],
        [.0034, .014],
        [.0034, .018]
    ], 12, [1, 1, 1], 0, .002, .0062)), h.push(Cn([
        [.003, .018],
        [.0029, .024],
        [.0022, .03],
        [.001, .0345],
        [0, .0352]
    ], 12, K, 0, .002, .0062)), h.push(Cn([
        [0, -.02],
        [.004, -.02],
        [.0047, -.019],
        [.0047, .01]
    ], 10, [.8, .8, .8], 0, -.003, 5e-4));
    const ie: Pac9Geometries = {
        ano: Ii(r),
        gun: Ii(a),
        poly: Ii(l),
        plain: Ii(f),
        bolt: Ii(c),
        mag: Ii(u),
        round: Ii(h)
    };
    for (const F of ["ano", "gun", "poly", "plain", "bolt"] as const) {
        let X = ie[F].attributes.position;
        for (let ne = 0; ne < X.count; ne++) X.getZ(ne) > -.1002 && X.getY(ne) < .0341 && X.setX(ne, X.getX(ne) * mi.squeeze)
    }
    for (const F of Object.keys(ie) as Array<keyof Pac9Geometries>) ie[F].computeBoundingSphere();
    return ie
}

export const hm: Record<string, [number, number, number, number]> = {
        model: [8, 8, 330, 84],
        maker: [8, 100, 560, 40],
        cal: [8, 146, 560, 40],
        prop: [8, 192, 700, 40],
        safe: [8, 240, 90, 34],
        semi: [110, 240, 90, 34],
        auto: [212, 240, 90, 34],
        rack: [8, 290, 300, 110],
        warn: [330, 290, 420, 110],
        optic: [580, 8, 300, 60],
        light: [580, 76, 300, 60],
        dots: [320, 240, 60, 34],
        r2: [8, 420, 56, 40],
        r4: [72, 420, 56, 40],
        r6: [136, 420, 56, 40],
        r8: [200, 420, 56, 40],
        r10: [264, 420, 56, 40],
        r12: [328, 420, 56, 40]
    },
    Uf = 1024,
    Nf = 512;

export function TC(): THREE.CanvasTexture {
    let i = document.createElement("canvas");
    i.width = Uf, i.height = Nf;
    const e = i.getContext("2d")!;
    e.clearRect(0, 0, Uf, Nf), e.textBaseline = "middle";
    const t = (u: string, h: string, f: string, p: string, d: CanvasTextAlign = "left"): void => {
            let [v, g, x, y] = hm[u];
            e.font = f, e.fillStyle = p, e.textAlign = d, e.fillText(h, d === "left" ? v + 2 : v + x / 2, g + y / 2 + 1, x - 4)
        },
        n = '"Barlow Condensed", "Arial Narrow", Arial, sans-serif',
        s = '"IBM Plex Mono", "Courier New", monospace',
        o = '"Big Shoulders Display", "Barlow Condensed", Impact, sans-serif',
        r = "rgba(196,198,194,0.92)";
    t("model", "PAC-9", `700 78px ${o}`, r), t("maker", "LONGSHORE ARMS WORKS  \xB7  SALTLINE", `600 30px ${n}`, r), t("cal", "CAL 5.8\xD740   SN PA-004217", `500 27px ${s}`, r), t("prop", "PROPERTY OF PORT AUTHORITY \u2014 BERTH 4 ARMOURY", `600 28px ${n}`, r), t("safe", "S", `700 30px ${n}`, r, "center"), t("semi", "1", `700 30px ${n}`, r, "center"), t("auto", "A", `700 30px ${n}`, "rgba(205,60,40,0.95)", "center"), t("rack", "B4-07", `800 104px ${o}`, "rgba(214,206,170,0.9)", "center");
    for (let u of [2, 4, 6, 8, 10, 12]) t("r" + u, "T" + u, `600 30px ${s}`, "rgba(190,192,188,0.85)", "center");
    t("optic", "HX-2 REFLEX", `700 44px ${n}`, r, "center"), t("light", "900 LM  IPX8", `600 40px ${n}`, r, "center");
    {
        let [u, h] = hm.warn;
        e.fillStyle = r, e.textAlign = "left", e.font = `600 24px ${n}`, ["WARNING \u2014 CLEAR CHAMBER BEFORE", "STOWAGE. AUTHORISED BREACH", "PERSONNEL ONLY. PA-REG 44/7"].forEach((f, p) => e.fillText(f, u + 2, h + 20 + p * 34))
    } {
        let [u, h, f, p] = hm.dots;
        e.fillStyle = r, e.beginPath(), e.arc(u + 12, h + p / 2, 7, 0, 7), e.fill(), e.fillStyle = "rgba(205,60,40,0.95)", e.beginPath(), e.arc(u + 40, h + p / 2, 7, 0, 7), e.fill()
    }
    e.globalCompositeOperation = "destination-out";
    let a = 7,
        l = () => (a = a * 16807 % 2147483647, a / 2147483647);
    for (let u = 0; u < 2600; u++) {
        e.fillStyle = `rgba(0,0,0,${.25+l()*.6})`;
        let h = l() < .9 ? 1 + l() * 1.5 : 2 + l() * 5;
        e.fillRect(l() * Uf, l() * Nf, h, h * (.4 + l()))
    }
    let c = new THREE.CanvasTexture(i);
    return c.colorSpace = THREE.SRGBColorSpace, c.anisotropy = 8, c.generateMipmaps = !0, c.minFilter = THREE.LinearMipmapLinearFilter, c
}

export type StencilMarkingSpec = [string, number, number, number, number, "L" | "R" | "T", number?];
export function F_(i: StencilMarkingSpec[]): THREE.Mesh {
    const e: number[] = [],
        t: number[] = [],
        n: number[] = [],
        s: number[] = [];
    for (let [l, c, u, h, f, p, d = 0] of i) {
        let [v, g, x, y] = hm[l], b = f * x / y, m = v / Uf, A = (v + x) / Uf, _ = 1 - g / Nf, M = 1 - (g + y) / Nf, E = e.length / 3, w;
        if (p === "L" ? w = [
                [c, u - f / 2, -(h + b / 2)],
                [c, u - f / 2, -(h - b / 2)],
                [c, u + f / 2, -(h - b / 2)],
                [c, u + f / 2, -(h + b / 2)]
            ] : p === "R" ? w = [
                [c, u - f / 2, -(h - b / 2)],
                [c, u - f / 2, -(h + b / 2)],
                [c, u + f / 2, -(h + b / 2)],
                [c, u + f / 2, -(h - b / 2)]
            ] : w = [
                [c - b / 2, u, -(h - f / 2)],
                [c + b / 2, u, -(h - f / 2)],
                [c + b / 2, u, -(h + f / 2)],
                [c - b / 2, u, -(h + f / 2)]
            ], d) {
            let z = Math.cos(d),
                H = Math.sin(d),
                O = u,
                q = -h;
            for (let U of w) {
                let T = U[1] - O,
                    D = U[2] - q;
                U[1] = O + T * z - D * H, U[2] = q + T * H + D * z
            }
        }
        for (let z of w) e.push(z[0], z[1], z[2]);
        t.push(m, M, A, M, A, _, m, _);
        const S: Vec3Tuple = p === "L" ? [-1, 0, 0] : p === "R" ? [1, 0, 0] : [0, 1, 0];
        for (let z = 0; z < 4; z++) n.push(S[0], S[1], S[2]);
        s.push(E, E + 1, E + 2, E, E + 2, E + 3)
    }
    let o = new THREE.BufferGeometry;
    o.setAttribute("position", new THREE.Float32BufferAttribute(e, 3)), o.setAttribute("uv", new THREE.Float32BufferAttribute(t, 2)), o.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)), o.setIndex(s);
    let r = new THREE.MeshStandardMaterial({
            map: TC(),
            transparent: !0,
            roughness: .62,
            metalness: 0,
            depthWrite: !1,
            polygonOffset: !0,
            polygonOffsetFactor: -3,
            polygonOffsetUnits: -3,
            side: THREE.DoubleSide
        }),
        a = new THREE.Mesh(o, r);
    return a.renderOrder = 2, a
}

export function U_(i: Vec2Tuple[], e: number): THREE.Mesh {
    let t = new THREE.Shape;
    i.forEach((r: Vec2Tuple, a: number) => a ? t.lineTo(r[0], r[1]) : t.moveTo(r[0], r[1])), t.closePath();
    let n = new THREE.ShapeGeometry(t);
    n.translate(0, 0, -e);
    {
        let r = 1e9,
            a = -1e9,
            l = 1e9,
            c = -1e9;
        for (let f of i) r = Math.min(r, f[0]), a = Math.max(a, f[0]), l = Math.min(l, f[1]), c = Math.max(c, f[1]);
        let u = n.attributes.position,
            h = n.attributes.uv;
        for (let f = 0; f < u.count; f++) h.setXY(f, (u.getX(f) - r) / (a - r), (u.getY(f) - l) / (c - l))
    }
    let s = new THREE.ShaderMaterial({
            transparent: !0,
            premultipliedAlpha: !0,
            depthWrite: !1,
            side: THREE.DoubleSide,
            uniforms: {
                uBright: {
                    value: 7
                },
                uSun: {
                    value: Mn.dir.clone()
                },
                uSunCol: {
                    value: Mn.color.clone()
                },
                uZen: {
                    value: en.zenith.clone()
                },
                uHor: {
                    value: en.horizonAway.clone()
                },
                uTilt: {
                    value: .1
                }
            },
            vertexShader: `
  varying vec3 vView, vFwd, vRight, vUp, vWPos, vWN; varying vec2 vUv;
  uniform float uTilt;
  void main(){
    vUv = uv;
    vec4 mv = modelViewMatrix * vec4(position, 1.0); vView = mv.xyz;
    vFwd = (modelViewMatrix * vec4(0.0, 0.0, -1.0, 0.0)).xyz; vRight = (modelViewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz; vUp = (modelViewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
    vWPos = (modelMatrix * vec4(position, 1.0)).xyz;
    vWN = normalize(mat3(modelMatrix) * normalize(vec3(0.0, -uTilt, 1.0)));   // real sights tilt the glass a few degrees
    gl_Position = projectionMatrix * mv;
  }`,
            fragmentShader: `
  varying vec3 vView, vFwd, vRight, vUp, vWPos, vWN; varying vec2 vUv;
  uniform float uBright; uniform vec3 uSun, uSunCol, uZen, uHor;
  void main(){
    vec3 d = normalize(vView), fw = normalize(vFwd);
    float k = max(dot(d, fw), 1e-3);
    vec2 a = vec2(dot(d, normalize(vRight)), dot(d, normalize(vUp))) / k;      // tangent of the angle off the bore axis
    float r = length(a), px = max(fwidth(r), 1e-5);
    float dotR = max(0.0011, px * 0.9), ringW = max(0.00045, px * 0.6);
    float dotI = 1.0 - smoothstep(dotR - px, dotR + px, r);
    float ring = 1.0 - smoothstep(ringW - px * 0.5, ringW + px, abs(r - 0.0128));
    float ang = atan(a.y, a.x);
    float tick = (1.0 - smoothstep(0.0, px * 1.2 + 0.0004, min(abs(a.x), abs(a.y)))) * step(0.0128, r) * (1.0 - smoothstep(0.0165, 0.0175, r));
    float ret = clamp(dotI + ring * 0.8 + tick * 0.8, 0.0, 1.0);
    // faint halo so the bloom has something to hold on to
    ret += 0.05 * exp(-r * r / 0.00002);
    vec3 retCol = vec3(1.0, 0.11, 0.045) * ret * uBright;
    // coated glass: sky/sun reflection through a ruby-teal dichroic coating, stronger at grazing angles
    vec3 wv = normalize(vWPos - cameraPosition); vec3 n = normalize(vWN); if (dot(n, wv) > 0.0) n = -n;
    vec3 rf = reflect(wv, n);
    float fres = pow(1.0 - abs(dot(wv, n)), 3.0);
    vec3 sky = mix(uHor, uZen, clamp(rf.y * 1.4 + 0.2, 0.0, 1.0));
    float sd = max(dot(rf, uSun), 0.0);
    sky += uSunCol * (pow(sd, 6.0) * 0.6 + pow(sd, 90.0) * 6.0);
    // blue -> amber dichroic coating across the glass, a soft diagonal sheen band, and a thin dark edge
    float band = smoothstep(0.25, 0.5, vUv.x * 0.6 + vUv.y) * (1.0 - smoothstep(0.62, 0.95, vUv.x * 0.6 + vUv.y));
    vec3 coat = mix(vec3(0.30, 0.50, 0.95), vec3(1.0, 0.62, 0.28), clamp(fres * 2.2 + vUv.y * 0.75 - 0.15, 0.0, 1.0));
    vec2 e = abs(vUv - 0.5) * 2.0; float edge = smoothstep(0.90, 1.0, max(e.x, e.y));
    float refl = 0.12 + 0.60 * fres + 0.07 * band;
    // faint emitter glow that stays visible off-axis (what you see of a powered sight from the hip)
    vec2 eg = (vUv - vec2(0.5, 0.16)) * vec2(1.0, 1.6); retCol += vec3(1.0, 0.10, 0.04) * 0.20 * exp(-dot(eg, eg) * 60.0) * (1.0 - smoothstep(0.985, 0.9995, k));
    vec3 col = (sky * 1.5 + vec3(0.03, 0.035, 0.045)) * coat * refl * (1.0 - edge) + retCol;
    float alpha = clamp(0.20 + 0.32 * fres + 0.05 * band + 0.6 * edge, 0.0, 0.94);
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`
        }),
        o = new THREE.Mesh(n, s);
    return o.renderOrder = 5, o
}

export function N_(): THREE.Mesh {
    const i: number[] = [],
        e: number[] = [],
        t: number[] = [],
        n: number[] = [],
        s = (d: Vec3Tuple, v: Vec3Tuple, g: Vec3Tuple, x: Vec3Tuple, y: number): void => {
            let b = i.length / 3;
            for (let m of [d, v, g, x]) i.push(m[0], m[1], m[2]);
            e.push(0, 0, 1, 0, 1, 1, 0, 1);
            for (let m = 0; m < 4; m++) t.push(y);
            n.push(b, b + 1, b + 2, b, b + 2, b + 3)
        };
    s([-.13, -.13, -.03], [.13, -.13, -.03], [.13, .13, -.03], [-.13, .13, -.03], 0), s([-.13 * .7, -.13 * .7, -.09], [.13 * .7, -.13 * .7, -.09], [.13 * .7, .13 * .7, -.09], [-.13 * .7, .13 * .7, -.09], 0);
    let r = .065,
        a = .34;
    s([-r, 0, .01], [r, 0, .01], [r, 0, -a], [-r, 0, -a], 1), s([0, -r, .01], [0, r, .01], [0, r, -a], [0, -r, -a], 1);
    let l = .17,
        c = .05,
        u = .035;
    s([-l, -c, u], [l, -c, u], [l, c, u], [-l, c, u], 2), s([-l, 0, u + c], [l, 0, u + c], [l, 0, u - c], [-l, 0, u - c], 2), s([-.05, -.05, -.01], [.05, -.05, -.01], [.05, .05, -.01], [-.05, .05, -.01], 3), s([-.03, -.03, .02], [.03, -.03, .02], [.03, .03, .02], [-.03, .03, .02], 4);
    let h = new THREE.BufferGeometry;
    h.setAttribute("position", new THREE.Float32BufferAttribute(i, 3)), h.setAttribute("uv", new THREE.Float32BufferAttribute(e, 2)), h.setAttribute("aType", new THREE.Float32BufferAttribute(t, 1)), h.setIndex(n);
    let f = new THREE.ShaderMaterial({
            transparent: !0,
            depthWrite: !1,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
            uniforms: {
                uSeed: {
                    value: 0
                },
                uInt: {
                    value: 0
                },
                uHeat: {
                    value: 0
                },
                uJet: {
                    value: 1
                }
            },
            vertexShader: `attribute float aType; varying vec2 vUv; varying float vType;
  void main(){ vUv = uv; vType = aType; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
            fragmentShader: `varying vec2 vUv; varying float vType; uniform float uSeed, uInt, uHeat, uJet;
  float h1(float n){ return fract(sin(n * 127.1 + uSeed * 311.7) * 43758.5453); }
  void main(){
    vec2 p = vUv * 2.0 - 1.0; float r = length(p), a = atan(p.y, p.x); float I = 0.0; vec3 tintc = vec3(1.0, 0.50, 0.16);
    if (vType < 0.5) {
      float n1 = 3.0 + floor(h1(1.0) * 3.0), n2 = 5.0 + floor(h1(2.0) * 4.0);
      float pet = pow(abs(cos(a * n1 * 0.5 + h1(3.0) * 6.283)), 5.0) * (0.55 + 0.45 * h1(4.0));
      pet += pow(abs(cos(a * n2 * 0.5 + h1(5.0) * 6.283)), 14.0) * 0.55;
      float reach = 0.35 + 0.65 * pet;
      I = (0.25 + pet) * smoothstep(reach, reach * 0.15, r) * (0.75 + 0.25 * sin(r * 26.0 + h1(6.0) * 20.0));
    } else if (vType < 1.5) {
      float y = vUv.y, x = p.x * (1.0 + 0.5 * sin(y * 17.0 + h1(7.0) * 30.0) * y);
      float wdt = mix(0.20, 0.75, smoothstep(0.0, 0.35, y)) * (1.0 - y * 0.75);
      I = exp(-x * x / (wdt * wdt * 0.35)) * pow(1.0 - y, 1.4) * (0.7 + 0.3 * sin(y * 31.0 + h1(8.0) * 9.0)) * 0.9;
    } else if (vType < 2.5) {
      float u = abs(p.x), len = 0.55 + 0.45 * h1(9.0 + step(0.0, p.x));
      float wv = p.y * (1.0 + u * 3.0) + 0.12 * sin(u * 14.0 + h1(10.0) * 20.0) * u;
      I = exp(-wv * wv * 22.0) * smoothstep(len, 0.06, u) * smoothstep(0.02, 0.10, u) * 0.85 * uJet;
    } else if (vType < 3.5) {
      I = exp(-r * r * 5.0) * 2.4 * smoothstep(1.0, 0.6, r); tintc = vec3(1.0, 0.82, 0.58);
    } else {
      gl_FragColor = vec4(vec3(1.0, 0.28, 0.06) * exp(-r * r * 4.0) * smoothstep(1.0, 0.5, r) * uHeat, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      return;
    }
    vec3 col = mix(tintc, vec3(1.0, 0.90, 0.70), clamp(I * I * 0.7, 0.0, 1.0)) * I * uInt;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`
        }),
        p = new THREE.Mesh(h, f);
    return p.renderOrder = 10, p.frustumCulled = !1, p
}

export {
  mi as PAC9_SPECS,
  w_ as buildPac9Rifle,
  hm as PAC9_STENCIL_REGIONS,
  TC as buildPac9StencilSheet,
  F_ as buildPac9MarkingsMesh,
  U_ as buildPac9OpticLens,
  N_ as buildPac9MuzzleFlash,
};
