/* chess_coach.js — bản 14: COACH của Bon (Bon 12-23, 3 video; Nam chọn hình D). File này chỉ TÍNH: chấm nước, giai đoạn, gợi ý, câu nói.
   Không đụng màn hình / ván cờ (chess_app.js lo) → chạy được trong node để thử (tools/test_coach.js).
   Điểm thế cờ lấy từ chess_sf.js analyse(): lines = [{ m: 'e2e4', v }] tốt → tệ, v tính cho BÊN ĐANG ĐI, chiếu hết trong n nước = 30000 − n.
   Tên mức là của Bon. Mốc 2 / 5 / 10 / 20 % cơ hội thắng bị mất = bảng của chess.com (support 8572705); ghép với tên Bon là Claude tự đặt. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./chess_core.js'));
  else root.ChessCoach = factory(root.ChessCore);
}(typeof self !== 'undefined' ? self : this, function (C) {
  'use strict';
  const MATE = 29000, VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
  const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
  const LEVELS = {
    excellent: { label: 'Excellent', face: 2, color: '#1f9d6b' }, great: { label: 'Great', face: 2, color: '#2b7fc4' }, tricky: { label: 'Tricky', face: 3, color: '#8a55c9' },
    good: { label: 'Good', face: 1, color: '#4f8a36' }, notbad: { label: 'Not bad', face: 1, color: '#7d7a3a' }, bad: { label: 'Bad', face: 1, color: '#a8640f' },
    wrong: { label: 'Wrong', face: 3, color: '#c0432f', ask: true }, error: { label: 'Error', face: 3, color: '#a3265a', ask: true }, errorwrong: { label: 'Error wrong', face: 4, color: '#5d5d6b' }
  };
  const uci = m => C.sqName(m.from) + C.sqName(m.to) + (m.promo || '');
  const other = c => (c === 'w' ? 'b' : 'w');
  // điểm → cơ hội thắng 0…1 (đường cong Lichess dùng cho Accuracy); đã thấy chiếu hết = chắc thắng / chắc thua
  const win = v => (v >= MATE ? 1 : v <= -MATE ? 0 : 1 / (1 + Math.exp(-0.00368208 * v)));
  const byLoss = x => (x <= 0.02 ? 'excellent' : x <= 0.05 ? 'good' : x <= 0.10 ? 'notbad' : x <= 0.20 ? 'bad' : 'wrong');

  /* o = { S (trước nước đi), move, after (ván sau), pre: { lines, early }, post: { lines } | null, last: ô vừa bị địch ăn (-1) , coach: true nếu Coach đi }
     → { level, loss, missedMate } · null = không chấm (chỉ có 1 nước đi được / thiếu số liệu) */
  function grade(o) {
    const L = o.pre && o.pre.lines, u = uci(o.move);
    if (!L || !L.length || C.legalMoves(o.S).length < 2) return null;
    const best = L[0], me = o.S.turn, r = o.after.result, same = L.find(x => x.m === u);
    let v;
    if (r) v = r.winner === me ? 30000 : r.winner ? -30000 : 0;
    else if (o.post && o.post.lines && o.post.lines.length) v = -o.post.lines[0].v;
    else if (same) v = same.v; else return null;
    const loss = best.m === u || (r && r.winner === me) ? 0 : Math.max(0, win(best.v) - win(v));
    const missedMate = best.v >= 30000 - 2 && v < MATE;
    let level;
    if (missedMate) level = 'error';
    else {
      level = byLoss(loss);
      /* đang thắng / thua quá đậm thì cơ hội thắng gần như đứng yên → cho mất Hậu vẫn ra «Excellent» (con soi lỗi 12-23). Chặn: tụt ≥ 2 Tốt so với
         nước hay nhất = không khen; tụt ≥ 5 Tốt mà không còn đang thắng = Bad. Không bao giờ nặng tới mức phải hỏi đi lại. Mốc thử, Claude tự đặt. */
      const drop = best.m === u || (r && r.winner === me) ? 0 : best.v - v;
      if (drop >= 200 && (level === 'excellent' || level === 'good' || level === 'notbad')) level = drop >= 500 && v < 300 ? 'bad' : 'notbad';
      const second = L.find(x => x.m !== u);
      if (level === 'excellent' && second && win(v) - win(second.v) >= 0.10 && !(o.last >= 0 && o.move.to === o.last)) {
        level = (o.pre.early || []).length && !o.pre.early.includes(u) ? 'tricky' : 'great';
      }
    }
    if (o.coach) level = level === 'error' || level === 'wrong' ? 'errorwrong' : level;
    return { level, loss, missedMate };
  }

  /* ---------- giai đoạn ván ---------- */
  function phase(S) {
    let mat = 0, home = 0;
    for (let s = 0; s < 64; s++) {
      const p = S.board[s]; if (!p) continue;
      if ('nbrq'.indexOf(p.t) >= 0) mat += VAL[p.t];
      if ((p.t === 'n' || p.t === 'b') && (s >> 3) === (p.c === 'w' ? 0 : 7) && !p.moved) home++;
    }
    return mat <= 24 ? 'end' : S.ply < 24 && home >= 3 ? 'open' : 'mid';
  }
  const PHASE_SAY = { open: 'Bring your knights and bishops out!', mid: 'Look for pieces you can take!', end: 'Use your king now!' };

  /* ---------- quân của bên c sắp bị ăn lỗ (mũi tên đỏ) ---------- */
  function threats(S, c) {
    if (S.result || C.inCheck(S, c)) return [];
    const O = Object.assign({}, S, { turn: other(c), ep: -1, pending: null }), out = [];
    for (const m of C.legalMoves(O)) {
      const p = m.k === 'mv' && S.board[m.to]; if (!p || p.c !== c) continue;
      const a = S.board[m.from], N = C.applyCore(O, m, { assume: 'win' }).S;
      const back = !N.result && C.legalMoves(N).some(x => x.k === 'mv' && x.to === m.to);
      const gain = VAL[p.t] - (back ? VAL[a.t] : 0);
      if (gain > 0) out.push({ from: m.from, to: m.to, t: p.t, gain });
    }
    const top = {}; for (const x of out.sort((p, q) => q.gain - p.gain)) if (!top[x.to]) top[x.to] = x;
    return Object.keys(top).map(k => top[k]).sort((p, q) => q.gain - p.gain).slice(0, 2);
  }

  /* ---------- gợi ý: lần 1 = ý, lần 2 = nước (mũi tên xanh) ---------- */
  function hint(S, line) {
    const m = line && C.legalMoves(S).find(x => x.k === 'mv' && uci(x) === line.m);
    if (!m) return null;
    const p = S.board[m.from], t = threats(S, S.turn), saves = t.find(x => x.to === m.from);
    const say = line.v >= 30000 - 1 ? 'Look for a checkmate!' : m.promo ? 'Your pawn is almost there!' : p.t === 'k' && Math.abs(m.to - m.from) === 2 ? 'Can you hide your king?'
      : C.inCheck(S, S.turn) ? 'Your king needs help!' : saves ? 'Your ' + NAME[p.t] + ' is in danger!' : S.board[m.to] ? 'You can take something!' : 'Look at your ' + NAME[p.t] + '!';
    return { say, from: m.from, to: m.to, threats: t, say2: 'Try this one!' };
  }

  /* ---------- câu nói: khen nhiều, chê nhẹ, ≤ 8 chữ, không chê người ---------- */
  const SAY = {
    excellent: ['Wow! What a move!', 'Super smart!', 'Yes! I love it!'], great: ['You found the best one!', 'Great! That saved the day!', 'Only the best find that!'],
    tricky: ['Ooh, that was hard to see!', 'Sneaky! I missed that!'], good: ['Nice move!', 'Good thinking!', 'That works well!'],
    notbad: ['Okay! Keep looking around.', 'Not bad! Keep going.'], bad: ['Hmm, there was a stronger one.', 'Close! Check every piece first.'],
    wrong: ['Careful! Want another look?', 'Wait! Look one more time.'], error: ['Psst! There was a checkmate!'], errorwrong: ['Oops! That was MY mistake.', 'Uh-oh, I missed that one!']
  };
  const REST = { start: 'Hi! Let’s play and learn!', win: 'You won! I’m so proud!', lose: 'Good game! You’re getting better!', draw: 'A draw! Well played!', nograde: 'I can’t grade right now.', retry: 'Good idea! Try again.', go: 'Okay! Let’s keep going.', think: 'Hmm, let me think. Try again!', almost: 'Almost! Let’s try again.', back: 'Back to our game!', pick: 'Pick a lesson!' };
  /* bản 19 CHECKMATE với Coach (Bon 12-29: «Has "wrong, or correct", that's wrong, u correct, u got that right») */
  const MARKS = { mright: { label: '✓ Correct', face: 2, color: '#1f9d6b' }, mwrong: { label: '✗ Wrong', face: 3, color: '#c0432f' } };
  const MATE_SAY = {
    start: ['Find the checkmate!'], right: ['You’re correct!', 'You got that right!', 'Correct! Keep going!'], wrong: ['That’s wrong! Look one more time.', 'Not that one! You can find it.'],
    win: ['Correct! That’s checkmate!', 'You got that right! Checkmate!'], lose: ['That’s wrong! Let’s try again.'], out: ['No steps left! Let’s try again.'], unsure: ['Okay! Keep looking.']
  };
  const mateSay = (k, i) => MATE_SAY[k][(i | 0) % MATE_SAY[k].length];
  function say(level, i, info) {
    if ((level === 'wrong' || level === 'bad') && info && info.loses) return 'Careful! Your ' + NAME[info.loses] + ' is in danger!';
    const L = SAY[level]; return L[((i | 0) % L.length + L.length) % L.length];
  }
  // sau nước dở: nước trả lời hay nhất của địch có ăn LỜI quân nào lớn hơn Tốt không (ăn xong bị ăn lại ngang giá = đổi quân, không phải mất)
  function losesWhat(after, post) {
    const l = post && post.lines && post.lines[0]; if (!l) return null;
    const m = C.legalMoves(after).find(x => x.k === 'mv' && uci(x) === l.m), p = m && after.board[m.to];
    if (!p || p.t === 'p' || p.t === 'k') return null;
    const N = C.applyCore(after, m, { assume: 'win' }).S, back = !N.result && C.legalMoves(N).some(x => x.k === 'mv' && x.to === m.to);
    return VAL[p.t] - (back ? VAL[after.board[m.from].t] : 0) >= 2 ? p.t : null;
  }
  // mọi câu Coach có thể nói → tools/build_coach_voice.py thu tiếng (giọng 2, Nam chọn 12-23); test_coach.js đòi câu nào cũng có tiếng
  function lines() {
    const N = ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
    return Array.from(new Set([].concat(...Object.values(SAY), Object.values(REST), ...Object.values(MATE_SAY), Object.values(PHASE_SAY), N.map(n => 'Look at your ' + n + '!'),
      N.slice(0, 5).map(n => 'Your ' + n + ' is in danger!'), N.slice(1, 5).map(n => 'Careful! Your ' + n + ' is in danger!'),
      ['Look for a checkmate!', 'Your pawn is almost there!', 'Can you hide your king?', 'Your king needs help!', 'You can take something!', 'Try this one!'])));
  }
  return { lines, LEVELS, MARKS, MATE_SAY, mateSay, REST, SAY, PHASE_SAY, grade, win, byLoss, phase, threats, hint, say, losesWhat, uci };
}));
