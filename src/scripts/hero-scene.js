const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const lerp = (a, b, k) => a + (b - a) * k;

const IDLE = 104;       // how far above the bolt the hook waits (px)
const CARRY_DROP = 96;  // distance from the cable end to the point the bolt hangs from (px)

/**
 * Intro timeline, in seconds:
 * 0.0 - 0.8s: hook hovers above "loose"
 * 0.8 - 1.8s: hook drops to engage the bolt
 * 2.1 - 3.1s: hook lifts the bolt out of the headline
 * 3.4 - 5.4s: hook lowers and screws the bolt back into place
 * 5.4 - 6.0s: hook clears back to idle height
 */
function introState(t) {
  let lift = IDLE, carried = false, spin = 0;
  if (t >= 0.8) lift = lerp(IDLE, 0, ease(seg(t, 0.8, 1.8)));
  if (t >= 2.1) {
    carried = true;
    lift = lerp(0, IDLE, ease(seg(t, 2.1, 3.1)));
    spin = lerp(0, 2, ease(seg(t, 2.1, 3.1)));
  }
  if (t >= 3.4) lift = lerp(IDLE, 14, ease(seg(t, 3.4, 4.2)));
  if (t >= 4.2) {
    lift = lerp(14, 0, ease(seg(t, 4.2, 5.4)));
    spin = lerp(2, 8, ease(seg(t, 4.2, 5.4)));
  }
  if (t >= 5.4) {
    carried = false;
    spin = 8;
    lift = lerp(0, IDLE, ease(seg(t, 5.4, 6.0)));
  }
  const settle = ease(seg(t, 3.4, 5.4));
  return { lift, carried, spin, settle };
}

/**
 * Mounts the crane scene into `stage`.
 * Tries WebGL Three.js first; if WebGL is unavailable (e.g. headless or GPU-disabled browsers),
 * draws the same 3D-projected hook, cable, and threaded bolt on a 2D canvas.
 */
export async function startHeroScene({ stage, bolt, getProgress, onReady }) {
  try {
    const THREE = await import('three');
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    mountThree({ THREE, renderer, stage, bolt, getProgress, onReady });
  } catch {
    mountCanvas2D({ stage, bolt, getProgress, onReady });
  }
}

function mountThree({ THREE, renderer, stage, bolt, getProgress, onReady }) {
  const {
    Scene, OrthographicCamera, AmbientLight, DirectionalLight,
    Group, Mesh, Object3D, Vector3, MeshStandardMaterial,
    BoxGeometry, CylinderGeometry, TorusGeometry,
  } = THREE;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const canvas = renderer.domElement;
  canvas.className = 'hero__canvas';
  canvas.style.cssText = 'position:absolute;inset:0;z-index:2;width:100%;height:100%;pointer-events:none;';
  canvas.setAttribute('aria-hidden', 'true');
  stage.appendChild(canvas);

  const scene = new Scene();
  const camera = new OrthographicCamera(0, 1, 1, 0, -2000, 2000);
  camera.position.z = 1000;
  scene.add(new AmbientLight(0xffffff, 1.7));
  const key = new DirectionalLight(0xffffff, 2.4);
  key.position.set(-300, 500, 800);
  scene.add(key);

  const steel = new MeshStandardMaterial({ color: 0x8c97a8, metalness: 0.55, roughness: 0.35 });
  const steelLight = new MeshStandardMaterial({ color: 0xd5dce6, metalness: 0.65, roughness: 0.28 });
  const ink = new MeshStandardMaterial({ color: 0x0e1b3d, metalness: 0.2, roughness: 0.55 });
  const yellow = new MeshStandardMaterial({ color: 0xf2b705, metalness: 0.25, roughness: 0.38 });

  // Hook rig: safety yellow pulley block with ink cheek plates and bright steel J-hook
  const pivot = new Group();
  const cable = new Mesh(new BoxGeometry(3, 1, 3), steel);
  const rig = new Group();
  const block = new Mesh(new BoxGeometry(44, 50, 28), yellow);
  block.position.y = -25;
  const cheek = new Mesh(new BoxGeometry(48, 12, 30), ink);
  cheek.position.y = -25;
  const stem = new Mesh(new CylinderGeometry(4, 4, 14, 12), steelLight);
  stem.position.y = -57;
  const ring = new Mesh(new TorusGeometry(18, 5, 12, 28, Math.PI * 1.5), steelLight);
  ring.rotation.z = Math.PI / 2;
  ring.position.y = -82;
  const carry = new Object3D();
  carry.position.y = -CARRY_DROP;
  rig.add(block, cheek, stem, ring, carry);
  pivot.add(cable, rig);
  scene.add(pivot);

  // Bolt: unit-sized model, scaled to match the "o" slot in "loose"
  const boltGroup = new Group();
  const boltModel = new Group();
  const head = new Mesh(new CylinderGeometry(0.5, 0.5, 0.28, 6), steelLight);
  head.position.y = 0.34;
  const washer = new Mesh(new CylinderGeometry(0.54, 0.54, 0.08, 24), yellow);
  washer.position.y = 0.16;
  const shaft = new Mesh(new CylinderGeometry(0.3, 0.3, 0.66, 20), steel);
  shaft.position.y = -0.17;
  boltModel.add(head, washer, shaft);
  for (let i = 0; i < 5; i++) {
    const thread = new Mesh(new TorusGeometry(0.3, 0.03, 6, 20), steelLight);
    thread.rotation.x = Math.PI / 2;
    thread.position.y = -0.4 + i * 0.1;
    boltModel.add(thread);
  }
  boltGroup.add(boltModel);
  scene.add(boltGroup);

  let w = 1, h = 1, bx = 0, by = 0, bw = 40, bh = 60;

  function measure() {
    const s = stage.getBoundingClientRect();
    w = s.width; h = s.height;
    renderer.setSize(w, h, false);
    camera.left = 0; camera.right = w; camera.top = h; camera.bottom = 0;
    camera.updateProjectionMatrix();
    const b = bolt.getBoundingClientRect();
    bw = b.width; bh = b.height;
    bx = b.left - s.left + b.width / 2;
    by = h - (b.top - s.top + b.height / 2);
    boltGroup.scale.set(bw, bh, bw);
  }
  measure();
  new ResizeObserver(() => requestAnimationFrame(measure)).observe(stage);
  document.fonts?.ready?.then(measure);

  const v = new Vector3();
  let t0 = 0, raf = 0, visible = true, ready = false;

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!t0) t0 = now;
    const t = (now - t0) / 1000;
    const p = getProgress();
    const st = introState(t);

    const pickY = by + bh / 2 + CARRY_DROP;
    const hookY = pickY + st.lift;
    const baseLength = h - hookY;
    const longLength = h + 260;
    const length = lerp(baseLength, longLength, p);
    const anchorX = lerp(bx, w * 0.78, ease(p));

    pivot.position.set(anchorX, h, 0);
    pivot.rotation.z = Math.sin(t * 2) * 0.03;
    cable.scale.y = length;
    cable.position.y = -length / 2;
    rig.position.y = -length;

    if (st.carried) {
      pivot.updateMatrixWorld(true);
      carry.getWorldPosition(v);
      boltGroup.position.set(lerp(v.x, bx, st.settle), lerp(v.y - bh / 2, by, st.settle), 0);
      boltGroup.rotation.z = pivot.rotation.z * (1 - st.settle);
    } else {
      boltGroup.position.set(bx, by, 0);
      boltGroup.rotation.z = 0;
    }
    boltGroup.rotation.y = (st.spin * Math.PI) % (Math.PI * 2);

    const boltVis = clamp(1 - (p - 0.3) * 4, 0, 1);
    boltGroup.visible = boltVis > 0.02;
    boltGroup.scale.set(bw, bh * boltVis, bw);

    renderer.render(scene, camera);
    if (!ready) { ready = true; onReady && onReady(); }
  }

  new IntersectionObserver(([entry]) => {
    const now = entry.isIntersecting;
    if (now && !visible) raf = requestAnimationFrame(frame);
    if (!now) cancelAnimationFrame(raf);
    visible = now;
  }).observe(stage);

  raf = requestAnimationFrame(frame);
}

function mountCanvas2D({ stage, bolt, getProgress, onReady }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'hero__canvas';
  canvas.style.cssText = 'position:absolute;inset:0;z-index:2;width:100%;height:100%;pointer-events:none;';
  canvas.setAttribute('aria-hidden', 'true');
  stage.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let w = 1, h = 1, bx = 0, by = 0, bw = 40, bh = 54, dpr = 1;

  function measure() {
    const s = stage.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = s.width; h = s.height;
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    const b = bolt.getBoundingClientRect();
    bw = b.width; bh = b.height;
    bx = b.left - s.left + b.width / 2;
    by = b.top - s.top + b.height / 2;
  }
  measure();
  new ResizeObserver(() => requestAnimationFrame(measure)).observe(stage);
  document.fonts?.ready?.then(measure);

  let t0 = 0, raf = 0, visible = true, ready = false;

  function drawBolt(cx, cy, rotZ, spin) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotZ);
    const hw = bw * 0.46;
    const sw = bw * 0.28;
    const topY = -bh * 0.5;
    const headH = bh * 0.26;
    const washH = bh * 0.08;
    const shaftH = bh * 0.64;

    // Hex head facets shifting smoothly with spin
    const phase = (spin * 1.5) % 1;
    ctx.fillStyle = '#8C97A8';
    ctx.fillRect(-hw, topY, hw * 2, headH);
    ctx.fillStyle = '#D5DCE6';
    const facetW = hw * 0.65;
    ctx.fillRect(-hw + phase * hw * 0.7, topY, facetW, headH);

    // Safety yellow collar washer
    ctx.fillStyle = '#F2B705';
    ctx.fillRect(-hw * 1.06, topY + headH, hw * 2.12, washH);

    // Threaded shaft
    const shaftTop = topY + headH + washH;
    ctx.fillStyle = '#8C97A8';
    ctx.fillRect(-sw, shaftTop, sw * 2, shaftH);
    ctx.fillStyle = '#5B6676';
    for (let i = 0; i < 4; i++) {
      const ty = shaftTop + ((i + (spin % 1)) * shaftH) / 4.2;
      if (ty > shaftTop && ty < shaftTop + shaftH - 2) {
        ctx.fillRect(-sw, ty, sw * 2, 2.5);
      }
    }
    ctx.restore();
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!t0) t0 = now;
    const t = (now - t0) / 1000;
    const p = getProgress();
    const st = introState(t);

    // Note: 2D canvas y=0 is top, so y increases downward
    const pickHookEndY = by - bh / 2;
    const cableEndY = pickHookEndY - st.lift;
    const baseLength = Math.max(20, cableEndY - CARRY_DROP);
    const longLength = h + 260;
    const length = lerp(baseLength, longLength, p);
    const anchorX = lerp(bx, w * 0.78, ease(p));
    const sway = Math.sin(t * 2) * 0.03;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Draw crane pivot + cable + safety-yellow pulley block + steel hook
    ctx.save();
    ctx.translate(anchorX, 0);
    ctx.rotate(-sway);

    // Steel cable
    ctx.fillStyle = '#8C97A8';
    ctx.fillRect(-1.5, 0, 3, length);

    // Pulley block
    ctx.fillStyle = '#F2B705';
    ctx.fillRect(-22, length, 44, 50);
    ctx.fillStyle = '#0E1B3D';
    ctx.fillRect(-24, length + 19, 48, 11);
    ctx.fillStyle = '#D5DCE6';
    ctx.beginPath();
    ctx.arc(0, length + 24.5, 4, 0, Math.PI * 2);
    ctx.fill();

    // Stem + J-hook
    ctx.fillStyle = '#D5DCE6';
    ctx.fillRect(-4, length + 50, 8, 13);
    ctx.strokeStyle = '#D5DCE6';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, length + 80, 16, -Math.PI / 2, Math.PI * 0.9, false);
    ctx.stroke();

    const carryX = anchorX - Math.sin(-sway) * (length + CARRY_DROP);
    const carryY = Math.cos(-sway) * (length + CARRY_DROP);
    ctx.restore();

    const boltVis = clamp(1 - (p - 0.3) * 4, 0, 1);
    if (boltVis > 0.02) {
      ctx.save();
      ctx.globalAlpha = boltVis;
      if (st.carried) {
        const x = lerp(carryX, bx, st.settle);
        const y = lerp(carryY + bh / 2, by, st.settle);
        drawBolt(x, y, -sway * (1 - st.settle), st.spin);
      } else {
        drawBolt(bx, by, 0, st.spin);
      }
      ctx.restore();
    }

    if (!ready) { ready = true; onReady && onReady(); }
  }

  new IntersectionObserver(([entry]) => {
    const now = entry.isIntersecting;
    if (now && !visible) raf = requestAnimationFrame(frame);
    if (!now) cancelAnimationFrame(raf);
    visible = now;
  }).observe(stage);

  raf = requestAnimationFrame(frame);
}
