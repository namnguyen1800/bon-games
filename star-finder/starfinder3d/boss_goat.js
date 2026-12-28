// Goat Queen (Nam 12-27: boss dê, mặt giống giống Quỳnh, dê thật chỉ đội vương miện). Tranh nguyên con ChatGPT vẽ (boss_goat_face.js), cùng cách với boss_kong.js.
// Khác khỉ: tranh vẽ nghiêng, quay mặt sang TRÁI → setPose(tên, hướng) lật hình khi dê quay sang phải. Dáng chọn ở goatPose trong draw_run.html; nhún / húc nằm ở world.js → drawGoat.
window.SFBossGoat = (function () {
  const FC = window.SF_GOAT_FACE; let img = null;
  function create(o) { // o: { G, scene, R }
    const scene = o.scene, R = o.R, TEX = o.G.TEX;
    function build() {
      const tex = new THREE.Texture(); tex.encoding = THREE.sRGBEncoding;
      if (!img) { img = new Image(); img.src = FC.src; }
      const ready = function () { tex.image = img; tex.needsUpdate = true; };
      if (img.complete && img.width) ready(); else img.addEventListener('load', ready);
      const root = new THREE.Group(), wob = new THREE.Group(); root.add(wob);
      const H = 2.6 * R / FC.stand, W = H * FC.aspect;
      const mat = new THREE.SpriteMaterial({ map: tex, color: new THREE.Color(1, 1, 1), transparent: true, alphaTest: 0.03, depthWrite: false }); mat.name = 'bossFace';
      const spr = new THREE.Sprite(mat); spr.center.set(0.5, FC.foot); spr.scale.set(W, H, 1); spr.position.set(0, -R, 0.4); spr.renderOrder = 7; wob.add(spr);
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: TEX.soft, color: 0x1a0f08, transparent: true, opacity: 0.45, depthWrite: false }));
      sh.material.name = 'goatShadow'; sh.rotation.x = -Math.PI / 2; sh.renderOrder = 3; sh.visible = false; scene.add(sh);
      function setPose(n, dir) {
        const i = Math.max(0, FC.order.indexOf(n)), cx = i % FC.cols, cy = Math.floor(i / FC.cols), flip = dir > 0;
        tex.repeat.set((flip ? -1 : 1) / FC.cols, 1 / FC.rows); tex.offset.set((cx + (flip ? 1 : 0)) / FC.cols, 1 - (cy + 1) / FC.rows);
      }
      setPose('walk1', -1); root.visible = false; scene.add(root);
      const zs = [0, 1, 2].map(function () { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.z, transparent: true, depthWrite: false })); s.renderOrder = 9; root.add(s); return s; });
      return { kind: 'goat', root: root, wob: wob, spr: spr, mat: mat, faceMat: mat, shadow: sh, setPose: setPose, face: 'walk1', dir: -1, zs: zs, R: R, W: W, H: H };
    }
    return { build: build };
  }
  return { create: create };
})();
