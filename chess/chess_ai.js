/* chess_ai.js — "bộ não" máy cờ cho Bon's Chess (13l, Nam 12-05: «tạo NPC để chơi với máy, chọn elo 600 – 2000»).
   Luật PHẢI khớp chess_core.js (tường bỏ qua ô, Vua không qua tường, quân tự chế, nhiều Vua) — tools/test_ai.js so perft
   với chess_core trên vị trí chuẩn + vị trí ngẫu nhiên. Bàn có thẻ luật (ability) / quân đang đi tiếp (pending): nước gốc
   lấy từ chess_core.legalMoves (đúng luật thẻ), phía sau tính bằng bàn nhanh này (bỏ qua thẻ).
   Xúc xắc: ăn quân coi như thắng (như perft assume:'win').
   Chạy được: trình duyệt (window.ChessAI), Web Worker (tự nạp chess_core.js, nhận {S, elo}), node (require). */
(function (root, factory) {
  const isWorker = typeof importScripts === 'function' && typeof window === 'undefined' && typeof module === 'undefined';
  if (isWorker && !root.ChessCore) importScripts('chess_core.js');
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./chess_core.js'));
  else root.ChessAI = factory(root.ChessCore);
  if (isWorker) {
    root.onmessage = function (e) {
      const d = e.data || {};
      let out;
      try { out = root.ChessAI.think(d.S, { elo: d.elo, seed: d.seed, vary: d.vary }); out.ok = true; }
      catch (err) { out = { ok: false, err: String(err && err.stack || err) }; }
      out.req = d.req;
      root.postMessage(out);
    };
  }
}(typeof self !== 'undefined' ? self : this, function (Core) {
  'use strict';

  const PAWN = 1, KNIGHT = 2, BISHOP = 3, ROOK = 4, QUEEN = 5, KING = 6, CUST = 7;
  const TCODE = { p: 1, n: 2, b: 3, r: 4, q: 5, k: 6, x: 7 };
  const TCHAR = ' pnbrqkx';
  const N_OFF = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  const K_OFF = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];   // 0-3 thẳng, 4-7 chéo
  const onB = (f, r) => f >= 0 && f < 8 && r >= 0 && r < 8;
  const dirIdx = (df, dr) => { for (let i = 0; i < 8; i++) if (DIRS[i][0] === df && DIRS[i][1] === dr) return i; return -1; };

  // mã nước đi: from | to<<6 | flag<<12 | promo<<16   (flag 1 = bắt qua đường, 2 = bước đôi, 4 = nhập thành cánh Vua, 8 = cánh Hậu)
  // promo: 0 không, 2..5 = n b r q, 8 + i = quân tự chế thứ i trong S.customDefs
  const F_EP = 1, F_DBL = 2, F_OO = 4, F_OOO = 8;
  const mFrom = m => m & 63, mTo = m => (m >> 6) & 63, mFlag = m => (m >> 12) & 15, mPromo = m => (m >> 16) & 255;

  const MATE = 30000, INF = 32000;
  const VAL = [0, 100, 320, 330, 500, 900, 0, 0];

  /* ---------- bảng điểm vị trí (simplified evaluation, Michniewski) — hàng 8 → hàng 1, nhìn từ phía Trắng ---------- */
  const PST_SRC = {
    1: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5,
      0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
    2: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30,
      -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
    3: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10,
      -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
    4: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5,
      -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
    5: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5,
      0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
    6: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30,
      -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
    16: [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30,
      -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50]
  };
  // PST[t][color][sq] (sq 0 = a1); t 16 = Vua tàn cuộc; quân tự chế dùng bảng Mã
  const PST = {};
  for (const k in PST_SRC) {
    const src = PST_SRC[k], w = new Int16Array(64), b = new Int16Array(64);
    for (let s = 0; s < 64; s++) { w[s] = src[(7 - (s >> 3)) * 8 + (s & 7)]; b[s] = src[(s >> 3) * 8 + (s & 7)]; }
    PST[k] = [w, b];
  }
  PST[7] = PST[2];

  /* ---------- số ngẫu nhiên có hạt (để bộ thử lặp lại được) ---------- */
  function mulberry(seed) {
    let a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  /* ================= BÀN NHANH ================= */
  function build(S) {
    const e = {
      pc: new Uint8Array(64), dx: new Uint8Array(64), mv: new Uint8Array(64), wall: new Uint8Array(64),
      side: S.turn === 'w' ? 0 : 1, ep: S.ep | 0, defs: [], kings: [[], []], ncust: 0,
      h1: 0, h2: 0
    };
    if (S.ep === undefined || S.ep === null) e.ep = -1;
    for (let q = 0; q < 64; q++) e.wall[q] = S.walls && S.walls[q] ? 1 : 0;
    const defIdx = new Map();
    const addDef = d => {
      if (!d) return 0;
      const key = d.id + '|' + JSON.stringify(d.move) + '|' + JSON.stringify(d.attack);
      if (defIdx.has(key)) return defIdx.get(key);
      defIdx.set(key, e.defs.length); e.defs.push(d); return e.defs.length - 1;
    };
    e.promoDefs = [];
    for (const d of S.customDefs || []) e.promoDefs.push(addDef(d));
    for (let s = 0; s < 64; s++) {
      const p = S.board[s];
      if (!p) continue;
      const t = TCODE[p.t], c = p.c === 'w' ? 0 : 1;
      e.pc[s] = t | (c << 3);
      e.mv[s] = p.moved ? 1 : 0;
      if (t === CUST) { e.dx[s] = addDef(p.def); e.ncust++; }
      if (t === KING) e.kings[c].push(s);
    }
    e.had = e.kings.map(k => k.length > 0);   // bản 19: Bon xếp bàn không có Vua Trắng → bên đó chưa từng có Vua, không phải «mất Vua cuối»
    prepTables(e);
    prepZobrist(e);
    e.h1 = 0; e.h2 = 0;
    for (let s = 0; s < 64; s++) if (e.pc[s]) { const k = zkey(e, s); e.h1 ^= e.z1[k]; e.h2 ^= e.z2[k]; }
    if (e.side) { e.h1 ^= e.zs1; e.h2 ^= e.zs2; }
    if (e.ep >= 0) { e.h1 ^= e.ze1[e.ep]; e.h2 ^= e.ze2[e.ep]; }
    // ngăn xếp hoàn tác
    const M = 512;
    e.uCap = new Uint8Array(M); e.uCapDx = new Uint8Array(M); e.uCapMv = new Uint8Array(M); e.uCapSq = new Int8Array(M);
    e.uEp = new Int8Array(M); e.uMv = new Uint8Array(M); e.uH1 = new Int32Array(M); e.uH2 = new Int32Array(M);
    e.uPc = new Uint8Array(M); e.uDx = new Uint8Array(M); e.uRmv = new Uint8Array(M);
    e.sp = 0;
    e.hist1 = new Int32Array(1024); e.hist2 = new Int32Array(1024); e.hp = 0;
    return e;
  }

  // ô đáp đi MỘT PHÁT — y hệt landOf của chess_core (tường bỏ qua khi đi thẳng/chéo, kiểu Mã không đáp lên tường)
  function landOf(e, s, df, dr) {
    const a = Math.abs(df), b = Math.abs(dr);
    if (a && b && a !== b) { const f = (s & 7) + df, r = (s >> 3) + dr; return onB(f, r) && !e.wall[r * 8 + f] ? r * 8 + f : -1; }
    const n = Math.max(a, b), sf = Math.sign(df), sr = Math.sign(dr);
    let q = s;
    for (let i = 0; i < n && q >= 0; i++) {
      let f = q & 7, r = q >> 3;
      do { f += sf; r += sr; if (!onB(f, r)) { q = -1; break; } } while (e.wall[r * 8 + f]);
      if (q >= 0) q = r * 8 + f;
    }
    return q;
  }

  function prepTables(e) {
    e.skip1 = [];                                       // skip1[d][s] = 1 bước hướng d, bỏ qua tường
    for (let d = 0; d < 8; d++) { const a = new Int8Array(64); for (let s = 0; s < 64; s++) a[s] = landOf(e, s, DIRS[d][0], DIRS[d][1]); e.skip1.push(a); }
    e.ray = [];                                         // ray[d][s] = các ô không phải tường theo hướng d (quân lướt)
    for (let d = 0; d < 8; d++) {
      const arr = [];
      for (let s = 0; s < 64; s++) {
        const out = []; let f = (s & 7) + DIRS[d][0], r = (s >> 3) + DIRS[d][1];
        while (onB(f, r)) { if (!e.wall[r * 8 + f]) out.push(r * 8 + f); f += DIRS[d][0]; r += DIRS[d][1]; }
        arr.push(Int8Array.from(out));
      }
      e.ray.push(arr);
    }
    e.knight = []; e.king = [];
    for (let s = 0; s < 64; s++) {
      const kn = [], kg = [];
      for (const [df, dr] of N_OFF) { const t = landOf(e, s, df, dr); if (t >= 0) kn.push(t); }
      for (const [df, dr] of K_OFF) { const f = (s & 7) + df, r = (s >> 3) + dr; if (onB(f, r) && !e.wall[r * 8 + f]) kg.push(r * 8 + f); }
      e.knight.push(Int8Array.from(kn)); e.king.push(Int8Array.from(kg));
    }
    // quân tự chế: cust[def][color][s] = { ms: ô đi một phát, as: ô ăn một phát, mr: tia đi, ar: tia ăn }
    e.cust = []; e.custVal = [];
    for (const d of e.defs) {
      const byC = [];
      for (let c = 0; c < 2; c++) {
        const sgn = c === 0 ? 1 : -1, bySq = [];
        for (let s = 0; s < 64; s++) {
          const o = { ms: [], as: [], mr: [], ar: [] };
          const walk = (list, single, rays) => {
            for (const st of list || []) {
              const df = st[0] * sgn, dr = st[1] * sgn;
              if (!st[2]) { const t = landOf(e, s, df, dr); if (t >= 0) single.push(t); continue; }
              const out = []; let f = (s & 7) + df, r = (s >> 3) + dr;
              while (onB(f, r)) { if (!e.wall[r * 8 + f]) out.push(r * 8 + f); f += df; r += dr; }
              if (out.length) rays.push(Int8Array.from(out));
            }
          };
          walk(d.move, o.ms, o.mr); walk(d.attack, o.as, o.ar);
          bySq.push(o);
        }
        byC.push(bySq);
      }
      e.cust.push(byC);
      let v = 30;
      for (const st of d.attack || []) v += st[2] ? 90 : 35;
      for (const st of d.move || []) v += st[2] ? 30 : 10;
      e.custVal.push(Math.max(100, Math.min(1000, v)));
    }
  }

  function prepZobrist(e) {
    const rnd = mulberry(0x5eed1234);
    const n = 32 * (e.defs.length + 1) * 64;
    e.z1 = new Int32Array(n); e.z2 = new Int32Array(n);
    for (let i = 0; i < n; i++) { e.z1[i] = (rnd() * 4294967296) | 0; e.z2[i] = (rnd() * 4294967296) | 0; }
    e.zs1 = (rnd() * 4294967296) | 0; e.zs2 = (rnd() * 4294967296) | 0;
    e.ze1 = new Int32Array(64); e.ze2 = new Int32Array(64);
    for (let i = 0; i < 64; i++) { e.ze1[i] = (rnd() * 4294967296) | 0; e.ze2[i] = (rnd() * 4294967296) | 0; }
  }
  function zkey(e, s) {
    const p = e.pc[s], t = p & 7;
    const mvb = (t === KING || t === ROOK) && e.mv[s] ? 16 : 0;
    return ((p + mvb) + (t === CUST ? 32 * (e.dx[s] + 1) : 0)) * 64 + s;
  }
  const hx = (e, s) => { const k = zkey(e, s); e.h1 ^= e.z1[k]; e.h2 ^= e.z2[k]; };

  /* ---------- bị khống chế? (cho chiếu + nhập thành) ---------- */
  function attacked(e, sq, by) {
    const pc = e.pc;
    // Tốt: tốt của bên `by` ăn chéo tiến (dir); ngược lại từ sq đi chéo LÙI, bỏ qua tường
    const back = by === 0 ? [6, 7] : [4, 5];          // Trắng ăn lên → nhìn xuống (−1,−1)/(1,−1); Đen → (1,1)/(−1,1)
    const pw = PAWN | (by << 3);
    for (const d of back) { const q = e.skip1[d][sq]; if (q >= 0 && pc[q] === pw) return true; }
    const kn = KNIGHT | (by << 3), kg = KING | (by << 3);
    const K = e.knight[sq]; for (let i = 0; i < K.length; i++) if (pc[K[i]] === kn) return true;
    const G = e.king[sq]; for (let i = 0; i < G.length; i++) if (pc[G[i]] === kg) return true;
    const rq = ROOK | (by << 3), bq = BISHOP | (by << 3), qq = QUEEN | (by << 3);
    for (let d = 0; d < 8; d++) {
      const R = e.ray[d][sq];
      for (let i = 0; i < R.length; i++) {
        const p = pc[R[i]];
        if (!p) continue;
        if (p === qq || (d < 4 ? p === rq : p === bq)) return true;
        break;
      }
    }
    if (e.ncust) {
      const cu = CUST | (by << 3);
      for (let s = 0; s < 64; s++) {
        if (pc[s] !== cu) continue;
        const o = e.cust[e.dx[s]][by][s];
        for (let i = 0; i < o.as.length; i++) if (o.as[i] === sq) return true;
        for (const R of o.ar) for (let i = 0; i < R.length; i++) { const t = R[i]; if (t === sq) return true; if (pc[t]) break; }
      }
    }
    return false;
  }
  function inCheck(e, c) { return e.kings[c].length === 1 && attacked(e, e.kings[c][0], c ^ 1); }

  /* ---------- sinh nước (chưa lọc chiếu) ---------- */
  function gen(e, buf, base, capsOnly) {
    const pc = e.pc, us = e.side, them = us ^ 1;
    let n = base;
    const enemy = q => pc[q] && (pc[q] >> 3) === them;
    for (let s = 0; s < 64; s++) {
      const p = pc[s];
      if (!p || (p >> 3) !== us) continue;
      const t = p & 7;
      if (t === PAWN) {
        const dir = us === 0 ? 1 : -1, last = us === 0 ? 7 : 0, start = us === 0 ? 1 : 6;
        const fwd = us === 0 ? 1 : 3;                     // DIRS[1] = (0,1), DIRS[3] = (0,−1)
        const push = (to, fl, isCap) => {
          if ((to >> 3) === last) {
            buf[n++] = s | (to << 6) | (fl << 12) | (5 << 16);
            if (!capsOnly) {
              buf[n++] = s | (to << 6) | (fl << 12) | (4 << 16); buf[n++] = s | (to << 6) | (fl << 12) | (3 << 16); buf[n++] = s | (to << 6) | (fl << 12) | (2 << 16);
              for (let i = 0; i < e.promoDefs.length; i++) buf[n++] = s | (to << 6) | (fl << 12) | ((8 + i) << 16);
            }
          } else if (isCap || !capsOnly) buf[n++] = s | (to << 6) | (fl << 12);
        };
        const one = e.skip1[fwd][s];
        if (one >= 0 && !pc[one]) push(one, 0, false);
        if ((s >> 3) === start && one >= 0 && !capsOnly) {
          const two = e.skip1[fwd][one];
          if (two >= 0 && !pc[two] && !pc[one]) push(two, two === s + 16 * dir ? F_DBL : 0, false);
        }
        const caps = us === 0 ? [4, 5] : [6, 7];          // (1,1),(−1,1) / (−1,−1),(1,−1)
        for (const d of caps) {
          const to = e.skip1[d][s];
          if (to < 0) continue;
          if (pc[to]) { if ((pc[to] >> 3) === them) push(to, 0, true); }
          else if (to === e.ep && to === s + 8 * dir + DIRS[d][0]) {
            const v = to - 8 * dir;
            if (pc[v] === (PAWN | (them << 3))) push(to, F_EP, true);
          }
        }
      } else if (t === KNIGHT || t === KING) {
        const L = t === KNIGHT ? e.knight[s] : e.king[s];
        for (let i = 0; i < L.length; i++) { const to = L[i]; if (!pc[to]) { if (!capsOnly) buf[n++] = s | (to << 6); } else if ((pc[to] >> 3) === them) buf[n++] = s | (to << 6); }
        if (t === KING && !capsOnly) n = genCastles(e, s, buf, n);
      } else if (t === CUST) {
        const o = e.cust[e.dx[s]][us][s], b0 = n;
        const add = to => { for (let i = b0; i < n; i++) if (((buf[i] >> 6) & 63) === to) return; buf[n++] = s | (to << 6); };
        if (!capsOnly) {
          for (let i = 0; i < o.ms.length; i++) if (!pc[o.ms[i]]) add(o.ms[i]);
          for (const R of o.mr) for (let i = 0; i < R.length; i++) { if (pc[R[i]]) break; add(R[i]); }
        }
        for (let i = 0; i < o.as.length; i++) if (enemy(o.as[i])) add(o.as[i]);
        for (const R of o.ar) for (let i = 0; i < R.length; i++) { const q = R[i]; if (pc[q]) { if ((pc[q] >> 3) === them) add(q); break; } }
      } else {
        const d0 = t === ROOK ? 0 : t === BISHOP ? 4 : 0, d1 = t === ROOK ? 4 : 8;
        for (let d = d0; d < d1; d++) {
          const R = e.ray[d][s];
          for (let i = 0; i < R.length; i++) {
            const to = R[i];
            if (!pc[to]) { if (!capsOnly) buf[n++] = s | (to << 6); continue; }
            if ((pc[to] >> 3) === them) buf[n++] = s | (to << 6);
            break;
          }
        }
      }
    }
    return n;
  }
  function genCastles(e, s, buf, n) {
    const us = e.side, home = us === 0 ? 4 : 60, pc = e.pc, them = us ^ 1;
    if (e.mv[s] || s !== home) return n;
    if (attacked(e, s, them)) return n;
    const rk = ROOK | (us << 3);
    if (pc[home + 3] === rk && !e.mv[home + 3] && !pc[home + 1] && !pc[home + 2] && !e.wall[home + 1] && !e.wall[home + 2] &&
      !attacked(e, home + 1, them) && !attacked(e, home + 2, them)) buf[n++] = s | ((home + 2) << 6) | (F_OO << 12);
    if (pc[home - 4] === rk && !e.mv[home - 4] && !pc[home - 1] && !pc[home - 2] && !pc[home - 3] && !e.wall[home - 1] && !e.wall[home - 2] &&
      !attacked(e, home - 1, them) && !attacked(e, home - 2, them)) buf[n++] = s | ((home - 2) << 6) | (F_OOO << 12);
    return n;
  }

  /* ---------- đi / hoàn tác ---------- */
  function kingRemove(e, c, s) { const L = e.kings[c]; const i = L.indexOf(s); if (i >= 0) L.splice(i, 1); }
  function make(e, m) {
    const pc = e.pc, from = m & 63, to = (m >> 6) & 63, fl = (m >> 12) & 15, pr = (m >> 16) & 255, us = e.side, them = us ^ 1;
    const sp = e.sp++;
    e.uH1[sp] = e.h1; e.uH2[sp] = e.h2; e.uEp[sp] = e.ep; e.uMv[sp] = e.mv[from]; e.uPc[sp] = pc[from]; e.uDx[sp] = e.dx[from];
    e.hist1[e.hp] = e.h1; e.hist2[e.hp] = e.h2; e.hp++;
    const capSq = fl & F_EP ? to + (us === 0 ? -8 : 8) : (pc[to] ? to : -1);
    e.uCapSq[sp] = capSq;
    if (capSq >= 0) {
      e.uCap[sp] = pc[capSq]; e.uCapDx[sp] = e.dx[capSq]; e.uCapMv[sp] = e.mv[capSq];
      hx(e, capSq);
      const ct = pc[capSq] & 7;
      if (ct === KING) kingRemove(e, them, capSq);
      if (ct === CUST) e.ncust--;
      pc[capSq] = 0; e.dx[capSq] = 0; e.mv[capSq] = 0;
    }
    if (e.ep >= 0) { e.h1 ^= e.ze1[e.ep]; e.h2 ^= e.ze2[e.ep]; }
    e.ep = -1;
    hx(e, from);
    const p = pc[from], t = p & 7;
    pc[to] = p; e.dx[to] = e.dx[from]; e.mv[to] = 1;
    pc[from] = 0; e.dx[from] = 0; e.mv[from] = 0;
    if (pr) {
      if (pr >= 8) { pc[to] = CUST | (us << 3); e.dx[to] = e.promoDefs[pr - 8]; e.ncust++; }
      else pc[to] = pr | (us << 3);
    }
    hx(e, to);
    if (t === KING) { const L = e.kings[us]; L[L.indexOf(from)] = to; }
    if (fl & (F_OO | F_OOO)) {
      const rf = fl & F_OO ? from + 3 : from - 4, rt = fl & F_OO ? from + 1 : from - 1;
      e.uRmv[sp] = e.mv[rf];
      hx(e, rf);
      pc[rt] = pc[rf]; e.mv[rt] = 1; pc[rf] = 0; e.mv[rf] = 0;
      hx(e, rt);
    }
    if (fl & F_DBL) { e.ep = from + (us === 0 ? 8 : -8); e.h1 ^= e.ze1[e.ep]; e.h2 ^= e.ze2[e.ep]; }
    e.side = them; e.h1 ^= e.zs1; e.h2 ^= e.zs2;
  }
  function unmake(e, m) {
    const pc = e.pc, from = m & 63, to = (m >> 6) & 63, fl = (m >> 12) & 15, pr = (m >> 16) & 255;
    const sp = --e.sp; e.hp--;
    e.side ^= 1;
    const us = e.side, them = us ^ 1;
    if (fl & (F_OO | F_OOO)) {
      const rf = fl & F_OO ? from + 3 : from - 4, rt = fl & F_OO ? from + 1 : from - 1;
      pc[rf] = pc[rt]; e.mv[rf] = e.uRmv[sp]; pc[rt] = 0; e.mv[rt] = 0;
    }
    if (pr >= 8) e.ncust--;
    const t = e.uPc[sp] & 7;
    if (t === KING) { const L = e.kings[us]; L[L.indexOf(to)] = from; }
    pc[from] = e.uPc[sp]; e.dx[from] = e.uDx[sp]; e.mv[from] = e.uMv[sp];
    pc[to] = 0; e.dx[to] = 0; e.mv[to] = 0;
    const capSq = e.uCapSq[sp];
    if (capSq >= 0) {
      pc[capSq] = e.uCap[sp]; e.dx[capSq] = e.uCapDx[sp]; e.mv[capSq] = e.uCapMv[sp];
      const ct = e.uCap[sp] & 7;
      if (ct === KING) e.kings[them].push(capSq);
      if (ct === CUST) e.ncust++;
    }
    e.ep = e.uEp[sp]; e.h1 = e.uH1[sp]; e.h2 = e.uH2[sp];
  }
  // nước vừa đi có để Vua (đúng 1 con) của bên vừa đi bị khống chế không
  const leftInCheck = e => inCheck(e, e.side ^ 1);
  const lostKing = e => e.kings[e.side].length === 0 && e.had[e.side];

  /* ---------- perft (cho bộ thử so với chess_core) ---------- */
  function perft(e, depth, buf, base) {
    buf = buf || new Int32Array(64 * 512); base = base || 0;
    if (lostKing(e)) return 0;               // mất Vua cuối = hết ván
    const n = gen(e, buf, base, false);
    let cnt = 0;
    for (let i = base; i < n; i++) {
      const m = buf[i];
      make(e, m);
      if (!leftInCheck(e)) cnt += depth <= 1 ? 1 : perft(e, depth - 1, buf, n);
      unmake(e, m);
    }
    return cnt;
  }

  /* ---------- chấm điểm (theo bên đang đi) ---------- */
  function evaluate(e) {
    const pc = e.pc;
    let mg = [0, 0], eg = [0, 0], phase = 0, bish = [0, 0];
    const kingT = [-1, -1];
    for (let s = 0; s < 64; s++) {
      const p = pc[s];
      if (!p) continue;
      const t = p & 7, c = p >> 3;
      if (t === KING) { kingT[c] = s; continue; }
      let v;
      if (t === CUST) { v = e.custVal[e.dx[s]]; phase += v >= 700 ? 4 : v >= 450 ? 2 : 1; }
      else { v = VAL[t]; if (t === KNIGHT || t === BISHOP) phase += 1; else if (t === ROOK) phase += 2; else if (t === QUEEN) phase += 4; }
      if (t === BISHOP) bish[c]++;
      const ps = PST[t][c][s];
      mg[c] += v + ps; eg[c] += v + (t === PAWN ? ps * 1.5 : ps);
    }
    for (let c = 0; c < 2; c++) {
      const nk = e.kings[c].length;
      if (nk >= 2) { mg[c] += 400 * (nk - 1); eg[c] += 400 * (nk - 1); }
      for (const ks of e.kings[c]) { mg[c] += PST[6][c][ks]; eg[c] += PST[16][c][ks]; }
      if (bish[c] >= 2) { mg[c] += 30; eg[c] += 40; }
    }
    if (phase > 24) phase = 24;
    let sc = ((mg[0] - mg[1]) * phase + (eg[0] - eg[1]) * (24 - phase)) / 24;
    // tàn cuộc thắng thế: đẩy Vua địch ra mép, đưa Vua mình lại gần
    if (phase <= 6 && e.kings[0].length === 1 && e.kings[1].length === 1) {
      const adv = mg[0] - mg[1];
      if (Math.abs(adv) > 250) {
        const strong = adv > 0 ? 0 : 1, wk = e.kings[strong][0], lk = e.kings[strong ^ 1][0];
        const cd = Math.max(3 - Math.min(lk & 7, 7 - (lk & 7)), 3 - Math.min(lk >> 3, 7 - (lk >> 3)));
        const dist = Math.max(Math.abs((wk & 7) - (lk & 7)), Math.abs((wk >> 3) - (lk >> 3)));
        const bonus = cd * 10 + (7 - dist) * 4;
        sc += strong === 0 ? bonus : -bonus;
      }
    }
    return (e.side === 0 ? sc : -sc) | 0;
  }

  /* ---------- tìm kiếm ---------- */
  const TT_BITS = 18, TT_SIZE = 1 << TT_BITS, TT_MASK = TT_SIZE - 1;
  function newTT() { return { k: new Int32Array(TT_SIZE), m: new Int32Array(TT_SIZE), v: new Int16Array(TT_SIZE), d: new Int8Array(TT_SIZE), f: new Uint8Array(TT_SIZE) }; }

  function Searcher(e, limits) {
    this.e = e; this.tt = limits.tt || newTT(); this.nodes = 0; this.stop = false;
    this.deadline = limits.deadline || Infinity; this.maxNodes = limits.maxNodes || Infinity;
    this.buf = new Int32Array(128 * 256); this.sc = new Int32Array(128 * 256);
    this.killers = new Int32Array(128 * 2); this.hist = new Int32Array(2 * 64 * 64);
  }
  Searcher.prototype.timeUp = function () {
    if ((this.nodes & 1023) === 0 && (Date.now() > this.deadline || this.nodes > this.maxNodes)) this.stop = true;
    return this.stop;
  };
  Searcher.prototype.score = function (m, ply, ttm, base, n) {
    const e = this.e, sc = this.sc;
    for (let i = base; i < n; i++) {
      const mm = this.buf[i];
      if (mm === ttm) { sc[i] = 1 << 30; continue; }
      const to = (mm >> 6) & 63, from = mm & 63, fl = (mm >> 12) & 15, pr = (mm >> 16) & 255;
      const cap = fl & F_EP ? PAWN : e.pc[to] & 7;
      if (cap || pr) {
        const vv = cap ? (cap === CUST ? e.custVal[e.dx[to]] : cap === KING ? 400 : VAL[cap]) : 0;
        const at = e.pc[from] & 7, av = at === CUST ? e.custVal[e.dx[from]] : at === KING ? 50 : VAL[at];
        sc[i] = (1 << 28) + vv * 16 - (av >> 4) + (pr === 5 ? 8000 : pr ? 100 : 0);
      } else if (mm === this.killers[ply * 2]) sc[i] = 1 << 27;
      else if (mm === this.killers[ply * 2 + 1]) sc[i] = (1 << 27) - 1;
      else sc[i] = this.hist[e.side * 4096 + from * 64 + to];
    }
  };
  Searcher.prototype.pick = function (i, n) {          // đưa nước điểm cao nhất còn lại lên chỗ i
    const sc = this.sc, buf = this.buf;
    let bi = i;
    for (let j = i + 1; j < n; j++) if (sc[j] > sc[bi]) bi = j;
    if (bi !== i) { const t = buf[i]; buf[i] = buf[bi]; buf[bi] = t; const u = sc[i]; sc[i] = sc[bi]; sc[bi] = u; }
    return buf[i];
  };
  Searcher.prototype.isRep = function () {
    const e = this.e;
    for (let i = e.hp - 2; i >= 0 && i >= e.hp - 50; i -= 2) if (e.hist1[i] === e.h1 && e.hist2[i] === e.h2) return true;
    return false;
  };
  Searcher.prototype.qs = function (alpha, beta, ply, base) {
    const e = this.e;
    this.nodes++;
    if (this.timeUp()) return 0;
    if (lostKing(e)) return -MATE + ply;
    const stand = evaluate(e);
    if (stand >= beta) return stand;
    if (stand > alpha) alpha = stand;
    if (ply > 100) return stand;
    const n = gen(e, this.buf, base, true);
    this.score(0, ply, 0, base, n);
    for (let i = base; i < n; i++) {
      const m = this.pick(i, n);
      make(e, m);
      if (leftInCheck(e)) { unmake(e, m); continue; }
      const v = -this.qs(-beta, -alpha, ply + 1, n);
      unmake(e, m);
      if (this.stop) return 0;
      if (v >= beta) return v;
      if (v > alpha) alpha = v;
    }
    return alpha;
  };
  Searcher.prototype.nonPawn = function (c) {
    const pc = this.e.pc;
    for (let s = 0; s < 64; s++) { const p = pc[s]; if (p && (p >> 3) === c) { const t = p & 7; if (t !== PAWN && t !== KING) return true; } }
    return false;
  };
  Searcher.prototype.search = function (depth, alpha, beta, ply, base, allowNull) {
    const e = this.e;
    if (lostKing(e)) return -MATE + ply;
    const chk = inCheck(e, e.side);
    if (chk) depth++;
    if (depth <= 0) return this.qs(alpha, beta, ply, base);
    this.nodes++;
    if (this.timeUp()) return 0;
    if (ply > 0 && this.isRep()) return 0;
    if (ply > 110) return evaluate(e);
    const pv = beta - alpha > 1;
    const tt = this.tt, ti = e.h1 & TT_MASK;
    let ttm = 0;
    if (tt.k[ti] === e.h2) {
      ttm = tt.m[ti];
      if (!pv && tt.d[ti] >= depth && ply > 0) {
        let v = tt.v[ti];
        if (v > MATE - 200) v -= ply; else if (v < -MATE + 200) v += ply;
        const f = tt.f[ti];
        if (f === 0 || (f === 1 && v >= beta) || (f === 2 && v <= alpha)) return v;
      }
    }
    // nước trống (null move)
    if (allowNull && !pv && !chk && depth >= 3 && this.nonPawn(e.side) && evaluate(e) >= beta) {
      const oldEp = e.ep;
      e.hist1[e.hp] = e.h1; e.hist2[e.hp] = e.h2; e.hp++;
      if (oldEp >= 0) { e.h1 ^= e.ze1[oldEp]; e.h2 ^= e.ze2[oldEp]; }
      e.ep = -1; e.side ^= 1; e.h1 ^= e.zs1; e.h2 ^= e.zs2;
      const v = -this.search(depth - 3, -beta, -beta + 1, ply + 1, base, false);
      e.side ^= 1; e.h1 ^= e.zs1; e.h2 ^= e.zs2; e.ep = oldEp;
      if (oldEp >= 0) { e.h1 ^= e.ze1[oldEp]; e.h2 ^= e.ze2[oldEp]; }
      e.hp--;
      if (this.stop) return 0;
      if (v >= beta && v < MATE - 200) return beta;
    }
    const n = gen(e, this.buf, base, false);
    this.score(0, ply, ttm, base, n);
    let best = -INF, bestM = 0, legal = 0;
    const a0 = alpha;
    for (let i = base; i < n; i++) {
      const m = this.pick(i, n);
      make(e, m);
      if (leftInCheck(e)) { unmake(e, m); continue; }
      legal++;
      const isCap = e.uCapSq[e.sp - 1] >= 0 || ((m >> 16) & 255);
      let v;
      if (legal === 1) v = -this.search(depth - 1, -beta, -alpha, ply + 1, n, true);
      else {
        let red = 0;
        if (depth >= 3 && legal > 3 && !isCap && !chk && !inCheck(e, e.side)) red = legal > 8 ? 2 : 1;
        v = -this.search(depth - 1 - red, -alpha - 1, -alpha, ply + 1, n, true);
        if (v > alpha && (red || v < beta)) v = -this.search(depth - 1, -beta, -alpha, ply + 1, n, true);
      }
      unmake(e, m);
      if (this.stop) return 0;
      if (v > best) { best = v; bestM = m; }
      if (v > alpha) {
        alpha = v;
        if (v >= beta) {
          if (!isCap) {
            if (this.killers[ply * 2] !== m) { this.killers[ply * 2 + 1] = this.killers[ply * 2]; this.killers[ply * 2] = m; }
            const hi = e.side * 4096 + (m & 63) * 64 + ((m >> 6) & 63);
            this.hist[hi] = Math.min(this.hist[hi] + depth * depth, 1 << 26);
          }
          break;
        }
      }
    }
    if (!legal) return chk ? -MATE + ply : 0;
    let sv = best;
    if (sv > MATE - 200) sv += ply; else if (sv < -MATE + 200) sv -= ply;
    tt.k[ti] = e.h2; tt.m[ti] = bestM; tt.v[ti] = sv; tt.d[ti] = depth;
    tt.f[ti] = best >= beta ? 1 : best <= a0 ? 2 : 0;
    return best;
  };

  // danh sách nước hợp lệ ở gốc (mã số)
  function rootMoves(e) {
    const buf = new Int32Array(512);
    const n = gen(e, buf, 0, false), out = [];
    if (lostKing(e)) return out;
    for (let i = 0; i < n; i++) { make(e, buf[i]); if (!leftInCheck(e)) out.push(buf[i]); unmake(e, buf[i]); }
    return out;
  }

  /* Tìm nước tốt nhất. opt: { depth (trần), ms (trần giờ), nodes (trần nút), noise (cp, độ lệch chuẩn), blunder (xác suất đi bừa), rng }
     noise > 0 → chấm ĐỦ từng nước gốc (cửa sổ đầy) rồi cộng nhiễu → chọn; không thì tìm sâu dần bình thường. */
  function searchBest(e, opt) {
    const rng = opt.rng || Math.random, t0 = Date.now();
    const moves = rootMoves(e);
    if (!moves.length) return { m: 0, v: inCheck(e, e.side) ? -MATE : 0, depth: 0, nodes: 0 };
    if (opt.blunder && rng() < opt.blunder) return { m: moves[Math.floor(rng() * moves.length)], v: 0, depth: 0, nodes: 0, random: true };
    const S = new Searcher(e, { deadline: t0 + (opt.ms || 1000), maxNodes: opt.nodes || Infinity });
    const maxD = opt.depth || 64;
    let bestM = moves[0], bestV = 0, done = 0;
    if (opt.noise > 0) {
      let scores = moves.map(() => 0);
      for (let d = 1; d <= maxD; d++) {
        const cur = [];
        for (const m of moves) {
          make(e, m);
          const v = -S.search(d - 1, -INF, INF, 1, 0, true);
          unmake(e, m);
          if (S.stop) break;
          cur.push(v);
        }
        if (S.stop && cur.length < moves.length) break;
        scores = cur; done = d;
      }
      let bi = 0, bv = -Infinity;
      for (let i = 0; i < moves.length; i++) {
        const g = Math.sqrt(-2 * Math.log(rng() + 1e-12)) * Math.cos(2 * Math.PI * rng());
        const sv = Math.abs(scores[i]) > MATE - 200 ? scores[i] : scores[i] + g * opt.noise;
        if (sv > bv) { bv = sv; bi = i; }
      }
      return { m: moves[bi], v: scores[bi], depth: done, nodes: S.nodes };
    }
    // sâu dần, nước gốc xếp theo điểm lần trước
    let order = moves.slice(), vals = moves.map(() => -INF);
    for (let d = 1; d <= maxD; d++) {
      let alpha = -INF, curBest = 0, curV = -INF;
      const newVals = [];
      for (let i = 0; i < order.length; i++) {
        const m = order[i];
        make(e, m);
        let v;
        if (i === 0) v = -S.search(d - 1, -INF, -alpha, 1, 0, true);
        else {
          v = -S.search(d - 1, -alpha - 1, -alpha, 1, 0, true);
          if (v > alpha && !S.stop) v = -S.search(d - 1, -INF, -alpha, 1, 0, true);
        }
        unmake(e, m);
        if (S.stop) break;
        newVals.push(v);
        if (v > curV) { curV = v; curBest = m; }
        if (v > alpha) alpha = v;
      }
      if (S.stop && newVals.length < order.length) {
        if (newVals.length && curV > bestV && curBest) { bestM = curBest; bestV = curV; }   // nước mới tốt hơn ở độ sâu dở dang vẫn lấy
        break;
      }
      bestM = curBest; bestV = curV; done = d;
      vals = newVals;
      const idx = order.map((m, i) => i).sort((a, b) => vals[b] - vals[a]);
      order = idx.map(i => order[i]); vals = idx.map(i => vals[i]);
      if (Math.abs(bestV) > MATE - 200) break;
      if (Date.now() - t0 > (opt.ms || 1000) * 0.55) break;      // độ sâu kế chắc không kịp
    }
    return { m: bestM, v: bestV, depth: done, nodes: S.nodes };
  }

  /* ---------- nối với chess_core ---------- */
  function hasCards(S) {
    if (S.pending) return true;
    for (let s = 0; s < 64; s++) { const p = S.board[s]; if (p && ((p.cards && p.cards.length) || p.frozen > 0 || p.shieldT > 0 || (p.lives || 1) > 1)) return true; }
    for (const c of ['w', 'b']) if (S.players && S.players[c] && S.players[c].cards && S.players[c].cards.length) return true;
    for (const g of S.gameCards || []) if (g.kind !== 'dice') return true;
    return false;
  }
  function promoStr(e, pr) { return pr >= 8 ? 'x:' + e.defs[e.promoDefs[pr - 8]].id : pr ? TCHAR[pr] : undefined; }
  function matchCore(e, legal, m) {
    const from = mFrom(m), to = mTo(m), pr = promoStr(e, mPromo(m));
    return legal.find(x => x.k === 'mv' && x.from === from && x.to === to && (x.promo || undefined) === pr) || null;
  }

  /* Mức Elo → cách đi. Chỉnh theo số đo 12-05 (calib.js: đánh với Stockfish 19 UCI_LimitStrength, 20 ván/cặp, sai số ~±150):
     · nghĩ theo SỐ NƯỚC (nodes), không theo giờ → máy chậm (iPad) vẫn cùng sức; ms chỉ là trần an toàn.
     · 2000 ≈ 100k nước (đo ~2010) · 1900 ≈ 30k (~1870, đợt 3 ~1920) · 1800 ≈ 8k (~1850, đợt 3 ~1750) · 1700: 2,5k đo ~1485, 5k đo ~1575 → 6,5k (nội suy)
     · 1600 ≈ sâu 4 + nhiễu 25 (~1565) · 1500 ≈ sâu 4 + nhiễu 40 (đợt 3 ~1550) · 1100/1200 bản đầu đo ~810/~940 → bớt nhiễu → đo lại 1100 ~1190 · 1200 ~1210 · 1300 ~1170 (chồng nhau trong sai số)
     · 1400 ≈ sâu 3 + nhiễu 60 (~1355) · 1000 ≈ sâu 2 + nhiễu 150 + 8% đi bừa (~980) · 600: thua Stockfish 1320 cả 20 ván (sàn đo) → ƯỚC.
     Thang Elo của Stockfish là thang máy (CCRL), không phải thang người chơi online. Các nấc còn lại = nội suy, kiểm bằng đợt đo sau. */
  const LEVELS = {
    // 13n (Nam 12-07: «Elo add 50, start from 200, 250, 300 … 2000»): 200–500 = dưới mọi thước đo → ƯỚC, chỉ cần dễ dần đều
    // (nhiễu + xác suất đi bừa tăng dần). Nấc lẻ 50 (250, 650 …) không có dòng riêng — levelFor() lấy trung bình 2 nấc kề.
    200: { depth: 1, noise: 500, blunder: 0.60, ms: 2000 },
    300: { depth: 1, noise: 430, blunder: 0.50, ms: 2000 },
    400: { depth: 1, noise: 380, blunder: 0.42, ms: 2000 },
    500: { depth: 1, noise: 340, blunder: 0.36, ms: 2000 },
    600: { depth: 1, noise: 300, blunder: 0.30, ms: 2000 },
    700: { depth: 1, noise: 250, blunder: 0.22, ms: 2000 },
    800: { depth: 1, noise: 200, blunder: 0.15, ms: 2000 },
    900: { depth: 2, noise: 180, blunder: 0.11, ms: 2000 },
    1000: { depth: 2, noise: 150, blunder: 0.08, ms: 2000 },
    1100: { depth: 3, noise: 100, blunder: 0.045, ms: 3000 },
    1200: { depth: 3, noise: 85, blunder: 0.035, ms: 3000 },
    1300: { depth: 3, noise: 70, blunder: 0.03, ms: 3000 },
    1400: { depth: 3, noise: 60, blunder: 0.025, ms: 3000 },
    1500: { depth: 4, noise: 40, blunder: 0.015, ms: 4000 },
    1600: { depth: 4, noise: 25, blunder: 0.01, ms: 4000 },
    1700: { depth: 64, noise: 0, blunder: 0, ms: 5000, nodes: 6500 },
    1800: { depth: 64, noise: 0, blunder: 0, ms: 5000, nodes: 8000 },
    1900: { depth: 64, noise: 0, blunder: 0, ms: 5000, nodes: 30000 },
    2000: { depth: 64, noise: 0, blunder: 0, ms: 6000, nodes: 100000 }
  };
  const TOP = 3600;
  function levelFor(elo) {
    let k = Math.round((elo || 800) / 50) * 50;
    k = Math.max(200, Math.min(TOP, k));
    // 13t (Nam 12-23: «tạo thêm elo lên tới maximum là 3600», bàn đặc biệt «Vẫn chọn được tới 3600»): trên 2000 bàn cờ thường do Stockfish đánh
    // (chess_sf.js); máy này chỉ còn lo bàn đặc biệt + lúc Stockfish hỏng → nghĩ nhiều hơn dần (100 nghìn → 1,2 triệu nước), KHÔNG phải sức thật.
    if (k > 2000) return { depth: 64, noise: 0, blunder: 0, ms: 8000, nodes: Math.round(100000 * Math.pow(12, (k - 2000) / 1600)), sub: k > 2800 ? 6 : 5 };
    if (LEVELS[k]) return Object.assign({}, LEVELS[k]);
    const a = LEVELS[k - 50], b = LEVELS[k + 50];               // nấc lẻ: giữa 2 nấc chẵn
    if (a.nodes && b.nodes) return Object.assign({}, b, { nodes: Math.round(Math.sqrt(a.nodes * b.nodes)) });
    if (b.nodes) return Object.assign({}, a, { noise: a.noise / 2, blunder: a.blunder / 2 });   // 1650: chiều sâu 1600, bớt nửa nhiễu / đi bừa
    return { depth: a.depth, noise: (a.noise + b.noise) / 2, blunder: (a.blunder + b.blunder) / 2, ms: Math.max(a.ms, b.ms) };
  }
  const ELOS = [];
  for (let e = 200; e <= TOP; e += 50) ELOS.push(e);

  /* think(S, {elo | level, seed}) → { move: nước chess_core, info } — luôn trả nước HỢP LỆ theo chess_core nếu còn nước */
  function think(S, o) {
    o = o || {};
    const t0 = Date.now();
    let lv = o.level || levelFor(o.elo);
    // 13q 2 máy tự đánh: mức 1700+ không có nhiễu → 2 máy cùng mức đánh Y HỆT mọi ván. vary (khai cuộc / thế đang lặp lại) → thêm nhiễu nhỏ
    // 40 phần trăm quân tốt, chấm đủ nước gốc ở độ sâu ≤ 3. Đánh với người không truyền vary → sức máy như đã đo.
    if (o.vary && !(lv.noise >= 40)) lv = Object.assign({}, lv, { noise: 40, depth: Math.min(lv.depth || 3, 3), nodes: Infinity });
    const rng = o.rng || (o.seed !== undefined ? mulberry(o.seed) : Math.random);
    const legal = Core.legalMoves(S);
    if (!legal.length) return { move: null, info: { reason: 'no moves' } };
    if (legal.length === 1) return { move: legal[0], info: { only: true, ms: Date.now() - t0 } };
    if (!hasCards(S)) {
      const e = build(S);
      const r = searchBest(e, Object.assign({}, lv, { rng }));
      const mv = r.m ? matchCore(e, legal, r.m) : null;
      if (mv) return { move: mv, info: { mode: 'fast', depth: r.depth, nodes: r.nodes, score: r.v, random: !!r.random, ms: Date.now() - t0 } };
      // không khớp (không được xảy ra — bộ thử bắt) → rơi xuống cách chậm
      if (typeof console !== 'undefined') console.warn('ChessAI: move not in core list', r.m);
    }
    // bàn có thẻ: nước gốc theo chess_core, phía sau tính bằng bàn nhanh
    const c = S.turn, sub = Math.max(1, Math.min(lv.sub || 4, (lv.depth || 3) - 1));
    const per = Math.max(20, (lv.ms || 800) / legal.length);
    let best = null, bv = -Infinity;
    if (lv.blunder && rng() < lv.blunder) return { move: legal[Math.floor(rng() * legal.length)], info: { mode: 'cards', random: true } };
    for (const m of legal) {
      const N = Core.applyCore(S, m, { assume: 'win' }).S;
      let v;
      if (N.result) v = N.result.winner === c ? MATE : N.result.winner ? -MATE : 0;
      else {
        const e = build(N);
        const r = searchBest(e, { depth: sub, ms: per, nodes: lv.nodes, rng });
        v = N.turn === c ? r.v : -r.v;
      }
      if (lv.noise) { const g = Math.sqrt(-2 * Math.log(rng() + 1e-12)) * Math.cos(2 * Math.PI * rng()); v += g * lv.noise; }
      if (m.k === 'end') v -= 5;
      if (v > bv) { bv = v; best = m; }
    }
    return { move: best || legal[0], info: { mode: 'cards', ms: Date.now() - t0 } };
  }

  return {
    think, levelFor, LEVELS, ELOS,
    // cho bộ thử
    _build: build, _perft: perft, _search: searchBest, _eval: evaluate, _hasCards: hasCards, _match: matchCore,
    _make: make, _unmake: unmake, _rootMoves: rootMoves, _mulberry: mulberry
  };
}));
