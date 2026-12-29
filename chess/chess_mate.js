/* chess_mate.js — bản 17 CHECKMATE (Nam 12-27): chiếu hết vua Đen trong N bước. Chỉ có luật + thế cờ, không đụng giao diện (chess_app.js lo).
   Nam chốt: tối đa 10 bước · hết bước = «Thua luôn» · Bon xếp thế không chiếu hết được → «Không báo gì» (chỉ nhắc khi bàn SAI LUẬT).
   Kho thế: assets/mate_bank.js = { M: [fen…] }, mỗi thế Stockfish chứng minh Trắng đi trước chiếu hết trong M nước (tools/gen_mate_bank.js).
   Chạy được: trình duyệt (window.ChessMate) + node (require). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.ChessMate = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const MAX = 10, TAIL = ' w - - 0 1', EMPTY = '4k3/8/8/8/8/8/8/4K3' + TAIL;
  const mirror = fen => fen.split(' ')[0].split('/').map(r => Array.from(r).reverse().join('')).join('/') + TAIL;   // lật trái-phải: thế trong kho không có nhập thành nên vẫn đúng
  /* bốc 1 thế cần đúng n bước, khác thế vừa ra (kể cả bản lật của nó) */
  function pick(bank, n, avoid, rng) {
    const r = rng || Math.random, all = bank[n] || [], a = all.filter(f => f !== avoid && mirror(f) !== avoid), L = a.length ? a : all;
    if (!L.length) return null;
    const f = L[Math.min(L.length - 1, Math.floor(r() * L.length))];
    return r() < 0.5 ? mirror(f) : f;
  }
  function fenOf(S) {
    let s = '';
    for (let r = 7; r >= 0; r--) {
      let e = 0;
      for (let f = 0; f < 8; f++) {
        const p = S.board[r * 8 + f];
        if (!p) { e++; continue; }
        if (e) { s += e; e = 0; }
        s += p.c === 'w' ? p.t.toUpperCase() : p.t;
      }
      if (e) s += e;
      if (r) s += '/';
    }
    return s + TAIL;
  }
  /* Bon chạm ô q với đồ đang cầm ('wq'… hoặc 'x' = tẩy): đặt / thay; chạm lại đúng quân đó = nhấc ra; mỗi bên 1 Vua (đặt Vua mới = dời Vua) */
  function put(C, S, q, tool) {
    const p = S.board[q];
    if (tool === 'x') { C.clearSquare(S, q); return; }
    const c = tool[0], t = tool[1];
    if (p && p.c === c && p.t === t) { C.clearSquare(S, q); return; }
    if (t === 'k') { const o = C.kingSq(S, c); if (o >= 0) C.clearSquare(S, o); }
    C.placePiece(S, q, t, c);
  }
  /* bàn có SAI LUẬT không ('' = chơi được). KHÔNG xét có chiếu hết được hay không — Nam: «Không báo gì» */
  function problem(C, S) {
    const w = C.kingSq(S, 'w'), b = C.kingSq(S, 'b');
    if (w < 0) return 'Put a white king on the board';
    if (b < 0) return 'Put a black king on the board';
    for (let q = 0; q < 64; q++) { const p = S.board[q]; if (p && p.t === 'p' && (q < 8 || q > 55)) return 'Pawns can’t stand on the first or last row'; }
    if (Math.abs((w & 7) - (b & 7)) <= 1 && Math.abs((w >> 3) - (b >> 3)) <= 1) return 'The two kings are too close';
    const x = C.fromFEN(fenOf(S));
    if (C.inCheck(x, 'b')) return 'The black king is already in check — move a piece';
    if (!C.legalMoves(x).length) return 'White can’t move — change the board';
    return '';
  }
  /* sau 1 nước đi: còn mấy bước, ván xong chưa. Chỉ đếm nước của Trắng; chiếu hết ở bước CUỐI vẫn là thắng (xét hết ván trước, hết bước sau) */
  function judge(C, before, after, left) {
    const mine = before.turn === 'w', L = mine ? left - 1 : left;
    let result = after.result || null;
    if (!result && C.deadDraw(after)) result = { winner: null, reason: 'dead' };
    if (!result && mine && L <= 0) result = { winner: 'b', reason: 'steps' };
    return { left: L, result };
  }
  return { MAX, EMPTY, mirror, pick, fenOf, put, problem, judge };
}));
