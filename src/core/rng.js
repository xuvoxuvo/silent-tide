/**
 * Deterministic Mulberry32 PRNG and scalar math helpers (clamp, lerp, saturate, smoothstep, damp).
 * 确定性伪随机数生成器与常用标量数学工具。
 */


function il(i = 1337) {
    let e = i >>> 0,
        t = () => {
            e |= 0, e = e + 1831565813 | 0;
            let n = Math.imul(e ^ e >>> 15, 1 | e);
            return n = n + Math.imul(n ^ n >>> 7, 61 | n) ^ n, ((n ^ n >>> 14) >>> 0) / 4294967296
        };
    return t.range = (n, s) => n + (s - n) * t(), t.int = (n, s) => Math.floor(n + (s - n + 1) * t()), t.pick = n => n[Math.floor(t() * n.length)], t.sign = () => t() < .5 ? -1 : 1, t.fork = () => il(Math.floor(t() * 4294967296)), t
}

var Zn = (i, e, t) => Math.min(t, Math.max(e, i)),
    bi = (i, e, t) => i + (e - i) * t,
    Fo = i => Math.min(1, Math.max(0, i)),
    sl = (i, e, t) => {
        let n = Fo((t - i) / (e - i));
        return n * n * (3 - 2 * n)
    },
    kn = (i, e, t, n) => e + (i - e) * Math.exp(-t * n);

export { Fo, Zn, bi, il, kn, sl, il as createRng, Zn as clamp, bi as lerp, Fo as saturate, sl as smoothstep, kn as damp };
