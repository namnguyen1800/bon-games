/* chess_lessons.js — 12 bài học của COACH (Open / Mid / End, mỗi nhóm 4 bài). Bon LUÔN cầm Trắng, Trắng đi trước.
   File này chỉ TÍNH: thế cờ, câu nói, và status() = đã đạt mục tiêu chưa. Không đụng màn hình → chạy được trong node (tools/test_lessons.js).
   Mục tiêu xét theo Ý (có chĩa đôi không, có ghim không…) chứ không so với một nước cố định. Trắng vừa đi xong mà đạt → 'win' ngay, khỏi chờ Coach đáp.
   Quân nhận ra bằng p.id (chess_core giữ id suốt ván, kể cả khi Tốt phong). Hàm xét tra theo lesson.id nên lesson chép qua JSON vẫn dùng được. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./chess_core.js'));
  else root.ChessLessons = factory(root.ChessCore);
}(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';
  const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
  const GROUPS = { open: 'Open', mid: 'Mid', end: 'End' };

  const LESSONS = [
    { id: 'take-center', group: 'open', title: 'Take the center', fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      say: 'Put two pawns in the middle!', hints: ['The middle is the best place!', 'Move your king pawn and queen pawn!'],
      win: 'Yes! You own the middle!', elo: 900, maxMoves: 8 },
    { id: 'bring-out', group: 'open', title: 'Wake them up', fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
      say: 'Bring out three knights or bishops!', hints: ['Your knights love to jump out!', 'Move a new one every time!'],
      win: 'Wow! Your team is awake!', elo: 900, maxMoves: 9 },
    { id: 'castle', group: 'open', title: 'Hide the king', fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 4 4',
      say: 'Let’s castle and hide your king!', hints: ['First, move your bishop out!', 'Now slide your king two squares!'],
      win: 'Your king is safe and cozy!', elo: 900, maxMoves: 8 },
    { id: 'stop-mate', group: 'open', title: 'Stop the trick', fen: 'rnb1k1nr/pppp1ppp/8/2b1p3/2B1P2q/2N5/PPPP1PPP/R1BQK1NR w KQkq - 4 4',
      say: 'I want checkmate! Can you stop me?', hints: ['Look at the pawn by your king!', 'Guard that pawn with your queen!'],
      win: 'You stopped my sneaky trick!', elo: 1700, maxMoves: 4 },
    { id: 'free-piece', group: 'mid', title: 'Free piece', fen: '6k1/5ppp/p3n3/8/1b2R3/8/2N2PPP/6K1 w - - 0 1',
      say: 'Find a piece that nobody guards!', hints: ['Which piece has no helper?', 'Look at my bishop!'],
      win: 'Yum! That one was free!', elo: 1200, maxMoves: 3 },
    { id: 'fork', group: 'mid', title: 'Fork', fen: '1r1q3k/p5pp/8/4N3/5P2/7P/6PK/8 w - - 0 1',
      say: 'Attack two pieces, then take one!', hints: ['Your knight can attack two at once!', 'Jump close to my queen!'],
      win: 'Two at once! What a fork!', elo: 1200, maxMoves: 5 },
    { id: 'pin', group: 'mid', title: 'Pin', fen: '4k3/1p3ppp/2n1b3/8/8/8/1P3PPP/3R1BK1 w - - 0 1',
      say: 'Trap a piece in front of my king!', hints: ['Look at the lines to my king!', 'Aim your bishop or rook there!'],
      win: 'It’s stuck! That’s a pin!', elo: 900, maxMoves: 4 },
    { id: 'save-piece', group: 'mid', title: 'Save your piece', fen: '6k1/5ppp/p4b2/3N4/3R4/8/5PPP/6K1 w - - 0 1',
      say: 'Uh-oh! Keep all your pieces safe!', hints: ['Look where my bishop is aiming!', 'Your rook needs a safe square!'],
      win: 'Phew! Everyone is safe!', elo: 1700, maxMoves: 3 },
    { id: 'two-rooks', group: 'end', title: 'Two rooks', fen: '8/8/5k2/R7/8/8/8/1R4K1 w - - 0 1',
      say: 'Checkmate me with your two rooks!', hints: ['Your rooks can make a wall!', 'Take turns pushing my king back!'],
      win: 'Checkmate! Your rooks are awesome!', elo: 900, maxMoves: 12 },
    { id: 'queen-mate', group: 'end', title: 'Queen and king', fen: '3k4/8/8/3K4/8/8/6Q1/8 w - - 0 1',
      say: 'Checkmate me with queen and king!', hints: ['Walk your king closer to mine!', 'Put your queen beside your king!'],
      win: 'Checkmate! What a great team!', elo: 900, maxMoves: 15 },
    { id: 'rook-mate', group: 'end', title: 'Rook and king', fen: '3k4/8/8/3K4/8/8/8/4R3 w - - 0 1',
      say: 'Checkmate me with rook and king!', hints: ['Face my king with your king!', 'Then check me with your rook!'],
      win: 'Checkmate! That was a hard one!', elo: 900, maxMoves: 20 },
    { id: 'make-queen', group: 'end', title: 'Make a queen', fen: '5k2/8/8/2PK4/8/8/8/8 w - - 0 1',
      say: 'Walk your pawn to the top!', hints: ['Your king can help your pawn!', 'Walk them up together!'],
      win: 'Ta-da! You made a new queen!', elo: 900, maxMoves: 18 }
  ];

  /* ---------- đồ dùng chung ---------- */
  const each = (S, f) => { for (let s = 0; s < 64; s++) if (S.board[s]) f(S.board[s], s); };
  const pieces = (S, c) => { const a = []; each(S, (p, s) => { if (!c || p.c === c) a.push({ id: p.id, t: p.t, c: p.c, s, moved: p.moved }); }); return a; };
  const byId = (S, id) => pieces(S).find(p => p.id === id);
  const balance = S => { let v = 0; each(S, p => { if (p.t !== 'k') v += p.c === 'w' ? VAL[p.t] : -VAL[p.t]; }); return v; };
  const big = p => 'nbrq'.indexOf(p.t) >= 0;                       // không kể Tốt và Vua

  // bên đang tới lượt ăn ở ô sq (rồi ăn qua ăn lại) thì lời nhiều nhất bao nhiêu; 0 = không ăn được hoặc ăn là lỗ
  function gainAt(S, sq) {
    const v = S.board[sq]; if (!v || S.result) return 0;
    let best = 0;
    for (const m of C.legalMoves(S)) {
      if (m.k !== 'mv' || m.to !== sq || (m.promo && m.promo !== 'q')) continue;
      best = Math.max(best, VAL[v.t] - gainAt(C.applyCore(S, m, { assume: 'win' }).S, sq));
    }
    return best;
  }
  // như trên, xét mọi quân của bên kia
  const bestGain = S => Math.max(0, ...pieces(S, C.opp(S.turn)).map(p => gainAt(S, p.s)));

  // các quân gặp theo từng hướng từ ô s: mỗi hướng 1 mảng [{ quân gần nhất }, { quân ngay sau nó }]
  const ROOK = [[1, 0], [-1, 0], [0, 1], [0, -1]], BISH = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const DIRS = { r: ROOK, b: BISH, q: ROOK.concat(BISH) };
  function rays(S, p) {
    return (DIRS[p.t] || []).map(([df, dr]) => {
      const hit = []; let f = (p.s & 7) + df, r = (p.s >> 3) + dr;
      for (; f >= 0 && f < 8 && r >= 0 && r < 8 && hit.length < 2; f += df, r += dr) { const x = S.board[r * 8 + f]; if (x) hit.push({ id: x.id, t: x.t, c: x.c, s: r * 8 + f }); }
      return hit;
    });
  }
  // các quân Đen mà quân Trắng p đang chĩa vào
  function targets(S, p) {
    if (DIRS[p.t]) return rays(S, p).map(h => h[0]).filter(x => x && x.c === 'b');
    const f0 = p.s & 7, r0 = p.s >> 3;
    return pieces(S, 'b').filter(x => {
      const a = Math.abs((x.s & 7) - f0), d = (x.s >> 3) - r0, b = Math.abs(d);
      return p.t === 'n' ? a * b === 2 : p.t === 'p' ? a === 1 && d === 1 : Math.max(a, b) === 1;
    });
  }

  /* ---------- từng bài. x = { L, st, S: ván bây giờ, S0: lúc đầu, mine: Trắng vừa đi } → 'win' | 'fail' | null ---------- */
  const mateLesson = need => x => {                                  // chiếu hết do status() lo; ở đây chỉ xét còn đủ quân không
    const has = pieces(x.S, 'w').filter(p => p.t === need.t).length;
    // Đen vừa ăn mất, hoặc quân cuối cùng đã mất → hết đường
    return has < need.n ? 'fail' : null;
  };
  const CENTER = ['d4', 'e4', 'd5', 'e5'].map(C.sqIdx);
  const CHECK = {
    // 2 Tốt khác nhau đã từng đứng ở 4 ô giữa (Tốt đầu bị đổi mất vẫn tính)
    'take-center'(x) {
      const seen = new Set();
      for (const S of x.st) for (const q of CENTER) { const p = S.board[q]; if (p && p.c === 'w' && p.t === 'p') seen.add(p.id); }
      if (seen.size >= 2) return 'win';
      return seen.size + pieces(x.S, 'w').filter(p => p.t === 'p' && !seen.has(p.id)).length < 2 ? 'fail' : null;
    },
    // 3 Mã / Tượng đã rời hàng 1. Quân ra rồi mà đổi ngang vẫn tính; cho không thì không tính; quân sắp bị ăn không chưa tính
    'bring-out'(x) {
      const home = pieces(x.S0, 'w').filter(p => p.t === 'n' || p.t === 'b');
      let out = 0, gone = 0, left = 0;
      for (const h of home) {
        const now = byId(x.S, h.id), was = x.st.some(S => { const p = byId(S, h.id); return p && p.s >> 3 > 0; });
        if (now) { left++; if (now.s >> 3 > 0 && !(x.mine && gainAt(x.S, now.s) >= 2)) out++; } else if (was) gone++;
      }
      const even = balance(x.S) - balance(x.S0) >= -1;
      if (x.mine && out + (even ? gone : 0) >= 3) return 'win';
      return left + gone < 3 ? 'fail' : null;
    },
    // Vua Trắng đi 2 ô trong một nước = nhập thành (bên nào cũng được)
    castle(x) {
      for (let i = 1; i < x.st.length; i++) if (Math.abs(C.kingSq(x.st[i], 'w') - C.kingSq(x.st[i - 1], 'w')) === 2) return 'win';
      const P = pieces(x.S, 'w');
      return P.find(p => p.t === 'k').moved || !P.some(p => p.t === 'r' && !p.moved) ? 'fail' : null;
    },
    // Đen không còn chiếu hết ngay được, không ăn lời ở f2 được, và Trắng không vừa đưa Xe / Hậu cho ăn
    'stop-mate'(x) {
      if (!x.mine) return null;
      if (C.legalMoves(x.S).some(m => { const r = C.play(x.S, m, {}).S.result; return r && r.winner === 'b'; })) return null;
      return gainAt(x.S, C.sqIdx('f2')) <= 0 && bestGain(x.S) < 5 && balance(x.S) - balance(x.S0) > -3 ? 'win' : null;
    },
    // ăn được một quân (không phải Tốt) mà tính cả nước ăn lại vẫn lời từ 2 trở lên
    'free-piece'(x) {
      const took = pieces(x.S0, 'b').filter(big).some(p => !byId(x.S, p.id));
      if (x.mine && took && balance(x.S) - bestGain(x.S) - balance(x.S0) >= 2) return 'win';
      return !pieces(x.S, 'w').some(big) || !pieces(x.S, 'b').some(big) ? 'fail' : null;
    },
    // có lúc một quân Trắng chĩa ≥ 2 quân «lớn» (Vua, hoặc đáng giá hơn nó), sau đó ăn được một trong các quân ấy và vẫn lời
    fork(x) {
      const st = x.st;
      if (x.mine) for (let i = 1; i < st.length - 1; i++) {
        if (st[i - 1].turn !== 'w') continue;
        for (const p of pieces(st[i], 'w')) {
          const T = targets(st[i], p).filter(t => VAL[t.t] > VAL[p.t]);
          if (T.length >= 2 && T.some(t => !byId(x.S, t.id)) && balance(x.S) - bestGain(x.S) - balance(st[i]) >= 2) return 'win';
        }
      }
      return !pieces(x.S, 'w').some(big) || !pieces(x.S, 'b').some(big) ? 'fail' : null;
    },
    // Xe / Tượng / Hậu Trắng chĩa vào một quân Đen, ngay sau nó cùng đường là Vua (hoặc Hậu đáng giá hơn); quân ghim không bị ăn lỗ
    pin(x) {
      const P = pieces(x.S, 'w').filter(p => DIRS[p.t]);
      if (x.mine && P.some(p => gainAt(x.S, p.s) <= 0 && rays(x.S, p).some(([a, b]) => a && b && a.c === 'b' && b.c === 'b' && big(a) && (b.t === 'k' || (b.t === 'q' && a.t !== 'q'))))) return 'win';
      return !P.length || !pieces(x.S, 'b').some(big) ? 'fail' : null;
    },
    // Trắng đi xong, tính cả nước Đen ăn lời nhất, mà vẫn không lỗ quá 1 (chạy, đổi, che, ăn quân đang doạ… đều được)
    'save-piece'(x) {
      const d = balance(x.S) - balance(x.S0);
      if (x.mine) return d - bestGain(x.S) >= -1 ? 'win' : null;
      return d + bestGain(x.S) <= -2 ? 'fail' : null;
    },
    'two-rooks': mateLesson({ t: 'r', n: 2 }),
    'queen-mate': mateLesson({ t: 'q', n: 1 }),
    'rook-mate': mateLesson({ t: 'r', n: 1 }),
    // Tốt thành Hậu và Hậu mới không bị ăn ngay
    'make-queen'(x) {
      const pawns = pieces(x.S0, 'w').filter(p => p.t === 'p').map(p => byId(x.S, p.id)).filter(Boolean);
      const q = pawns.find(p => p.t === 'q');
      if (q && (!x.mine || gainAt(x.S, q.s) <= 0)) return 'win';
      return pawns.some(p => p.t === 'p' || p.t === 'q') ? null : 'fail';
    }
  };

  /* states = [ván lúc đầu, … ván bây giờ], mỗi nước của bên nào cũng thêm 1 ván. Hàm thuần: không sửa gì, gọi lại bao nhiêu lần cũng vậy. */
  function status(lesson, states) {
    const n = states.length, S = states[n - 1];
    if (n < 2) return null;
    let used = 0; for (let i = 1; i < n; i++) if (states[i - 1].turn === 'w') used++;
    if (S.result) {
      if (S.result.winner === 'w') return 'win';                     // chiếu hết Coach ở bài nào cũng là thắng
      return 'fail';                                                 // bị chiếu hết, hết nước đi (hoà), hoà
    }
    const r = CHECK[lesson.id]({ L: lesson, st: states, S, S0: states[0], mine: states[n - 2].turn === 'w' });
    return r || (used >= lesson.maxMoves ? 'fail' : null);
  }

  // mọi câu trong file này → thu tiếng
  const lines = () => Array.from(new Set([].concat(...LESSONS.map(l => [l.say].concat(l.hints, l.win)))));

  return { LESSONS, GROUPS, status, lines };
}));
