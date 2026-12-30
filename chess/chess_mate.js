/* chess_mate.js — bản 17 CHECKMATE (Nam 12-27): chiếu hết vua Đen trong N bước. Chỉ có luật + thế cờ, không đụng giao diện (chess_app.js lo).
   Nam chốt: tối đa 10 bước · hết bước = «Thua luôn» · Bon xếp thế không chiếu hết được → «Không báo gì».
   Bản 19 (Nam 12-29): Auto setup dời hẳn qua Coach · Bon setup tối đa 3 bước, KHÔNG luật (mấy Vua cũng được, Tốt đứng đâu cũng được); câu nhắc duy nhất còn lại: thiếu Vua Đen.
   Kho thế: assets/mate_bank.js = { M: [fen…] }, mỗi thế Stockfish chứng minh Trắng đi trước chiếu hết trong M nước (tools/gen_mate_bank.js).
   Chạy được: trình duyệt (window.ChessMate) + node (require). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.ChessMate = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const MAX = 10, MAXBON = 3, TAIL = ' w - - 0 1', EMPTY = '4k3/8/8/8/8/8/8/4K3' + TAIL;
  const mirror = fen => fen.split(' ')[0].split('/').map(r => Array.from(r).reverse().join('')).join('/') + TAIL;   // lật trái-phải: thế trong kho không có nhập thành nên vẫn đúng
  /* bản 18 (Nam 12-28 chọn «Độ khó theo Elo»: «kéo Elo cao thì máy bày thế khó hơn, Elo thấp thì thế dễ hơn»): kho mỗi mức xếp sẵn DỄ → KHÓ
     (tools/pack_mate_bank.js). Elo 200 → khúc dễ nhất, 2600 trở lên → khúc khó nhất, ở giữa trượt đều; mỗi lần bốc trong 1/4 kho cho đỡ lặp. */
  function span(len, elo) {
    const w = Math.min(len, Math.max(12, Math.ceil(len / 4))), p = Math.max(0, Math.min(1, ((elo || 800) - 200) / 2400)), a = Math.round(p * (len - w));
    return [a, a + w];
  }
  /* bốc 1 thế cần đúng n bước hợp Elo, khác thế vừa ra (kể cả bản lật của nó) */
  function pick(bank, n, avoid, rng, elo) {
    const r = rng || Math.random, B = bank[n] || [], sp = span(B.length, elo), all = B.slice(sp[0], sp[1]), a = all.filter(f => f !== avoid && mirror(f) !== avoid), L = a.length ? a : all;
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
  /* Bon chạm ô q với đồ đang cầm ('wq'… hoặc 'x' = tẩy): đặt / thay; chạm lại đúng quân đó = nhấc ra */
  function put(C, S, q, tool) {
    const p = S.board[q];
    if (tool === 'x') { C.clearSquare(S, q); return; }
    const c = tool[0], t = tool[1];
    if (p && p.c === c && p.t === t) { C.clearSquare(S, q); return; }
    C.placePiece(S, q, t, c);
  }
  /* Nam 12-29 «No rules»: '' = chơi được. Chỉ còn 1 câu nhắc (Nam chọn «Nhắc đặt King Đen»): không có Vua Đen thì không có ai để chiếu hết */
  function problem(C, S) { return C.kingSq(S, 'b') < 0 ? 'Put a black king on the board' : ''; }
  /* bản 19 COACH CHẤM trong Checkmate. o = { pre, post: điểm Stockfish (chess_sf analyse) trước / sau nước đi, u: nước vừa đi, left: số bước CÒN LẠI sau nước đó, result }
     → 'right' (chiếu hết, hoặc vẫn chắc chắn chiếu hết kịp) · 'wrong' (trước đó còn kịp, giờ thì không) · 'unsure' (trước đó đã không thấy đường nào) · null = không có số liệu */
  function verdict(o) {
    if (o.result && o.result.winner === 'w') return 'right';
    const a = o.pre && o.pre.lines[0], b = o.post && o.post.lines[0], could = !!a && a.v >= 30000 - (o.left + 1);
    if (!o.result && o.left > 0 && ((b && b.v <= -30000 + o.left) || (could && a.m === o.u))) return 'right';
    if (!a || (!o.result && !b)) return null;
    /* còn dài (≥ 6 bước) mà vẫn thắng đậm: máy trên iPad không chứng minh nổi là đã trễ → đừng chê (đo 12-29: thế 9 bước, d1d8 vẫn kịp mà bị chấm Wrong) */
    if (!o.result && o.left >= 6 && b.v <= -500) return 'unsure';
    return could ? 'wrong' : 'unsure';
  }
  /* sau 1 nước đi: còn mấy bước, ván xong chưa. Chỉ đếm nước của Trắng; chiếu hết ở bước CUỐI vẫn là thắng (xét hết ván trước, hết bước sau) */
  function judge(C, before, after, left) {
    const mine = before.turn === 'w', L = mine ? left - 1 : left;
    let result = after.result || null;
    if (!result && C.deadDraw(after)) result = { winner: null, reason: 'dead' };
    if (!result && mine && L <= 0) result = { winner: 'b', reason: 'steps' };
    return { left: L, result };
  }
  return { MAX, MAXBON, EMPTY, mirror, span, pick, fenOf, put, problem, judge, verdict };
}));
