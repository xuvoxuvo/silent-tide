/* Report 02: Pure-JS 44.1kHz WebAudio DSP mini synthesizer & waveform visualizer (zero external audio files) */
(function () {
  'use strict';

  var audioCtx = null;

  function mulberry32(seed) {
    var s = seed >>> 0;
    return function () {
      s |= 0;
      s = (s + 1831565813) | 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function biquadCoeffs(type, freq, q, sr) {
    var w = (Math.PI * 2 * Math.max(10, Math.min(freq, sr * 0.47))) / sr;
    var cs = Math.cos(w);
    var sn = Math.sin(w);
    var alpha = sn / (2 * q);
    var b0, b1, b2;
    var a0 = 1 + alpha;
    var a1 = -2 * cs;
    var a2 = 1 - alpha;
    if (type === 'lp') {
      b0 = (1 - cs) / 2;
      b1 = 1 - cs;
      b2 = b0;
    } else if (type === 'hp') {
      b0 = (1 + cs) / 2;
      b1 = -(1 + cs);
      b2 = b0;
    } else {
      b0 = alpha;
      b1 = 0;
      b2 = -alpha;
    }
    return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
  }

  function filterBiquad(buf, type, freq, q, sr) {
    var c = biquadCoeffs(type, freq, q, sr);
    var z1 = 0;
    var z2 = 0;
    for (var i = 0; i < buf.length; i++) {
      var x = buf[i];
      var y = c[0] * x + z1;
      z1 = c[1] * x - c[3] * y + z2;
      z2 = c[2] * x - c[4] * y;
      buf[i] = y;
    }
    return buf;
  }

  function modalResonator(sr, dur, modes, rng) {
    var out = new Float32Array(Math.round(sr * dur));
    for (var m = 0; m < modes.length; m++) {
      var f = modes[m][0];
      var tau = modes[m][1];
      var amp = modes[m][2];
      var ph = rng() * Math.PI * 2;
      var dw = (Math.PI * 2 * f) / sr;
      for (var i = 0; i < out.length; i++) {
        out[i] += Math.sin(ph + dw * i) * Math.exp(-(i / sr) / tau) * amp;
      }
    }
    return out;
  }

  function softClip(buf, drive) {
    var norm = 1 / Math.tanh(drive);
    for (var i = 0; i < buf.length; i++) {
      buf[i] = Math.tanh(buf[i] * drive) * norm;
    }
    return buf;
  }

  function normalizePeak(buf, targetPeak) {
    var max = 0;
    for (var i = 0; i < buf.length; i++) {
      var a = Math.abs(buf[i]);
      if (a > max) max = a;
    }
    if (max > 0) {
      var k = targetPeak / max;
      for (var j = 0; j < buf.length; j++) buf[j] *= k;
    }
    return buf;
  }

  function synthPatch(kind, sr) {
    var rng = mulberry32(4207);
    var i, t, out;

    if (kind === 'rifle') {
      out = new Float32Array(Math.round(sr * 0.34));
      var n1 = new Float32Array(out.length);
      var n2 = new Float32Array(out.length);
      for (i = 0; i < out.length; i++) {
        t = i / sr;
        var white = rng() * 2 - 1;
        n1[i] = white * Math.exp(-t / 0.012);
        n2[i] = white * (1 - Math.exp(-t / 0.0012)) * Math.exp(-t / 0.042);
      }
      filterBiquad(n1, 'hp', 2400, 0.8, sr);
      filterBiquad(n2, 'bp', 760, 1.8, sr);
      var ph = 0;
      var bolt = modalResonator(sr, 0.06, [[2150, 0.007, 1], [3420, 0.006, 0.7], [5230, 0.004, 0.5]], rng);
      for (i = 0; i < out.length; i++) {
        t = i / sr;
        var fSweep = 160 * Math.pow(45 / 160, Math.min(1, t / 0.11));
        ph += (Math.PI * 2 * fSweep) / sr;
        var thump = Math.sin(ph) * Math.exp(-t / 0.03);
        var clack = i >= Math.round(sr * 0.034) && i - Math.round(sr * 0.034) < bolt.length ? bolt[i - Math.round(sr * 0.034)] * 0.25 : 0;
        out[i] = n1[i] * 2.2 + n2[i] * 1.4 + thump * 0.7 + clack;
      }
      softClip(out, 1.5);
      return {
        pcm: normalizePeak(out, 0.88),
        desc: 'KR() 枪声合成：4 层带通/高通噪声 + 160→45Hz 指数扫频胸腔撞击 + 0.034s 金属枪机模态共振 + tanh 饱和。'
      };
    }

    if (kind === 'shell') {
      out = new Float32Array(Math.round(sr * 0.45));
      var rng2 = mulberry32(7919);
      var offsets = [0, 0.11, 0.185, 0.24];
      for (var b = 0; b < offsets.length; b++) {
        var ping = modalResonator(sr, 0.09, [[4850 + b * 120, 0.012, 1], [7420, 0.008, 0.65], [10800, 0.005, 0.4]], rng2);
        var startIdx = Math.round(offsets[b] * sr);
        var amp = Math.pow(0.58, b);
        for (i = 0; i < ping.length && startIdx + i < out.length; i++) out[startIdx + i] += ping[i] * amp;
      }
      return {
        pcm: normalizePeak(out, 0.78),
        desc: '黄铜弹壳落地弹性序列：4850Hz / 7420Hz / 10.8kHz 三阶正弦模态敲击按物理衰减间隔重触发。'
      };
    }

    if (kind === 'rain') {
      out = new Float32Array(Math.round(sr * 0.7));
      for (i = 0; i < out.length; i++) {
        t = i / sr;
        var env = Math.min(1, t / 0.05) * Math.min(1, (0.7 - t) / 0.08);
        out[i] = (rng() * 2 - 1) * env;
      }
      filterBiquad(out, 'bp', 1450, 0.75, sr);
      return {
        pcm: normalizePeak(out, 0.5),
        desc: '雨夜白噪带通滤波：随机白噪声经过 1450Hz 中心带通滤波器（Biquad IIR），形成雨滴打在钢皮与柏油上的连续质感。'
      };
    }

    out = new Float32Array(Math.round(sr * 0.48));
    var sparks = new Float32Array(out.length);
    var p2 = 0;
    for (i = 0; i < out.length; i++) {
      t = i / sr;
      sparks[i] = (rng() * 2 - 1) * Math.exp(-t / 0.12);
      var f = 280 * Math.pow(52 / 280, Math.min(1, t / 0.35));
      p2 += (Math.PI * 2 * f) / sr;
      out[i] = Math.sin(p2) * Math.exp(-t / 0.16) * 0.85;
    }
    filterBiquad(sparks, 'bp', 1800, 1.4, sr);
    for (i = 0; i < out.length; i++) out[i] += sparks[i] * 1.4;
    softClip(out, 1.8);
    return {
      pcm: normalizePeak(out, 0.85),
      desc: '中继切爆 / 凿岩冲击脉冲：280→52Hz 电磁低频降调 + 1800Hz 电弧火花噪声脉冲 + tanh 软削波限幅。'
    };
  }

  function drawWaveform(canvas, pcm) {
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var w = canvas.width;
    var h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0d131a';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    var step = Math.max(1, Math.floor(pcm.length / w));
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (var x = 0; x < w; x++) {
      var start = x * step;
      var min = 1;
      var max = -1;
      for (var k = 0; k < step && start + k < pcm.length; k++) {
        var v = pcm[start + k];
        if (v < min) min = v;
        if (v > max) max = v;
      }
      var y1 = (1 - max) * 0.45 * h + 0.05 * h;
      var y2 = (1 - min) * 0.45 * h + 0.05 * h;
      ctx.moveTo(x + 0.5, y1);
      ctx.lineTo(x + 0.5, y2);
    }
    ctx.stroke();
  }

  function playBuffer(pcm, sr) {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      var buf = audioCtx.createBuffer(1, pcm.length, sr);
      buf.getChannelData(0).set(pcm);
      var src = audioCtx.createBufferSource();
      src.buffer = buf;
      src.connect(audioCtx.destination);
      src.start();
    } catch (err) {
      // Ignore autoplay blocks in headless checks
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    var canvas = document.getElementById('dsp-canvas');
    var descEl = document.getElementById('dsp-desc');
    var statsEl = document.getElementById('dsp-stats');
    var btns = document.querySelectorAll('.dsp-btn');
    var sr = 44100;

    function trigger(kind, shouldPlay) {
      for (var i = 0; i < btns.length; i++) {
        btns[i].classList.toggle('active', btns[i].getAttribute('data-synth') === kind);
      }
      var t0 = performance.now();
      var res = synthPatch(kind, sr);
      var ms = (performance.now() - t0).toFixed(2);
      drawWaveform(canvas, res.pcm);
      if (descEl) descEl.textContent = res.desc;
      if (statsEl) statsEl.textContent = sr + ' Hz · ' + res.pcm.length + ' 样本 (' + (res.pcm.length / sr * 1000).toFixed(0) + 'ms) · 合成耗时 ' + ms + 'ms';
      if (shouldPlay) playBuffer(res.pcm, sr);
    }

    for (var i = 0; i < btns.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          trigger(btn.getAttribute('data-synth'), true);
        });
      })(btns[i]);
    }

    trigger('rifle', false);
  });
})();
