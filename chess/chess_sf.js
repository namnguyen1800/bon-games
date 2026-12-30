/* chess_sf.js — bản 13t (Nam 12-23: «tạo thêm elo lên tới maximum là 3600»): mức TRÊN 2000 trên bàn cờ thường → Stockfish 19 lite đánh.
   Stockfish chỉ biết cờ chuẩn → canUse(S) = false (tường, quân tự chế, nhiều Vua, thẻ luật…) thì chess_app dùng chess_ai.js như cũ.
   Chỉ tải (~1,8 MB) khi gọi preload() / think(). Lỗi, tải hỏng, quá giờ → think() báo lỗi (reject), chess_app tự chuyển sang máy cũ.
   Chạy được: trình duyệt (window.ChessSF) + node (require, truyền o.spawn để bộ thử gọi máy thật). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./chess_core.js'), require('./chess_ai.js'));
  else root.ChessSF = factory(root.ChessCore, root.ChessAI);
}(typeof self !== 'undefined' ? self : this, function (C, AI) {
  'use strict';
  const FILE = 'lib/stockfish/stockfish-19-lite-single.js';
  const SF_MAX = 3190;                                   // UCI_Elo cao nhất Stockfish 19 nhận (đọc từ chính nó 12-23)
  const T = { load: 15000, extra: 3000, retry: 20000 };  // chờ tải · chờ thêm sau trần giờ nghĩ · tải hỏng thì bao lâu sau mới thử lại

  /* ---------- ván của game ↔ chữ của Stockfish ---------- */
  function toFEN(S) {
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
    let cr = '';
    const B = S.board, un = (q, t, c) => B[q] && B[q].t === t && B[q].c === c && !B[q].moved;
    if (un(4, 'k', 'w')) { if (un(7, 'r', 'w')) cr += 'K'; if (un(0, 'r', 'w')) cr += 'Q'; }
    if (un(60, 'k', 'b')) { if (un(63, 'r', 'b')) cr += 'k'; if (un(56, 'r', 'b')) cr += 'q'; }
    return `${s} ${S.turn} ${cr || '-'} ${S.ep >= 0 ? C.sqName(S.ep) : '-'} ${S.half50 || 0} ${S.full || 1}`;
  }
  const uci = m => C.sqName(m.from) + C.sqName(m.to) + (m.promo || '');

  function canUse(S) {
    if (!S || S.result || (S.walls && S.walls.some(Boolean)) || AI._hasCards(S)) return false;
    const n = { w: 0, b: 0 }, k = { w: 0, b: 0 }, pawn = { w: 0, b: 0 };
    for (let s = 0; s < 64; s++) {
      const p = S.board[s];
      if (!p) continue;
      if ('pnbrqk'.indexOf(p.t) < 0) return false;
      n[p.c]++;
      if (p.t === 'k') k[p.c]++;
      if (p.t === 'p') { pawn[p.c]++; const r = s >> 3; if (r === 0 || r === 7) return false; }
    }
    if (k.w !== 1 || k.b !== 1 || n.w > 16 || n.b > 16 || pawn.w > 8 || pawn.b > 8) return false;
    return !C.inCheck(S, S.turn === 'w' ? 'b' : 'w');    // bên vừa đi còn bị chiếu = thế không có trong cờ chuẩn
  }

  /* các ván trước (cũ → mới) + ván đang có → «position fen … moves …» để Stockfish thấy thế lặp. Chỉ lùi qua nước quay lại được
     (số quân không đổi, không phải Tốt, không mất quyền nhập thành); dò nước theo id quân nên không cần sổ nước đi. */
  function position(S, prev) {
    const list = (prev || []).slice(-80).concat([S]), moves = [];
    let i = list.length - 1;
    for (; i > 0; i--) {
      const A = list[i - 1], B = list[i];
      if (A.turn === B.turn || !canUse(A)) break;
      let from = -1, to = -1, bad = 0;
      for (let s = 0; s < 64; s++) {
        const a = A.board[s], b = B.board[s];
        if ((a && a.id) === (b && b.id)) continue;
        if (a && !b) { bad += from >= 0 ? 1 : 0; from = s; } else if (!a && b) { bad += to >= 0 ? 1 : 0; to = s; } else bad++;
      }
      if (bad || from < 0 || to < 0 || A.board[from].id !== B.board[to].id || A.board[from].t === 'p') break;
      if (toFEN(A).split(' ')[2] !== toFEN(B).split(' ')[2]) break;
      moves.unshift(C.sqName(from) + C.sqName(to));
    }
    return 'position fen ' + toFEN(list[i]) + (moves.length ? ' moves ' + moves.join(' ') : '');
  }

  /* Mức → cách nghĩ. Theo SỐ NƯỚC (nodes) như chess_ai.js để iPad chậm vẫn cùng sức; ms = trần an toàn.
     2050–3150: Stockfish tự hạ sức (UCI_Elo). 3200–3600: đánh hết sức, số nước tăng dần 200 nghìn → 1,5 triệu. Tên mức, KHÔNG phải Elo đã đo. */
  function levelFor(elo) {
    const e = Math.max(2050, Math.min(3600, Math.round((elo || 2050) / 50) * 50));
    if (e <= SF_MAX) return { elo: e, limit: true, nodes: 200000, ms: 3000 };
    return { elo: e, limit: false, nodes: Math.round(200000 * Math.pow(7.5, (e - 3200) / 400)), ms: 6000 };
  }

  /* ---------- nói chuyện với Stockfish (mỗi lúc 1 việc) ---------- */
  let eng = null, failedAt = 0, chain = Promise.resolve(), cur = null, spawnFn = null;
  function spawn() {
    if (spawnFn) return spawnFn();
    const w = new Worker(FILE);
    return { send: s => w.postMessage(s), kill: () => w.terminate(), on(line, err) { w.onmessage = e => line(String(e.data)); w.onerror = e => { if (e && e.preventDefault) e.preventDefault(); err(new Error('stockfish worker error')); }; } };
  }
  function drop(e) { if (eng === e) eng = null; try { e.io.kill(); } catch (x) { /* bỏ qua */ } }
  function start() {
    if (eng) return eng.ready;
    if (failedAt && Date.now() - failedAt < T.retry) return Promise.reject(new Error('stockfish: waiting to retry'));
    const e = { io: null, waits: [], ready: null, limit: null, elo: 0, pv: 1 };
    eng = e;
    e.ready = new Promise((res, rej) => {
      const fail = err => { failedAt = Date.now(); clearTimeout(to); drop(e); rej(err); e.waits.splice(0).forEach(w => w.rej(err)); };
      e.fail = fail;
      const to = setTimeout(() => fail(new Error('stockfish: load timeout')), T.load);
      try { e.io = spawn(); } catch (err) { e.io = { kill() {} }; fail(err); return; }
      e.io.on(line => {
        for (const l of line.split('\n')) for (const w of e.waits.slice()) if (w.see(l.trim())) { e.waits.splice(e.waits.indexOf(w), 1); w.res(); }
      }, fail);
      e.waits.push({ see: l => l === 'uciok', rej() {}, res() { clearTimeout(to); failedAt = 0; res(e); } });
      e.io.send('uci');
    });
    e.ready.catch(() => {});
    return e.ready;
  }
  const preload = () => start().then(() => true, () => false);

  function run(job, S, o) {
    return start().then(e => new Promise((res, rej) => {
      if (job.dead) { rej(new Error('cancelled')); return; }
      const an = !!o.analyse, lv = an ? { limit: false, nodes: 300000, ms: 1500 } : levelFor(o.elo), pv = an ? o.pv || 3 : o.vary && !lv.limit ? 4 : 1, t0 = Date.now(), set = (k, v) => e.io.send(`setoption name ${k} value ${v}`);
      if (e.limit !== lv.limit) { set('UCI_LimitStrength', lv.limit); e.limit = lv.limit; }
      if (lv.limit && e.elo !== lv.elo) { set('UCI_Elo', lv.elo); e.elo = lv.elo; }
      if (e.pv !== pv) { set('MultiPV', pv); e.pv = pv; }
      const lines = {}, early = [];
      let best = '', depth = 0, nodes = 0, cut = false;
      const to = setTimeout(() => e.fail(new Error('stockfish: move timeout')), (o.ms || lv.ms) + T.extra);   // đơ → bỏ máy này, lần sau mở máy mới
      e.waits.push({
        see(l) {
          const mv = / pv (\S+)/.exec(l), sc = / score (cp|mate) (-?\d+)/.exec(l), d = /^info depth (\d+)/.exec(l);
          if (d && mv && sc && !/bound/.test(l)) {
            depth = +d[1]; const n = / nodes (\d+)/.exec(l); if (n) nodes = +n[1];
            const id = +((/ multipv (\d+)/.exec(l) || [0, 1])[1]);
            if (id === 1 && depth >= 2 && depth <= 5 && !early.includes(mv[1])) early.push(mv[1]);   // nước mà tìm NÔNG đã thấy (Coach: nước hay mà không nằm đây = khó thấy)
            lines[id] = { m: mv[1], v: sc[1] === 'cp' ? +sc[2] : (+sc[2] > 0 ? 30000 - +sc[2] : -30000 - +sc[2]) };
            if (o.mateIn && id === 1 && !cut && Math.abs(lines[1].v) >= 30000 - o.mateIn) { cut = true; e.io.send('stop'); }   // bản 19 (Checkmate): đã chứng minh xong, khỏi tìm tiếp
          }
          if (l.indexOf('bestmove') !== 0) return false;
          best = l.split(' ')[1]; return true;
        },
        rej(err) { clearTimeout(to); rej(err); },
        res() {
          clearTimeout(to);
          if (job.dead) { rej(new Error('cancelled')); return; }
          if (an) { res({ ok: true, lines: Object.keys(lines).sort((a, b) => a - b).map(k => lines[k]), early, depth, nodes, ms: Date.now() - t0 }); return; }
          if (pv > 1 && lines[1]) {                      // 2 máy đánh nhau: bốc 1 trong các nước gần như tốt bằng nhau cho mỗi ván mỗi khác
            const near = Object.keys(lines).map(k => lines[k]).filter(x => x.v >= lines[1].v - 30);
            best = near[Math.floor((o.rng || Math.random)() * near.length)].m;
          }
          const mv = C.legalMoves(S).find(m => m.k === 'mv' && uci(m) === best);
          if (!mv) { rej(new Error('stockfish: move not legal here ' + best)); return; }
          res({ ok: true, move: mv, info: { mode: 'sf', depth, nodes, ms: Date.now() - t0, limit: lv.limit } });
        }
      });
      job.stop = () => e.io.send('stop');
      if (an) e.io.send('setoption name Clear Hash');      // sổ cũ còn thì tìm nông cũng «thấy» nước sâu → chấm Tricky sai
      e.io.send(position(S, o.prev));
      e.io.send(`go nodes ${o.nodes || lv.nodes} movetime ${o.ms || lv.ms}`);
    }));
  }
  /* think(S, { elo, vary, prev }) → Promise({ ok, move, info }). Gọi mới = bỏ việc cũ; việc mới chỉ gửi đi sau khi việc cũ trả bestmove. */
  function think(S, o) {
    cancel();
    const job = { dead: false, stop: null };
    cur = job;
    const p = chain.then(() => { if (job.dead) throw new Error('cancelled'); return run(job, S, o || {}); });
    chain = p.catch(() => {}).then(() => { if (cur === job) cur = null; });   // xong rồi thì thôi: gọi cancel sau đó không gửi «stop» lạc cắt ngang việc khác
    return p;
  }
  /* analyse(S, { prev }) → Promise({ lines: [{ m, v }] tốt → tệ (tối đa 3), early, depth, ms }) — bản 14, cho Coach chấm nước. Đánh hết sức, không theo Elo.
     Xếp hàng sau việc đang chạy; think() mới KHÔNG huỷ nó. dead() trả true = khỏi làm nữa (ván đã đổi). */
  /* bản 19: o.mateIn = k, o.pv, o.nodes, o.ms — Checkmate của Coach hỏi «có chiếu hết trong k nước không» */
  function analyse(S, o) {
    o = Object.assign({ analyse: true }, o);
    const job = { dead: false, stop: null };
    const p = chain.then(() => { if (o.dead && o.dead()) throw new Error('cancelled'); return run(job, S, o); });
    chain = p.catch(() => {});
    return p;
  }
  function cancel() { if (cur) { cur.dead = true; if (cur.stop) { try { cur.stop(); } catch (e) { /* bỏ qua */ } } cur = null; } }

  return { canUse, think, analyse, cancel, preload, levelFor, toFEN, uci, position, T, FILE,
    get loaded() { return !!eng; }, _spawn(f) { spawnFn = f; failedAt = 0; if (eng) drop(eng); eng = null; } };
}));
