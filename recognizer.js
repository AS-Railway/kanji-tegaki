// 手書き漢字の認識エンジン。筆順どおりの照合（続け字に対応）と、筆順を問わない照合の良いほうを使う。
(function (root) {
  const N = 8, D = N * 2;

  // 折れ線を N 点に等間隔で取り直す
  function resample(p) {
    const out = new Float32Array(D), len = [0];
    for (let i = 1; i < p.length; i++) len.push(len[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const total = len[len.length - 1];
    for (let k = 0, j = 0; k < N; k++) {
      const s = total * k / (N - 1);
      while (j < p.length - 2 && len[j + 1] < s) j++;
      const a = p[j], b = p[Math.min(j + 1, p.length - 1)];
      const seg = (len[j + 1] - len[j]) || 1, f = Math.min(1, Math.max(0, (s - len[j]) / seg));
      out[k * 2] = a[0] + f * (b[0] - a[0]);
      out[k * 2 + 1] = a[1] + f * (b[1] - a[1]);
    }
    return out;
  }

  // 文字全体を、縦横比をほぼ保ったまま 0〜1 の枠に収める
  function normalize(f) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < f.length; i += 2) {
      x0 = Math.min(x0, f[i]); x1 = Math.max(x1, f[i]);
      y0 = Math.min(y0, f[i + 1]); y1 = Math.max(y1, f[i + 1]);
    }
    const w = x1 - x0, h = y1 - y0, m = Math.max(w, h) || 1;
    // 細長い字（一など）はそのまま、ふつうの字は縦横比の差をならす
    const soft = r => r < .3 ? r : r + (1 - r) * .5 * Math.min(1, (r - .3) / .3);
    const sx = w ? soft(w / m) / w : 0, sy = h ? soft(h / m) / h : 0;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    for (let i = 0; i < f.length; i += 2) {
      f[i] = .5 + (f[i] - cx) * sx;
      f[i + 1] = .5 + (f[i + 1] - cy) * sy;
    }
    return f;
  }

  // 連続する画を 1 本につなげた形
  function joined(f, from, count) {
    const p = [];
    for (let i = from * N; i < (from + count) * N; i++) p.push([f[i * 2], f[i * 2 + 1]]);
    return resample(p);
  }

  // 2 画の違い：位置の差＋向きの差
  function dist(a, ao, b, bo) {
    let pos = 0;
    for (let i = 0; i < D; i += 2) {
      const dx = a[ao + i] - b[bo + i], dy = a[ao + i + 1] - b[bo + i + 1];
      pos += Math.sqrt(dx * dx + dy * dy);
    }
    let ax = a[ao + D - 2] - a[ao], ay = a[ao + D - 1] - a[ao + 1];
    let bx = b[bo + D - 2] - b[bo], by = b[bo + D - 1] - b[bo + 1];
    const dv = Math.hypot(ax - bx, ay - by);
    return pos / N + .3 * dv;
  }

  const GAP = .42, JOIN = .05;

  // 筆順どおりの照合。1画↔続けて書いた2〜3画、書き落としも許す
  function ordered(u, n, uj, t, m, tj, D0) {
    const W = m + 1, c = new Float32Array((n + 1) * W).fill(1e9);
    c[0] = 0;
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
      const v = c[i * W + j];
      if (v > 1e8) continue;
      const put = (a, b, x) => { const k = a * W + b; if (v + x < c[k]) c[k] = v + x; };
      if (i < n) put(i + 1, j, GAP);
      if (j < m) put(i, j + 1, GAP);
      if (i < n && j < m) {
        put(i + 1, j + 1, D0[i * m + j]);
        if (j + 1 < m) put(i + 1, j + 2, JOIN + 1.5 * dist(u, i * D, tj(j, 2), 0));
        if (j + 2 < m) put(i + 1, j + 3, 2 * JOIN + 2 * dist(u, i * D, tj(j, 3), 0));
        if (i + 1 < n) put(i + 2, j + 1, JOIN + 1.5 * dist(uj[i], 0, t, j * D));
      }
    }
    return c[n * W + m];
  }

  // 筆順を問わない照合（ハンガリアン法）
  function unordered(D0, n, m) {
    const flip = n > m, r = flip ? m : n, s = flip ? n : m;
    const at = flip ? (i, j) => D0[j * m + i] : (i, j) => D0[i * m + j];
    const u = new Float64Array(r + 1), v = new Float64Array(s + 1), p = new Int32Array(s + 1), way = new Int32Array(s + 1);
    for (let i = 1; i <= r; i++) {
      p[0] = i;
      let j0 = 0;
      const mn = new Float64Array(s + 1).fill(1e9), used = new Uint8Array(s + 1);
      do {
        used[j0] = 1;
        const i0 = p[j0];
        let d = 1e9, j1 = 0;
        for (let j = 1; j <= s; j++) if (!used[j]) {
          const cur = at(i0 - 1, j - 1) - u[i0] - v[j];
          if (cur < mn[j]) { mn[j] = cur; way[j] = j0; }
          if (mn[j] < d) { d = mn[j]; j1 = j; }
        }
        for (let j = 0; j <= s; j++) if (used[j]) { u[p[j]] += d; v[j] -= d; } else mn[j] -= d;
        j0 = j1;
      } while (p[j0]);
      do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
    }
    return -v[0] + (s - r) * GAP;
  }

  // rows: [漢字, 符号化した画, 新聞頻度順位, 学年]
  function load(rows) {
    return rows.map(([k, e, freq, grade]) => {
      const f = new Float32Array(e.length);
      for (let i = 0; i < e.length; i++) { const c = e.charCodeAt(i); f[i] = (c > 92 ? c - 36 : c - 35) / 90; }
      normalize(f);
      // よく使う字をわずかに優先
      const prior = freq ? .018 * freq / 2500 : grade ? .02 : .034;
      return { k, f, m: e.length / D, prior, grade, cache: {} };
    });
  }

  // 書いた線を 1 画 8 点の文字列にする（データファイルと同じ形式）
  function encode(strokes) {
    const pts = strokes.map(resample), all = pts.flatMap(p => [...p]);
    const xs = all.filter((_, i) => !(i % 2)), ys = all.filter((_, i) => i % 2);
    const x0 = Math.min(...xs), y0 = Math.min(...ys), m = Math.max(Math.max(...xs) - x0, Math.max(...ys) - y0) || 1;
    return all.map((v, i) => {
      const c = 35 + Math.round((v - (i % 2 ? y0 : x0)) / m * 90);
      return String.fromCharCode(c >= 92 ? c + 1 : c);
    }).join('');
  }

  // 実際の手書き [漢字, 符号化した画] を、お手本に並べて使える形にする
  function loadMine(rows, db) {
    const base = new Map(db.map(t => [t.k, t]));
    return load(rows).map(t => {
      const b = base.get(t.k);
      if (!b) return t; // お手本がなかった字は、ここで初めて候補に加わる
      return { ...t, prior: b.prior - .01, grade: b.grade };
    });
  }

  // 保存した線「x,y x,y|x,y …」を点の並びに戻す
  const unpack = t => t.split('|').map(q => q.split(' ').map(p => p.split(',').map(Number)));

  function recognize(strokes, db, limit = 24) {
    const n = strokes.length;
    if (!n) return [];
    const u = new Float32Array(n * D);
    strokes.forEach((s, i) => u.set(resample(s), i * D));
    normalize(u);
    const uj = [];
    for (let i = 0; i + 1 < n; i++) uj.push(joined(u, i, 2));
    const lo = n - Math.max(1, Math.round(n * .15)), hi = n + Math.max(2, Math.ceil(n * .6));
    // まず大まかな近さで候補を絞り、残りだけをていねいに照合する
    const rough = [];
    for (const t of db) {
      const m = t.m;
      if (m < lo || m > hi) continue;
      const D0 = new Float32Array(n * m), col = new Float32Array(m).fill(1e9);
      let sum = 0;
      for (let i = 0; i < n; i++) {
        let best = 1e9;
        for (let j = 0; j < m; j++) {
          const d = D0[i * m + j] = dist(u, i * D, t.f, j * D);
          if (d < best) best = d;
          if (d < col[j]) col[j] = d;
        }
        sum += best;
      }
      let cs = 0;
      for (let j = 0; j < m; j++) cs += Math.min(col[j], GAP);
      rough.push({ t, D0, r: sum / n + cs / m + t.prior });
    }
    rough.sort((a, b) => a.r - b.r);
    const res = [];
    for (const { t, D0 } of rough.slice(0, 400)) {
      const m = t.m;
      const free = Math.abs(n - m) <= 2 ? unordered(D0, n, m) * 1.04 + .02 * n : 1e9;
      const tj = (j, c) => t.cache[j * 4 + c] || (t.cache[j * 4 + c] = joined(t.f, j, c));
      const cost = Math.min(free, ordered(u, n, uj, t.f, m, tj, D0));
      res.push({ k: t.k, m, grade: t.grade, score: cost / Math.max(n, m) + t.prior });
    }
    const seen = new Set();
    return res.sort((a, b) => a.score - b.score).filter(r => !seen.has(r.k) && seen.add(r.k)).slice(0, limit);
  }

  root.Tegaki = { load, loadMine, encode, unpack, recognize };
})(typeof self !== 'undefined' ? self : globalThis);
