/* friends.js — mấy em của Bon (Froggy, Chicken Banana, Baby Froggy, Gối chút chút) cho cờ — MẪU 12-04 tối.
   Nam: «icon mấy em để chọn khi chế quân, special warrior, icon will appear the same on board» · «chỉ mấy em hét, đúng giọng em đó»
   · «thử đưa tôi mẫu của mấy em đánh ra sao?».
   Hình: ghép từ tấm chụp Blender y như Maze (drawFriendAt chép từ maze.html, thêm 3 mặt cho Gối). Tiếng hét: 4 tiếng của Smash (Maze dùng lại
   đúng mấy tiếng này, kéo giọng theo em như Smash). Phải nạp SAU assets/sounds.js (gộp tiếng hét vào CHESS_SOUNDS) và TRƯỚC chess_view.js. */
(function () {
  'use strict';
  const FROG_IMG = {}, FRIEND_IMG = {}, FRIEND_META = {}, wait = [];
  const load = src => { const im = new Image(); wait.push(new Promise(r => { im.onload = im.onerror = () => r(); })); im.src = src; return im; };
  for (const k of Object.keys(window.FROG_SPRITES || {})) FROG_IMG[k] = load(FROG_SPRITES[k]);
  for (const id of Object.keys(window.FRIEND_SPRITES || {})) {
    FRIEND_IMG[id] = {}; FRIEND_META[id] = FRIEND_SPRITES[id].meta;
    for (const k of Object.keys(FRIEND_SPRITES[id].img)) FRIEND_IMG[id][k] = load(FRIEND_SPRITES[id].img[k]);
  }
  const ok = im => im && im.complete && im.naturalWidth > 0;
  function part(c, id, name, x, z, ang, r) {
    const im = FRIEND_IMG[id][name], m = FRIEND_META[id][name]; if (!ok(im) || !m) return;
    const sz = m[0] * r; c.save(); c.translate(x * r, -z * r); if (ang) c.rotate(ang);
    c.drawImage(im, m[1] * r - sz / 2, -m[2] * r - sz / 2, sz, sz); c.restore();
  }
  // Gối không có mặt hoảng / chóng mặt riêng → mượn dáng thân: shock = phồng lên, dizzy = xẹp xuống
  const PILLOW_POSE = { ouch: ['tense', 0.78, 1.2], idle: ['idle', 1, 1], blink: ['idle', 1, 1], panic: ['tense', 0.78, 1.2],
    shock: ['puff', 1.06, 1.06], dizzy: ['sag', 1.04, 0.9], wink: ['idle', 1, 1] };
  function drawFriendAt(c, id, face, r, wob) {
    if (id === 'froggy') { const im = FROG_IMG[face] || FROG_IMG.idle; if (!ok(im)) return; const sz = 3.4 * r; c.drawImage(im, -sz / 2, -sz / 2 - 0.15 * r, sz, sz); }
    else if (id === 'chicken') {
      for (let s = -1; s <= 1; s += 2) part(c, id, 'leg', s * 0.3, -0.9, (wob || 0) * s * 0.4, r);
      part(c, id, FRIEND_IMG.chicken[face] ? face : 'idle', 0, 0, 0, r);
      const petals = [Math.PI / 2 - 0.95, Math.PI / 2 - 0.32, Math.PI / 2 + 0.32, Math.PI / 2 + 0.95];
      c.save(); c.translate(0, 0.55 * r);
      petals.forEach((b, i) => part(c, id, i === 1 || i === 2 ? 'petalA' : 'petalB', 0, 0, b - Math.PI / 2 + (wob || 0) * (i < 2 ? -0.3 : 0.3), r));
      c.restore(); part(c, id, 'hat', 0, 1.02 + Math.max(0, wob || 0) * 0.3, 0, r);
    } else if (id === 'babyfrog') {
      part(c, id, FRIEND_IMG.babyfrog[face] ? face : 'idle', 0, 0, 0, r);
      part(c, id, 'cup', 0.02, -0.32, (wob || 0) * 0.3, r); part(c, id, 'crown', 0, 0.84 + Math.max(0, wob || 0) * 0.3, 0, r);
    } else {
      const [pose, kx, kz] = PILLOW_POSE[face] || PILLOW_POSE.idle;
      for (const [n, sx, sz] of [['cornerTL', -1, 1], ['cornerTR', 1, 1], ['cornerBL', -1, -1], ['cornerBR', 1, -1]]) part(c, id, n, sx * 0.98 * kx, sz * 0.56 * kz, -sx * (wob || 0) * 0.5, r);
      part(c, id, pose, 0, 0, 0, r);
    }
  }
  // vẽ 1 em vào khung vuông px×px: giữa ngang, chân sát đáy (như thumb() của Maze)
  function drawInto(g, id, face, px) { g.save(); g.translate(px / 2, px * 0.54); drawFriendAt(g, id, face || 'idle', px * 0.28, 0); g.restore(); }
  const urls = {};
  function url(id, px) {                       // ảnh nhỏ cho nút (Make a piece, danh sách quân): dataURL, chỉ đúng sau khi hình nạp xong
    const k = id + '/' + px;
    if (!urls[k] && api.isReady) { const cv = document.createElement('canvas'); cv.width = cv.height = px; drawInto(cv.getContext('2d'), id, 'idle', px); urls[k] = cv.toDataURL('image/png'); }
    return urls[k] || '';
  }
  const LIST = [{ id: 'froggy', name: 'Froggy' }, { id: 'chicken', name: 'Chicken Banana' }, { id: 'babyfrog', name: 'Baby Froggy' }, { id: 'pillow', name: 'Pillow' }];
  const PITCH = { froggy: 0.85, chicken: 1.05, babyfrog: 1.3, pillow: 1.15 };   // kéo giọng theo em, y như Smash / Maze
  // tiếng hét Smash → kho tiếng của cờ (chess_app giải mã mọi khoá trong CHESS_SOUNDS ở cú chạm đầu tiên)
  const SC = ((window.SMASH_SOUNDS || {}).scream) || {};
  window.CHESS_SOUNDS = window.CHESS_SOUNDS || {};
  for (const id of Object.keys(SC)) window.CHESS_SOUNDS['scream_' + id] = SC[id];
  const api = { LIST, PITCH, has: id => LIST.some(f => f.id === id), drawInto, url, isReady: false, ready: null };
  api.ready = Promise.all(wait).then(() => { api.isReady = true; });
  window.ChessFriends = api;
}());
