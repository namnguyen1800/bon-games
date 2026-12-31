/* chess_app.js — ráp luật (chess_core) + hình (chess_view) + bảng hai đầu + nút ⚙ của MẪU cờ vua Bon.
   Lưu lựa chọn ⚙ ở khoá RIÊNG của mẫu (bon_chess_mau_v1) — không đụng game thật nào. */
(function () {
  'use strict';
  const C = window.ChessCore;
  const KEY = 'bon_chess_mau_v1';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  /* board: kiểu bàn lúc chơi — 'flat' (phẳng kiểu chess.com, Nam gửi 11-21, mặc định mới) hoặc 3 kiểu 3D (tiltTurn / tiltFixed / topBadge) + 'top'.
     style: kiểu quân khi bàn 3D. fight: 'tilt' (đánh ngay trên bàn cờ — Nam chọn kiểu B 11-29; từ bản 11 là kiểu DUY NHẤT trong ⚙, cả bàn
     phẳng lẫn bàn 3D) — 'arena' (chuyển cảnh) chỉ còn cho bộ thử (?fight= / setOpt) + đường dự phòng máy không có WebGL2.
     customs + layout: quân Bon tự chế + bàn đã xếp (tường…). */
  const DEF = { board: 'flat', style: 'warriors', fight: 'tilt', art: 'paint', death: 'random', battleLen: 'off', cutscene: 'toward', dice: 'off', diceIds: [], sound: 'on', ability: 'off', friendFight: 'self',
    timer: 0,             // 13n: giây cho mỗi bên (0 = không giờ) — bánh xe ⏱ Timer trong ⚙
    setupColor: 'w',      // 13j: màu đang chọn trong bảng chọn quân lúc xếp bàn — giữ tới khi đổi (Nam 12-05)
    // 13l ĐÁNH VỚI MÁY (Nam 12-05: «tạo NPC… chọn player là froggy, elo… list kéo lên kéo xuống, 600 – 2000, mỗi cái cách 100»).
    // npcColor = màu NGƯỜI cầm: 'w' / 'b' / 'r' (ngẫu nhiên mỗi ván). Mình tự đặt: 4 em đều làm máy được, mở lần đầu 800, Trắng/Đen/ngẫu nhiên.
    npc: 'off', npcFriend: 'froggy', npcElo: 800, npcColor: 'w',
    // 13q XEM 2 MÁY ĐÁNH (Nam 12-20: «2 bot play with each other … tùy theo elo»): npc = 'watch' → npcFriend/npcElo cầm Trắng, 2 mục dưới cầm Đen
    npcFriend2: 'chicken', npcElo2: 800,
    coachElo: 800, coachPrev: null, lessons: {},   // bản 14 COACH (Bon 12-23; Nam «Bon tự chọn mức»): npc = 'coach'. coachPrev = thẻ luật / xúc xắc đang bật trước khi vào Coach → ra thì trả lại
    // bản 17 CHECKMATE (Nam 12-27). mate = lựa chọn trong bảng Checkmate (bon = bàn Bon xếp lần cuối). matePrev = kiểu chơi / thẻ / xúc xắc trước khi vào → ra thì trả lại
    mate: null, matePrev: null,
    customs: [], layout: { walls: [], pieces: [], removed: [] } };
  const set = Object.assign({}, DEF);
  try { Object.assign(set, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* chỗ lưu bị chặn → dùng mặc định */ }
  if (set.matePrev) { Object.assign(set, set.matePrev); set.matePrev = null; }      // tắt app giữa ván Checkmate → mở lại là kiểu chơi + ván cũ
  set.mate = Object.assign({ setup: 'auto', steps: 3, bonSteps: 1, elo: set.coachElo || 800, bon: '', levels: [], old: [] }, { bonSteps: Math.min(3, (set.mate && set.mate.steps) || 1) }, set.mate);   // bản 19: levels = [{ fen, n }] Bon bấm 💾 Save
  if (!Array.isArray(set.mate.levels)) set.mate.levels = [];
  if (!Array.isArray(set.mate.old)) set.mate.old = [];                            // bàn CHƯA Save bị Clear all / mở Level khác đè lên → nút «↩ Put it back»
  if (!set.layout || !Array.isArray(set.layout.walls)) set.layout = { walls: [], pieces: [], removed: [] };
  if (!Array.isArray(set.customs)) set.customs = [];
  /* Nhiều bàn đã xếp (Nam 12-04): set.layout = bàn ĐANG DÙNG, cũng chính là set.boards[set.cur]. Máy có sẵn 1 bàn đã xếp → thành Board 1. */
  if (!Array.isArray(set.boards) || !set.boards.length) { set.boards = [set.layout]; set.cur = 0; }
  if (!set.boards[set.cur]) set.cur = 0;
  set.boards[set.cur] = set.layout;
  set.boards = set.boards.map(upLayout); set.layout = set.boards[set.cur];
  // 11-30: Nam chọn kiểu B "đánh ngay trên bàn" thay chuyển cảnh. 11-30 tối (bản 11) Nam chốt: «mình muốn kiểu đánh ngay trên bàn kiểu
  // chiến binh đẹp, bỏ cái chuyển cảnh tới đấu trường» → ⚙ bỏ hàng «Lúc ăn quân» (chuyển cảnh + bàn 3D sà xuống bản 1) và nút «Chia đôi
  // màn» («Không cần, 1 màn là được»). Máy còn lưu kiểu cũ — kể cả tự chọn lại chuyển cảnh sau lần chuyển cờ tbB — về mặc định.
  set.fight = 'tilt'; set.tbB = 1;
  if (set.cutscene === 'split') set.cutscene = 'toward';
  // 12-01: Nam xem 3 video bàn 3D (trang BAN_3D.html): «tôi chỉ chọn số 1 · bàn nghiêng · quân Chiến binh» → popup: mở game vẫn bàn
  // phẳng + «Bỏ, chỉ giữ số 1» → ⚙ «Bàn cờ lúc chơi» còn Phẳng + 3D nghiêng xoay, bỏ hàng «Quân 3D» (bàn nghiêng luôn Chiến binh).
  // Máy còn lưu kiểu đã bỏ → về mặc định. Các kiểu cũ vẫn gọi được bằng setOpt (bộ thử).
  if (set.board !== 'flat' && set.board !== 'tiltTurn') set.board = DEF.board;
  set.style = DEF.style;
  // 12-04 (bản 13e): Nam «remove: fighter: 3d withcode» + «when a piece loss: random, ko cần chọn, mặc định random 1 trong 3 cái này»
  // → ⚙ bỏ ô «3D made with code» và cả hàng «When a piece loses»; mỗi trận tự bốc 1 trong 3 kiểu chết (chess_view.js deathFor).
  // Máy còn lưu kiểu cũ → về mặc định. setOpt vẫn ép được 3D / 1 kiểu chết cố định (bộ thử).
  set.art = DEF.art; set.death = DEF.death;
  // 12-23 (bản 16): Nam «battle mode để off as default» → mặc định Off; máy đang lưu mức cũ thì về Off ĐÚNG 1 LẦN, sau đó bật lại là giữ.
  // ?battle=long|short = lần mở đầu có trận bật sẵn (bộ thử cảnh đánh nhau dùng).
  if (!set.bOff) { set.battleLen = (/[?&]battle=(long|short)\b/.exec(location.search) || [])[1] || DEF.battleLen; set.bOff = 1; }
  const save = () => { set.boards[set.cur] = set.layout; try { localStorage.setItem(KEY, JSON.stringify(set)); } catch (e) { /* bỏ qua */ } };
  const rand = () => { try { return crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296; } catch (e) { return Math.random(); } };

  /* ---------- âm thanh (tiếng thật Mixkit + tiếng xúc xắc tự tạo) ---------- */
  const SND = { ctx: null, buf: {}, ok: false };
  function sndInit() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || SND.ctx) return;
    SND.ctx = new AC();
    const src = window.CHESS_SOUNDS || {};
    for (const k of Object.keys(src)) {
      const bin = atob(src[k].split(',')[1]), arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      SND.ctx.decodeAudioData(arr.buffer, b => { SND.buf[k] = b; }, () => {});
    }
  }
  function unlock() {
    sndInit();
    if (!SND.ctx) return;
    if (SND.ctx.state !== 'running') SND.ctx.resume();
    if (!SND.ok) { const b = SND.ctx.createBuffer(1, 1, 22050), s = SND.ctx.createBufferSource(); s.buffer = b; s.connect(SND.ctx.destination); s.start(0); SND.ok = true; }
  }
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('touchend', unlock, { passive: true });
  const sfxLog = [];
  function sfx(key, vol, rate) {
    sfxLog.push(key); if (sfxLog.length > 300) sfxLog.shift();
    if (set.sound !== 'on' || !SND.ctx) return;
    if (key === 'dice') { rattle(vol || 0.8); return; }
    const b = SND.buf[key]; if (!b) return;
    const s = SND.ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate || 1;
    const g = SND.ctx.createGain(); g.gain.value = vol === undefined ? 1 : vol;
    s.connect(g); g.connect(SND.ctx.destination); s.start();
  }
  function rattle(vol) {
    const ctx = SND.ctx; let t = ctx.currentTime + 0.01;
    for (let i = 0; i < 15; i++) {            // ~1,4 giây, khớp xúc xắc lăn lâu hơn (Nam 11-21)
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.025), ctx.sampleRate), d = buf.getChannelData(0);
      for (let j = 0; j < d.length; j++) d[j] = (Math.random() * 2 - 1) * Math.pow(1 - j / d.length, 3);
      const s = ctx.createBufferSource(); s.buffer = buf;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2200 + Math.random() * 1800; f.Q.value = 3;
      const g = ctx.createGain(); g.gain.value = vol * Math.max(0.12, 0.9 - i * 0.05);
      s.connect(f); f.connect(g); g.connect(ctx.destination); s.start(t);
      t += 0.035 + i * 0.008 + Math.random() * 0.015;
    }
  }

  /* ---------- bố cục: hai bảng ở hai đầu, bảng đầu xa xoay ngược ---------- */
  const pW = $('#pW'), pB = $('#pB'), wrap = $('#boardWrap');
  const homeBtn = $('#homeBtn'), leaveEl = $('#leavePop');
  const panelOf = c => (c === 'w' ? pW : pB);
  let view = null, orient = 'portrait', flipped = false;   // flipped (13m): màn lật 180° — xem syncFlip
  /* 13q CHƠI MỘT MÌNH = 1 chiều nhìn (Nam 12-20). solo() đúng cả lúc xếp bàn, để màn không xoay qua xoay lại. orient giữ 'portrait' khi solo:
     mọi thứ tính góc theo orient (máy quay, bảng phong cấp, trận đánh) tự xuôi về phía người ngồi dưới, dù iPad đang ngang. */
  const solo = () => set.npc !== 'off';
  const movesEl = $('#moves'), coachEl = $('#coach'), mateEl = $('#mateBox');
  let mate = null;                                     // bản 17: ván Checkmate đang chơi { fen, n, left, setup, end, keep } · null = không
  function layoutSolo(ti, vw, vh, land) {
    const [nearP, farP] = flipped ? [pB, pW] : [pW, pB], setting = mode === 'setup';
    let bs, cx, cw;
    if (land) { bs = Math.floor(Math.min(vh - 8, vw - 300)); cx = bs + 12; cw = vw - cx - 4; }
    else {
      const tray = set.ability === 'on' ? 102 : 0, slim = vw < 600 ? 50 : 0;
      bs = Math.floor(Math.max(200, Math.min(vw - 8, vh - (74 + tray + slim) - (86 + tray + slim) - (coachOn() || mate ? 210 : 150)))); cx = 0; cw = vw;
    }
    document.body.classList.toggle('side', land); document.body.classList.toggle('slim', !land && vw < 600);
    for (const P of [nearP, farP]) {
      Object.assign(P.style, { left: cx + 'px', width: cw + 'px', height: 'auto', top: '0px' });
      Object.assign($('.pin', P).style, { width: '100%', height: 'auto', transform: 'none' });
    }
    const fh = farP.offsetHeight, nh = nearP.offsetHeight;
    farP.style.top = ti + 'px';
    const top = land ? ti + Math.floor((vh - bs) / 2) : ti + fh;
    Object.assign(wrap.style, { left: (land ? 4 : Math.floor((vw - bs) / 2)) + 'px', top: top + 'px', width: bs + 'px', height: bs + 'px' });
    const nt = land ? (setting ? ti + fh : ti + vh - nh) : top + bs;
    nearP.style.top = nt + 'px';
    const mt = land ? ti + fh : nt + nh, mb = land ? nt : ti + vh - 6;
    let mx = cx + 6, my = mt, mw = cw - 12, mh = Math.max(0, mb - mt);
    const boxEl = mate && !mate.coach ? mateEl : coachEl;   // bản 19: Checkmate của Coach → con vịt ở nguyên chỗ, số bước nằm trong ô của nó
    if ((coachOn() || mate) && !setting) {               // bản 17: ô «steps left» nằm đúng chỗ của Coach · bản 14: Coach bên TRÁI bảng nước đi; cột cao (iPad ngang) → Coach nằm trên
      const tall = mh > 330 && mw < 560, w = tall ? mw : Math.round(mw * 0.63), h = tall ? Math.min(300, Math.round(mh * 0.55)) : mh;
      Object.assign(boxEl.style, { left: mx + 'px', top: my + 'px', width: w + 'px', height: h + 'px' });
      coachEl.style.setProperty('--cf', Math.round(Math.max(56, Math.min(h - 12, w * 0.38, 190))) + 'px');
      coachEl.classList.toggle('small', w < 400 || h < 200);
      if (tall) { my += h + 6; mh -= h + 6; } else { mx += w + 6; mw -= w + 6; }
    }
    Object.assign(movesEl.style, { left: mx + 'px', width: mw + 'px', top: my + 'px', height: mh + 'px' });
  }
  // bảng cao thấp theo thứ đang hiện (menu 🏳, khay thẻ, nút New game) → cỡ đổi thì xếp lại chỗ cột bên phải
  let soloT = 0;
  if (window.ResizeObserver) { const ro = new ResizeObserver(() => { if (!solo()) return; cancelAnimationFrame(soloT); soloT = requestAnimationFrame(() => { if (solo()) layout(); }); }); ro.observe($('.pin', pW)); ro.observe($('.pin', pB)); }
  function layout() {
    closeMvPop();
    // bản 13: bảng chứa thêm khay thẻ (thẻ «Nhỏ» cao 140) → bảng tối thiểu 236 (trước 150). iPad dọc 820×1180: bàn 812 → 708.
    // Mode game «Thường» (không ability): không có khay thẻ → bảng tối thiểu về 150 như trước bản 13 (bàn iPad dọc 708 → 812).
    // 12-04 (bản 13f, chính thức trong Bon game): mở từ icon thì thanh giờ/pin iPad đè ~24px trên cùng → chừa chỗ đó, cả bàn + 2 bảng + ⚙ + 🏠
    // dời xuống (Nam 11-23 «kéo thấp xuống 1 chút … áp cho tất cả game»). __topInset do publish_bon_games.py chèn vào bản đưa lên Bon game;
    // bản nguồn / link thử chess-test không có → ti = 0, bố cục y như cũ.
    const ti = window.__topInset ? Math.round(window.__topInset()) : 0;
    // 12-13 (bản 13p): Nam «Ability mode: board bigger, card smaller» → thẻ 140 → 96 (index.html --cardH), bảng 236 → 192 (iPad dọc: bàn 708 → 796)
    const vw = window.innerWidth, vh = window.innerHeight - ti, minP = set.ability === 'on' ? 192 : 150;
    const land = vw >= vh * 1.05, one = solo();
    orient = land && !one ? 'landscape' : 'portrait';
    document.body.classList.toggle('solo', one); document.body.classList.toggle('watch', set.npc === 'watch'); document.body.classList.toggle('coach', coachOn()); document.body.classList.toggle('setting', mode === 'setup');
    if (!one) document.body.classList.remove('side', 'slim');
    // 13m: màn lật (đánh với máy, người cầm Đen) → 2 bảng đổi chỗ: bảng Đen (người) xuống dưới / sang trái, đọc xuôi; bảng máy lên đầu kia
    const [nearP, farP] = flipped ? [pB, pW] : [pW, pB];
    nearP.classList.add('near'); nearP.classList.remove('farp'); farP.classList.add('farp'); farP.classList.remove('near');
    if (one) layoutSolo(ti, vw, vh, land);
    else if (orient === 'portrait') {
      const bs = Math.floor(Math.min(vw - 8, vh - 2 * minP)), ph = Math.floor((vh - bs) / 2);
      Object.assign(wrap.style, { left: Math.floor((vw - bs) / 2) + 'px', top: (ti + ph) + 'px', width: bs + 'px', height: bs + 'px' });
      const parts = [[farP, ti, ph, 180], [nearP, ti + ph + bs, vh - ph - bs, 0]];
      for (const [p, top, h, rot] of parts) {
        Object.assign(p.style, { left: '0px', top: top + 'px', width: vw + 'px', height: h + 'px' });
        Object.assign($('.pin', p).style, { width: vw + 'px', height: h + 'px', transform: `translate(-50%,-50%) rotate(${rot}deg)` });
      }
    } else {
      const bs = Math.floor(Math.min(vh - 8, vw - 2 * minP)), pw = Math.floor((vw - bs) / 2);
      Object.assign(wrap.style, { left: pw + 'px', top: (ti + Math.floor((vh - bs) / 2)) + 'px', width: bs + 'px', height: bs + 'px' });
      const parts = [[nearP, 0, pw, 90], [farP, pw + bs, vw - pw - bs, -90]];
      for (const [p, left, w, rot] of parts) {
        Object.assign(p.style, { left: left + 'px', top: ti + 'px', width: w + 'px', height: vh + 'px' });
        Object.assign($('.pin', p).style, { width: vh + 'px', height: w + 'px', transform: `translate(-50%,-50%) rotate(${rot}deg)` });
      }
    }
    const g = $('#gear'), wl = parseFloat(wrap.style.left), wt = parseFloat(wrap.style.top), ws = parseFloat(wrap.style.width);
    // 13q: ⚙ + 🏠 nằm gọn trong viền bàn (viền ≈ 4,3% cạnh) → không đè chữ / số ở ô góc
    const gz = Math.max(34, Math.min(46, Math.round(ws * 0.045))), off = 0;
    for (const x of [g, homeBtn]) Object.assign(x.style, { width: gz + 'px', height: gz + 'px', fontSize: Math.round(gz * 0.58) + 'px', borderRadius: Math.round(gz * 0.3) + 'px', boxSizing: 'border-box' });
    Object.assign(g.style, { left: Math.max(0, wl + off) + 'px', top: Math.max(0, wt + off) + 'px', right: 'auto', bottom: 'auto' });
    // 🏠 (bản 13f): góc trên-PHẢI khung bàn, đối xứng ⚙ — chỗ trống ở cả 4 kiểu (góc MÀN có lúc là khay thẻ: iPad ngang bật thẻ)
    Object.assign(homeBtn.style, { left: 'auto', top: Math.max(0, wt + off) + 'px', right: Math.max(0, vw - wl - ws + off) + 'px', bottom: 'auto' });
    Object.assign($('#cardPop').style, { left: wrap.style.left, top: wrap.style.top, width: wrap.style.width, height: wrap.style.height });
    if (mate && !matePop.classList.contains('hidden')) placeMatePop();
    if (!leaveEl.classList.contains('hidden')) showLeave();   // xoay iPad lúc đang hỏi → dựng lại 2 bản theo chiều mới
    if (view) { view.setOneWay(one); view.setOrientation(orient); }
  }

  /* ---------- icon quân Bon tự chế (mẫu 12-04 tối): emoji, hoặc mặt một em (ảnh vẽ từ friends.js) ---------- */
  function iconHTML(d, px) {          // esc() có sẵn bên dưới (khay thẻ) — chỉ gọi lúc chạy, sau khi cả tệp đã chạy xong
    const F = window.ChessFriends;
    if (d && d.friend && F && F.isReady) return '<img alt="" src="' + F.url(d.friend, 92) + '" style="width:' + px + 'px;height:' + px + 'px;vertical-align:middle">';
    return esc((d && d.emoji) || '⭐');
  }
  /* ---------- ván cờ ---------- */
  let S = null, sel = -1, busy = false, pendingPromo = null, mode = 'play';
  // 12-13 (bản 13p, Nam Notion «Chess»: «Undo button. when we playing» + popup «Lùi tới đầu ván»): mỗi nước = 1 ván cũ trên chồng.
  // Ván (S) không bao giờ bị sửa tại chỗ (chess_core.play trả ván MỚI) → giữ tham chiếu là đủ. Ván mới / mở lại ván đã lưu / xếp bàn → chồng rỗng.
  let hist = [], diceGen = 0, gameNo = 0;                // gameNo đổi = đã sang ván khác → nước đang diễn dở của ván cũ bỏ luôn
  /* 13q BẢNG NƯỚC ĐI (Nam 12-20: «cái bảng bên phải y chang vậy luôn, để khi mình bấm vô cái bước đó mình có thể thấy được cái bước đi»;
     popup: «Bàn hiện lại lúc đó … tô vàng … Ván không bị đổi»). Mỗi nước 1 mục { c, more, fig, def, text, last, ck, key, irr, res, p }:
     p = chụp bàn SAU nước đó [ô, id, loại, màu, id quân tự chế, mạng] — gọn đủ để lưu cùng ván, mở lại app vẫn bấm xem được.
     logAt: ván cũ trên chồng Undo → lúc đó sổ dài bao nhiêu (lùi thì cắt sổ đúng chỗ). viewIdx ≥ 0 = đang xem lại nước đó: ván đứng im. */
  function closeMvPop() { const el = $('#mvPop'); if (el.classList.contains('hidden')) return; el.classList.add('hidden'); for (const b of $$('.mvbtn')) b.classList.remove('on'); }   // bản 17
  let mlog = [], viewIdx = -1, wantLook = -1, paused = false, drawn = [], drawnFaces = false, wasLive = true;
  const logAt = new WeakMap();
  const pushHist = st => { logAt.set(st, mlog.length); hist.push(st); };
  const FIG = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞' };
  function logMove(before, m, R) {
    const n = C.notation(before, m, R);
    if (!n) return;
    const N = R.S, p = [], mover = m.from >= 0 ? before.board[m.from] : null;
    for (let s = 0; s < 64; s++) { const x = N.board[s]; if (x) p.push([s, x.id, x.t, x.c, x.def ? x.def.id : 0, x.lives || 1]); }
    const cnt = st => st.board.reduce((k, x) => k + (x ? 1 : 0), 0);
    mlog.push({ c: before.turn, more: !!N.pending, fig: n.pc, def: n.pc === 'x' && n.def ? n.def.id : 0, text: n.text, last: m.k === 'rv' ? [m.to] : [m.from, m.to],
      ck: N.result ? [] : C.inCheck(N, N.turn) ? [C.kingSq(N, N.turn)] : [], key: C.posKey(N), irr: cnt(before) !== cnt(N) || !!(mover && mover.t !== 'k' && 'nbrq'.indexOf(mover.t) < 0), res: N.result || null, p });
  }
  const defById = id => (id ? ((S.customDefs || []).find(d => d.id === id) || set.customs.find(d => d.id === id) || null) : null);
  function pastState(e) {
    const board = new Array(64).fill(null);
    for (const [s, id, t, c, d, lives] of e.p) board[s] = { id, t, c, def: defById(d) || undefined, lives, cards: [] };
    return Object.assign({}, S, { board, turn: e.c === 'w' ? 'b' : 'w', result: e.res, pending: null });
  }
  const lastOf = () => (mlog.length ? mlog[mlog.length - 1].last : null);
  function clearLog() { mlog = []; viewIdx = -1; wantLook = -1; paused = false; }
  function lookAt(i) {
    if (i < 0 || i >= mlog.length || mode === 'setup' || mode === 'select') return;
    if (busy || (view && view.playing)) { wantLook = i; return; }       // đang diễn nước đi → xong nước này thì mở
    if (i === mlog.length - 1) { goLive(); return; }
    if (mode !== 'play') endCardMode();
    if (pendingPromo) { pendingPromo = null; hidePromo(); }
    if (aiThinking) { aiThinking = false; aiGen++; }                    // máy thôi nghĩ, về ván thì nghĩ lại
    viewIdx = i; sel = -1; hideCardPop();
    view.sync(pastState(mlog[i]));
    view.setMarks({ sel: -1, moves: [], last: mlog[i].last, check: mlog[i].ck, chosen: [], arrows: [] }); hintStep = 0;
    sfx('select', 0.4); refresh();
  }
  function goLive(quiet) {
    wantLook = -1;
    if (viewIdx < 0) return;
    viewIdx = -1;
    view.sync(S); view.setMarks({ sel: -1, moves: [], last: lastOf(), check: -1, chosen: [], arrows: [] });
    if (!quiet) refresh();
  }
  function paintMoves() {
    const live = viewIdx < 0, cur = live ? mlog.length - 1 : viewIdx, list = $('#mvList');
    $('#mvLive').classList.toggle('hidden', live);
    const pz = $('#mvPause'); pz.classList.toggle('hidden', set.npc !== 'watch' || !live || !!(S && S.result)); const pt = paused ? '▶ Play' : '⏸ Pause'; if (pz.textContent !== pt) pz.textContent = pt;   // chỉ ghi khi ĐỔI: ghi lại chữ lúc ngón đang đè nút → WebKit bỏ cú bấm (đo 12-20: 0/6 → 6/6)
    $('#mvBar').classList.toggle('show', !live || !pz.classList.contains('hidden'));
    /* CHỈ nối thêm nước mới, không vẽ lại cả bảng: vẽ lại đúng lúc ngón tay đang chạm thì nút bị thay → cú chạm mất (WebKit 12-20, 2 máy đánh
       liên tục là dính). Vẽ lại từ đầu chỉ khi sổ bị cắt / thay (Undo, ván mới, mở lại ván) hoặc mặt mấy em vừa nạp xong. */
    const F = window.ChessFriends, faces = !!(F && F.isReady) && mlog.some(e => e.fig === 'x');
    const grow = drawn.length && drawn.length <= mlog.length && drawnFaces === faces && drawn.every((e, i) => e === mlog[i]);
    if (!grow) { drawn = []; list.innerHTML = mlog.length ? '' : '<div class="mvempty">Moves show up here</div>'; }
    drawnFaces = faces;
    const added = drawn.length < mlog.length;
    const atEnd = list.scrollHeight - list.scrollTop - list.clientHeight < 8;   // đang vuốt lên xem nước cũ → nước mới KHÔNG kéo bảng về cuối
    for (let i = drawn.length; i < mlog.length; i++) {
      const e = mlog[i], prev = mlog[i - 1];
      let row = list.lastElementChild;
      const cellOf = c => row.children[c === 'w' ? 1 : 2];
      if (!(prev && prev.more && prev.c === e.c) && (e.c === 'w' || !row || cellOf('b').childElementCount)) {   // được đi 2 lần liền → chung 1 ô
        row = document.createElement('div'); row.className = 'mvrow';
        row.innerHTML = '<span class="no">' + (list.childElementCount + 1) + '.</span><span class="mvcell"></span><span class="mvcell"></span>';
        list.appendChild(row);
      }
      const b = document.createElement('button'); b.className = 'mv'; b.dataset.i = i;
      b.innerHTML = (e.fig ? '<span class="fig">' + (e.fig === 'x' ? iconHTML(defById(e.def), 24) : FIG[e.fig] + String.fromCharCode(0xFE0E)) + '</span>' : '') + esc(e.text);
      cellOf(e.c).appendChild(b); drawn.push(e);
    }
    for (const b of $$('.mv', list)) {
      b.classList.toggle('on', +b.dataset.i === cur);
      const e = mlog[+b.dataset.i], g = (e && e.g) || '', lv = g && KO && (KO.LEVELS[g] || KO.MARKS[g]);       // bản 14: tên mức Coach chấm, nằm dưới nước đi
      if ((b.dataset.g || '') !== g) { b.dataset.g = g; const o = $('.mvg', b); if (o) o.remove(); if (lv) b.insertAdjacentHTML('beforeend', '<span class="mvg" style="background:' + lv.color + '">' + lv.label + '</span>'); if (live && atEnd) list.scrollTop = list.scrollHeight; }
    }
    if (live && ((added && atEnd) || !grow || !wasLive)) list.scrollTop = list.scrollHeight;
    wasLive = live;
  }
  function diceGameCards() {
    if (set.dice === 'off') return [];
    return [{ kind: 'dice', apply: set.dice, ids: set.dice === 'select' ? set.diceIds.slice() : [] }];
  }
  function diceBadges() {   // 🎲 trên con được chọn (thẻ chỉ để hiện hình, luật không đọc thẻ này)
    if (set.dice !== 'select') return [];
    return set.diceIds.map(h => ({ home: h, cards: [{ kind: 'diceMark', emoji: '🎲' }] }));
  }
  /* bàn đã xếp — bản 2 (mẫu 12-04 tối): danh sách ĐẦY ĐỦ quân (cả quân thường, cả Vua) + tường */
  function startLayout() { const S0 = C.newGame(), out = { v: 2, walls: [], pieces: [] }; for (let s = 0; s < 64; s++) { const p = S0.board[s]; if (p) out.pieces.push({ sq: s, c: p.c, t: p.t }); } return out; }
  function upLayout(L) {                        // bàn bản 1 (vào từ ván cờ thường: bỏ quân · quân tự chế · tường) → bản 2
    if (L && L.v === 2) return L;
    L = L || {};
    const S0 = C.newGame(), out = { v: 2, walls: (L.walls || []).slice(), pieces: [] }, rm = new Set(L.removed || []), cus = new Map((L.pieces || []).map(p => [p.sq, p]));
    for (let s = 0; s < 64; s++) {
      const p = S0.board[s], cp = cus.get(s);
      if (p && p.t === 'k') out.pieces.push({ sq: s, c: p.c, t: 'k' });
      else if (cp) out.pieces.push({ sq: s, c: cp.c, t: 'x', id: cp.id });
      else if (p && !rm.has(s)) out.pieces.push({ sq: s, c: p.c, t: p.t });
    }
    return out;
  }
  function applyLayout(S0) {
    const L = set.layout;
    for (let s = 0; s < 64; s++) if (S0.board[s]) C.clearSquare(S0, s);
    for (const pc of L.pieces) {
      if (pc.t !== 'x') { C.placePiece(S0, pc.sq, pc.t, pc.c); continue; }
      const def = set.customs.find(d => d.id === pc.id);
      if (def) C.placePiece(S0, pc.sq, 'x', pc.c, def);
    }
    for (const q of L.walls) C.setWall(S0, q, true);
    S0.customDefs = set.customs.map(C.normDef);
    return S0;
  }
  function applyLook() {
    if (set.board === 'flat') view.setStyle('flat');
    else { view.setCfg({ view: set.board }); view.setStyle(set.style); }
  }
  function newGame() {
    if (mate) { mateRestore(); applyAbility(); paintNpcBox(); }
    closeMvPop();
    if (aiThinking) { aiThinking = false; aiGen++; }
    gameNo++; lessonDrop(); pickAiSide(true); coachReset(); coachPhase = '';
    S = coachOn() ? C.newGame() : applyLayout(C.newGame()); hist = []; clearLog();   // Coach dạy trên bàn cờ thường; bàn Bon xếp vẫn còn nguyên trong ⚙
    C.setupCards(S, diceBadges(), {}, diceGameCards());
    sel = -1; pendingPromo = null; hidePromo(); mode = 'play'; selCard = null; reviveId = null; hideCardPop();   // hidePromo (bản 19): bấm New game lúc bảng «Pick a piece» đang mở → bảng cũ còn sót, chọn quân là phá ván mới
    for (const P of [pW, pB]) $('.newask', P).classList.add('hidden');
    clock = fullClock(); clkLast = performance.now();   // 13n: ván mới = đủ giờ
    view.sync(S);
    view.setMarks({ sel: -1, moves: [], last: null, check: -1, chosen: [] });
    hideDice(); refresh();
    if (TK) TK.stop();
    talk('start');                                      // 13o: có máy → em chào
  }
  function applyDiceToCurrent() {
    goLive(true);
    S.gameCards = diceGameCards();
    const ids = set.dice === 'select' ? set.diceIds : [];
    for (let s = 0; s < 64; s++) {
      const p = S.board[s]; if (!p) continue;
      const keep = (p.cards || []).filter(c => c.kind !== 'diceMark');
      if (ids.indexOf(p.home) >= 0) keep.push({ kind: 'diceMark', emoji: '🎲' });
      S.board[s] = Object.assign({}, p, { cards: keep });
    }
    view.sync(S);
  }
  const SYM = { w: { p: '♙', n: '♘', b: '♗', r: '♖', q: '♕', k: '♔' }, b: { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' } };

  /* ---------- bản 13 (12-03): khay 4 thẻ ⭐ — theo mẫu THE_LUAT_MAU.html Nam «ok» (chữ trên thẻ · thẻ Nhỏ · thẻ bật 2 bản · 1,5 giây).
     Luật là LÕI THẬT (chess_core.js): shield · movesPerTurn · swap ownAny · revive ownTwoRows (thẻ NGƯỜI CHƠI). 1 thẻ quân = 1 quân
     (gắn quân khác = dời thẻ), thẻ gắn thêm vào CUỐI p.cards (giữ 🎲 nếu có). Chỉ người đang tới lượt gắn được.
     Ảnh thẻ (12-03 khuya): ChatGPT vẽ lại cả 4 thẻ trong 1 tấm 2×2 (codex station, bản a) → tools/cut_cards4.py cắt ra 492×750 WebP nền trong. */
  const TCARD = {
    shield: { name: 'IRON SHIELD', img: 'assets/cards/iron_shield.webp', card: { kind: 'shield', emoji: '🛡️' }, line: 'Shield! Can’t be captured' },
    double: { name: 'DOUBLE MOVE', img: 'assets/cards/double_move.webp', card: { kind: 'movesPerTurn', n: 2, emoji: '👣' }, line: 'Move again — or End turn' },
    swap: { name: 'ROYAL SWAP', img: 'assets/cards/royal_swap.webp', card: { kind: 'swap', partner: 'ownAny', emoji: '🔄' }, line: 'Swapped places!' },
    revive: { name: 'RISE AGAIN', img: 'assets/cards/rise_again.webp', player: true, card: { kind: 'revive', place: 'ownTwoRows' }, line: 'Back to life!' },
  };
  const TORDER = ['shield', 'double', 'swap', 'revive'];
  const POP_MS = 1500;
  let selCard = null, reviveId = null, popTimer = null;
  const popLog = [];                                   // bộ thử đọc: mỗi lần thẻ bật { key, c }
  const cardPopEl = $('#cardPop');
  const pieceSym = (p, px) => (p.t === 'x' ? iconHTML(p.def, px || 26) : SYM[p.c][p.t]);   // ra HTML: quân mang mặt em = ảnh mặt em
  /* bản 13 (12-03): mã khay = khoá TCARD ('shield'…). Mỗi thẻ lõi gắn lên quân mang src = mã khay → biết thẻ nào đang trên quân nào.
     12-03 tối: Nam BỎ phần tự tạo thẻ trong game («khi nào muốn tạo thẻ, tôi vô claude tạo») → thẻ mới = Claude thêm 1 mục vào TCARD + TORDER.
     Bản có hộp tự tạo cất ở .dream-loop/backup/*_v13b_backup.*. */
  const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const defOf = key => TCARD[key] || null;
  const coresOf = key => { const d = defOf(key); return d ? [Object.assign({}, d.card, { src: key })] : []; };
  const faceHTML = key => { const d = defOf(key); return '<img alt="' + esc(d.name) + '" src="' + d.img + '">'; };
  function holderSq(c, key) {                          // ô của quân Đang giữ thẻ key của người c (-1 = chưa gắn)
    const d = defOf(key); if (!d || d.player) return -1;
    for (let s = 0; s < 64; s++) { const p = S.board[s]; if (p && p.c === c && (p.cards || []).some(x => x.src === key)) return s; }
    return -1;
  }
  const reviveOn = (c, key) => ((S.players[c] && S.players[c].cards) || []).some(x => x.kind === 'revive' && (!key || (x.src || 'revive') === key));
  const toastT = {};
  function ctoast(c, text) {
    const t = $('.ctoast', panelOf(c)); t.textContent = text; t.classList.add('on');
    clearTimeout(toastT[c]); toastT[c] = setTimeout(() => t.classList.remove('on'), 1400);
  }
  function shake(el) { el.classList.remove('tshake'); void el.offsetWidth; el.classList.add('tshake'); }
  function buildTray(c) {                              // khay = vùng cuộn ngang chứa các thẻ TORDER (thẻ Claude thêm sau này vẫn vừa: cuộn ngang)
    const P = panelOf(c), tray = $('.tray', P);
    tray.innerHTML = '';
    const sc = document.createElement('div'); sc.className = 'tscroll'; tray.appendChild(sc);
    for (const key of TORDER) {
      const d = document.createElement('div');
      d.className = 'tcard'; d.dataset.key = key;
      d.innerHTML = faceHTML(key);
      d.addEventListener('click', ev => { ev.stopPropagation(); tapCard(c, key); });
      sc.appendChild(d);
    }
  }
  function renderTrays() {
    for (const c of ['w', 'b']) {
      const P = panelOf(c), mine = S.turn === c && !S.result;
      if (!$('.tray .tcard', P)) buildTray(c);
      for (const key of TORDER) {
        const el = $('.tray .tcard[data-key="' + key + '"]', P), D = defOf(key);
        if (!el || !D) continue;
        el.classList.toggle('sel', !!selCard && selCard.c === c && selCard.key === key);
        let chip = '';
        if (D.player) {
          const on = reviveOn(c, key), go = on && S.grave[c].length && mine && !S.pending;
          el.classList.toggle('off', !on);
          if (on) chip = '<div class="chip' + (go ? ' go' : '') + '">' + (go ? 'Tap to revive' : 'ON') + '</div>';
        } else {
          const hs = holderSq(c, key);
          if (hs >= 0) chip = '<div class="chip">' + pieceSym(S.board[hs]) + ' ' + C.sqName(hs) + '</div>';
        }
        const old = $('.chip', el); if (old) old.remove();
        if (chip) el.insertAdjacentHTML('beforeend', chip);
      }
      const pk = $('.rvpick', P), rv = mode === 'revive' && !!selCard && selCard.c === c;
      P.classList.toggle('reviving', rv);
      if (rv) {
        pk.classList.remove('hidden');
        pk.innerHTML = reviveId == null
          ? '<span class="t">Revive which?</span>' + S.grave[c].map(d => '<button data-id="' + d.id + '">' + pieceSym(d, 44) + '</button>').join('') + '<button class="x">✕</button>'
          : '<span class="t">Tap a glowing square</span><button class="x">✕</button>';
        for (const b of $$('button', pk)) b.addEventListener('click', ev => { ev.stopPropagation(); pickDead(b.classList.contains('x') ? null : +b.dataset.id); });
      } else { pk.classList.add('hidden'); pk.innerHTML = ''; }
    }
  }
  function endCardMode() {
    mode = 'play'; selCard = null; reviveId = null;
    view.setMarks({ chosen: [], sel: -1, moves: [] });
    if (S.pending) { sel = C.findSq(S, S.pending.id); markMoves(sel); }
    renderTrays();
  }
  /* 12-03 khuya — Nam: «default là không có ability, khi nào bật thì lúc đó mới có, kiểu trong setting, chọn mode game» → ⚙ «🎮 Mode game».
     Thường (mặc định) = không khay, không huy hiệu, không luật thẻ: gỡ mọi thẻ khay đang gắn + RISE AGAIN; đang dở lượt đi 2 lần thì hết lượt.
     Ability = khay thẻ như bản 13. 🎲 thẻ xúc xắc là hàng ⚙ riêng, không đụng. */
  function applyAbility() {
    const on = set.ability === 'on';
    document.body.classList.toggle('noab', !on);
    layout();
    if (!S) return;
    if (!on) {
      hideCardPop();
      if (mode === 'cards' || mode === 'revive') endCardMode();
      for (const key of TORDER) for (let s = 0; s < 64; s++) { const p = S.board[s]; if (p && (p.cards || []).some(x => x.src === key)) stripCard(s, key); }
      for (const c of ['w', 'b']) if (S.players[c]) S.players[c] = Object.assign({}, S.players[c], { cards: (S.players[c].cards || []).filter(x => !TCARD[x.src]) });
      view.sync(S);
      if (S.pending && !busy) doMove({ k: 'end' });      // đang dở lượt DOUBLE MOVE → hết lượt
    }
    renderTrays();
  }
  function tapCard(c, key) {
    if (isAI(c)) return;                               // 13l: khay thẻ của máy — người không bấm hộ
    if (set.ability !== 'on') return;
    if (!view || !S || busy || view.playing || mode === 'select' || mode === 'setup' || pendingPromo) return;
    goLive(true);                                      // 13q: đang xem lại nước cũ → chạm thẻ = về ván đang chơi trước (thẻ gắn lên bàn THẬT)
    hideCardPop();
    if (S.result) return;
    if (c !== S.turn) { ctoast(c, 'Wait for your turn'); shake(panelOf(c)); return; }
    sel = -1; reviveId = null;
    if (!defOf(key)) return;
    if (defOf(key).player) {
      if (mode === 'revive') { endCardMode(); return; }
      if (reviveOn(c, key) && S.grave[c].length && !S.pending) {
        mode = 'revive'; selCard = { c, key }; view.setMarks({ sel: -1, moves: [], chosen: [] }); sfx('select', 0.5); renderTrays(); return;
      }
      toggleRevive(c, key); return;
    }
    if (selCard && selCard.c === c && selCard.key === key) { endCardMode(); return; }
    selCard = { c, key }; mode = 'cards';
    const own = []; for (let s = 0; s < 64; s++) { const p = S.board[s]; if (p && p.c === c) own.push(s); }
    view.setMarks({ sel: -1, moves: [], chosen: own });
    sfx('select', 0.5); renderTrays(); ctoast(c, 'Now tap one of your pieces');
  }
  function stripCard(s, key) {                         // gỡ mọi thẻ lõi của thẻ khay key khỏi quân ở ô s (thẻ mạng → trả về 1 mạng)
    const p = S.board[s], had = (p.cards || []).some(x => x.src === key && x.kind === 'lives');
    S.board[s] = Object.assign({}, p, { cards: (p.cards || []).filter(x => x.src !== key) }, had ? { lives: 1, maxLives: 1 } : {});
  }
  function attachCard(c, key, sq) {
    const D = defOf(key), old = holderSq(c, key), cores = coresOf(key), lv = cores.find(x => x.kind === 'lives');
    if (old === sq) { stripCard(sq, key); ctoast(c, D.name + ' removed'); }
    else {
      if (old >= 0) stripCard(old, key);
      S.board[sq] = Object.assign({}, S.board[sq], { cards: (S.board[sq].cards || []).concat(cores) }, lv ? { lives: lv.n, maxLives: lv.n } : {});
      ctoast(c, D.name + ' → ' + C.sqName(sq));
    }
    sfx('select', 0.6);
    view.sync(S);                                      // vẽ lại huy hiệu trên đầu quân
    endCardMode();
  }
  function toggleRevive(c, key) {                      // thẻ người chơi: bật / tắt. Chỉ MỘT thẻ hồi sinh bật một lúc (lõi đọc thẻ hồi sinh đầu tiên)
    const cards = (S.players[c] && S.players[c].cards) || [], on = reviveOn(c, key), rest = cards.filter(x => x.kind !== 'revive');
    S.players[c] = Object.assign({}, S.players[c], { cards: on ? rest : rest.concat(coresOf(key)) });
    ctoast(c, defOf(key).name + (on ? ' is OFF' : ' is ON')); sfx('select', 0.6); renderTrays();
  }
  function pickDead(id) {
    if (id == null) { endCardMode(); return; }
    reviveId = id;
    view.setMarks({ sel: -1, chosen: [], moves: legalNow().filter(m => m.k === 'rv' && m.id === id).map(m => ({ to: m.to, kind: 'move' })) });
    renderTrays();
  }
  /* nước ăn bị KHIÊN chặn: so nước đi thật với nước đi khi tạm tháo khiên của bên kia (cùng lõi luật) */
  function blockedByShield(s0) {
    const p = S.board[s0]; if (!p) return [];
    const T = JSON.parse(JSON.stringify(S));
    for (let q = 0; q < 64; q++) { const o = T.board[q]; if (o && o.c !== p.c) { o.cards = (o.cards || []).filter(x => x.kind !== 'shield'); o.shieldT = 0; } }
    const real = new Set(legalNow().filter(m => m.from === s0).map(m => m.to));
    return C.legalMoves(T).filter(m => m.k === 'mv' && m.from === s0 && !real.has(m.to) && S.board[m.to] && S.board[m.to].c !== p.c && C.shielded(S.board[m.to])).map(m => m.to);
  }
  /* thẻ bật giữa bàn: 2 bản quay về 2 người (dọc: trên xoay 180° · ngang: mỗi bản xoay về phía một người), 1,5 giây, chạm để tắt sớm */
  function showCardPop(c, key) {
    const D = defOf(key), r = wrap.getBoundingClientRect(), land = orient === 'landscape';
    if (!D) return;
    clearTimeout(popTimer);
    const copy = rot => '<div class="copy" style="transform:rotate(' + rot + 'deg)">' + faceHTML(key) + '<div class="line">' + esc(D.line) + '</div></div>';
    cardPopEl.innerHTML = solo() ? copy(0) : land ? copy(90) + copy(-90) : copy(180) + copy(0);   // 13q: chơi một mình → 1 bản xuôi
    cardPopEl.style.flexDirection = land ? 'row' : 'column';
    const h = land ? Math.min((r.width - 90) / 2, r.height * 0.95 / 0.66) : (r.height - 110) / 2;
    cardPopEl.style.setProperty('--popH', Math.max(100, Math.round(h)) + 'px');
    cardPopEl.classList.remove('hidden');
    popLog.push({ key, c });
    sfx('magic', 0.5);
    popTimer = setTimeout(hideCardPop, POP_MS);
  }
  function hideCardPop() { clearTimeout(popTimer); cardPopEl.classList.add('hidden'); cardPopEl.innerHTML = ''; }
  cardPopEl.addEventListener('pointerdown', ev => { ev.stopPropagation(); hideCardPop(); });
  function refresh() {
    for (const c of ['w', 'b']) {
      const P = panelOf(c), st = $('.status', P), over = S.result;
      P.classList.remove('turn', 'check', 'won');
      const mine = vsAi() && !isAI(c);                 // bản 19 (Bon viết tay «new game» cạnh Undo; Nam «Làm luôn»): chơi một mình với máy → nút luôn hiện
      $('.newg', P).classList.toggle('hidden', !over && !mine); $('.newg', P).classList.toggle('gold', !!over);
      if (over || !mine) $('.newask', P).classList.add('hidden');
      $('.flag', P).classList.toggle('hidden', !!over);
      $('.undo', P).classList.toggle('dim', !hist.length);
      $('.nowbtn', P).classList.toggle('hidden', viewIdx < 0 || solo()); P.classList.toggle('looking', viewIdx >= 0 && !solo());
      $('.mvbtn', P).classList.toggle('mini', !!over || !!clock || viewIdx >= 0);   // hàng chật (đồng hồ / New game / Now) → chỉ còn hình 📜
      $('.endturn', P).classList.toggle('hidden', !(S.pending && S.turn === c && !over));
      $('.promo', P).classList.add('hidden');      // phong cấp giờ hiện bằng danh sách to giữa bàn (#promoList)
      if (over) {
        $('.flagmenu', P).classList.add('hidden'); $('.drawask', P).classList.add('hidden');
        if (over.winner === c) { st.textContent = isAI(c) ? npcName(c) + ' wins! 🏆' : 'You win! 🏆'; P.classList.add('won'); }
        else if (over.winner) st.textContent = ({ mate: 'Checkmate 😮', resign: 'You resigned', exposed: 'King exposed 😮', king: 'King fell 😮', time: 'Time’s up ⏰', steps: 'No steps left 😮' })[over.reason] || 'You lost';
        else st.textContent = ({ stalemate: 'Draw — no moves', repeat: 'Draw — same moves 3 times', fifty: 'Draw — 50 quiet moves', dead: 'Draw — not enough pieces' })[over.reason] || 'Draw 🤝';
      } else if (viewIdx >= 0) st.textContent = 'Looking back…';
      else if (isAI(c)) {                              // 13l: bên máy — «Froggy is thinking…»
        st.textContent = S.turn !== c ? 'Waiting…' : paused ? 'Paused' : aiThinking ? npcName(c) + ' is thinking…' : npcName(c) + '’s turn';
        if (S.turn === c) P.classList.add('turn');
      } else if (S.turn === c) {
        // 13j: bên còn từ 2 Vua không bị chiếu — Vua bị đe doạ thì chỉ NHẮC «King in danger!» (Nam: «vẫn nhắc, nhưng ko bắt chạy»)
        const chk = C.inCheck(S, c), dz = chk ? [] : C.kingsInDanger(S, c);
        st.textContent = chk ? 'Check! ⚠️' : (S.pending ? 'Move again or End turn' : (dz.length ? 'King in danger! ⚠️' : 'Your turn'));
        P.classList.add('turn'); if (chk || dz.length) P.classList.add('check');
      } else st.textContent = 'Waiting…';
      const opp = c === 'w' ? 'b' : 'w';
      $('.caps', P).innerHTML = S.grave[opp].map(p => pieceSym(p, 38)).join('');
    }
    // vòng đỏ trên bàn: Vua đang bị chiếu, hoặc (13j) các Vua đang bị đe doạ của bên tới lượt — tính lại từ ván, đúng cả lúc mới vào ván
    const t = S.turn, ck = S.result || mode === 'setup' ? [] : (C.inCheck(S, t) ? [C.kingSq(S, t)] : C.kingsInDanger(S, t));
    if (viewIdx < 0) view.setMarks({ check: ck });
    paintMoves();
    renderTrays();
    paintNpcPanels(); paintCoach(); paintMate();
    syncFlip();
    paintClocks(); saveGame();                          // 13n
    setTimeout(maybeAI, 0);
  }

  /* ---------- 13l ĐÁNH VỚI MÁY ----------
     aiSide = màu máy cầm trong ván này (null = 2 người). Máy nghĩ trong Web Worker (chess_ai.js) để hình không khựng;
     mở bằng file:// (Chromium cấm Worker) → nghĩ ngay trên trang (khựng chừng 1–2 giây, chỉ lúc thử trên máy). */
  let aiSide = null, aiThinking = false, aiWorker = null, aiReq = 0;
  const aiLog = [];                                    // bộ thử đọc: mỗi nước máy đi { ply, move, ms, mode, depth }
  // 13q: aiSide = 'both' → 2 máy tự đánh. Trắng dùng npcFriend / npcElo, Đen dùng npcFriend2 / npcElo2.
  const isAI = c => aiSide === 'both' || aiSide === c;
  const botOf = c => (aiSide === 'both' && c === 'b' ? { friend: set.npcFriend2, elo: set.npcElo2 } : coachOn() ? { friend: 'coach', elo: lesson ? lesson.elo : mate ? set.mate.elo : set.coachElo } : { friend: set.npcFriend, elo: set.npcElo });
  const npcName = c => { if (coachOn()) return 'Coach'; const F = window.ChessFriends, id = botOf(c).friend; const f = F && F.LIST.find(x => x.id === id); return f ? f.name : 'Computer'; };
  const coachOn = () => set.npc === 'coach', vsAi = () => set.npc === 'on' || coachOn();
  function pickAiSide(fresh) {
    if (set.npc === 'watch') { aiSide = 'both'; return; }
    if (aiSide === 'both') aiSide = null;
    if (!vsAi()) { aiSide = null; return; }
    let human = set.npcColor;
    if (human === 'r') human = fresh || !aiSide ? (rand() < 0.5 ? 'w' : 'b') : (aiSide === 'w' ? 'b' : 'w');
    aiSide = human === 'w' ? 'b' : 'w';
  }
  // 13m (Nam 12-06 «sửa quay bàn khi cầm đen»): người cầm Đen đánh với máy → lật màn, phía Đen nằm dưới. Lúc xếp bàn thì KHÔNG lật
  // (dải nút xếp bàn luôn ở bảng Trắng; xếp xong ✓ Done → ván mới → lật lại).
  function syncFlip() {
    if (view) view.setFace(aiSide ? (aiSide === 'w' ? 'b' : 'w') : null);   // trận đánh luôn quay về người chơi (phía máy không ai ngồi) — 2 máy đánh nhau thì quay về phía Trắng
    const f = aiSide === 'w' && mode !== 'setup';
    if (f === flipped) return;
    flipped = f;
    if (view) view.setFlip(f);
    layout();
  }
  const WHO0 = {};
  function paintNpcPanels() {
    for (const c of ['w', 'b']) {
      const P = panelOf(c), who = $('.who', P);
      if (!(c in WHO0)) WHO0[c] = who.innerHTML;
      const isAi = isAI(c), bot = botOf(c);
      P.classList.toggle('ai', isAi);
      if (isAi) {
        const F = window.ChessFriends, src = !coachOn() && F && F.isReady ? F.url(bot.friend, 64) : '';
        const html = (coachOn() ? '<span class="cface npcface f1"></span>' : src ? '<img class="npcface" alt="" src="' + src + '">' : '🤖') + ' ' + esc(npcName(c)) + ' <span class="npcelo">' + bot.elo + '</span>';
        if (who.dataset.npc !== html) { who.innerHTML = html; who.dataset.npc = html; }
      } else if (who.dataset.npc) { who.innerHTML = WHO0[c]; delete who.dataset.npc; }
      $('.flag', P).style.display = isAi ? 'none' : '';
      $('.flagmenu .offer', P).style.display = aiSide ? 'none' : '';     // đánh với máy: không xin hoà (máy không trả lời)
    }
  }
  const aiPending = new Map();
  let aiGen = 0;
  function getWorker() {
    if (aiWorker !== null) return aiWorker;
    try {
      aiWorker = new Worker('chess_ai.js');
      aiWorker.onmessage = e => { const d = e.data || {}, cb = aiPending.get(d.req); if (cb) { aiPending.delete(d.req); cb(d); } };
      aiWorker.onerror = () => {                       // Worker không chạy được (vd Safari mở file://) → mọi việc đang chờ chuyển sang nghĩ trên trang
        const cbs = Array.from(aiPending.values()); aiPending.clear();
        try { aiWorker.terminate(); } catch (e) { /* bỏ qua */ }
        aiWorker = false; cbs.forEach(cb => cb({ ok: false }));
      };
    } catch (e) { aiWorker = false; }
    return aiWorker;
  }
  // 2 máy đánh nhau: 8 nước đầu, hoặc thế đang có đã từng gặp → vary (thêm nhiễu nhỏ) cho mỗi ván mỗi khác, khỏi đi tới đi lui
  const seenBefore = () => { const k = C.posKey(S); return mlog.filter(e => e.key === k).length > 1; };
  function aiThink(S0) {
    const elo = botOf(S0.turn).elo, vary = aiSide === 'both' && (mlog.length < 8 || seenBefore());
    // 13t: trên 2000 + bàn cờ thường → Stockfish; hỏng / tải không được / quá giờ → máy cũ đánh thay. 'cancelled' = nước này đã bị bỏ (aiGen khác) → khỏi nghĩ
    if (elo > 2000 && SF && SF.canUse(S0)) {
      return SF.think(S0, { elo, vary, prev: hist }).then(d => { d.mode = 'sf'; return d; },
        e => (e && e.message === 'cancelled' ? { move: null, info: {} } : ownThink(S0, elo, vary)));
    }
    return ownThink(S0, elo, vary);
  }
  const SF = window.ChessSF || null;
  const warmSF = () => { if (SF && (coachOn() || (set.npc !== 'off' && set.npcElo > 2000) || (set.npc === 'watch' && set.npcElo2 > 2000))) SF.preload(); };   // chỉ ai chọn trên 2000 mới tải Stockfish
  function ownThink(S0, elo, vary) {
    return new Promise(res => {
      const local = () => setTimeout(() => { const r = window.ChessAI.think(S0, { elo, vary }); r.mode = 'main'; res(r); }, 30);
      const w = getWorker();
      if (!w) { local(); return; }
      const req = ++aiReq;
      const to = setTimeout(() => { if (aiPending.delete(req)) local(); }, 20000);
      aiPending.set(req, d => { clearTimeout(to); if (!d.ok) { local(); return; } d.mode = 'worker'; res(d); });
      try { w.postMessage({ S: S0, elo, vary, req }); } catch (e) { aiPending.delete(req); clearTimeout(to); local(); }
    });
  }
  function maybeAI() {
    if (coachHold || !aiSide || !S || S.result || mode !== 'play' || busy || aiThinking || !isAI(S.turn) || pendingPromo) return;
    if (view && view.playing) return;
    if (viewIdx >= 0 || paused) return;                // 13q: đang xem lại nước cũ / bấm Pause → máy chờ
    if (aiSide === 'both' && !sheet.classList.contains('hidden')) return;   // đang mở ⚙ → 2 máy chờ
    aiThinking = true;
    const myS = S, t0 = Date.now(), gen = ++aiGen;
    refresh();
    aiThink(myS).then(r => {
      setTimeout(() => {                               // nghĩ quá nhanh → vẫn chờ chút cho thấy «… is thinking…»
        if (gen !== aiGen) return;                     // cài đặt máy vừa đổi / ván mới → bỏ kết quả cũ
        aiThinking = false;
        if (S !== myS || !isAI(S.turn) || mode !== 'play' || busy || paused || viewIdx >= 0) { refresh(); return; }
        const L = legalNow(), want = r.move ? JSON.stringify(r.move) : '';
        let m = L.find(x => JSON.stringify(x) === want);
        if (!m && L.length) { m = L[0]; aiLog.push({ ply: S.ply, err: 'nomatch', want }); }
        if (!m) { refresh(); return; }
        aiLog.push({ ply: S.ply, move: (m.from >= 0 ? C.sqName(m.from) : '') + (m.to >= 0 ? C.sqName(m.to) : '') + (m.promo || ''), k: m.k, ms: Date.now() - t0, mode: r.mode, depth: r.info && r.info.depth, side: S.turn, elo: botOf(S.turn).elo });
        doMove(m);
      }, Math.max(0, 700 - (Date.now() - t0)));
    });
  }
  /* ---------- bản 14 COACH (Bon 12-23: «the coach is just big head … ranking is on the side … let us redo the move … or just continue»; hình D)
     chess_coach.js tính, chess_sf.js analyse() cho điểm; ở đây lo LÚC NÀO + màn hình.
     Người đi → coachHold (máy chờ, đồng hồ dừng) → chấm → Wrong / Error thì hỏi «Try again» / «Keep going» → thả cho Coach đánh.
     Mỗi thế cờ chỉ phân tích 1 lần (coachMemo). coachGen đổi = ván đã khác → bỏ kết quả cũ. ---------- */
  const KO = window.ChessCoach || null;
  let coachHold = false, coachAsk = false, coachGen = 0, coachPhase = '', coachLv = '', coachText = '', coachFace = 1, coachN = 0, hintStep = 0, hintBusy = false;
  /* bản 15 BÀI RIÊNG (Nam «Chọn bài riêng»): chess_lessons.js giữ 12 bài + status(); ở đây: bày thế, chờ máy đáp, sao, cất ván đang chơi rồi trả lại.
     lesson = bài đang tập (null = đang đánh ván) · lesEnd = '' | 'win' | 'fail' · lesKeep = ván cất. Bài KHÔNG ghi vào chỗ lưu ván → tắt app giữa bài vẫn còn ván cũ. */
  const LS = window.ChessLessons || null, lesPop = $('#lesPop');
  let lesson = null, lesEnd = '', lesKeep = null;
  let coachMemo = new WeakMap();
  function coachReset() { coachHush(); coachGen++; coachHold = coachAsk = hintBusy = false; hintStep = 0; coachLv = ''; coachText = ''; coachFace = 1; if (view) view.setMarks({ arrows: [] }); }
  function coachMode() {                                 // vào Coach: tắt thẻ luật + xúc xắc (nhớ lại); ra: trả đúng như cũ
    if (coachOn() && !set.coachPrev) { set.coachPrev = { ability: set.ability, dice: set.dice }; set.ability = 'off'; set.dice = 'off'; }
    else if (!coachOn() && set.coachPrev) { Object.assign(set, set.coachPrev); set.coachPrev = null; }
    else return;
    save(); applyAbility(); applyDiceToCurrent(); paintSheet();
  }
  let coachSeen = false;
  function coachSee(S0, prev, k) {                       // điểm của 1 thế cờ; hỏng → null (KHÔNG chấm bừa bằng máy yếu) · k (bản 19, Checkmate) = chỉ hỏi «có chiếu hết trong k nước không»; 1,5 triệu nút: đo 139/140 thế 1–10 bước ra đúng (300 nghìn: hụt nhiều từ 7 bước)
    if (!SF || !SF.canUse(S0)) return Promise.resolve(null);
    let e = coachMemo.get(S0);
    if (!e || (!e.done && e.gen !== coachGen)) {         // đang tính dở mà ván vừa lùi / đổi → lần đó đã bị bỏ, tính lại
      const gen = coachGen; e = { gen, done: false };
      const me = e; e.p = SF.analyse(S0, Object.assign({ prev, dead: () => gen !== coachGen }, k ? { mateIn: k, pv: 1, nodes: k <= 4 ? 500000 : 1500000, ms: 6000 } : null)).catch(() => null);
      coachMemo.set(S0, e); e.p.then(r => { if (r) me.done = true; else if (coachMemo.get(S0) === me) coachMemo.delete(S0); });
    }
    return Promise.race([e.p, new Promise(r => setTimeout(() => r(null), coachSeen ? 12000 : k ? 9000 : 5000))]).then(r => { if (r) coachSeen = true; return r; });   // chưa tải được lần nào → chờ 5 giây thôi
  }
  function coachStart(before, m, after) {                // gọi ngay lúc bắt đầu diễn nước đi → diễn xong thường đã có điểm
    const human = !isAI(before.turn), last = lastOf(), prev = hist.slice(0, -1);
    hintStep = 0;
    if (human) coachHold = true;
    return { gen: coachGen, before, m, after, human, last: last && last.length ? last[last.length - 1] : -1,
      pre: coachSee(before, prev), post: after.result ? Promise.resolve(null) : coachSee(after, hist.slice()) };
  }
  async function coachJudge(j, entry) {
    const [pre, post] = await Promise.all([j.pre, j.post]);
    if (j.gen !== coachGen) return;
    const last = j.last >= 0 && hist.length > 1 && hist[hist.length - 2].board[j.last] && !j.before.result ? j.last : -1;
    const g = pre && (post || j.after.result) ? KO.grade({ S: j.before, move: j.m, after: j.after, pre, post, last, coach: !j.human }) : null;
    if (g && entry) entry.g = g.level;
    const over = !!S.result;
    if (j.human) {
      coachLv = g ? g.level : '';
      if (g) { coachSay(KO.say(g.level, coachN++, { loses: KO.losesWhat(j.after, post) }), KO.LEVELS[g.level].face); coachAsk = !!KO.LEVELS[g.level].ask && !over; }
      else if (!pre || (!post && !over)) coachSay(KO.REST.nograde, 4);
      if (coachAsk) sfx('check', 0.4); else coachHold = false;
    } else if (g && g.level === 'errorwrong') { coachLv = g.level; coachSay(KO.say(g.level, coachN++), 4); }
    else if (!over) {
      const ph = KO.phase(S);
      if (ph !== coachPhase) { coachPhase = ph; coachSay(KO.PHASE_SAY[ph], 1); }
    }
    if (over) coachOver();
    refresh();
  }
  // tiếng Coach: assets/coach_sounds.js { câu: data-URI }; câu mới ngắt câu cũ
  const coachBufs = new Map(), coachVoiceLog = [];
  let coachSrc = null, coachSayN = 0;
  function coachHush() { coachSayN++; if (coachSrc) { try { coachSrc.stop(); } catch (e) { /* đã dừng */ } coachSrc = null; } }
  function coachVoice(t) {
    coachHush();
    const a = (window.COACH_VOICE || {})[t], ctx = SND.ctx, me = coachSayN, rec = { t, has: !!a, played: false };
    coachVoiceLog.push(rec); if (coachVoiceLog.length > 100) coachVoiceLog.shift();
    if (!a || !ctx || set.sound !== 'on') return;
    if (!coachBufs.has(t)) {
      const bin = atob(a.split(',')[1]), arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      coachBufs.set(t, new Promise(r => { try { ctx.decodeAudioData(arr.buffer, r, () => r(null)); } catch (e) { r(null); } }));
    }
    coachBufs.get(t).then(b => { if (!b || me !== coachSayN || set.sound !== 'on') return; const s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(); coachSrc = s; rec.played = true; });
  }
  function coachSay(t, face) { coachText = t; coachFace = face || 1; coachVoice(t); }
  function coachOver() { const w = S.result.winner, t = w === aiSide ? KO.REST.lose : w ? KO.REST.win : KO.REST.draw; if (coachText !== t) coachSay(t, w === aiSide ? 1 : 2); }   // đã nói rồi thì thôi
  function coachTalk(moment) {
    if (lesson || mate) return;                          // Checkmate: mateJudge lo câu nói
    if (moment === 'start') { coachSay(KO.REST.start, 2); paintCoach(); }
    else if (S && S.result && !coachHold) { coachOver(); paintCoach(); }      // đầu hàng / hết giờ
  }
  function lessonStart(l) {
    if (!LS || !l || busy) return;
    if (aiThinking) { aiThinking = false; aiGen++; }
    goLive(true); if (pendingPromo) { pendingPromo = null; hidePromo(); }
    if (!lesson) { saveGame(); lesKeep = { S, hist, mlog, clock, aiSide, coachPhase }; }
    coachReset(); lesson = l; lesEnd = ''; coachHold = true;
    S = C.fromFEN(l.fen); hist = []; clearLog(); clock = null; aiSide = 'b'; sel = -1; mode = 'play';
    lesPop.classList.add('hidden'); hideDice(); view.sync(S);
    view.setMarks({ sel: -1, moves: [], last: null, check: -1, chosen: [], arrows: [] });
    coachHold = false; coachSay(l.say, 1); layout(); refresh();
  }
  function lessonDrop() { lesson = null; lesEnd = ''; lesKeep = null; lesPop.classList.add('hidden'); document.body.classList.remove('lesson'); }   // ván mới / đổi kiểu chơi
  function lessonQuit(quiet) {                           // về ván đang chơi dở, y như lúc rời
    if (!lesson || busy) return;
    if (aiThinking) { aiThinking = false; aiGen++; }
    const k = lesKeep; coachReset(); lessonDrop();
    S = k.S; hist = k.hist; mlog = k.mlog; viewIdx = -1; clock = k.clock; aiSide = k.aiSide; coachPhase = k.coachPhase; sel = -1; mode = 'play'; clkLast = performance.now();
    if (pendingPromo) { pendingPromo = null; hidePromo(); }
    view.sync(S); view.setMarks({ sel: -1, moves: [], last: lastOf(), check: -1, chosen: [] });
    if (!quiet) coachSay(KO.REST.back, 1);
    layout(); refresh();
  }
  function lessonCheck() {
    const r = LS.status(lesson, hist.concat([S]));
    if (!r && !S.result) return;
    lesEnd = r || 'fail'; coachHold = true; view.setMarks({ arrows: [] });
    if (lesEnd === 'win') { if (!set.lessons[lesson.id]) { set.lessons[lesson.id] = 1; save(); } sfx('fanfare', 0.8); coachSay(lesson.win, 2); }
    else coachSay(KO.REST.almost, 1);
  }
  const lessonNext = () => { const i = LS.LESSONS.indexOf(lesson); return LS.LESSONS[(i + 1) % LS.LESSONS.length]; };
  function lessonMenu() {
    if (!LS || busy || coachAsk || mate) return;
    const box = $('.les-rows', lesPop); box.innerHTML = '';
    for (const g of Object.keys(LS.GROUPS)) {
      const row = document.createElement('div'); row.className = 'les-g'; row.innerHTML = '<div class="grp">' + esc(LS.GROUPS[g]) + '</div><div class="les-row"></div>';
      for (const l of LS.LESSONS.filter(x => x.group === g)) {
        const b = document.createElement('button'), done = !!set.lessons[l.id]; b.className = 'btn les' + (done ? ' done' : ''); b.dataset.id = l.id;
        b.innerHTML = '<span class="st">' + (done ? '⭐' : '☆') + '</span><span>' + esc(l.title) + '</span>'; b.setAttribute('aria-label', l.title + (done ? ', done' : ''));
        b.addEventListener('click', () => lessonStart(l)); row.lastElementChild.appendChild(b);
      }
      box.appendChild(row);
    }
    lesPop.classList.remove('hidden');
  }
  lesPop.addEventListener('click', e => { if (e.target === lesPop || e.target.closest('.les-close')) lesPop.classList.add('hidden'); });
  function coachHint() {
    if (!coachOn() || !S || S.result || busy || coachHold || hintBusy || isAI(S.turn) || mode !== 'play' || viewIdx >= 0) return;
    const S0 = S, gen = coachGen; hintBusy = true; paintCoach();
    coachSee(S0, hist, mate ? mate.left : 0).then(r => {
      if (gen !== coachGen) return;
      hintBusy = false; if (S !== S0 || busy || viewIdx >= 0) { paintCoach(); return; }
      const h = r && r.lines.length ? KO.hint(S0, r.lines[0]) : null;
      if (lesson && (hintStep === 0 || !h)) { coachSay(lesson.hints[Math.min(hintStep, 1)], 1); hintStep = Math.min(2, hintStep + 1); paintCoach(); return; }   // bài: lần 1 = ý của bài, lần 2 = mũi tên (mất mạng → câu gợi ý thứ 2)
      if (!h) { coachSay(KO.REST.think, 3); paintCoach(); return; }
      hintStep = Math.min(2, hintStep + 1); coachLv = '';
      const red = lesson ? [] : h.threats.map(t => ({ from: t.from, to: t.to, color: 0xe5383b }));
      view.setMarks({ arrows: hintStep === 2 ? red.concat([{ from: h.from, to: h.to, color: 0x18a558 }]) : red });
      coachSay(hintStep === 2 ? (lesson ? lesson.hints[1] : h.say2) : h.say, 1); paintCoach();
    });
  }
  function paintCoach() {
    if (!coachOn() || !KO) return;
    const lv = KO.LEVELS[coachLv] || KO.MARKS[coachLv], put = (q, t) => { const e = $(q, coachEl); if (e.textContent !== t) e.textContent = t; return e; };
    $('.cface', coachEl).className = 'cface big f' + coachFace;
    put('.cbub', coachHold && !coachAsk && !lesEnd && !busy ? 'Let me see…' : coachText || 'Your move!');
    const l = put('.clv', lv ? lv.label : ''); l.classList.toggle('hidden', !lv); if (lv) l.style.background = lv.color;
    $('.cask', coachEl).classList.toggle('hidden', !coachAsk); 
    const show = (q, on) => $(q, coachEl).classList.toggle('hidden', !on);
    document.body.classList.toggle('lesson', !!lesson); coachEl.classList.toggle('asking', coachAsk || !!lesEnd);
    show('.cles', !!LS && !lesson && !coachAsk && !mate); show('.cmate', !lesson && !coachAsk && !mate); $('.cmate', coachEl).classList.toggle('dim', coachHold);
    show('.cnew', !!mate && !coachAsk && mate.end !== 'lose'); show('.cback', !!mate && !coachAsk); show('.cquit', !!lesson && !lesEnd); show('.lend', !!lesEnd);
    const nx = $('.lnext', coachEl); put('.lnext', lesEnd === 'win' ? 'Next lesson' : '↻ Try again'); nx.classList.toggle('gold', !!lesEnd);
    if (lesson) { put('.ctitle', (set.lessons[lesson.id] ? '⭐ ' : '📚 ') + lesson.title); } else if (mate) put('.ctitle', '♚ ' + steps(mate.left) + ' left'); show('.ctitle', !!lesson || !!mate);
    const h = $('.chint', coachEl); h.classList.toggle('hidden', coachAsk || !!lesEnd || !S || !!S.result);
    h.classList.toggle('dim', hintBusy || coachHold || !S || isAI(S.turn)); put('.chint', hintStep === 1 ? '💡 Show me' : '💡 Hint');
  }
  $('.chint', coachEl).addEventListener('click', coachHint);
  $('.cles', coachEl).addEventListener('click', lessonMenu);
  $('.lmenu', coachEl).addEventListener('click', lessonMenu);
  $('.cquit', coachEl).addEventListener('click', () => lessonQuit());
  $('.lnext', coachEl).addEventListener('click', () => { if (lesEnd) lessonStart(lesEnd === 'win' ? lessonNext() : lesson); });
  $('.les-game', lesPop).addEventListener('click', () => { lesPop.classList.add('hidden'); lessonQuit(); });
  $('.cretry', coachEl).addEventListener('click', () => { if (!coachAsk) return; if (undo()) { if (mate) mate.left++; coachSay(KO.REST.retry, 2); paintCoach(); } });   // máy chưa đi → undo() lùi đúng 1 nước
  $('.cgo', coachEl).addEventListener('click', () => { if (!coachAsk) return; coachAsk = coachHold = false; coachSay(KO.REST.go, 1); refresh(); });
  /* ---------- bản 17 CHECKMATE (Nam 12-27: mode «Checkmate» → «random setup» / «Bon setup», kéo số bước như Elo, chọn bạn + Elo như thường) ----------
     Mẫu Nam chọn: output/checkmate-mau (kiểu 3). Luật + thế cờ = chess_mate.js. Theo khuôn BÀI RIÊNG: cất ván đang chơi (mate.keep), ra thì trả lại y nguyên.
     Lúc chơi, set.npc mượn 'on' (người cầm Trắng), thẻ + xúc xắc tắt; giá trị thật nằm ở set.matePrev. ---------- */
  const MT = window.ChessMate, BANK = window.MATE_BANK || {}, mateSheet = $('#mateSheet'), matePop = $('#matePop');
  const BLANK = '8/8/8/8/8/8/8/8 w - - 0 1', isBon = () => set.mate.setup === 'bon', stepKey = () => (isBon() ? 'bonSteps' : 'steps');
  let mateFen = '', mateTool = 'wq', mateBon = C.fromFEN(MT.EMPTY), mateWait = 0;
  try { if (set.mate.bon) mateBon = C.fromFEN(set.mate.bon); } catch (e) { /* bàn lưu hỏng → bàn trống */ }
  if (!(set.mate.steps >= 1 && set.mate.steps <= MT.MAX)) set.mate.steps = 3;
  if (!(set.mate.bonSteps >= 1 && set.mate.bonSteps <= MT.MAXBON)) set.mate.bonSteps = 1;
  const mateNew = () => { mateFen = MT.pick(BANK, set.mate.steps, mateFen, rand, set.mate.elo); };   // bản 18: Elo cao → thế khó
  function whenFree(f) { clearTimeout(mateWait); if (busy || (view && view.playing)) mateWait = setTimeout(() => whenFree(f), 80); else f(); }   // quân đang đi dở → chờ đi xong
  function mateStart(fen, n0) {                           // n0: số bước của ván đang chơi lại (Try again) — không đụng số Bon vừa chọn trong bảng
    const n = n0 || set.mate[stepKey()], coach = !isBon();   // chốt NGAY lúc bấm: phải chờ quân đi xong mà Bon chạm số khác thì thế và số bước vẫn khớp nhau
    whenFree(() => {
      if (SF) SF.cancel();                               // Level trên 2000: nước Coach đang nghĩ dở chiếm máy → chấm trễ (đo: 6,5 giây so với 3,4)
      if (aiThinking) { aiThinking = false; aiGen++; }
      const first = !mate;
      if (first) {
        if (lesson) lessonQuit(true);
        const inSetup = mode === 'setup'; if (inSetup) leaveSetup();   // đang xếp bàn → ra Checkmate thì quay lại đúng chỗ đang xếp (bàn dở có thể chưa hợp lệ, không được thành ván)
        if (mode === 'select') endSelect();
        if (mode === 'cards' || mode === 'revive') endCardMode();
        goLive(true); if (!inSetup) saveGame();
        const keep = { S, hist, mlog, clock, aiSide, coachPhase, paused, inSetup };
        set.matePrev = { npc: set.npc, ability: set.ability, dice: set.dice };
        mate = { keep }; set.ability = 'off'; set.dice = 'off';
      }
      coachReset(); set.npc = coach ? 'coach' : 'on';   // bản 19: Auto setup = chơi với Coach · Bon setup = chơi với mấy em
      if (pendingPromo) { pendingPromo = null; hidePromo(); }
      gameNo++; Object.assign(mate, { fen, n, left: n, setup: set.mate.setup, coach, end: '' }); save();
      S = C.fromFEN(fen); C.setupCards(S, [], {}, []); hist = []; clearLog(); clock = null; aiSide = 'b'; sel = -1; mode = 'play';
      sheet.classList.add('hidden'); mateSheet.classList.add('hidden'); matePop.classList.add('hidden'); hideDice(); if (TK) TK.stop();
      document.body.classList.add('mate'); applyAbility(); view.sync(S);
      view.setMarks({ sel: -1, moves: [], last: null, check: -1, chosen: [], arrows: [] });
      if (!C.legalMoves(S).length) { S = Object.assign({}, S, { result: { winner: 'b', reason: 'stuck' } }); mateOver(); }   // bàn không luật: Trắng có thể không đi được nước nào
      if (coach) coachSay(KO.mateSay('start'), 1);
      warmSF(); matePeek(); layout(); refresh(); if (first) talk('start');
    });
  }
  /* bản 19 COACH CHẤM từng bước (Bon 12-29). Trước khi Bon đi đã tính sẵn (matePeek) → đi xong là có câu trả lời gần như ngay.
     Sai → hỏi «Try again» (lùi đúng 1 bước, trả lại bước đó) / «Keep going», y như Coach lúc đánh ván thường. */
  function matePeek() { if (mate && mate.coach && !S.result && !isAI(S.turn)) coachSee(S, hist.slice(), mate.left); }
  function mateWatch(before, m, after) {
    hintStep = 0; coachHold = true;
    return { gen: coachGen, m, left: mate.left - 1, pre: coachSee(before, hist.slice(0, -1), mate.left), post: after.result || mate.left < 2 ? null : coachSee(after, hist.slice(), mate.left - 1) };
  }
  async function mateJudge(j, entry) {
    const [pre, post] = await Promise.all([j.pre, j.post]);
    if (j.gen !== coachGen || !mate) return;
    const over = !!S.result, v = MT.verdict({ pre, post, u: KO.uci(j.m), left: j.left, result: S.result });
    coachLv = v === 'right' ? 'mright' : v === 'wrong' ? 'mwrong' : ''; if (entry) entry.g = coachLv;
    const k = over ? (v === 'right' ? 'win' : v === 'wrong' ? 'lose' : S.result.reason === 'steps' ? 'out' : '') : v;
    if (k) coachSay(KO.mateSay(k, coachN++), v ? { right: 2, wrong: 3, unsure: 1 }[v] : 1); else if (over) coachSay(KO.REST.almost, 1); else coachSay(KO.REST.nograde, 4);   // hoà lúc còn bước → «Almost!», không nói «No steps left»
    coachAsk = v === 'wrong' && !over;
    if (coachAsk) sfx('check', 0.4); else coachHold = false;
    refresh();
  }
  function mateRestore() {                               // trả cài đặt cũ, đưa ra ván đã cất
    const k = mate.keep; mate = null; Object.assign(set, set.matePrev); set.matePrev = null; save();
    document.body.classList.remove('mate'); matePop.classList.add('hidden'); mateSheet.classList.add('hidden');
    return k;
  }
  function mateQuit() {
    whenFree(() => {
      if (!mate) return;
      if (SF) SF.cancel();
      if (aiThinking) { aiThinking = false; aiGen++; }
      if (pendingPromo) { pendingPromo = null; hidePromo(); }
      if (TK) TK.stop();
      gameNo++; coachReset(); const k = mateRestore();
      S = k.S; hist = k.hist; mlog = k.mlog; viewIdx = -1; clock = k.clock; aiSide = k.aiSide; coachPhase = k.coachPhase; paused = k.paused; sel = -1; mode = 'play'; clkLast = performance.now();
      applyAbility(); view.sync(S); view.setMarks({ sel: -1, moves: [], last: lastOf(), check: -1, chosen: [], arrows: [] });
      hideDice(); if (coachOn()) coachSay(KO.REST.back, 1);
      paintSheet(); paintNpcBox(); layout(); refresh(); if (k.inSetup) startSetup();
    });
  }
  const steps = n => n + (n === 1 ? ' step' : ' steps');
  const setTxt = (e, t) => { if (e.textContent !== t) e.textContent = t; };       // chỉ ghi khi đổi (WebKit bỏ cú bấm nếu chữ nút bị ghi lại lúc đang đè)
  function mateOver() {
    mate.end = S.result.winner === 'w' ? 'win' : 'lose';
    const g = gameNo; setTimeout(() => { if (mate && g === gameNo && mate.end) showMatePop(); }, 900);
  }
  function placeMatePop() { Object.assign(matePop.style, { left: wrap.style.left, top: wrap.style.top, width: wrap.style.width, height: wrap.style.height }); }
  function showMatePop() {
    const win = mate.end === 'win', stuck = S.result.reason === 'stuck', why = { steps: 'No steps left.', mate: 'Your king got caught!', king: 'Your king got caught!', stuck: 'White can’t move on this board.', stalemate: S.turn === 'w' ? 'White can’t move anymore.' : '' }[S.result.reason] || 'It’s a draw — the black king got away!';
    $('.mp-em', matePop).textContent = win ? '🏆' : '😵';
    $('.mp-t', matePop).textContent = win ? 'Checkmate in ' + steps(mate.n - mate.left) + '!' : 'You lose!';
    $('.mp-w', matePop).textContent = win ? '' : why;
    $('.mp-next', matePop).classList.toggle('hidden', !win && !stuck); $('.mp-next', matePop).textContent = mate.setup === 'bon' ? '🧩 Change the board' : '🎲 Another board';
    $('.mp-again', matePop).classList.toggle('hidden', stuck); $('.mp-again', matePop).textContent = win ? '↩ Play it again' : '↩ Try again'; $('.mp-again', matePop).classList.toggle('gold', !win);
    placeMatePop(); matePop.classList.remove('hidden');
  }
  const mateNext = () => { if (!mate) return; if (mate.setup === 'bon') { matePop.classList.add('hidden'); openMate(); return; } mateNew(); mateStart(mateFen); };
  const mateAgain = () => { if (mate) mateStart(mate.fen, mate.n); };
  function paintMate() {
    if (!mate || mate.coach) return;
    setTxt($('.mt-n', mateEl), String(mate.left)); setTxt($('.mt-l', mateEl), mate.left === 1 ? 'step left' : 'steps left');
    const d = $('.mt-dots', mateEl); if (d.childElementCount !== mate.n) d.innerHTML = '<i></i>'.repeat(mate.n);
    Array.from(d.children).forEach((x, i) => x.classList.toggle('u', i >= mate.left));
    setTxt($('.mt-next', mateEl), mate.setup === 'bon' ? '🧩 Change board' : '🎲 Another board');
    $('.mt-next', mateEl).classList.toggle('hidden', mate.end === 'lose' && S.result.reason !== 'stuck');
  }
  /* bảng Checkmate: bàn nhỏ bên trái (Auto = thế sẽ chơi · Bon = xếp ngay trên đó), lựa chọn bên phải.
     Bản 19 (Nam 12-29): 1 bảng, 2 cửa — nút ♚ Checkmate trong ô Coach = Auto setup (Steps + Level, không chọn em) · ⚙ → Checkmate = Bon setup */
  function paintMateSheet() {
    const bon = isBon(), ICN = window.CHESS_ICONS || {}, bd = $('#mateBd');
    if (!bon && !mateFen) mateNew();
    const X = bon ? mateBon : C.fromFEN(mateFen);
    if (!bd.childElementCount) for (let r = 7; r >= 0; r--) for (let f = 0; f < 8; f++) { const b = document.createElement('button'); b.className = 'msq' + ((r + f) % 2 ? '' : ' d'); b.dataset.q = r * 8 + f; b.setAttribute('aria-label', C.sqName(r * 8 + f)); bd.appendChild(b); }
    for (const b of bd.children) { const p = X.board[+b.dataset.q], k = p ? p.c + p.t : ''; if ((b.dataset.p || '') !== k) { b.dataset.p = k; b.innerHTML = k ? '<img alt="" src="' + ICN[k] + '">' : ''; } }
    const pal = $('.mt-pal', mateSheet);
    if (!pal.childElementCount) pal.innerHTML = ['wk', 'wq', 'wr', 'wb', 'wn', 'wp', 'x', 'bk', 'bq', 'br', 'bb', 'bn', 'bp', 'save'].map(t => '<button data-t="' + t + '">' + (ICN[t] ? '<img alt="" src="' + ICN[t] + '">' : t === 'x' ? '🧽' : '💾<small>Save</small>') + '</button>').join('');
    for (const b of pal.children) b.classList.toggle('on', b.dataset.t === mateTool);
    mateSheet.classList.toggle('bon', bon); $('.mt-quit', mateSheet).classList.toggle('hidden', !mate);
    $('h2', mateSheet).textContent = bon ? '♚ Checkmate — Bon setup' : '♚ Checkmate with Coach';
    const g = $('.mt-fr', mateSheet); for (const o of $$('.opt', g)) o.classList.toggle('on', o.dataset.v === set.npcFriend); if (bon) { segPaint(g); paintLevels(); }
  }
  /* bản 19 LEVEL Bon tự xếp (Nam 12-29: «khi save thì nó sẽ có level 1, 2, 3, 4… cũng có nút xóa như cái board setup ở ngoài»).
     Save = thêm 1 Level mới (bàn + số bước), không bao giờ đè Level cũ; y hệt một Level đã có → chỉ báo tên Level đó. Tên = thứ tự, xoá Level trước thì số lùi lại như Board 1, 2, 3.
     Level đang sáng = Level giống hệt bàn đang thấy; ❌ xoá Level đang sáng (có hỏi lại), bàn vẫn nằm trên màn. */
  const bonNow = () => ({ fen: MT.fenOf(mateBon), n: set.mate.bonSteps }), lvAt = () => { const b = bonNow(); return set.mate.levels.findIndex(l => l.fen === b.fen && l.n === b.n); };
  const mateMsg = (t, good) => { const m = $('.mt-msg', mateSheet); m.textContent = t; m.classList.toggle('good', !!good); };
  function paintLevels() {
    const box = $('.mt-lv', mateSheet), list = $('.lv-list', box), cur = lvAt(); box.classList.remove('asking'); box.classList.toggle('hidden', !set.mate.levels.length); list.innerHTML = '';
    set.mate.levels.forEach((l, i) => { const b = document.createElement('button'); b.className = 'btn' + (i === cur ? ' on' : ''); b.textContent = 'Level ' + (i + 1); b.addEventListener('click', () => { if (i !== lvAt()) { bonPut(l.fen); set.mate.bonSteps = l.n; save(); stepW.to(l.n, false); } sfx('select', 0.5); paintMateSheet(); }); list.appendChild(b); });
    const on = $('.on', list); if (on) list.scrollLeft = on.offsetLeft - (list.clientWidth - on.offsetWidth) / 2;
    $('.lv-del', box).disabled = cur < 0; $('.mt-back', mateSheet).classList.toggle('hidden', !oldList().length);
  }
  /* thay cả bàn (Clear all / mở Level / trả lại). Bàn đang có mà CHƯA Save → cất vào set.mate.old cho nút «↩ Put it back»: đồ Bon xếp không bị mất ngầm,
     kể cả Clear all nhiều lần hay iPad tắt app. Trả lại = lấy bàn cất gần nhất; bàn đang xếp dở lúc đó xuống cuối hàng (back) → bấm tiếp là vòng qua hết. */
  const sameB = (x, y) => x.fen === y.fen && x.n === y.n;
  const oldList = () => { const b = bonNow(); return set.mate.old.filter(o => !sameB(o, b) && !set.mate.levels.some(l => sameB(l, o))); };
  function bonPut(fen, back) {
    const b = bonNow(); set.mate.old = oldList(); if (b.fen !== BLANK && b.fen !== MT.EMPTY && lvAt() < 0) set.mate.old[back ? 'unshift' : 'push'](b);
    mateBon = C.fromFEN(fen); set.mate.bon = MT.fenOf(mateBon); save(); mateMsg('');
  }
  function bonSave() {
    stepW.flush();
    if (MT.fenOf(mateBon) === BLANK) { mateMsg('Put some pieces on the board first'); return; }
    let i = lvAt(); const had = i >= 0; if (!had) { set.mate.levels.push(bonNow()); i = set.mate.levels.length - 1; save(); }
    paintMateSheet(); mateMsg(had ? 'This is already Level ' + (i + 1) : 'Saved as Level ' + (i + 1) + ' ✓', true);
  }
  function openMate(kind) {                              // kind: 'auto' (nút trong ô Coach) | 'bon' (⚙). Đang chơi dở Checkmate → đúng loại đang chơi
    set.mate.setup = mate ? mate.setup : kind; save();
    if (mate) { if (mate.setup === 'auto' && mate.n === set.mate.steps) mateFen = mate.fen; }
    else if (!isBon() && !(BANK[set.mate.steps] || []).some(f => f === mateFen || MT.mirror(f) === mateFen)) mateNew();
    mateMsg('');
    sheet.classList.add('hidden'); mateSheet.classList.remove('hidden'); paintMateSheet();
    requestAnimationFrame(() => { stepW.to(set.mate[stepKey()], false); mateEloW.to(mateElo(), false); });
  }
  function closeMate() { clearTimeout(mateWait); mateSheet.classList.add('hidden'); if (mate) { if (mate.end) showMatePop(); else maybeAI(); } else if (!isBon()) maybeAI(); else { paintSheet(); paintNpcBox(); sheet.classList.remove('hidden'); requestAnimationFrame(() => wheelTo(set.npcElo, false)); } }
  $('#mateBd').addEventListener('click', e => {
    const b = e.target.closest('.msq'); if (!b || !isBon()) return;
    MT.put(C, mateBon, +b.dataset.q, mateTool); set.mate.bon = MT.fenOf(mateBon); save(); sfx('select', 0.5); mateMsg(''); paintMateSheet();
  });
  $('.mt-pal', mateSheet).addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    sfx('select', 0.35); if (b.dataset.t === 'save') { bonSave(); return; }
    mateTool = b.dataset.t; mateMsg(''); paintMateSheet();
  });
  $('.mt-clear', mateSheet).addEventListener('click', () => { bonPut(BLANK); sfx('whoosh', 0.4); paintMateSheet(); });
  $('.mt-back', mateSheet).addEventListener('click', () => { const o = oldList().pop(); if (!o) return; bonPut(o.fen, true); set.mate.old = set.mate.old.filter(x => !sameB(x, o)); set.mate.bonSteps = o.n; save(); stepW.to(o.n, false); sfx('select', 0.5); paintMateSheet(); });
  $('.lv-del', mateSheet).addEventListener('click', () => { const i = lvAt(); if (i < 0) return; $('.lv-q', mateSheet).textContent = 'Delete Level ' + (i + 1) + '?'; $('.mt-lv', mateSheet).classList.add('asking'); });
  $('.lv-yes', mateSheet).addEventListener('click', () => { const i = lvAt(); if (i >= 0) { set.mate.levels.splice(i, 1); save(); } mateMsg(''); sfx('select', 0.5); paintMateSheet(); });
  $('.lv-no', mateSheet).addEventListener('click', () => $('.mt-lv', mateSheet).classList.remove('asking'));
  for (const o of $$('.mt-fr .opt', mateSheet)) o.addEventListener('click', () => { set.npcFriend = o.dataset.v; save(); paintMateSheet(); if (mate) refresh(); });
  $('.mt-shuf', mateSheet).addEventListener('click', () => { mateNew(); sfx('whoosh', 0.4); paintMateSheet(); });
  $('.mt-play', mateSheet).addEventListener('click', () => {
    stepW.flush(); mateEloW.flush();
    if (!isBon()) { mateStart(mateFen); return; }
    const bad = MT.problem(C, mateBon), m = $('.mt-msg', mateSheet); mateMsg(bad);
    if (bad) { shake(m); m.scrollIntoView({ block: 'nearest' }); return; }
    mateStart(MT.fenOf(mateBon));
  });
  $('.mt-x', mateSheet).addEventListener('click', closeMate);
  $('.mt-quit', mateSheet).addEventListener('click', mateQuit);
  mateSheet.addEventListener('click', e => { if (e.target === mateSheet) closeMate(); });
  $('.mt-next', mateEl).addEventListener('click', mateNext); $('.mp-next', matePop).addEventListener('click', mateNext);
  $('.mt-again', mateEl).addEventListener('click', mateAgain); $('.mp-again', matePop).addEventListener('click', mateAgain);
  matePop.addEventListener('pointerdown', ev => ev.stopPropagation());
  $('.cmate', coachEl).addEventListener('click', () => { if (busy || coachHold || mate || lesson) return; openMate('auto'); });
  $('.cnew', coachEl).addEventListener('click', mateNext); $('.cback', coachEl).addEventListener('click', mateQuit);

  /* ---------- bản 17 📜 MOVES cho HAI NGƯỜI (Notion «2 player - move record»; Nam 12-27 chọn «B: nút 📜 Moves») ----------
     Thay luật 12-20 «2 người không có bảng nước đi»: mỗi bảng có nút 📜, bấm → bảng hiện trên bàn, quay về người bấm. Sổ mlog vẫn ghi mọi kiểu chơi →
     chép nguyên các hàng của #mvList. Chạm 1 nước = xem lại (lookAt) và cất bảng cho thấy bàn; nút «▶ Now» = về ván. Đi nước mới / ván mới / xoay iPad → đóng. */
  function openMvPop(c) {
    const el = $('#mvPop'), was = !el.classList.contains('hidden') && el.dataset.c === c;
    closeMvPop(); if (was || solo() || busy || mode !== 'play') return;
    paintMoves(); el.dataset.c = c;
    const L = $('.mvp-list', el); L.innerHTML = $('#mvList').innerHTML;
    const rot = orient === 'portrait' ? (c === 'w' ? 0 : 180) : (c === 'w' ? 90 : -90);
    Object.assign(el.style, { left: wrap.style.left, top: wrap.style.top, width: wrap.style.width, height: wrap.style.height, transform: 'rotate(' + rot + 'deg)' });
    el.classList.remove('hidden'); $('.mvbtn', panelOf(c)).classList.add('on');
    const on = $('.mv.on', L); L.scrollTop = on ? on.closest('.mvrow').offsetTop - L.clientHeight / 2 : L.scrollHeight;
  }
  /* 12-13 (bản 13p) ↩ Undo — lùi 1 nước, bấm tiếp thì lùi tiếp tới đầu ván. Đánh với máy: lùi luôn nước máy vừa đáp → về lượt người chơi
     (máy đang nghĩ → huỷ nước đang nghĩ, chỉ lùi nước của người). Đang diễn trận / xếp bàn → không làm gì. Đồng hồ giữ nguyên, không trả giờ. */
  function undo() {
    if (!hist.length || busy || (view && view.playing) || mode !== 'play' || aiSide === 'both' || (mate && !(mate.coach && coachAsk))) return false;   // Checkmate: có Undo thì không bao giờ hết bước (trừ lúc Coach chấm Wrong và hỏi «Try again»)
    goLive(true);
    if (aiThinking) { aiThinking = false; aiGen++; }
    coachReset(); lesEnd = '';
    let prev = hist.pop();
    while (aiSide && prev.turn === aiSide && hist.length) prev = hist.pop();
    S = prev;
    if (logAt.has(prev)) mlog.length = Math.min(mlog.length, logAt.get(prev));
    sel = -1; selCard = null; reviveId = null; hideCardPop();
    if (pendingPromo) { pendingPromo = null; hidePromo(); }
    view.sync(S);
    view.setMarks({ sel: -1, moves: [], last: lastOf(), check: -1, chosen: [] });
    hideDice();
    if (TK) TK.stop();
    sfx('whoosh', 0.5);
    refresh();
    return true;
  }
  let npcLater = false;                                // đổi sang Coach (hoặc rời bài) đúng lúc quân đang đi / đang đánh → đợi nước đó xong rồi mới áp
  function applyNpc() {                                // đổi cài đặt máy giữa ván: áp ngay
    if (mate) { warmSF(); refresh(); return; }         // Checkmate: chỉ đổi được em + Elo
    if (busy && (coachOn() || lesson)) { npcLater = true; return; }
    npcLater = false;
    if (mode === 'setup' && coachOn()) { leaveSetup(); coachMode(); newGame(); warmSF(); return; }   // đang xếp bàn → cất dải nút; bàn đang xếp dở vẫn lưu
    if (aiThinking) { aiThinking = false; aiGen++; }
    if (lesson) lessonQuit(true);
    if (mode === 'select' && coachOn()) endSelect();   // đang chọn quân 🎲 mà vào Coach → xong phần chọn đã
    const leftCoach = !coachOn() && !!set.coachPrev;   // coachPrev chỉ có khi đang ở Coach — đọc TRƯỚC coachMode (nó xoá)
    goLive(true); paused = false; coachReset(); coachMode();
    if (busy && coachOn()) { npcLater = true; return; }   // tắt thẻ luật giữa lượt «đi 2 lần» → máy tự đi nước hết lượt
    if (mode === 'cards' || mode === 'revive') endCardMode();   // 13s: đang cầm dở thẻ bài mà đổi kiểu chơi → bỏ thẻ đang cầm, không thì máy đứng chờ hoài
    if (leftCoach) { if (TK) TK.stop(); newGame(); warmSF(); return; }   // bản 20 (Nam 12-30): rời Coach (1 người / 2 người / Watch) = ván mới, bàn + bảng nước đi của Coach không còn
    pickAiSide(false);
    if (coachOn() && S && (S.result || !(SF && SF.canUse(S)))) { newGame(); return; }   // bàn đang chơi có tường / quân tự chế → Coach mở bàn thường
    warmSF();
    if (!aiSide && TK) TK.stop();                      // 13o: tắt máy → em thôi nói, gỡ bong bóng
    refresh();
  }
  /* ---------- 13o EM LÀM MÁY NÓI CHUYỆN (Nam 12-08, popup: «Bắt đầu ván, Bon ăn quân của em, Em ăn quân của Bon, Chiếu tướng và hết ván»
     · giọng điệu «both random» · «tiếng và chữ, trong khu như trong truyện tranh»). Chọn câu, phát tiếng, vẽ bong bóng = chess_talk.js;
     ở đây chỉ báo LÚC NÀO. Chỉ khi có máy (aiSide) và đang chơi — hai người chơi với nhau thì không ai nói. ---------- */
  const TK = window.ChessTalk || null;
  if (TK) TK.init({ ctx: () => SND.ctx, soundOn: () => set.sound === 'on' });
  const humanSide = () => (aiSide === 'w' ? 'b' : 'w');
  const sideCount = (st, c) => st.board.reduce((n, p) => n + (p && p.c === c ? 1 : 0), 0);
  function talkMoment(before, after, chk) {           // sau 1 nước đi: hết ván > chiếu > ăn quân · null = im
    if (!aiSide) return null;
    if (after.result) return after.result.winner === aiSide ? 'aiWin' : after.result.winner === humanSide() ? 'bonWin' : 'draw';
    if (chk) return after.turn === aiSide ? 'bonCheck' : 'aiCheck';   // bên bị chiếu = bên tới lượt
    if (sideCount(before, aiSide) > sideCount(after, aiSide)) return 'bonCapture';
    if (sideCount(before, humanSide()) > sideCount(after, humanSide())) return 'aiCapture';
    return null;
  }
  function talk(moment, c) {
    if (coachOn()) { coachTalk(moment); return null; }
    if (!TK || !moment || !aiSide || mode !== 'play') return null;
    c = c || (aiSide === 'both' ? 'w' : aiSide);
    return TK.say(botOf(c).friend, moment, panelOf(c));
  }
  /* 13q 2 máy đánh nhau: mỗi lúc chỉ 1 em nói — em thắng / em vừa chiếu / em vừa ăn quân */
  function talkWatch(before, after, chk) {
    const me = before.turn, ot = me === 'w' ? 'b' : 'w';
    if (after.result) { const w = after.result.winner; talk(w ? 'aiWin' : 'draw', w || 'w'); }
    else if (chk) talk('aiCheck', me);
    else if (sideCount(before, ot) > sideCount(after, ot)) talk('aiCapture', me);
    else if (sideCount(before, me) > sideCount(after, me)) talk('aiCapture', ot);
  }
  const talkEnd = () => { if (S && S.result) { if (coachOn()) { if (!lesson) { coachReset(); coachOver(); refresh(); } } else if (aiSide === 'both') talkWatch(S, S, false); else talk(talkMoment(S, S, false)); } };   // hết ván không qua nước đi: đầu hàng / hết giờ
  function hideDice() { for (const P of [pW, pB]) { const d = $('.dice', P); d.textContent = ''; d.classList.remove('win'); } }
  function showDice(side, value, tag) {
    if (tag === 'tie') { for (const P of [pW, pB]) $('.dice', P).textContent = '🎲 ='; return; }
    if (tag === 'win') { const d = $('.dice', panelOf(side)); d.classList.add('win'); d.textContent = '🎲 ' + value + ' ✓'; return; }
    $('.dice', panelOf(side)).textContent = '🎲 ' + value;
  }
  const legalNow = () => C.legalMoves(S);
  function movesFrom(sq) { return legalNow().filter(m => (m.k === 'mv' || m.k === 'sw') && m.from === sq); }
  function markMoves(sq) {
    const uniq = new Map();
    for (const m of movesFrom(sq)) {
      const kind = m.k === 'sw' ? 'swap' : (S.board[m.to] || m.ep ? 'capture' : 'move');
      if (!uniq.has(m.to)) uniq.set(m.to, { to: m.to, kind });
    }
    for (const q of blockedByShield(sq)) if (!uniq.has(q)) uniq.set(q, { to: q, kind: 'blocked' });   // bản 13: vòng đỏ «khiên chặn»
    view.setMarks({ sel: sq, moves: Array.from(uniq.values()) });
  }
  async function doMove(m) {
    closeMvPop();
    busy = true; sel = -1; pendingPromo = null;
    view.setMarks({ sel: -1, moves: [] });
    goLive(true);
    const before = S, myGame = gameNo, R = C.play(S, m, { rng: rand });
    pushHist(before);
    hideDice();
    refreshDuring(R.S);
    if (lesson) { coachHush(); hintStep = 0; coachHold = true; }                  // bài: chờ xem đạt chưa rồi máy mới đáp
    const judged = !lesson && coachOn() && aiSide && m.k === 'mv' ? (mate ? (isAI(before.turn) ? null : mateWatch(before, m, R.S)) : coachStart(before, m, R.S)) : null;
    view.setMarks({ arrows: [] });
    view.setCfg({ battleLen: set.npc === 'watch' ? 'off' : set.battleLen });   // 13r (Nam 12-21): xem 2 máy = không hiện 2 con đánh nhau; mức đã chọn cho kiểu chơi khác giữ nguyên
    await view.play(R.ev, before, R.S, { dice: showDice });
    if (myGame !== gameNo) {                           // New game / đổi kiểu chơi lúc quân đang đi: trước đây ván cũ hiện lại, đè ván mới
      busy = false; view.sync(S); view.setMarks({ sel: -1, moves: [], last: lastOf(), check: -1, chosen: [], arrows: [] });
      if (npcLater) { applyNpc(); layout(); } else refresh();
      return;
    }
    S = R.S;
    logMove(before, m, R);
    if (aiSide === 'both' && !S.result) {              // luật hoà — chỉ cho 2 máy tự đánh, không thì có ván đi hoài không hết
      const e = mlog[mlog.length - 1]; let quiet = 0;
      while (quiet < mlog.length && !mlog[mlog.length - 1 - quiet].irr) quiet++;
      const why = C.deadDraw(S) ? 'dead' : e && !S.pending && mlog.filter(x => x.key === e.key).length >= 3 ? 'repeat' : quiet >= 100 ? 'fifty' : '';
      if (why) S = Object.assign({}, S, { result: { winner: null, reason: why } });
    }
    if (mate) { const j = MT.judge(C, before, S, mate.left); mate.left = j.left; if (j.result && !S.result) S = Object.assign({}, S, { result: j.result }); }
    const chk = R.ev.find(e => e.type === 'check' || e.type === 'danger');   // 13j: «danger» = Vua bị đe doạ khi còn từ 2 Vua (vòng đỏ do refresh vẽ)
    view.setMarks({ last: (m.k === 'mv' || m.k === 'sw') ? [m.from, m.to] : (m.k === 'rv' ? [m.to] : null) });
    if (S.result) sfx('fanfare', 0.9); else if (chk) sfx('check', 0.7);
    if (aiSide === 'both') talkWatch(before, S, chk); else talk(talkMoment(before, S, chk));                  // 13o: em làm máy nói (hết ván / chiếu / ăn quân)
    busy = false;
    if (npcLater) { if (lesson) coachHold = false; applyNpc(); layout(); return; }
    if (lesson) { coachHold = false; lessonCheck(); }
    if (mate && S.result) mateOver();
    if (judged) (mate ? mateJudge : coachJudge)(judged, mlog[mlog.length - 1]);
    else if (mate && mate.coach && S.result) { coachLv = ''; coachSay(KO.REST.almost, 1); }   // ván hết bằng nước của Coach (ăn mất quân → hoà…) → đừng để nguyên câu + nhãn cũ
    else matePeek();
    refresh();
    if (S.pending) { sel = C.findSq(S, S.pending.id); markMoves(sel); }
    // bản 13: thẻ bật khi luật của thẻ vừa chạy (sau khi cảnh đi / đánh xong) — mọi thẻ trong TCARD
    const pk = popFor(before, R, m);
    if (pk) showCardPop(pk.c, pk.key);
    // 13p: hẹn giờ của nước TRƯỚC không được xoá số của nước sau (battle Off ăn quân < 2,6 s → số mới bị xoá ngay)
    const dg = ++diceGen;
    setTimeout(() => { if (!busy && dg === diceGen) hideDice(); }, 2600);
    if (wantLook >= 0) { const i = wantLook; wantLook = -1; lookAt(i); }   // 13q: bấm 1 nước lúc đang diễn → giờ mới mở
  }
  /* thẻ nào vừa chạy luật trong nước này → { c, key } (null = không thẻ nào). Thứ tự: KHI…THÌ… vừa bật → đổi chỗ → hồi sinh → mất 1 mạng → được đi tiếp.
     Thẻ lõi không có src (vd bộ thử nạp thẳng thẻ) → coi là thẻ ⭐ cùng loại như trước bản 13. */
  const FALLBACK = { swap: 'swap', revive: 'revive', movesPerTurn: 'double' };
  function popFor(before, R, m) {
    const byId = (st, id) => { const s = C.findSq(st, id); return s >= 0 ? st.board[s] : null; };
    const keyOf = (p, kind) => { const x = p && C.cardOf(p, kind); const k = x ? (x.src || FALLBACK[kind]) : null; return k && defOf(k) ? k : null; };
    for (const e of R.ev) if (e.type === 'trigger') {
      const p = byId(before, e.id) || byId(R.S, e.id);
      const t = p && (p.cards || []).find(x => x.kind === 'trigger' && x.when === e.when && x.src && defOf(x.src));
      if (t) return { c: p.c, key: t.src };
    }
    if (m.k === 'sw') { const k = keyOf(before.board[m.from], 'swap'); if (k) return { c: before.turn, key: k }; }
    if (m.k === 'rv') {
      const x = ((before.players[before.turn] || {}).cards || []).find(y => y.kind === 'revive'), k = x ? (x.src || 'revive') : null;
      if (k && defOf(k)) return { c: before.turn, key: k };
    }
    const hit = R.ev.find(e => e.type === 'hit');
    if (hit) { const p = byId(before, hit.id), k = keyOf(p, 'lives'); if (k) return { c: p.c, key: k }; }
    if (R.S.pending && !before.pending) { const k = keyOf(byId(R.S, R.S.pending.id), 'movesPerTurn'); if (k) return { c: before.turn, key: k }; }
    return null;
  }
  function refreshDuring() { for (const P of [pW, pB]) { P.classList.remove('turn', 'check'); $('.status', P).textContent = '⚔️'; } }

  /* ---------- phong cấp: tốt tới cuối bàn → danh sách to giữa bàn, quay về người vừa đi (Nam 11-21) ---------- */
  const promoEl = $('#promoList');
  const PNAME = { q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight' };
  function showPromo(ms) {
    const c = S.turn, box = $('.pl-opts', promoEl);
    box.innerHTML = '';
    const ICN = window.CHESS_ICONS || {};
    for (const m of ms) {
      const b = document.createElement('button');
      b.className = 'pl-opt'; b.dataset.p = m.promo;
      const cd = m.promo.indexOf('x:') === 0 ? set.customs.find(d => d.id === m.promo.slice(2)) : null;
      const ic = cd ? '<span class="ic">' + iconHTML(cd, 72) + '</span>' : (ICN[c + m.promo] ? '<span class="ic"><img alt="" src="' + ICN[c + m.promo] + '"></span>' : '<span class="ic">' + (SYM[c][m.promo] || '★') + '</span>');
      b.innerHTML = ic + '<span class="nm">' + (cd ? cd.name : (PNAME[m.promo] || 'Custom')) + '</span>';
      if (cd) b.style.borderColor = '#ff6b6b';
      b.addEventListener('click', ev => { ev.stopPropagation(); hidePromo(); doMove(m); });
      box.appendChild(b);
    }
    const rot = (orient === 'portrait' ? (c === 'w' ? 0 : 180) : (c === 'w' ? 90 : -90)) + (flipped ? 180 : 0);
    Object.assign(promoEl.style, { left: wrap.style.left, top: wrap.style.top, width: wrap.style.width, height: wrap.style.height, transform: 'rotate(' + rot + 'deg)' });
    promoEl.classList.remove('hidden');
  }
  function hidePromo() { promoEl.classList.add('hidden'); }
  promoEl.addEventListener('pointerdown', ev => ev.stopPropagation());

  function onTap(e) {
    if (!view || !S) return;
    if (view.playing) { view.skip(); return; }          // chạm lúc đang đánh / đổ xúc xắc → bỏ qua (Nam 11-21)
    if (busy) return;
    if (viewIdx >= 0) { goLive(); return; }             // 13q: đang xem lại → chạm bàn = về ván đang chơi (chưa đi nước nào)
    const sq = view.pick(e.clientX, e.clientY);
    if (mode === 'play' && boardDbl(sq)) return;          // 13n: nhấn đúp quân đặc biệt = xem Move / Attack (cả lúc máy đang nghĩ)
    if (aiSide && mode === 'play' && isAI(S.turn) && !S.result) return;   // 13l: tới lượt máy — chạm bàn không làm gì
    tapAt(sq, e);
  }
  let bTap = null;
  function boardDbl(sq) {
    const p = sq >= 0 && S ? S.board[sq] : null;
    if (!p || p.t !== 'x') { if (bTap && bTap.timer) { clearTimeout(bTap.timer); const q = bTap.sq; bTap = null; tapAt(q); } else bTap = null; return false; }
    const now = performance.now();
    if (bTap && bTap.sq === sq && now - bTap.t < DBL_MS) {           // cú thứ 2: trả lựa chọn về như trước cú 1 rồi chỉ mở 2 ô xem
      clearTimeout(bTap.timer); const sel0 = bTap.sel0; bTap = null;
      sel = sel0 >= 0 && S.board[sel0] ? sel0 : -1;
      if (sel >= 0) markMoves(sel); else view.setMarks({ sel: -1, moves: [] });
      showXInfo(p.def, aiSide ? (aiSide === 'w' ? 'b' : 'w') : S.turn);
      return true;
    }
    if (bTap && bTap.timer) { clearTimeout(bTap.timer); const q = bTap.sq; bTap = null; tapAt(q); }
    const aiTurn = isAI(S.turn) && !S.result;
    const willMove = !aiTurn && !S.result && !pendingPromo && sel >= 0 && movesFrom(sel).some(m => m.to === sq);
    bTap = { sq, t: now, sel0: sel, timer: null };
    if (willMove) {                                   // cú này sẽ ăn quân → hoãn, chờ xem có cú thứ 2 không
      bTap.timer = setTimeout(() => {
        if (!bTap || bTap.sq !== sq) return;
        bTap = null;
        if (!busy && !(isAI(S.turn) && !S.result)) tapAt(sq);
      }, DBL_MS);
      return true;
    }
    return false;
  }
  function tapAt(sq, e) {
    if (mode === 'select') { toggleDicePiece(sq); return; }
    if (mode === 'setup') { setupDown(e, sq); return; }
    // bản 13: đang gắn thẻ → chạm quân MÌNH để gắn / gỡ / dời; đang hồi sinh → chạm ô sáng để đặt quân
    if (mode === 'cards') {
      const p = sq >= 0 ? S.board[sq] : null;
      if (p && selCard && p.c === selCard.c) attachCard(selCard.c, selCard.key, sq);
      else if (selCard) ctoast(selCard.c, 'Tap one of YOUR pieces');
      return;
    }
    if (mode === 'revive') {
      const m = reviveId != null ? legalNow().find(x => x.k === 'rv' && x.id === reviveId && x.to === sq) : null;
      if (m) { mode = 'play'; selCard = null; reviveId = null; doMove(m); return; }
      endCardMode(); return;
    }
    if (S.result || sq < 0 || pendingPromo) return;
    if (sel >= 0) {
      const ms = movesFrom(sel).filter(m => m.to === sq);
      if (ms.length) {
        if (ms.length > 1 && ms.every(m => m.promo)) { pendingPromo = ms; refresh(); showPromo(ms); return; }
        doMove(ms.find(m => m.castle) || ms[0]);
        return;
      }
      if (blockedByShield(sel).indexOf(sq) >= 0) {        // bản 13: nước ăn bị khiên chặn → thẻ khiên của bên kia bật lên
        const d = S.board[sq], sh = C.cardOf(d, 'shield'), sk = sh ? (sh.src || 'shield') : null;
        if (sk && defOf(sk)) showCardPop(d.c, sk); else ctoast(S.turn, 'Shielded!');
        return;
      }
    }
    const p = S.board[sq];
    if (p && p.c === S.turn && (!S.pending || p.id === S.pending.id)) { sel = sq; sfx('select', 0.5); markMoves(sq); }
    else { sel = -1; view.setMarks({ sel: -1, moves: [] }); if (S.pending) { sel = C.findSq(S, S.pending.id); markMoves(sel); } }
  }

  /* ---------- nút trong hai bảng ---------- */
  for (const P of [pW, pB]) {
    const c = P.dataset.side, other = c === 'w' ? pB : pW;
    $('.endturn', P).addEventListener('click', () => { if (!busy && S.pending && S.turn === c) doMove({ k: 'end' }); });
    $('.newg', P).addEventListener('click', () => { if (vsAi() && mlog.length && !S.result) $('.newask', P).classList.toggle('hidden'); else newGame(); });   // đang đánh dở → hỏi lại
    $('.newask .yes', P).addEventListener('click', () => { $('.newask', P).classList.add('hidden'); newGame(); });
    $('.newask .no', P).addEventListener('click', () => $('.newask', P).classList.add('hidden'));
    $('.flag', P).addEventListener('click', () => $('.flagmenu', P).classList.toggle('hidden'));
    $('.flagmenu .close', P).addEventListener('click', () => $('.flagmenu', P).classList.add('hidden'));
    $('.undo', P).addEventListener('click', () => { closeMvPop(); undo(); });
    $('.mvbtn', P).addEventListener('click', () => openMvPop(c));
    $('.nowbtn', P).addEventListener('click', () => { closeMvPop(); goLive(); });
    $('.flagmenu .resign', P).addEventListener('click', () => { if (busy) return; goLive(true); pushHist(S); S = C.resign(S, c); $('.flagmenu', P).classList.add('hidden'); sfx('fanfare', 0.8); refresh(); talkEnd(); });
    $('.flagmenu .offer', P).addEventListener('click', () => { $('.flagmenu', P).classList.add('hidden'); $('.drawask', other).classList.remove('hidden'); });
    $('.drawask .yes', P).addEventListener('click', () => { pushHist(S); S = C.agreeDraw(S); $('.drawask', P).classList.add('hidden'); refresh(); });
    $('.drawask .no', P).addEventListener('click', () => $('.drawask', P).classList.add('hidden'));
    for (const b of $$('.promo .btn', P)) b.addEventListener('click', () => { if (!pendingPromo) return; const m = pendingPromo.find(x => x.promo === b.dataset.p); if (m) doMove(m); });
  }

  /* ---------- 13k NÚT TRƯỢT (Nam 12-05 chọn «kiểu 2»): mỗi hàng .seg có 1 núm vàng chạy tới nút .on.
     Chạm chữ = click như cũ. Kéo núm rồi thả = bấm hộ nút gần nhất (.click()) → mọi việc của nút giữ nguyên chỗ cũ.
     Sau khi kéo, cú click tự nhiên đi kèm lúc nhấc tay bị chặn (không bấm 2 lần). ---------- */
  const segOpts = g => $$('.opt', g).filter(o => !o.classList.contains('hidden'));   // bản 17: ô ẩn (vd Abilities lúc ở Coach) không tính chỗ
  function segPaint(g) {
    const os = segOpts(g), i = os.findIndex(o => o.classList.contains('on'));
    g.style.setProperty('--n', os.length); g.style.setProperty('--i', Math.max(0, i)); g.classList.toggle('nosel', i < 0);
  }
  function segify(g) {
    if ($('.thumb', g)) return;
    const th = document.createElement('div'); th.className = 'thumb'; g.insertBefore(th, g.firstChild);
    let d = null;
    g.addEventListener('pointerdown', e => {
      if (getComputedStyle(g).flexDirection === 'column') return;   // 13r list dọc: chỉ CHẠM, không kéo núm (vuốt cuộn ⚙ mà cho kéo là đổi nhầm em)
      const os = segOpts(g);
      d = { x: e.clientX, id: e.pointerId, w: th.getBoundingClientRect().width, i: Math.max(0, os.findIndex(o => o.classList.contains('on'))), n: os.length, moved: false, pos: 0 };
    });
    g.addEventListener('pointermove', e => {
      if (!d || e.pointerId !== d.id || !d.w) return;
      const dx = e.clientX - d.x;
      if (!d.moved && Math.abs(dx) < 8) return;
      if (!d.moved) { d.moved = true; g.classList.add('drag'); try { g.setPointerCapture(e.pointerId); } catch (_) { /* bỏ qua */ } }
      d.pos = Math.max(0, Math.min((d.n - 1) * d.w, d.i * d.w + dx));
      th.style.transform = 'translateX(' + d.pos + 'px)';
    });
    const end = e => {
      if (!d || e.pointerId !== d.id) return;
      const k = d; d = null;
      if (!k.moved) return;
      g.classList.remove('drag'); th.style.transform = '';
      const b = segOpts(g)[Math.round(k.pos / k.w)];
      g._noClick = false;
      if (b && !b.classList.contains('on')) b.click(); else segPaint(g);
      g._noClick = true; setTimeout(() => { g._noClick = false; }, 80);
    };
    g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
    g.addEventListener('click', e => { if (g._noClick) { e.stopPropagation(); e.preventDefault(); g._noClick = false; } }, true);
    segPaint(g);
  }

  /* ---------- ⚙ chỉnh mẫu ---------- */
  const sheet = $('#sheet');
  // bản 16 (Nam 12-23): Close-up chỉ dùng trong cảnh 2 quân đánh nhau → Battle length = Off (hoặc đang Watch) thì ẩn cả hàng
  const paintCloseUp = () => { for (const e of $$('.onlyBattle', sheet)) e.classList.toggle('hidden', set.battleLen === 'off' || set.npc === 'watch'); };
  function paintSheet() {
    paintCloseUp();
    for (const g of $$('.opts', sheet)) {
      const k = g.dataset.k;
      for (const o of $$('.opt', g)) o.classList.toggle('on', String(set[k]) === o.dataset.v);
      segPaint(g);
    }
  }
  for (const g of $$('.seg')) segify(g);
  $('#gear').addEventListener('click', () => { if (view && view.playing) return; closeMvPop(); if (mate) { openMate(mate.setup); return; } goLive(); paintSheet(); sheet.classList.remove('hidden'); });
  /* 13s (Nam 12-21, phần Watch: «chữ done. Sau khi setup xong đổi thành chữ play»): xem 2 máy → nút cuối của ⚙, của Set up board và của chọn
     quân 🎲 đều là «▶ Play», và bấm là 2 máy phải CHẠY: đang xếp bàn / chọn quân → xong phần đó · đang Pause → chạy tiếp · ván đã hết → ván mới. */
  function watchGo() {
    if (mode === 'setup') { endSetup(); return; }        // bàn chưa hợp lệ → endSetup báo lý do và ở lại; hợp lệ → ván mới (ván mới tự gỡ Pause)
    if (mode === 'select') endSelect();
    paused = false;
    if (S && S.result) newGame(); else refresh();        // refresh tự gọi máy đi
  }
  $('#sClose').addEventListener('click', () => { sheet.classList.add('hidden'); if (set.npc === 'watch') watchGo(); else maybeAI(); });
  sheet.addEventListener('click', e => { if (e.target === sheet) { sheet.classList.add('hidden'); maybeAI(); } });
  // 13q bảng nước đi: chạm 1 nước = xem lại lúc đó · ▶ = về ván đang chơi · ⏸ chỉ lúc xem 2 máy đánh
  $('#mvList').addEventListener('click', e => { const b = e.target.closest('.mv'); if (b) lookAt(+b.dataset.i); });
  $('#mvLive').addEventListener('click', () => goLive());
  $('#mvPop').addEventListener('click', e => { const b = e.target.closest('.mv'); if (b) { closeMvPop(); lookAt(+b.dataset.i); } else if (e.target.id === 'mvPop') closeMvPop(); });
  $('#mvPop').addEventListener('pointerdown', ev => ev.stopPropagation());
  $('#mvPause').addEventListener('click', () => { if (paused) { watchGo(); return; } paused = true; if (aiThinking) { aiThinking = false; aiGen++; } refresh(); });   // 13s: «▶ Play» ở đây cũng qua watchGo (đang chọn quân 🎲 vẫn chạy)
  $('#sNew').addEventListener('click', () => {
    sheet.classList.add('hidden');
    if (mode === 'setup') { endSetup(); return; }        // đang xếp bàn → y như bấm ✓ Done (trước: ván bắt đầu mà dải nút xếp bàn còn nằm đó)
    if (mode === 'select') endSelect();                  // đang chọn quân cho 🎲 → cũng vậy
    newGame();
  });
  for (const g of $$('.opts', sheet)) {
    const k = g.dataset.k;
    for (const o of $$('.opt', g)) o.addEventListener('click', () => {
      const v = o.dataset.v;
      if (k === 'dice' && v === 'select') { sheet.classList.add('hidden'); startSelect(); return; }
      if (k === 'ability' && v === 'mate') { openMate('bon'); return; }   // bản 17: ô Checkmate mở bảng riêng, không phải 1 mức của ability
      set[k] = v; save(); paintSheet();
      if (k === 'style' || k === 'board') applyLook();
      else if (k === 'death' || k === 'battleLen' || k === 'cutscene' || k === 'fight' || k === 'art' || k === 'friendFight') view.setCfg({ [k]: v });
      else if (k === 'dice') applyDiceToCurrent();
      else if (k === 'ability') applyAbility();
      else if (k === 'npc' || k === 'npcColor' || k === 'npcFriend' || k === 'npcFriend2') { applyNpc(); layout(); paintNpcBox(); }
    });
  }
  $('#sSetup').addEventListener('click', () => { sheet.classList.add('hidden'); startSetup(); });
  /* ---------- 13l ⚙ «Play vs computer»: chọn em · màu · bánh xe Elo (cuộn lên xuống, ô giữa = mức đang chọn) ---------- */
  const ELOS = (window.ChessAI && window.ChessAI.ELOS) || [600, 700, 800, 900, 1000, 1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 1900, 2000];
  // 13n: 1 khuôn bánh xe cho cả Elo lẫn Timer (cuộn lên xuống, ô giữa = mức đang chọn; cuộn dừng 140 ms → lưu)
  function makeWheel(el, values, label, getV, setV) {
    const list = $('.ew-list', el);
    for (const v of values) { const b = document.createElement('div'); b.className = 'ew-item'; b.dataset.v = v; b.textContent = label(v); list.appendChild(b); }
    const ih = () => (list.firstElementChild ? list.firstElementChild.offsetHeight : 56) || 56;   // 13q: offsetHeight — số đang chọn phóng to 1,12 lần (transform), đo bằng rect thì từ nấc ĐẦU cuộn lố (1200 hiện 1300)
    const idx = () => Math.max(0, Math.min(values.length - 1, Math.round(list.scrollTop / ih())));
    const paint = i => $$('.ew-item', list).forEach((x, j) => x.classList.toggle('on', j === i));
    /* 12-08 (bộ thử 13n WebKit: mở ⚙ rồi bấm Set up board ngay → Timer tự về «No timer»; đo bằng máy ghi: 5/5 lần, chờ 400 ms thì 0/5):
       trước đây MỌI lần cuộn đều hẹn 140 ms lưu nấc đang đứng — kể cả lần trình duyệt tự hít bánh xe về nấc đầu lúc ⚙ vừa hiện, kể cả lần
       game tự cuộn tới mức đã lưu → ⚙ đóng trước khi game kịp cuộn là lưu nấc ĐẦU (Timer «No timer», Elo 200).
       Giờ: chỉ NGƯỜI vuốt / lăn mới lưu (cờ user bật khi chạm / lăn trên bánh xe) · chạm 1 số = lưu ngay số đó · game tự cuộn (to) không
       lưu và huỷ hẹn giờ đang chờ · cuộn lúc bánh xe đang ẩn (trình duyệt đưa về 0) bỏ qua · lưu nấc đọc lúc bánh xe còn hiện. */
    let t = 0, lastI = -1, user = false;
    function to(v, smooth) { clearTimeout(t); user = false; const i = Math.max(0, values.indexOf(+v)); list.scrollTo({ top: i * ih(), behavior: smooth ? 'smooth' : 'auto' }); paint(i); }
    for (const type of ['pointerdown', 'touchstart', 'wheel']) list.addEventListener(type, () => { user = true; }, { passive: true });
    list.addEventListener('scroll', () => {
      if (!list.getClientRects().length) return;
      lastI = idx(); paint(lastI); clearTimeout(t);
      if (user) t = setTimeout(() => { const v = values[lastI]; if (v !== getV()) setV(v); }, 140);
    });
    list.addEventListener('click', e => { const it = e.target.closest('.ew-item'); if (!it) return; const v = +it.dataset.v; to(v, true); if (v !== getV()) setV(v); });
    const flush = () => { if (!user || !list.getClientRects().length) return; clearTimeout(t); const v = values[idx()]; if (v !== getV()) setV(v); };   // bản 19: bấm Save / Play lúc bánh xe chưa dừng → chốt số đang thấy
    return { to, flush };
  }
  const wheel = $('#eloWheel');
  const eloW = makeWheel(wheel, ELOS, v => v, () => set.npcElo, v => { set.npcElo = v; save(); sfx('select', 0.35); warmSF(); refresh(); });
  const wheelTo = (v, smooth) => eloW.to(v, smooth);
  const eloW2 = makeWheel($('#eloWheel2'), ELOS, v => v, () => set.npcElo2, v => { set.npcElo2 = v; save(); sfx('select', 0.35); warmSF(); refresh(); });
  const coachW = makeWheel($('#coachWheel'), ELOS.filter(e => e <= 2000), v => v, () => set.coachElo, v => { set.coachElo = v; save(); sfx('select', 0.35); refresh(); });
  const stepW = makeWheel($('#stepWheel'), Array.from({ length: MT.MAX }, (_, i) => i + 1), v => v, () => set.mate[stepKey()], v => { set.mate[stepKey()] = v; save(); sfx('select', 0.35); if (!isBon()) mateNew(); mateMsg(''); paintMateSheet(); });   // Bon setup: nấc 4–10 ẩn bằng CSS (Nam: «step giảm xuống còn 3 thôi»)
  const mateElo = () => (isBon() ? set.npcElo : set.mate.elo);
  const mateEloW = makeWheel($('#mateElo'), ELOS, v => v, mateElo, v => { if (isBon()) set.npcElo = v; else { set.mate.elo = v; mateNew(); } save(); sfx('select', 0.35); paintMateSheet(); if (mate) { warmSF(); refresh(); } });
  // 13n (Nam 12-07: «add timer, roll như là elo: no timer, 1 mins, 5 min, 15 min, 20 min, 30 min, 1 hr, 2 hr, 5 hr, 10 hr, 1 day … 5 day»)
  const TIMES = [0, 60, 300, 900, 1200, 1800, 3600, 7200, 18000, 36000, 86400, 172800, 259200, 345600, 432000];   // giây; 0 = không giờ
  const timeLabel = v => !v ? 'No timer' : v < 3600 ? (v / 60) + ' min' : v < 86400 ? (v / 3600) + ' hr' : (v / 86400) + (v === 86400 ? ' day' : ' days');
  const timeW = makeWheel($('#timeWheel'), TIMES, timeLabel, () => set.timer, v => { set.timer = v; save(); sfx('select', 0.35); applyTimer(); });

  /* ---------- 13n ĐỒNG HỒ + LƯU VÁN (popup Nam 12-07: «Lưu ván, giờ chỉ chạy khi mở app») ----------
     Mình tự đặt (đã ghi trong plan): mỗi bên 1 đồng hồ, chỉ trừ giờ bên TỚI LƯỢT; dừng lúc đang đánh nhau / chọn thẻ / xếp bàn / app ẩn;
     hết giờ = thua. Ván đang chơi lưu ở khoá riêng (kể cả không bật giờ): mở lại app → chơi tiếp. New game / Set up / đổi bàn → ván mới. */
  const GKEY = 'bon_chess_game_v1';
  let clock = null, clkLast = performance.now(), lastSaveT = 0;   // clock = { w, b } mili-giây còn lại · null = không giờ
  const fullClock = () => (set.timer ? { w: set.timer * 1000, b: set.timer * 1000 } : null);
  function applyTimer() { clock = fullClock(); clkLast = performance.now(); paintClocks(); saveGame(); }   // đổi mức giờ → cả 2 bên về đủ giờ mới
  function fmtClock(ms) {
    const s = Math.ceil(Math.max(0, ms) / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
    const p = n => String(n).padStart(2, '0');
    return d ? d + 'd ' + h + 'h ' + p(m) + 'm' : h ? h + ':' + p(m) + ':' + p(x) : m + ':' + p(x);
  }
  function paintClocks() {
    for (const c of ['w', 'b']) {
      const el = $('.clk', panelOf(c));
      el.classList.toggle('hidden', !clock || mode === 'setup');
      if (!clock) continue;
      el.textContent = '⏱ ' + fmtClock(clock[c]);
      el.classList.toggle('low', clock[c] < Math.min(10000, set.timer * 100));
    }
  }
  const clockRuns = () => !!clock && !!S && !S.result && mode === 'play' && viewIdx < 0 && !paused && !coachHold && !busy && !(view && view.playing) && document.visibilityState === 'visible';
  setInterval(() => {
    const now = performance.now(), dt = Math.min(1000, now - clkLast);   // app ngủ / tab ẩn: không trừ phần giờ đó (giờ chỉ chạy khi mở app)
    clkLast = now;
    if (!clockRuns()) return;
    const c = S.turn;
    clock[c] -= dt;
    if (clock[c] <= 0) {                               // hết giờ → bên đó thua
      clock[c] = 0;
      if (aiThinking) { aiThinking = false; aiGen++; }
      S = Object.assign({}, S, { result: { winner: c === 'w' ? 'b' : 'w', reason: 'time' } });
      sel = -1; pendingPromo = null; hidePromo(); view.setMarks({ sel: -1, moves: [] });
      sfx('fanfare', 0.8); refresh(); talkEnd(); return;
    }
    paintClocks();
    if (now - lastSaveT > 5000) saveGame();
  }, 200);
  function saveGame() {
    lastSaveT = performance.now();
    if (!S || mode === 'setup' || lesson || mate) return;   // ván Checkmate không ghi vào chỗ lưu → tắt app vẫn còn ván cũ
    // Coach đang chấm / đang hỏi «Try again» mà app bị tắt → lưu thế TRƯỚC nước đó: mở lại là được đi lại, không bị Coach ăn mất quân ngay
    const back = coachOn() && coachHold && !S.result && hist.length > 0;
    try { localStorage.setItem(GKEY, JSON.stringify({ v: 1, S: back ? hist[hist.length - 1] : S, clock, timer: set.timer, aiSide, board: set.cur, at: Date.now(), mlog: back ? mlog.slice(0, -1) : mlog })); } catch (e) { /* đầy / bị chặn → bỏ qua */ }
  }
  function restoreGame() {
    let g = null;
    try { g = JSON.parse(localStorage.getItem(GKEY) || 'null'); } catch (e) { g = null; }
    if (!g || g.v !== 1 || !g.S || !Array.isArray(g.S.board) || g.S.board.length !== 64 || g.board !== set.cur) return false;
    S = g.S; hist = []; clearLog();
    if (Array.isArray(g.mlog)) mlog = g.mlog;
    clock = set.timer ? (g.clock && g.timer === set.timer ? g.clock : fullClock()) : null;
    aiSide = set.npc === 'watch' ? 'both' : vsAi() && g.aiSide !== 'both' ? (g.aiSide || null) : null;
    if (vsAi() && !aiSide) pickAiSide(true);
    coachReset(); coachPhase = C.newGame && window.ChessCoach ? window.ChessCoach.phase(S) : '';
    sel = -1; pendingPromo = null; hidePromo(); mode = 'play'; selCard = null; reviveId = null;
    view.sync(S);
    view.setMarks({ sel: -1, moves: [], last: lastOf(), check: -1, chosen: [] });
    if (coachOn() && S.result) coachOver();
    hideDice(); clkLast = performance.now(); refresh();
    return true;
  }
  document.addEventListener('visibilitychange', () => { clkLast = performance.now(); saveGame(); });
  window.addEventListener('pagehide', saveGame);
  function paintNpcBox() {
    const box = $('#npcBox'), box2 = $('#npcBox2'), wasOff = box.classList.contains('off'), was2 = box2.classList.contains('hidden'), two = set.npc === 'watch';
    box.classList.toggle('off', set.npc === 'off');
    box2.classList.toggle('hidden', !two); box.classList.toggle('two', two);
    for (const e of $$('.noWatch', sheet)) e.classList.toggle('hidden', two);
    paintCloseUp();
    $('#sClose').classList.toggle('gold', two);
    for (const [q, chu] of [['#sClose', 'Close'], ['.setuprow .done', '✓ Done'], ['.seldone', 'Done']]) for (const e of $$(q)) e.textContent = two ? '▶ Play' : chu;
    $('#npcT1').textContent = two ? '♔ White player' : 'Computer player';
    for (const e of $$('.npcYou', box)) e.classList.toggle('hidden', two);
    for (const e of $$('.noCoach', sheet)) e.classList.toggle('hidden', coachOn() || (two && (e.classList.contains('noWatch') || e.classList.contains('npcYou'))));
    for (const e of $$('.onlyCoach', sheet)) e.classList.toggle('hidden', !coachOn());
    const gm = $('.opts[data-k=ability]', sheet); $('.opt[data-v=on]', gm).classList.toggle('hidden', coachOn()); segPaint(gm);   // Coach không dùng thẻ luật, nhưng vẫn vào được Checkmate
    if (coachOn()) requestAnimationFrame(() => coachW.to(set.coachElo, false));
    if (was2 && two) requestAnimationFrame(() => eloW2.to(set.npcElo2, false));
    if (wasOff && set.npc !== 'off') requestAnimationFrame(() => wheelTo(set.npcElo, false));   // bánh xe vừa hiện → về đúng mức đã lưu
    const F = window.ChessFriends;
    for (const o of $$('.npcf .opt')) {                  // cả hàng bạn trong bảng Checkmate (bản 17)
      const img = $('img', o), src = F && F.isReady ? F.url(o.dataset.v, 72) : '';
      if (img && src && img.getAttribute('src') !== src) img.src = src;
    }
  }
  $('#gear').addEventListener('click', () => { paintNpcBox(); requestAnimationFrame(() => { wheelTo(set.npcElo, false); coachW.to(set.coachElo, false); eloW2.to(set.npcElo2, false); timeW.to(set.timer, false); }); });
  if (window.ChessFriends && window.ChessFriends.ready) window.ChessFriends.ready.then(() => { paintNpcBox(); if (S) refresh(); });
  /* ---------- trận thử mấy em — CHỈ cho bộ thử (tools/test_friends.py): __chess.setDemoFriend(id) rồi __chess.friendDemo(true|false).
     Bản 13h (12-04): Nam chọn kiểu «Themselves» (chính em ra đánh) → bỏ phần «🐸 SAMPLE» khỏi ⚙ (nút xem thử + kiểu «chiến binh đỏ»),
     như lần bỏ battle sample ở 13d. Thắng = em tấn công chiến binh và thắng · Thua = chiến binh tấn công em và thắng. ---------- */
  let demoFr = 'froggy';
  function friendDemo(win) {
    if (!view || view.playing) return;
    const F = window.ChessFriends, fr = F.LIST.find(x => x.id === demoFr);
    const def = C.normDef({ id: 'demo_' + fr.id, name: fr.name, emoji: '⭐', friend: fr.id, move: [[0, 1, false]], attack: [[1, 1, false], [-1, 1, false]] });
    const foe = ['p', 'n', 'b', 'r', 'q', 'k'][(rand() * 6) | 0];
    sheet.classList.add('hidden');
    return win ? view.demo('x', foe, 'show', { defA: def, win: 'a', dice: showDice }) : view.demo(foe, 'x', 'show', { defD: def, win: 'a', dice: showDice });
  }
  $('#sMake').addEventListener('click', () => { sheet.classList.add('hidden'); openMaker(); });

  /* ---------- 🏠 về trang chủ Bon game (bản 13f, 12-04: cờ thành bản chính thức) ----------
     Giống các game Bon khác: mở file trên máy (file://) thì không có trang chủ → giấu nút; window.__g.homeBtnRect cho home/check_site.py.
     Ván cờ KHÔNG được lưu → đang giữa ván (đã đi ≥ 1 nước, chưa hết ván) thì hỏi lại «Leave this game?», 2 bản quay về 2 người như thẻ
     bật giữa bàn (dọc: trên 180° / dưới 0° · ngang: trái 90° / phải −90°). Đầu ván / hết ván → về thẳng. */
  const HOME_OK = location.protocol !== 'file:';
  homeBtn.classList.toggle('hidden', !HOME_OK);
  const goHome = () => { location.href = '../'; };
  function showLeave() {
    const land = orient === 'landscape';
    const copy = (rot, at) => '<div class="lcopy" style="' + at + ';transform:translate(-50%,-50%) rotate(' + rot + 'deg)"><div class="q">🏠 Leave this game?</div>' +
      '<div class="acts"><button class="btn gold yes">✓ Yes</button><button class="btn no">✗ No</button></div></div>';
    leaveEl.innerHTML = solo() ? copy(0, 'left:50%;top:50%') : land ? copy(90, 'left:25%;top:50%') + copy(-90, 'left:75%;top:50%') : copy(180, 'left:50%;top:25%') + copy(0, 'left:50%;top:75%');
    Object.assign(leaveEl.style, { left: wrap.style.left, top: wrap.style.top, width: wrap.style.width, height: wrap.style.height });
    leaveEl.classList.remove('hidden');
  }
  const hideLeave = () => { leaveEl.classList.add('hidden'); leaveEl.innerHTML = ''; };
  homeBtn.addEventListener('click', () => {
    if (view && view.playing) return;                        // giống ⚙: đang đánh thì bỏ qua (chạm ngoài bàn đã tua nhanh trận)
    if (S && S.ply > 0 && !S.result) showLeave(); else goHome();
  });
  leaveEl.addEventListener('pointerdown', ev => ev.stopPropagation());
  leaveEl.addEventListener('click', ev => {
    if (ev.target.closest('.yes')) goHome();
    else if (ev.target === leaveEl || ev.target.closest('.no')) hideLeave();   // chạm nền tối ngoài 2 bản = No
  });
  // hàm chung các game Bon — home/check_site.py lấy toạ độ 🏠 để bấm bằng chuột thật
  window.__g = { homeBtnRect: () => { if (homeBtn.classList.contains('hidden')) return null; const r = homeBtn.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; } };

  /* ---------- XẾP BÀN: ô tường + quân Bon tự chế (Nam 11-21, trang Notion "chest bon") ---------- */
  let tool = 'wall', team = 'w', curDef = 0;
  const START = C.newGame();          // biết ô nào lúc đầu ván có quân
  function rebuildSetup() {
    S = applyLayout(C.newGame()); hist = []; clearLog(); C.setupCards(S, diceBadges(), {}, diceGameCards());
    view.sync(S); view.setMarks({ sel: -1, moves: [], last: null, check: -1, chosen: [] }); save();
  }
  function useBoard(i) {                // i = boards.length → bàn mới, bắt đầu như cờ thường
    if (i === set.boards.length) set.boards.push(startLayout());
    set.cur = i; set.layout = set.boards[i];
    sfx('select', 0.5); rebuildSetup(); paintSetup();
  }
  /* Xoá bàn (Nam 12-04 tối: «nhớ có nút để delete board nha, và board 2 sẽ thành board 1 sau khi xóa board 1»). Tên «Board N» = thứ tự
     trong danh sách → các bàn sau tự lùi số. Xoá bàn ĐANG MỞ; hỏi lại ngay trong bảng vừa bấm (lỡ tay là mất bàn đã xếp).
     Xoá nốt bàn cuối cùng → còn Board 1 cờ thường. Quân tự chế vẫn ở trong kho (dùng chung mọi bàn). */
  function delBoard() {
    set.boards.splice(set.cur, 1);
    if (!set.boards.length) set.boards.push(startLayout());
    set.cur = Math.min(set.cur, set.boards.length - 1); set.layout = set.boards[set.cur];
    sfx('select', 0.5); rebuildSetup(); paintSetup();
  }
  /* Tên bàn (Nam 12-04 khuya: «add able to name the board»): bàn đã đặt tên giữ tên đó; bàn chưa đặt tên vẫn tự đánh số «Board N» theo
     thứ tự (xoá bàn trước thì lùi số như cũ). Tên lưu trong chính bàn (layout.name) → đi theo bàn khi xoá / đổi thứ tự. */
  const bname = (B, i) => (B && B.name) || ('Board ' + (i + 1));
  function paintBoards(P) {
    $('.boards', P).classList.remove('asking');      // vẽ lại (bấm nút khác, chạm bàn…) = tắt câu hỏi xoá
    const list = $('.blist', P); list.innerHTML = '';
    set.boards.forEach((B, i) => {
      const b = document.createElement('button'); b.className = 'btn' + (i === set.cur ? ' on' : ''); b.textContent = bname(B, i);
      b.addEventListener('click', () => useBoard(i)); list.appendChild(b);
    });
    const on = $('.on', list); list.scrollLeft = on.offsetLeft - (list.clientWidth - on.offsetWidth) / 2;
  }
  /* 13j (Nam 12-05: «the setup should be the view of 1 side, because only 1 person setup, not 2 people setup at once»): nút xếp bàn
     chỉ nằm ở bảng phía Trắng (iPad dọc: dưới · ngang: đầu trái) — cùng phía với ⚙ và bảng chọn quân. Bảng đầu kia chỉ còn 1 dòng báo. */
  function paintSetup() {
    for (const P of [pW, pB]) {
      $('.status', P).textContent = P === pW ? '✏️ Set up' : '✏️ Setting up the board…';
      P.classList.remove('turn', 'check');
      paintBoards(P);
      $('.setuprow .erase', P).classList.toggle('on', erasing);
      $('.setuprow .sethint', P).textContent = erasing ? 'Erasing — tap or swipe squares' : 'Tap a square to add · drag to move';
    }
  }
  function startSetup() {
    mode = 'setup'; sel = -1; erasing = false;
    if (TK) TK.stop();                                  // 13o: xếp bàn → em thôi nói
    pW.classList.add('setup'); $('.setuprow', pW).classList.remove('hidden');
    pB.classList.add('setup', 'far');
    try { localStorage.removeItem(GKEY); } catch (e) { /* bỏ qua */ }   // 13n: vào xếp bàn = bỏ ván dở (✓ Done → ván mới)
    syncFlip();
    rebuildSetup(); paintSetup(); layout();
  }
  function endSetup() {
    if (C.inCheck(applyLayout(C.newGame()), 'b')) { toastSetup('Black’s king is in check — move a piece first'); return; }
    if (!C.legalMoves(S).length) { toastSetup('White can’t move — change the board first'); return; }   // Trắng đi trước mà 0 nước = ván kẹt (lõi chỉ xét hết ván SAU một nước đi)
    leaveSetup();
    newGame(); layout();
  }
  function leaveSetup() {
    closePick(); erasing = false;
    mode = 'play';
    for (const P of [pW, pB]) { P.classList.remove('setup', 'far'); $('.setuprow', P).classList.add('hidden'); }
  }
  function setupTap(sq) {
    if (sq < 0) return;
    const L = set.layout, cur = S.board[sq], startP = START.board[sq];
    const wi = L.walls.indexOf(sq), ri = L.removed.indexOf(sq);
    if (tool === 'wall') {
      if (wi >= 0) L.walls.splice(wi, 1);
      else { if (cur) { sfx('select', 0.25); return; } L.walls.push(sq); }   // tường chỉ đặt lên ô trống
    } else if (tool === 'piece') {
      const d = set.customs[curDef];
      if (!d) { openMaker(); return; }
      if (cur && cur.t === 'k') return;                                    // vua không thay được
      if (wi >= 0) L.walls.splice(wi, 1);
      L.pieces = L.pieces.filter(p => p.sq !== sq);
      L.pieces.push({ sq, c: team, id: d.id });
      if (startP && ri < 0) L.removed.push(sq);
    } else {                                                                // xoá: tường → quân tự chế → quân thường (trừ vua) → chạm lại ô trống = trả quân
      if (wi >= 0) L.walls.splice(wi, 1);
      else if (L.pieces.some(p => p.sq === sq)) L.pieces = L.pieces.filter(p => p.sq !== sq);
      else if (cur && cur.t !== 'k' && startP && ri < 0) L.removed.push(sq);
      else if (!cur && startP && ri >= 0) L.removed.splice(ri, 1);
      else return;
    }
    sfx('select', 0.5);
    rebuildSetup(); paintSetup();
  }
  for (const P of [pW, pB]) {
    $('.setuprow .make', P).addEventListener('click', () => openMaker());
    $('.setuprow .done', P).addEventListener('click', endSetup);
    $('.newb', P).addEventListener('click', () => useBoard(set.boards.length));
    $('.delb', P).addEventListener('click', () => { $('.delq', P).textContent = 'Delete ' + bname(set.layout, set.cur) + '?'; $('.boards', P).classList.add('asking'); });
    $('.nameb', P).addEventListener('click', () => openName('Name this board', bname(set.layout, set.cur), v => { set.layout.name = v; save(); paintSetup(); }));
    $('.setuprow .erase', P).addEventListener('click', () => { erasing = !erasing; closePick(); sfx('select', 0.4); paintSetup(); });
    $('.dyes', P).addEventListener('click', delBoard);
    $('.dno', P).addEventListener('click', () => $('.boards', P).classList.remove('asking'));
  }

  /* ---------- XẾP BÀN KIỂU MỚI (mẫu 12-04 tối — Nam: «drag pieces around included the king» · «bấm vô cái ô trên board thì hiện ra 1 list
     quân để mình chọn, đã place đủ thì trong list mất đi» · «special warriors không có limit» · «thêm nút xoá quân để Bon tự chọn bỏ con nào»)
     Bàn = danh sách ĐẦY ĐỦ quân + tường (bản 2). Chạm ô → bảng chọn quân. Kéo quân / tường → dời: thả lên thứ khác = đổi chỗ, thả ra ngoài bàn
     = bỏ. Mình tự đặt (Nam đổi được): Tốt không đứng hàng đầu / hàng cuối · Đen đang bị chiếu thì chưa cho bắt đầu.
     13j (Nam 12-05: «đừng limit số lượng lính thường, so it could be more than 1 king, queen, more than 2 rooks»): bỏ giới hạn số quân,
     danh sách có cả Vua. Mỗi bên phải còn ít nhất 1 Vua (mình tự đặt): Vua CUỐI của một bên không xoá / thay / kéo ra ngoài được. ---------- */
  const NORMAL = ['k', 'q', 'r', 'b', 'n', 'p'];
  const PNAMES = { p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King' };
  const pieceAt = sq => set.layout.pieces.find(p => p.sq === sq) || null;
  const isWall = sq => set.layout.walls.indexOf(sq) >= 0;
  const countOf = (c, t, skip) => set.layout.pieces.filter(p => p.c === c && p.t === t && p.sq !== skip).length;
  // 13n (Nam 12-07: «khi xếp, thì có thể xếp lính ở đâu cũng được, và số lượng bao nhiêu cũng được»): bỏ luật cấm Tốt ở hàng đầu/cuối.
  // Lõi: Tốt ở hàng đầu của mình đi 1 ô (không bước đôi); Tốt ở hàng cuối phía địch đứng im (không đi, không phong cấp).
  const backRank = () => false;
  const lastKing = sq => { const p = pieceAt(sq); return !!p && p.t === 'k' && countOf(p.c, 'k', sq) === 0; };   // ô sq là Vua cuối của bên nó
  const NEED_KING = 'Each side needs a king';
  const toastSetup = m => ctoast('w', m);      // 13j: lúc xếp bàn chỉ báo ở bảng phía Trắng (bảng có nút xếp bàn)
  const pickColor = () => (set.setupColor === 'b' ? 'b' : 'w');
  function putAt(sq, pc) {                       // đặt quân / tường vào ô sq (bỏ thứ đang ở đó); pc = null → để trống
    const L = set.layout;
    L.pieces = L.pieces.filter(p => p.sq !== sq); L.walls = L.walls.filter(q => q !== sq);
    if (pc === 'wall') L.walls.push(sq); else if (pc) L.pieces.push(Object.assign({}, pc, { sq }));
  }
  /* ----- Erase (Nam 12-04 khuya: «thêm nút "erase", khi bấm vô nút này (chọn mode này), thì bấm vô đâu là xóa đó») -----
     Bật Erase: chạm ô nào là xoá thứ ở ô đó (quân thường, quân tự chế, tường) — vuốt qua nhiều ô thì xoá cả đường như cục tẩy. Vua CUỐI của
     một bên không xoá (13j: bên có từ 2 Vua thì xoá được Vua dư; trước 13j: Vua không xoá). Lúc bật: chạm không mở bảng chọn quân, kéo không
     dời quân. Bấm Erase lần nữa / ✓ Done / vào lại = tắt. */
  let erasing = false;
  function eraseAt(sq, d) {
    if (sq < 0) return;
    const p = pieceAt(sq);
    if (lastKing(sq)) { if (!d.kingSaid) { d.kingSaid = true; toastSetup(NEED_KING); } return; }
    if (!p && !isWall(sq)) return;
    putAt(sq, null); sfx('select', 0.4); rebuildSetup(); paintSetup();
  }
  // ----- kéo -----
  let drag = null;
  const ghost = $('#dragGhost');
  function ghostHTML(sq) {
    const p = pieceAt(sq);
    if (!p) return '<span class="em">🧱</span>';
    if (p.t === 'x') { const d = set.customs.find(x => x.id === p.id); return '<span class="tok tok-' + p.c + '">' + iconHTML(d, 64) + '</span>'; }
    const src = (window.CHESS_ICONS || {})[p.c + p.t];
    return src ? '<img alt="" src="' + src + '">' : '<span class="em">' + SYM[p.c][p.t] + '</span>';
  }
  function setupDown(e, sq) {
    if (sq < 0 || (drag && !e.isPrimary)) return;      // ngón thứ hai chạm bàn lúc đang kéo (iPad nằm giữa 2 người) → bỏ qua, quân vẫn theo ngón đầu
    if (erasing) { drag = { erase: true, id: e.pointerId, last: sq }; eraseAt(sq, drag); return; }
    drag = { sq, x: e.clientX, y: e.clientY, moved: false, id: e.pointerId, has: !!pieceAt(sq) || isWall(sq), mesh: null };
  }
  function endDrag() {
    if (!drag) return;
    if (drag.mesh) drag.mesh.root.visible = true;
    ghost.classList.add('hidden'); view.setMarks({ sel: -1, moves: [] });
  }
  window.addEventListener('pointermove', e => {
    if (drag && drag.erase) {                      // Erase: vuốt tới ô mới nào là xoá ô đó
      if (e.pointerId !== drag.id || mode !== 'setup') return;
      const t = view.pick(e.clientX, e.clientY);
      if (t !== drag.last) { drag.last = t; eraseAt(t, drag); }
      return;
    }
    if (!drag || e.pointerId !== drag.id || !drag.has || mode !== 'setup') return;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 10) return;
    if (!drag.moved) {
      drag.moved = true;
      ghost.innerHTML = ghostHTML(drag.sq);
      const w = Math.round(parseFloat(wrap.style.width) / 8 * 1.15); ghost.style.width = ghost.style.height = w + 'px';
      ghost.classList.remove('hidden');
      const pc = S.board[drag.sq], m = pc && view.debug.meshes.get(pc.id);      // quân đang kéo: ẩn ở ô cũ, chỉ còn hình bay theo ngón
      if (m) { m.root.visible = false; drag.mesh = m; }
    }
    ghost.style.left = e.clientX + 'px'; ghost.style.top = e.clientY + 'px';
    const t = view.pick(e.clientX, e.clientY);
    view.setMarks({ sel: t, moves: [] });
  });
  window.addEventListener('pointerup', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    endDrag(); drag = null;
    if (mode !== 'setup' || d.erase) return;
    if (!d.moved) { openPick(d.sq); return; }
    dropAt(d.sq, view.pick(e.clientX, e.clientY));
  });
  window.addEventListener('pointercancel', () => { endDrag(); drag = null; });
  function dropAt(from, to) {
    const a = pieceAt(from), aw = isWall(from);
    if (to === from) { rebuildSetup(); return; }
    if (to < 0) {                                  // thả ra ngoài bàn = bỏ (13j: Vua cũng bỏ được, trừ Vua cuối của một bên)
      if (lastKing(from)) { toastSetup(NEED_KING); rebuildSetup(); return; }
      putAt(from, null);
    } else {
      const b = pieceAt(to), bw = isWall(to);
      if ((a && a.t === 'p' && backRank(to)) || (b && b.t === 'p' && backRank(from))) { toastSetup('Pawns can’t stand on the first or last row'); rebuildSetup(); return; }
      putAt(from, null); putAt(to, null);
      putAt(to, aw ? 'wall' : a);
      if (b || bw) putAt(from, bw ? 'wall' : b);     // thả lên quân / tường khác = đổi chỗ
    }
    sfx('move', 0.7); rebuildSetup(); paintSetup();
  }
  // ----- bảng chọn quân -----
  const pickEl = $('#pickPop');
  let pick = null, pickBack = null;              // pickBack: ô đang chọn lúc bấm «+ Make a new one» → làm xong quay lại bảng
  function openPick(sq, tab) {
    if (sq < 0) return;
    const p = pieceAt(sq);
    pick = { sq, tab: tab || (p && p.t === 'x' ? 'special' : 'normal'), del: false, ren: false, mv: false, store: false, ask: null, msg: '' };   // 13j: chạm Vua cũng mở bảng · 13k: mv / store
    paintPick(); pickEl.classList.remove('hidden');
    view.setMarks({ sel: sq, moves: [] });
  }
  function closePick() { flushTap(); pick = null; pickEl.classList.add('hidden'); view.setMarks({ sel: -1, moves: [] }); }   // 12-07: việc đang chờ nhấn đúp làm trước khi đóng
  /* 13n (Nam 12-07: «đôi khi có 2 con cùng icon, nhưng kiểu đi và đánh khác nhau, ko phân biệt được… bấm vô sẽ hiện 2 ô moving and
     attack nhỏ thôi… double tap thì sẽ hiện cái bảng này»; popup: cả trên bàn lúc chơi). Nhấn đúp CHỈ để xem: cú chạm đầu không được
     làm quân đi / ăn / đặt / đóng bảng (góp ý ChatGPT) → chỗ nào cú chạm đầu đổi thế cờ thì hoãn DBL_MS chờ cú thứ hai. */
  const DBL_MS = 320;                              // mốc thử: khoảng cách 2 cú chạm của nhấn đúp
  const xinfo = $('#xinfo'), xiLog = [];           // xiLog: bộ thử đọc { name, move, attack } mỗi lần mở
  function showXInfo(def, side) {
    const d = C.normDef(def), cell = {};
    for (const kind of ['move', 'attack']) {
      const on = {};
      for (const [df, dr, slide] of d[kind]) on[df + ',' + dr] = slide ? 2 : 1;
      cell[kind] = on;
      const g = $('.xg[data-g=' + kind + ']', xinfo); let h = '';
      for (let dr = 2; dr >= -2; dr--) for (let df = -2; df <= 2; df++) {
        const k = df + ',' + dr, st = on[k] || 0;
        if (!df && !dr) h += '<span class="ctr">' + iconHTML(d, 24) + '</span>';
        else h += '<span class="' + (st ? 'on' : '') + '" data-d="' + k + '">' + (st === 2 ? (ARW[k] || '') + '∞' : st ? (kind === 'move' ? '●' : '✕') : '') + '</span>';
      }
      g.innerHTML = h;
    }
    $('.xi-ic', xinfo).innerHTML = iconHTML(d, 34); $('.xi-nm', xinfo).textContent = d.name;
    const c = side || 'w', rot = (orient === 'portrait' ? (c === 'w' ? 0 : 180) : (c === 'w' ? 90 : -90)) + (flipped ? 180 : 0);
    $('.xi-card', xinfo).style.transform = 'rotate(' + rot + 'deg)';
    xinfo.classList.remove('hidden');
    xiLog.push({ name: d.name, move: Object.keys(cell.move).sort().join(' '), attack: Object.keys(cell.attack).sort().join(' '), rot });
    sfx('select', 0.4);
  }
  const hideXInfo = () => xinfo.classList.add('hidden');
  xinfo.addEventListener('click', hideXInfo);
  // bảng chọn quân: chạm 1 lần = việc cũ (chạy sau DBL_MS), chạm 2 lần nhanh = chỉ xem
  let pkTap = null;
  // cú chạm đang chờ → làm NGAY (giống bàn cờ lúc chơi: chạm chỗ khác thì nước đang chờ đi trước). 12-07 (đo probe_fasttap): chọn con
  // đặc biệt rồi bấm ✕ / chạm nền tối trong 0,32 s → bảng đóng trước, việc đang chờ thấy «bảng đã đóng» nên bỏ → quân KHÔNG được đặt.
  function flushTap() { if (!pkTap) return; clearTimeout(pkTap.timer); const f = pkTap.fn; pkTap = null; f(); }
  function dblOr(def, side, fn, instant) {         // instant(): đang ở chế độ lệnh (Move / Rename / Delete) → chạm = làm ngay, không chờ
    return ev => {
      ev && ev.stopPropagation && ev.stopPropagation();
      if (instant && instant()) { if (pkTap) { clearTimeout(pkTap.timer); pkTap = null; } fn(); return; }
      if (pkTap && pkTap.def === def) { clearTimeout(pkTap.timer); pkTap = null; showXInfo(def, side); return; }
      flushTap();
      pkTap = { def, fn, timer: setTimeout(() => { const f = pkTap && pkTap.fn; pkTap = null; if (f) f(); }, DBL_MS) };
    };
  }
  function pkBtn(icon, name, fn, cls) {
    const b = document.createElement('button'); b.className = 'pk-opt' + (cls ? ' ' + cls : '');
    b.innerHTML = '<span class="ic">' + icon + '</span><span class="nm">' + esc(name) + '</span>';
    b.addEventListener('click', fn); return b;
  }
  function paintPick() {
    const sq = pick.sq, p = pieceAt(sq), ICN = window.CHESS_ICONS || {}, rows = $('.pk-rows', pickEl);
    $('.pk-title', pickEl).textContent = 'Square ' + C.sqName(sq).toUpperCase();
    for (const b of $$('.pk-tabs .opt', pickEl)) b.classList.toggle('on', b.dataset.tab === pick.tab);
    rows.innerHTML = '';
    /* 13k KHO (Nam 12-05: «nút delete đổi tên thành move, rồi trong storage thì có nút delete nữa, mới là completely delete, cả 2 chỗ đều có 2 nút, a and all»):
       con nằm kho = d.stored → biến khỏi danh sách (ô xanh) nhưng VẪN ở set.customs → trên bàn vẫn còn, vẫn đánh. Xoá hẳn chỉ làm trong kho. */
    const live = set.customs.filter(d => !d.stored), box = set.customs.filter(d => d.stored);
    if (pick.ask === 'all') {                     // trong kho: «Delete all warriors» = xoá hẳn mọi con TRONG KHO (con ở danh sách giữ nguyên)
      const n = box.length;
      rows.innerHTML = '<div class="pk-ask"><div class="q">' + (n === 1 ? 'Delete the 1 warrior in storage?' : 'Delete all ' + n + ' warriors in storage?') + '</div>' +
        '<div class="sub">They disappear from every board.</div><div class="acts"><button class="btn gold yes">✓ Yes</button><button class="btn no">✗ No</button></div></div>';
      $('.yes', rows).addEventListener('click', () => { delAllStored(); pick.ask = null; pick.del = false; paintPick(); });
      $('.no', rows).addEventListener('click', () => { pick.ask = null; paintPick(); });
    } else if (pick.ask) {                        // hỏi lại trước khi xoá hẳn 1 quân tự chế
      const d = pick.ask;
      rows.innerHTML = '<div class="pk-ask"><div class="q">Delete ' + iconHTML(d, 40) + ' ' + esc(d.name) + '?</div><div class="sub">It disappears from every board.</div>' +
        '<div class="acts"><button class="btn gold yes">✓ Yes</button><button class="btn no">✗ No</button></div></div>';
      $('.yes', rows).addEventListener('click', () => { delCustom(d.id); pick.ask = null; pick.del = false; paintPick(); });
      $('.no', rows).addEventListener('click', () => { pick.ask = null; pick.del = false; paintPick(); });
    } else {
      // 13j (Nam 12-05): 1 danh sách theo màu đang chọn ở 2 nút White / Black (thay 2 hàng Trắng + Đen), không giới hạn số quân, có cả Vua
      const c = pickColor();
      const row = document.createElement('div'); row.className = 'pk-row';
      if (pick.store) {                           // 13k: trong kho — chạm 1 con = lấy ra lại danh sách; đang bật Delete a = hỏi xoá hẳn
        rows.insertAdjacentHTML('beforeend', '<div class="pk-store-title">📦 Storage warriors (' + box.length + ')</div>');
        row.classList.add('store-row');
        for (const d of box) row.appendChild(pkBtn('<span class="tok tok-' + c + '">' + iconHTML(d, 44) + '</span>', d.name, dblOr(d, 'w', () => {
          if (!pick) return;
          if (pick.del) { pick.ask = d; paintPick(); return; }
          delete d.stored; save(); sfx('select', 0.4); paintPick();
        }, () => pick && pick.del), pick.del ? 'del' : ''));
        if (!box.length) row.insertAdjacentHTML('beforeend', '<span class="pk-none">Storage is empty</span>');
      } else if (pick.tab === 'normal') {
        for (const t of NORMAL) {
          if (t === 'p' && backRank(sq)) continue;
          row.appendChild(pkBtn(ICN[c + t] ? '<img alt="" src="' + ICN[c + t] + '">' : SYM[c][t], PNAMES[t], () => place(sq, { c, t })));
        }
      } else {
        for (const d of live) row.appendChild(pkBtn('<span class="tok tok-' + c + '">' + iconHTML(d, 44) + '</span>', d.name,
          dblOr(d, 'w', () => {
            if (!pick) return;                    // bảng đã đóng trong lúc chờ cú chạm thứ hai
            if (pick.mv) { d.stored = true; save(); sfx('select', 0.4); if (!set.customs.some(x => !x.stored)) pick.mv = false; paintPick(); }   // cất vào kho — bàn không đổi
            else if (pick.ren) openName('Rename', d.name, v => { d.name = v; save(); rebuildSetup(); paintSetup(); }, iconHTML(d, 40),
              () => { if (pick) { pick.ren = false; paintPick(); } });
            else place(sq, { c, t: 'x', id: d.id });
          }, () => pick && (pick.mv || pick.ren)), pick.mv ? 'mv' : (pick.ren ? 'ren' : '')));
        if (!live.length) row.insertAdjacentHTML('beforeend', '<span class="pk-none">' + (box.length ? 'No warriors here — make one, or open 📦 Storage' : 'No special warriors yet — make one') + '</span>');
      }
      rows.appendChild(row);
    }
    for (const b of $$('.pk-color .opt', pickEl)) b.classList.toggle('on', b.dataset.c === pickColor());
    $('.pk-color', pickEl).classList.toggle('hidden', !!pick.ask);
    $('.pk-tabs', pickEl).classList.toggle('hidden', pick.store);
    segPaint($('.pk-color', pickEl)); segPaint($('.pk-tabs', pickEl));
    /* 13k: nút xếp 3 cột — danh sách Special: Make · Rename · Wall / Move a · Move all · 📦 Storage / Remove.
       Hết con trong danh sách → Rename / Move thành ô trống giữ chỗ (.ghost), Wall + Storage khỏi chạy chỗ. Trong kho: ← Back · Delete a · Delete all. */
    const sp = pick.tab === 'special' && !pick.store, st = pick.store, A = n => $('.' + n, pickEl);
    const show = (n, on, ghost) => { A(n).classList.toggle('hidden', !on); A(n).classList.toggle('ghost', !!(on && ghost)); };
    show('pk-make', sp); show('pk-ren', sp, !live.length); show('pk-wall', !st && !isWall(sq));
    show('pk-mv', sp, !live.length); show('pk-mvall', sp, !live.length); show('pk-store', sp);
    show('pk-back', st); show('pk-del', st && box.length > 0); show('pk-delall', st && box.length > 0);
    show('pk-remove', !st && (!!p || isWall(sq)));
    A('pk-ren').classList.toggle('on', !!pick.ren); A('pk-ren').textContent = pick.ren ? '✗ Stop renaming' : '✏️ Rename a warrior';
    A('pk-mv').classList.toggle('on', !!pick.mv); A('pk-mv').textContent = pick.mv ? '✗ Stop moving' : '📤 Move a warrior';
    A('pk-del').classList.toggle('on', !!pick.del); A('pk-del').textContent = pick.del ? '✗ Stop deleting' : '❌ Delete a warrior';
    A('pk-store').textContent = '📦 Storage warriors' + (box.length ? ' (' + box.length + ')' : '');
    if (pick.ask) for (const n of ['pk-make', 'pk-ren', 'pk-wall', 'pk-mv', 'pk-mvall', 'pk-store', 'pk-back', 'pk-del', 'pk-delall', 'pk-remove']) show(n, false);
    const hint = pick.del ? 'Tap a warrior to delete it forever' : pick.ren ? 'Tap a warrior to rename it' : pick.mv ? 'Tap a warrior to move it to storage'
      : (st && box.length && !pick.msg) ? 'Tap a warrior to bring it back' : (pick.msg || '');
    $('.pk-hint', pickEl).textContent = hint;
    $('.pk-hint', pickEl).classList.toggle('ok', !pick.del && !pick.ren && !pick.msg && (pick.mv || st));
  }
  function place(sq, pc) {
    const cur = pieceAt(sq);   // 13j: thay / bỏ Vua CUỐI của một bên → chặn, báo ngay trong bảng (bảng che mất dòng báo ở bảng người chơi)
    if (lastKing(sq) && !(pc && pc !== 'wall' && pc.t === 'k' && pc.c === cur.c)) { pick.msg = NEED_KING; shake($('.card', pickEl)); paintPick(); return; }
    putAt(sq, pc); sfx('select', 0.5); closePick(); rebuildSetup(); paintSetup();
  }
  function delCustom(id) {
    set.customs = set.customs.filter(d => d.id !== id);
    for (const B of set.boards) B.pieces = B.pieces.filter(p => !(p.t === 'x' && p.id === id));
    sfx('select', 0.5); rebuildSetup(); paintSetup();
  }
  function delAllStored() {                      // 13k: xoá hẳn mọi con TRONG KHO: khỏi set.customs + khỏi MỌI bàn (trước 13k: xoá hết mọi con)
    const ids = set.customs.filter(d => d.stored).map(d => d.id);
    set.customs = set.customs.filter(d => !d.stored); curDef = 0;
    for (const B of set.boards) B.pieces = B.pieces.filter(p => !(p.t === 'x' && ids.indexOf(p.id) >= 0));
    sfx('select', 0.5); rebuildSetup(); paintSetup();
  }
  for (const b of $$('.pk-tabs .opt', pickEl)) b.addEventListener('click', () => { pick.tab = b.dataset.tab; pick.del = pick.ren = pick.mv = false; pick.ask = null; paintPick(); });
  // 13j: 2 nút White / Black — đổi màu cả danh sách; màu GIỮ cho mọi lần chạm ô sau, cả khi mở lại game (Nam: «cứ giữ màu đó, cho tới khi đổi màu»)
  for (const b of $$('.pk-color .opt', pickEl)) b.addEventListener('click', () => { set.setupColor = b.dataset.c; save(); sfx('select', 0.4); pick.msg = ''; paintPick(); });
  $('.pk-close', pickEl).addEventListener('click', closePick);
  $('.pk-wall', pickEl).addEventListener('click', () => place(pick.sq, 'wall'));
  $('.pk-remove', pickEl).addEventListener('click', () => place(pick.sq, null));
  $('.pk-del', pickEl).addEventListener('click', () => { pick.del = !pick.del; pick.ren = pick.mv = false; pick.ask = null; paintPick(); });
  $('.pk-ren', pickEl).addEventListener('click', () => { pick.ren = !pick.ren; pick.del = pick.mv = false; pick.ask = null; paintPick(); });
  $('.pk-delall', pickEl).addEventListener('click', () => { pick.ask = 'all'; pick.del = pick.ren = pick.mv = false; paintPick(); });
  // 13k: Move a = bật chế độ cất từng con · Move all = cất hết danh sách (không hỏi lại: lấy ra được) · Storage / Back = vào / ra kho
  $('.pk-mv', pickEl).addEventListener('click', () => { pick.mv = !pick.mv; pick.ren = pick.del = false; pick.ask = null; paintPick(); });
  $('.pk-mvall', pickEl).addEventListener('click', () => { for (const d of set.customs) d.stored = true; save(); sfx('select', 0.5); pick.mv = pick.ren = false; paintPick(); });
  $('.pk-store', pickEl).addEventListener('click', () => { pick.store = true; pick.mv = pick.ren = pick.del = false; pick.ask = null; pick.msg = ''; paintPick(); });
  $('.pk-back', pickEl).addEventListener('click', () => { pick.store = false; pick.del = false; pick.ask = null; paintPick(); });
  $('.pk-make', pickEl).addEventListener('click', () => { pickBack = pick.sq; pickEl.classList.add('hidden'); openMaker(); });
  pickEl.addEventListener('pointerdown', ev => ev.stopPropagation());
  pickEl.addEventListener('click', ev => { if (ev.target === pickEl) closePick(); });

  /* ---------- ô gõ tên (Nam 12-04 khuya: đặt tên bàn + đổi tên chiến binh) — 1 ô dùng chung, đặt ở phần TRÊN màn cho bàn phím iPad
     không che. Để trống / Cancel / chạm nền tối = giữ tên cũ. Enter = Save. Tối đa 14 chữ như ô tên lúc chế quân. ---------- */
  const nameEl = $('#nameBox'), nameIn = $('#nbInput');
  let nameSave = null, nameClose = null;
  function openName(title, value, onSave, iconH, onClose) {
    $('.nb-title', nameEl).innerHTML = (iconH ? iconH + ' ' : '') + esc(title);
    nameIn.value = value; nameSave = onSave; nameClose = onClose || null;
    nameEl.classList.remove('hidden');
    try { nameIn.focus(); nameIn.select(); } catch (e) { /* bỏ qua */ }
  }
  function closeName(keep) {
    if (nameEl.classList.contains('hidden')) return;
    const v = nameIn.value.trim().slice(0, 14), fs = nameSave, fc = nameClose;
    nameEl.classList.add('hidden'); nameSave = nameClose = null; nameIn.blur();
    if (keep && v && fs) fs(v);
    if (fc) fc();
  }
  $('.ok', nameEl).addEventListener('click', () => closeName(true));
  $('.no', nameEl).addEventListener('click', () => closeName(false));
  nameIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); closeName(true); } else if (e.key === 'Escape') closeName(false); });
  nameEl.addEventListener('pointerdown', ev => ev.stopPropagation());
  nameEl.addEventListener('click', ev => { if (ev.target === nameEl) closeName(false); });

  /* ---------- CHẾ QUÂN: hai lưới 5×5 — xanh = đi tới được, đỏ = ăn được; ô sát quân bấm lần 2 = đi tiếp (∞) ---------- */
  const maker = $('#maker'), EMO = ['🐉', '🦖', '👾', '🤖', '🦄', '🐙', '🦈', '⭐'];
  const ARW = { '0,1': '↑', '1,1': '↗', '1,0': '→', '1,-1': '↘', '0,-1': '↓', '-1,-1': '↙', '-1,0': '←', '-1,1': '↖' };
  let mk = { emoji: '🐉', friend: null, move: {}, attack: {} };
  function paintMaker() {
    for (const b of $$('.mk-emojis button', maker)) b.classList.toggle('on', b.dataset.friend ? b.dataset.friend === mk.friend : (!mk.friend && b.textContent === mk.emoji));
    for (const g of $$('.grid5', maker)) {
      const kind = g.dataset.g;
      for (const b of $$('button', g)) {
        if (b.classList.contains('ctr')) { b.innerHTML = iconHTML(mk, 40); continue; }
        const key = b.dataset.d, st = mk[kind][key] || 0;
        b.classList.toggle('s1', st === 1); b.classList.toggle('s2', st === 2);
        b.textContent = st === 2 ? (ARW[key] + '∞') : (st === 1 ? (kind === 'move' ? '●' : '✕') : '');
      }
    }
  }
  (function buildMaker() {
    const em = $('.mk-emojis', maker);
    for (const e of EMO) { const b = document.createElement('button'); b.textContent = e; b.addEventListener('click', () => { mk.emoji = e; mk.friend = null; paintMaker(); }); em.appendChild(b); }
    // mẫu 12-04 tối (Nam: «icon mấy em để chọn khi chế quân»): mặt 4 em ngay sau các emoji; chọn em mà tên còn mặc định «Bon N» → tên em
    const F = window.ChessFriends;
    if (F) for (const fr of F.LIST) {
      const b = document.createElement('button'); b.className = 'fr'; b.dataset.friend = fr.id; b.title = fr.name;
      b.addEventListener('click', () => { mk.friend = fr.id; const nm = $('#mkName'); if (/^Bon \d+$/.test(nm.value) || F.LIST.some(x => x.name === nm.value)) nm.value = fr.name; paintMaker(); });
      em.appendChild(b);
    }
    const paintFr = () => { for (const b of $$('.mk-emojis button.fr', maker)) b.innerHTML = '<img alt="" src="' + F.url(b.dataset.friend, 92) + '">'; paintMaker(); };
    if (F) { if (F.isReady) paintFr(); else F.ready.then(paintFr); }
    for (const g of $$('.grid5', maker)) {
      for (let dr = 2; dr >= -2; dr--) for (let df = -2; df <= 2; df++) {
        const b = document.createElement('button');
        if (!df && !dr) b.className = 'ctr';
        else {
          b.dataset.d = df + ',' + dr;
          b.addEventListener('click', () => {
            const kind = g.dataset.g, key = b.dataset.d, near = Math.abs(df) <= 1 && Math.abs(dr) <= 1;
            const st = mk[kind][key] || 0, nx = near ? (st + 1) % 3 : (st ? 0 : 1);
            if (nx) mk[kind][key] = nx; else delete mk[kind][key];
            paintMaker();
          });
        }
        g.appendChild(b);
      }
    }
  }());
  const KN = {}; for (const [a, b] of [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]]) KN[a + ',' + b] = 1;
  const ROOK = { '0,1': 2, '1,0': 2, '0,-1': 2, '-1,0': 2 };
  const PRE = { ps: { move: { '0,1': 1 }, attack: { '1,1': 1, '-1,1': 1 } }, rook: { move: ROOK, attack: ROOK }, knight: { move: KN, attack: KN }, clear: { move: {}, attack: {} } };
  for (const b of $$('[data-pre]', maker)) b.addEventListener('click', () => { const p = PRE[b.dataset.pre]; mk.move = Object.assign({}, p.move); mk.attack = Object.assign({}, p.attack); paintMaker(); });
  function openMaker() {
    mk = { emoji: EMO[set.customs.length % EMO.length], friend: null, move: { '0,1': 1 }, attack: { '1,1': 1, '-1,1': 1 } };   // mở ra sẵn ví dụ của anh: đi thẳng, ăn chéo
    $('#mkName').value = 'Bon ' + (set.customs.length + 1);
    paintMaker(); maker.classList.remove('hidden');
  }
  $('#mkCancel').addEventListener('click', () => { maker.classList.add('hidden'); if (pickBack != null) { const q = pickBack; pickBack = null; openPick(q, 'special'); } });
  $('#mkSave').addEventListener('click', () => {
    const steps = o => Object.keys(o).map(k => { const [df, dr] = k.split(',').map(Number); return [df, dr, o[k] === 2]; });
    const def = C.normDef({ id: 'c' + Date.now().toString(36), name: $('#mkName').value.trim() || 'Bon piece', emoji: mk.emoji, friend: mk.friend, move: steps(mk.move), attack: steps(mk.attack) });
    if (!def.move.length && !def.attack.length) return;
    set.customs.push(def);
    curDef = set.customs.length - 1; tool = 'piece'; save();
    maker.classList.add('hidden');
    if (mode === 'setup') { rebuildSetup(); paintSetup(); }
    if (pickBack != null) { const q = pickBack; pickBack = null; openPick(q, 'special'); }
  });
  maker.addEventListener('pointerdown', ev => ev.stopPropagation());
  // 12-04 (bản 13d): Nam bỏ phần «Watch a battle / Try a battle» khỏi ⚙ → bỏ nút + 2 cài đặt demo/demoMode. Bộ thử xem trận gọi __chess.demo.
  function startSelect() {
    mode = 'select'; selCard = null; reviveId = null;
    for (const P of [pW, pB]) { $('.selrow', P).classList.remove('hidden'); P.classList.add('selecting'); }   // bản 13: ẩn khay thẻ lúc chọn quân cho 🎲
    paintChosen();
  }
  function endSelect() {
    mode = 'play'; set.dice = 'select'; save();
    for (const P of [pW, pB]) { $('.selrow', P).classList.add('hidden'); P.classList.remove('selecting'); }
    view.setMarks({ chosen: [] });
    applyDiceToCurrent(); refresh();
  }
  function paintChosen() {
    const sqs = [];
    for (let s = 0; s < 64; s++) { const p = S.board[s]; if (p && set.diceIds.indexOf(p.home) >= 0) sqs.push(s); }
    view.setMarks({ chosen: sqs, sel: -1, moves: [] });
  }
  function toggleDicePiece(sq) {
    if (sq < 0) return;
    const p = S.board[sq]; if (!p) return;
    const i = set.diceIds.indexOf(p.home);
    if (i >= 0) set.diceIds.splice(i, 1); else set.diceIds.push(p.home);
    sfx('select', 0.6); paintChosen();
  }
  for (const P of [pW, pB]) $('.seldone', P).addEventListener('click', () => { if (set.npc === 'watch') watchGo(); else endSelect(); });

  /* ---------- lối cho bộ thử (gọi vào code thật) ---------- */
  window.__chess = {
    C, ready: false, sfxLog, settings: set,
    get view() { return view; }, get S() { return S; }, get busy() { return busy || (view && view.playing); },
    move(a, b, promo) {
      const m = legalNow().find(x => (x.k === 'mv' || x.k === 'sw') && x.from === C.sqIdx(a) && x.to === C.sqIdx(b) && (!promo || x.promo === promo));
      if (!m) return Promise.reject(new Error('no such move ' + a + b));
      return doMove(m);
    },
    endTurn() { return doMove({ k: 'end' }); },
    setOpt(k, v) { set[k] = v; save(); if (k === 'style' || k === 'board') applyLook(); else if (k === 'dice') applyDiceToCurrent(); else if (k === 'ability') applyAbility(); else view.setCfg({ [k]: v }); },
    get mode() { return mode; },
    newGame, demo: (ta, td, m) => view.demo(ta, td, m, { dice: showDice }), friendDemo, get pickOpen() { return !!pick; }, get tapPending() { return !!pkTap; },get layout() { return set.layout; }, setDemoFriend: id => { demoFr = id; },
    // bản 13: thẻ luật
    cardPopLog: popLog, get selCard() { return selCard; }, tapCard, pickDead,
    holder: (c, key) => { const s = holderSq(c, key); return s >= 0 ? C.sqName(s) : null; }, reviveOn: (c, key) => reviveOn(c, key),
    blocked: n => blockedByShield(C.sqIdx(n)).map(C.sqName), get cardPopOn() { return !cardPopEl.classList.contains('hidden'); },
    // 13l đánh với máy
    get aiSide() { return aiSide; }, get flipped() { return flipped; }, get clock() { return clock; }, setClock(o) { clock = o; paintClocks(); }, saveGame, xiLog, get aiThinking() { return aiThinking; }, aiLog, get aiWorker() { return aiWorker === null ? 'none' : aiWorker ? 'worker' : 'main'; },
    setNpc(o) { Object.assign(set, o); save(); applyNpc(); layout(); paintNpcBox(); },
    // 13q bảng nước đi / xem lại / 2 máy
    get mlog() { return mlog; }, get viewIdx() { return viewIdx; }, get paused() { return paused; }, lookAt, goLive,
    // 13o em nói chuyện: talk(lúc) ép em nói ngay (bộ thử) · talkMoment(trước, sau, chiếu) = hàm quyết định thật của game
    talk: m => talk(m), talkMoment,
    wheelTo: v => wheelTo(v, false),
    undo: () => undo(), get histLen() { return hist.length; },
    lesson: { get cur() { return lesson && lesson.id; }, get end() { return lesEnd; }, start: id => lessonStart(LS.LESSONS.find(l => l.id === id)), quit: () => lessonQuit(), menu: lessonMenu },
    mate: { get on() { return !!mate; }, get left() { return mate ? mate.left : null; }, get n() { return mate ? mate.n : null; }, get fen() { return mate ? mate.fen : null; }, get end() { return mate ? mate.end : null; }, get shown() { return mateFen; }, get bon() { return MT.fenOf(mateBon); }, start: (fen, n, setup) => { if (setup) set.mate.setup = setup; if (n) set.mate[stepKey()] = n; mateStart(fen); }, open: k => openMate(k || 'auto'), get coach() { return !!(mate && mate.coach); }, get levels() { return set.mate.levels; }, quit: () => mateQuit() },
    coach: { voiceLog: coachVoiceLog, get hold() { return coachHold; }, get ask() { return coachAsk; }, get level() { return coachLv; }, get text() { return coachText; }, get hint() { return hintStep; }, see: (S0, k) => coachSee(S0, [], k) },
    load(fen, cards, players, game) { if (mate) mateRestore(); gameNo++; lessonDrop(); coachReset(); S = C.fromFEN(fen); hist = []; clearLog(); S.customDefs = set.customs.map(C.normDef); C.setupCards(S, cards || diceBadges(), players || {}, game || diceGameCards()); view.sync(S); refresh(); }
  };

  function boot() {
    view = window.ChessView.create($('#board3d'), { sfx });
    view.setCfg({ death: set.death, battleLen: set.battleLen, cutscene: set.cutscene, fight: set.fight, art: set.art, friendFight: set.friendFight });
    applyLook();
    applyAbility();                                      // đặt lớp «noab» + layout theo mode game (S chưa có → chưa gỡ gì)
    window.addEventListener('resize', layout);
    view.canvas.addEventListener('pointerdown', onTap);
    /* chạm NGOÀI bàn (bảng hai đầu…) lúc đang đánh → bỏ qua. Cú chạm trên bàn đã do onTap lo — trước đây cú chạm
       ô đích vừa mở cảnh đánh vừa "lan" lên đây → cả trận bị tua ×4 (đo 11-21: 1,9 giây thay vì 5,9). */
    window.addEventListener('pointerdown', e => { if (e.target !== view.canvas && view && view.playing) view.skip(); });
    if (!restoreGame()) newGame();                       // 13n: có ván dở đã lưu → chơi tiếp
    $('#loading').classList.add('hidden');
    if (/[?&]fps\b/.test(location.search)) { const ver = $('#ver').textContent; setInterval(() => { $('#ver').textContent = ver + ' · ' + Math.round(view.fps) + ' fps'; }, 1000); }
    window.__chess.ready = true;
  }
  Object.defineProperty(window.__chess, 'soundsReady', { get: () => Object.keys(SND.buf).length });
  try { boot(); } catch (e) { $('#loading').textContent = 'Error: ' + e.message; throw e; }
}());
