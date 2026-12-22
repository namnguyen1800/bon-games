/* chess_talk.js — bản 13o: em đang làm máy NÓI CHUYỆN lúc chơi (Nam 12-08, popup):
   · lúc nói = «Bắt đầu ván, Bon ăn quân của em, Em ăn quân của Bon, Chiếu tướng và hết ván»
   · giọng điệu khi em ăn quân / em thắng = «both random» → bốc ngẫu nhiên trong cả câu nhẹ nhàng lẫn câu chọc vui
   · «tiếng và chữ, trong khu như trong truyện tranh đang nói truyện» → bong bóng truyện tranh cạnh mặt em, xoay cho NGƯỜI CHƠI đọc xuôi
   Giọng: assets/talk_sounds.js (tools/build_talk.py — Froggy A · Baby Froggy I · Gối chút chút B · Chicken Banana B, Nam chọn 12-08).
   Chỉ em đang làm máy mới nói; hai người chơi với nhau thì im (chess_app.js chỉ gọi khi có máy).
   Không đụng luật / bàn cờ: chess_app.js báo «lúc nào» + bảng của máy, file này lo chọn câu, phát tiếng, vẽ bong bóng. */
(function () {
  'use strict';
  const LINES = window.CHESS_TALK || {};
  const MOMENTS = ['start', 'bonCapture', 'aiCapture', 'aiCheck', 'bonCheck', 'bonWin', 'aiWin', 'draw'];
  const st = { ctx: null, soundOn: () => true, bufs: new Map(), lastI: {}, src: null, bubble: null, hideT: 0, gen: 0 };
  const log = [];                                     // bộ thử đọc: { friend, moment, i, text, kind, played, sound, at }

  function init(o) { st.ctx = o.ctx; st.soundOn = o.soundOn || st.soundOn; }
  // giải mã data-URI → AudioBuffer (mỗi câu 1 lần, để dành)
  function bufFor(friend, moment, i) {
    const key = friend + '/' + moment + '/' + i, ctx = st.ctx && st.ctx();
    if (st.bufs.has(key)) return st.bufs.get(key);
    const ln = LINES[friend] && LINES[friend][moment] && LINES[friend][moment][i];
    if (!ln || !ctx) return Promise.resolve(null);
    const bin = atob(ln.a.split(',')[1]), arr = new Uint8Array(bin.length);
    for (let j = 0; j < bin.length; j++) arr[j] = bin.charCodeAt(j);
    const p = new Promise(res => { try { ctx.decodeAudioData(arr.buffer, b => res(b), () => res(null)); } catch (e) { res(null); } });
    st.bufs.set(key, p);
    return p;
  }
  // bốc 1 câu trong lúc đó, tránh lặp đúng câu vừa nói ở cùng lúc (nhẹ nhàng / chọc vui nằm chung 1 rổ — Nam «both random»)
  function pick(friend, moment, rnd) {
    const pool = (LINES[friend] || {})[moment] || [];
    if (!pool.length) return -1;
    if (pool.length === 1) return 0;
    const key = friend + '/' + moment, last = st.lastI[key];
    let i = Math.floor((rnd || Math.random)() * pool.length) % pool.length;
    if (i === last) i = (i + 1) % pool.length;
    return i;
  }
  function stop() {
    if (st.src) { try { st.src.stop(); } catch (e) { /* đã dừng */ } st.src = null; }
    clearTimeout(st.hideT);
    if (st.bubble) { st.bubble.remove(); st.bubble = null; }
  }
  // bong bóng: con của .pin bảng máy (bảng đó xoay về phía đầu kia) → tự xoay 180° là đọc xuôi phía người chơi;
  // đặt ngay sau ô tên + mặt em (toạ độ trong .pin, không dính phép xoay), đuôi bong bóng chỉ về mặt em.
  function showBubble(panel, text, ms) {
    const pin = panel && panel.querySelector('.pin'), who = pin && pin.querySelector('.who');
    if (!pin || !who) return null;
    const b = document.createElement('div');
    const up = !!panel.closest('body.solo');               // 13q chơi một mình: bảng máy không xoay nữa → bong bóng cũng đọc xuôi (đuôi bên trái)
    b.className = up ? 'talk up' : 'talk';
    b.innerHTML = '<span class="tk-txt"></span>';
    b.firstChild.textContent = text;
    const left = who.offsetLeft + who.offsetWidth + 30;     // đuôi dài 24 px (index.html .talk::before) → đầu đuôi cách ô tên ~6 px
    const low = up && (document.body.classList.contains('side') || document.body.classList.contains('slim'));   // cột hẹp: bong bóng nằm DƯỚI tên, đuôi chỉ lên mặt em
    if (low) { b.classList.add('low'); b.style.top = (who.offsetTop + who.offsetHeight + 12) + 'px'; b.style.maxWidth = (pin.clientWidth - 30) + 'px'; pin.appendChild(b); }
    else {
    b.style.left = left + 'px';
    b.style.maxWidth = Math.max(160, pin.clientWidth - left - 22) + 'px';
    b.style.maxHeight = Math.max(60, pin.clientHeight - 16) + 'px';
    pin.appendChild(b);
    }
    st.bubble = b;
    st.hideT = setTimeout(() => { b.classList.add('out'); setTimeout(() => { if (st.bubble === b) st.bubble = null; b.remove(); }, 260); }, ms);
    return b;
  }
  /* say(friend, moment, panel, opts) — opts.rnd: hàm ngẫu nhiên (bộ thử) · trả về dòng log (đã đẩy vào log) hoặc null.
     Câu mới thay câu đang nói (dừng tiếng cũ, gỡ bong bóng cũ): các lúc cách nhau cả nước đi nên hiếm khi chồng. */
  function say(friend, moment, panel, opts) {
    opts = opts || {};
    const i = pick(friend, moment, opts.rnd);
    if (i < 0) return null;
    const ln = LINES[friend][moment][i];
    st.lastI[friend + '/' + moment] = i;
    stop();
    const gen = ++st.gen;
    const rec = { friend, moment, i, text: ln.t, kind: ln.k || '', played: false, sound: !!st.soundOn(), at: Date.now() };
    log.push(rec); if (log.length > 200) log.shift();
    showBubble(panel, ln.t, Math.max(2200, (ln.d || 1.5) * 1000 + 1400));
    const ctx = st.ctx && st.ctx();
    if (rec.sound && ctx) {
      bufFor(friend, moment, i).then(b => {
        if (!b || gen !== st.gen || !st.soundOn()) return;     // câu khác đã thay / vừa tắt tiếng
        const s = ctx.createBufferSource(); s.buffer = b;
        const g = ctx.createGain(); g.gain.value = 1;
        s.connect(g); g.connect(ctx.destination); s.start();
        st.src = s; rec.played = true; rec.ctxState = ctx.state;
        s.onended = () => { if (st.src === s) st.src = null; };
      });
    }
    return rec;
  }
  // bộ thử: giải mã HẾT mọi câu, trả về [{ key, ok, sec }]
  function decodeAll() {
    const jobs = [];
    for (const f of Object.keys(LINES)) for (const m of MOMENTS) (LINES[f][m] || []).forEach((ln, i) =>
      jobs.push(bufFor(f, m, i).then(b => ({ key: f + '/' + m + '/' + i, ok: !!b, sec: b ? +b.duration.toFixed(2) : 0 }))));
    return Promise.all(jobs);
  }
  window.ChessTalk = { init, say, stop, decodeAll, log, MOMENTS, get bubble() { return st.bubble; } };
})();
