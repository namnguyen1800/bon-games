// Gorilla King (Nam xin 12-16: "boss kingkong, mặt Bon"). 12-20: Nam chê bản thân 3D + mặt dán "nhìn như đang đeo mặt nạ" → chọn dùng THẲNG tranh NGUYÊN CON ChatGPT vẽ.
// Hình = 1 tấm luôn quay về máy quay (Sprite), chân neo ở đất (center.y = foot), đổi ô trong tấm 12 dáng (boss_kong_face.js) theo việc khỉ đang làm.
// Chọn dáng nằm ở draw_run.html → kongPose (dùng chung 2D + 3D). Cách nhún / lắc / nhảy nằm ở world.js → drawKong. Viết tay.
window.SFBossKong = (function () {
  const FC = window.SF_KONG_FACE;
  let img = null;
  function create(o) { // o: { G, scene, R (bán kính thân, tính bằng ô), kit (để mượn TEX.z) }
    const G = o.G, scene = o.scene, R = o.R, TEX = G.TEX;
    function build() {
      const tex = new THREE.Texture(); tex.encoding = THREE.sRGBEncoding; tex.repeat.set(1 / FC.cols, 1 / FC.rows);   // mỗi con 1 texture riêng (offset = ô đang dùng), chung 1 ảnh
      if (!img) { img = new Image(); img.src = FC.src; }
      if (img.complete && img.width) { tex.image = img; tex.needsUpdate = true; } else img.addEventListener('load', function () { tex.image = img; tex.needsUpdate = true; });
      const root = new THREE.Group(), wob = new THREE.Group(); root.add(wob);
      const H = 2.6 * R / FC.stand, W = H * FC.aspect;   // dáng đứng cao 2,6R (như hình 2D cũ: từ đất lên đỉnh vương miện)
      const mat = new THREE.SpriteMaterial({ map: tex, color: new THREE.Color(1, 1, 1), transparent: true, alphaTest: 0.03, depthWrite: false }); mat.name = 'bossFace';
      const spr = new THREE.Sprite(mat); spr.center.set(0.5, FC.foot); spr.scale.set(W, H, 1); spr.position.set(0, -R, 0.4); spr.renderOrder = 7; wob.add(spr);
      // bóng mềm dưới chân (Sprite không đổ bóng thật) — nằm ngoài root để đứng yên trên đất lúc khỉ nhảy
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: TEX.soft, color: 0x1a0f08, transparent: true, opacity: 0.45, depthWrite: false }));
      sh.material.name = 'kongShadow'; sh.rotation.x = -Math.PI / 2; sh.renderOrder = 3; sh.visible = false; scene.add(sh);
      function setPose(n) { const i = Math.max(0, FC.order.indexOf(n)), cx = i % FC.cols, cy = Math.floor(i / FC.cols); tex.offset.set(cx / FC.cols, 1 - (cy + 1) / FC.rows); }
      setPose('walk1');
      root.visible = false; scene.add(root);
      const zs = [0, 1, 2].map(function () { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.z, transparent: true, depthWrite: false })); s.renderOrder = 9; root.add(s); return s; });
      return { kind: 'kong', root: root, wob: wob, spr: spr, mat: mat, faceMat: mat, shadow: sh, setPose: setPose, face: 'walk1', zs: zs, R: R, W: W, H: H };
    }
    return { build: build };
  }
  return { create: create };
})();
