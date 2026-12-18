/* نُقش بحري — المشهد ثلاثي الأبعاد (three.js) + واجهة المتجر */
import * as THREE from './assets/three.module.min.js';

const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ================= الحالة ================= */
let DATA = window.Store.load();
let activeCat = 'all';
let engraveName = (localStorage.getItem('naqsh_name') || 'مريم').slice(0, 18) || 'مريم';

/* ================= المشهد ================= */
const stage = $('#stage');
const canvas = $('#gl');
let renderer, scene, camera, mugGroup, decalTex, decalCanvas, decalCtx, spark, sparkLight, particles, pGeo, pPos, pLife;
let running = false, raf = 0;
let progress = 1, targetProgress = 1, revealStart = 0, lastPaint = 0;
let rotY = 0, rotTarget = 0, dragging = false, lastX = 0, vel = 0;
let clock, textCanvas;

const TEXT_W = 640, TEXT_H = 280;

function makeTextCanvas(name) {
  const c = document.createElement('canvas');
  c.width = TEXT_W; c.height = TEXT_H;
  const x = c.getContext('2d');
  x.clearRect(0, 0, TEXT_W, TEXT_H);
  // مقاس الخط على حسب طول الاسم: الأسماء القصيرة تكبر عشان تبان
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.font = '700 100px Aref, Cairo, serif';
  const w100 = x.measureText(name).width || 1;
  let size = Math.round(100 * (TEXT_W * 0.72) / w100);
  size = Math.max(84, Math.min(248, size));
  x.font = '700 ' + size + 'px Aref, Cairo, serif';
  // ظل الحفر (الجزء الغائر)
  x.fillStyle = 'rgba(38,26,10,.55)';
  x.fillText(name, TEXT_W / 2 + 2.5, TEXT_H / 2 + 3.5, TEXT_W * 0.92);
  // الحافة اللامعة
  x.fillStyle = 'rgba(255,246,220,.30)';
  x.fillText(name, TEXT_W / 2 - 2, TEXT_H / 2 - 2.5, TEXT_W * 0.92);
  // قلب الحفر الذهبي
  const g = x.createLinearGradient(0, TEXT_H * 0.2, 0, TEXT_H * 0.85);
  g.addColorStop(0, '#f3dda6');
  g.addColorStop(.5, '#c99f52');
  g.addColorStop(1, '#8e6b2c');
  x.fillStyle = g;
  x.fillText(name, TEXT_W / 2, TEXT_H / 2, TEXT_W * 0.92);
  return c;
}

function paintDecal(p) {
  if (!decalCtx) return;
  const w = TEXT_W, h = TEXT_H;
  decalCtx.clearRect(0, 0, w, h);
  if (p > 0.001) {
    // الحفر بيظهر من اليمين للشمال (عربي)
    const cut = w * Math.min(1, p);
    decalCtx.save();
    decalCtx.beginPath();
    decalCtx.rect(w - cut, 0, cut, h);
    decalCtx.clip();
    decalCtx.drawImage(textCanvas, 0, 0);
    decalCtx.restore();
    // وهج على طرف الحفر
    if (p < 0.995) {
      const fx = w - cut;
      const grd = decalCtx.createLinearGradient(fx - 46, 0, fx + 8, 0);
      grd.addColorStop(0, 'rgba(255,214,140,0)');
      grd.addColorStop(1, 'rgba(255,226,170,.55)');
      decalCtx.fillStyle = grd;
      decalCtx.fillRect(fx - 46, h * 0.18, 54, h * 0.64);
    }
  }
  decalTex.needsUpdate = true;
}

function buildScene() {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
  camera.position.set(0, 0.72, 3.15);
  camera.lookAt(0, 0.52, 0);

  // إضاءة: قليلة وخفيفة
  scene.add(new THREE.HemisphereLight(0xcfe6e2, 0x2a2118, 1.15));
  const key = new THREE.DirectionalLight(0xfff2dc, 2.1);
  key.position.set(-2.4, 3.2, 2.6);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x8fd8c8, 0.9);
  rim.position.set(2.6, 1.4, -2.2);
  scene.add(rim);

  mugGroup = new THREE.Group();
  mugGroup.position.y = -0.5;
  scene.add(mugGroup);

  // قاعدة خشب
  const wood = new THREE.Mesh(
    new THREE.CylinderGeometry(1.02, 1.06, 0.09, 44),
    new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 0.85, metalness: 0.05 })
  );
  wood.position.y = -0.045;
  mugGroup.add(wood);

  // جسم المج (LatheGeometry — پولي قليل)
  const pts = [
    [0.001, 0], [0.52, 0], [0.60, 0.015], [0.63, 0.06], [0.665, 0.16],
    [0.695, 0.62], [0.715, 0.95], [0.72, 1.0], [0.675, 1.0],
    [0.665, 0.94], [0.645, 0.62], [0.615, 0.18], [0.55, 0.1], [0.001, 0.1]
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const body = new THREE.Mesh(
    new THREE.LatheGeometry(pts, 48),
    new THREE.MeshStandardMaterial({ color: 0xefe6d4, roughness: 0.44, metalness: 0.04, side: THREE.DoubleSide })
  );
  mugGroup.add(body);

  // اليد
  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.27, 0.068, 9, 26, Math.PI * 1.45),
    new THREE.MeshStandardMaterial({ color: 0xe9dfcc, roughness: 0.48, metalness: 0.03 })
  );
  handle.position.set(0.7, 0.6, 0);
  handle.rotation.z = -Math.PI * 0.725;
  mugGroup.add(handle);

  // شريط الحفر المنحني على وش المج
  decalCanvas = document.createElement('canvas');
  decalCanvas.width = TEXT_W; decalCanvas.height = TEXT_H;
  decalCtx = decalCanvas.getContext('2d');
  decalTex = new THREE.CanvasTexture(decalCanvas);
  decalTex.colorSpace = THREE.SRGBColorSpace;
  decalTex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const R = 0.736, ARC = 1.62;
  const decal = new THREE.Mesh(
    new THREE.CylinderGeometry(R, R, 0.52, 26, 1, true, -ARC / 2, ARC),
    new THREE.MeshStandardMaterial({
      map: decalTex, transparent: true, roughness: 0.42, metalness: 0.35,
      emissive: 0x3a2a10, emissiveIntensity: 0.55, depthWrite: false
    })
  );
  decal.position.y = 0.6;
  mugGroup.add(decal);

  // رأس الحفر (نقطة ضوء صغيرة)
  spark = new THREE.Mesh(
    new THREE.SphereGeometry(0.016, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe6b0 })
  );
  spark.position.set(0, 0.6, R + 0.01);
  spark.visible = false;
  mugGroup.add(spark);
  sparkLight = new THREE.PointLight(0xffcf8a, 0.0, 1.4, 2);
  sparkLight.position.copy(spark.position);
  mugGroup.add(sparkLight);

  // شرارات الحفر
  const N = 70;
  pGeo = new THREE.BufferGeometry();
  pPos = new Float32Array(N * 3);
  pLife = new Float32Array(N);
  for (let i = 0; i < N; i++) { pPos[i * 3 + 1] = -999; pLife[i] = 0; }
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  particles = new THREE.Points(pGeo, new THREE.PointsMaterial({
    color: 0xffd89a, size: 0.026, transparent: true, opacity: 0.95,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true
  }));
  mugGroup.add(particles);

  // ظل ناعم تحت القاعدة
  const sc = document.createElement('canvas'); sc.width = sc.height = 128;
  const sx = sc.getContext('2d');
  const rg = sx.createRadialGradient(64, 64, 4, 64, 64, 62);
  rg.addColorStop(0, 'rgba(0,0,0,.55)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
  sx.fillStyle = rg; sx.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.1, 3.1),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.1;
  scene.add(shadow);

  clock = new THREE.Clock();
  resize();
  renderer.render(scene, camera);
  stage.classList.add('ready');
}

function resize() {
  if (!renderer) return;
  const r = stage.getBoundingClientRect();
  const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < 420 ? 46 : 38;
  if (mugGroup) mugGroup.scale.setScalar(w < 480 ? 0.88 : 1);
  camera.updateProjectionMatrix();
}

/* حلقة الرسم */
function frame() {
  raf = requestAnimationFrame(frame);
  const t = clock.getElapsedTime();

  // الحفر التدريجي
  if (progress < 1) {
    const k = reduceMotion ? 1 : Math.min(1, (performance.now() - revealStart) / 2100);
    progress = k;
    const ease = 1 - Math.pow(1 - progress, 3);
    // نقلل رفع التكستشر: مرة كل ٤٥ مللي ثانية
    if (performance.now() - lastPaint > 45 || progress >= 1) { paintDecal(ease); lastPaint = performance.now(); }
    const R = 0.736, ARC = 1.62;
    const ang = ARC / 2 - ARC * ease;
    spark.position.set(Math.sin(ang) * (R + 0.012), 0.6, Math.cos(ang) * (R + 0.012));
    spark.visible = true;
    sparkLight.intensity = 1.6;
    if (progress < 0.98) emitSparkles();
    if (progress >= 1) { progress = 1; paintDecal(1); spark.visible = false; sparkLight.intensity = 0; }
  }

  // دورة هادية + سحب المستخدم
  if (!dragging) {
    vel *= 0.94;
    rotTarget += vel;
    if (!reduceMotion) rotTarget += Math.sin(t * 0.28) * 0.0009;
    rotTarget = Math.max(-0.95, Math.min(0.95, rotTarget * 0.999));
  }
  rotY += (rotTarget - rotY) * 0.12;
  mugGroup.rotation.y = rotY;

  updateSparkles();
  renderer.render(scene, camera);
}

function emitSparkles() {
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < pLife.length; j++) {
      if (pLife[j] <= 0) {
        pPos[j * 3] = spark.position.x + (Math.random() - 0.5) * 0.03;
        pPos[j * 3 + 1] = spark.position.y + (Math.random() - 0.5) * 0.06;
        pPos[j * 3 + 2] = spark.position.z + (Math.random() - 0.5) * 0.03;
        pLife[j] = 0.5 + Math.random() * 0.4;
        break;
      }
    }
  }
}

function updateSparkles() {
  let any = false;
  for (let j = 0; j < pLife.length; j++) {
    if (pLife[j] > 0) {
      pLife[j] -= 0.016;
      pPos[j * 3 + 1] += 0.0035;
      any = true;
      if (pLife[j] <= 0) pPos[j * 3 + 1] = -999;
    }
  }
  if (any) pGeo.attributes.position.needsUpdate = true;
}

function startReveal() {
  textCanvas = makeTextCanvas(engraveName);
  progress = 0; revealStart = performance.now();
  paintDecal(0);
  if (reduceMotion) { progress = 1; paintDecal(1); }
  start();
}

function start() {
  if (running) return;
  running = true;
  clock.start();
  frame();
}
function stop() {
  running = false;
  cancelAnimationFrame(raf);
}

/* سحب بإيد المستخدم */
function bindDrag() {
  const down = (e) => {
    dragging = true; lastX = e.clientX; vel = 0;
    canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
  };
  const move = (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    rotTarget = Math.max(-0.95, Math.min(0.95, rotTarget + dx * 0.006));
    vel = dx * 0.0035;
  };
  const up = () => { dragging = false; };
  canvas.addEventListener('pointerdown', down);
  window.addEventListener('pointermove', move, { passive: true });
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
}

/* تشغيل/إيقاف حسب ظهور المشهد */
function bindVisibility() {
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => {
      es.forEach((e) => { e.isIntersecting ? start() : stop(); });
    }, { threshold: 0.05 }).observe(stage);
  }
  document.addEventListener('visibilitychange', () => {
    document.hidden ? stop() : (stage.getBoundingClientRect().top < window.innerHeight ? start() : null);
  });
  window.addEventListener('resize', () => { resize(); }, { passive: true });
  window.addEventListener('orientationchange', () => setTimeout(resize, 250));
}

/* ================= تشغيل ================= */
function boot3D() {
  let ok = false;
  try {
    const test = document.createElement('canvas');
    ok = !!(window.WebGLRenderingContext && (test.getContext('webgl2') || test.getContext('webgl')));
  } catch (e) { ok = false; }
  if (!ok) { stage.classList.add('no-webgl'); $('#fbName').textContent = engraveName; return; }
  try {
    buildScene();
    bindDrag();
    bindVisibility();
    startReveal();
    window.__gl = 'ready';
  } catch (err) {
    window.__errs.push('gl:' + (err && err.message));
    stage.classList.add('no-webgl');
    $('#fbName').textContent = engraveName;
  }
}

if (document.fonts && document.fonts.load) {
  Promise.race([
    Promise.all([document.fonts.load('700 200px Aref'), document.fonts.ready]),
    new Promise((r) => setTimeout(r, 1200))
  ]).then(boot3D).catch(boot3D);
} else {
  boot3D();
}

/* الاسم من الهيرو */
window.__setEngraveName = function (name) {
  engraveName = (name || '').trim().slice(0, 18) || 'مريم';
  localStorage.setItem('naqsh_name', engraveName);
  $('#fbName') && ($('#fbName').textContent = engraveName);
  if (stage.classList.contains('no-webgl')) return;
  if (scene) startReveal();
};

/* ================= واجهة المتجر ================= */
const toastEl = $('#toast');
function toast(msg) {
  toastEl.firstElementChild.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => toastEl.classList.remove('show'), 1900);
}
const esc = window.Store.esc, num = window.Store.num;

function applySettings() {
  const s = DATA.settings;
  document.title = s.brand + ' — هدايا مخصصة بالاسم في إسكندرية';
  const wa = window.Store.waLink(s.whatsapp, 'السلام عليكم، عايز أستفسر عن الحفر بالاسم من ' + s.brand);
  ['waTop', 'waHero', 'ftrWa'].forEach((id) => { const el = $('#' + id); if (el) el.href = wa; });
  const ph = $('#ftrPhone');
  if (ph) { ph.textContent = s.phone; ph.href = 'tel:' + String(s.phone).replace(/\D/g, ''); }
  $('#ftrAddress').textContent = s.address;
  $('#ftrHours').textContent = s.hours;
  $('#ftrDeliver').textContent = s.deliver;
  $('#ftrTag').textContent = s.tagline + ' — بنحفر الأسماء على حاجات تفضل معاك.';
  $('#yr').textContent = new Date().getFullYear();
}

/* رسم مبدئي بسيط لكل قسم (SVG خفيف) */
function phSvg(cat, name) {
  const t = esc(name || 'اسمك');
  const base = '<text x="110" y="%y%" text-anchor="middle" font-family="Aref, serif" font-size="26" fill="#c9a45c" opacity=".95">' + t + '</text>';
  if (cat === 'frames') {
    return '<svg viewBox="0 0 220 150" width="100%" height="100%" preserveAspectRatio="xMidYMid meet"><rect x="26" y="14" width="168" height="122" rx="6" fill="none" stroke="#7c6540" stroke-width="7"/><rect x="40" y="28" width="140" height="94" rx="3" fill="#16262a"/>' + base.replace('%y%', '84') + '</svg>';
  }
  if (cat === 'photo') {
    return '<svg viewBox="0 0 220 150" width="100%" height="100%" preserveAspectRatio="xMidYMid meet"><rect x="18" y="20" width="88" height="110" rx="4" fill="none" stroke="#7c6540" stroke-width="6"/><rect x="114" y="20" width="88" height="110" rx="4" fill="none" stroke="#7c6540" stroke-width="6"/><rect x="27" y="29" width="70" height="92" fill="#16262a"/><rect x="123" y="29" width="70" height="92" fill="#16262a"/>' + base.replace('%y%', '82') + '</svg>';
  }
  if (cat === 'trophy') {
    return '<svg viewBox="0 0 220 150" width="100%" height="100%" preserveAspectRatio="xMidYMid meet"><path d="M110 12 178 30v42c0 34-30 56-68 66-38-10-68-32-68-66V30Z" fill="none" stroke="#7c6540" stroke-width="5"/><path d="M86 138h48l-6 12H92Z" fill="#7c6540"/>' + base.replace('%y%', '78') + '</svg>';
  }
  return '<svg viewBox="0 0 220 150" width="100%" height="100%" preserveAspectRatio="xMidYMid meet"><path d="M172 52h16a18 18 0 0 1 0 36h-16" fill="none" stroke="#8d7f66" stroke-width="9" stroke-linecap="round"/><rect x="52" y="30" width="120" height="106" rx="12" fill="#e6dcc8"/><ellipse cx="112" cy="32" rx="60" ry="9" fill="#f6efdf"/><ellipse cx="112" cy="32" rx="51" ry="6.5" fill="#9a8b70" opacity=".55"/>' + base.replace('%y%', '92') + '</svg>';
}

function renderChips() {
  const cats = window.Store.categories(DATA);
  const all = [{ id: 'all', name: 'الكل' }].concat(cats);
  $('#chips').innerHTML = all.map((c) =>
    '<button class="chip" data-cat="' + esc(c.id) + '" aria-pressed="' + (activeCat === c.id) + '">' + esc(c.name) + '</button>'
  ).join('');
}

function renderGrid() {
  const list = window.Store.products(DATA, activeCat);
  const s = DATA.settings;
  if (!list.length) {
    $('#grid').innerHTML = '<div class="empty" style="grid-column:1/-1">مفيش منتجات في القسم ده لسه.</div>';
    return;
  }
  $('#grid').innerHTML = list.map((p) => {
    const price = window.Store.priceOf(DATA, p);
    const base = window.Store.baseOf(p);
    const off = base > price ? Math.round((1 - price / base) * 100) : 0;
    const badge = off ? '<span class="badge">خصم ' + off + '٪</span>' : (p.bogo ? '<span class="badge gift">التالت هدية</span>' : '');
    const media = p.image
      ? '<img src="' + p.image + '" alt="' + esc(p.name) + '" loading="lazy">'
      : '<div class="card-ph">' + phSvg(p.categoryId, engraveName) + '</div>';
    return '<article class="card">' +
      '<div class="card-img">' + media + badge + '</div>' +
      '<div class="card-body">' +
        '<span class="card-cat">' + esc(window.Store.catName(DATA, p.categoryId)) + '</span>' +
        '<h3>' + esc(p.name) + '</h3>' +
        '<p class="desc">' + esc(p.desc) + '</p>' +
        '<div class="price-row">' +
          '<span class="price">' + num(price) + ' <small>' + esc(s.currency) + '</small></span>' +
          (off ? '<span class="price-old">' + num(base) + '</span>' : '') +
          (p.bogo ? '<span class="price-old" style="text-decoration:none;color:#5ad19a">٣ بـ ٢</span>' : '') +
          '<button class="add" data-add="' + esc(p.id) + '" aria-label="أضف للسلة">+</button>' +
        '</div>' +
      '</div></article>';
  }).join('');
}

/* ===== السلة ===== */
const cust = JSON.parse(localStorage.getItem('naqsh_cust') || '{}');
function saveCust() { localStorage.setItem('naqsh_cust', JSON.stringify(cust)); }

function renderCart() {
  const t = window.Store.totals(DATA);
  const s = DATA.settings;
  const body = $('#cartBody'), foot = $('#cartFoot');
  if (!t.lines.length) {
    body.innerHTML = '<div class="empty">السلة فاضية… اختار حاجة من اللي فوق وارجع هنا.</div>';
    foot.innerHTML = '<button class="btn btn-ghost" id="goShop">اتفرج على المنتجات</button>';
    $('#goShop').onclick = () => { closeCart(); location.hash = '#shop'; };
  } else {
    body.innerHTML = t.lines.map((l) =>
      '<div class="ci">' +
        '<div class="ci-img">' + (l.p.image ? '<img src="' + l.p.image + '" alt="">' : esc((l.p.name || '').slice(0, 4))) + '</div>' +
        '<div><div class="ci-n">' + esc(l.p.name) + '</div><div class="ci-p">' + num(l.unit) + ' ' + esc(s.currency) +
          (l.free ? ' · ' + l.free + ' هدية' : '') + '</div></div>' +
        '<div class="ci-q"><button data-q="-" data-id="' + esc(l.p.id) + '">−</button><span>' + l.qty + '</span><button data-q="+" data-id="' + esc(l.p.id) + '">+</button></div>' +
      '</div>'
    ).join('');
    foot.innerHTML =
      '<div class="trow"><span>المجموع</span><span>' + num(t.sub) + ' ' + esc(s.currency) + '</span></div>' +
      (t.gift ? '<div class="trow"><span>هدايا</span><span class="save">− ' + num(t.gift) + ' ' + esc(s.currency) + '</span></div>' : '') +
      '<div class="trow total"><span>الإجمالي</span><span>' + num(t.total) + ' ' + esc(s.currency) + '</span></div>' +
      '<input id="cName" placeholder="اسمك (اختياري)" value="' + esc(cust.name || '') + '">' +
      '<input id="cGift" placeholder="الاسم اللي هيتحفر" value="' + esc(cust.nameOnGift || engraveName) + '">' +
      '<textarea id="cNote" placeholder="ملاحظات: المناسبة، الميعاد، مكان الاستلام" style="min-height:56px;background:rgba(0,0,0,.35);border:1px solid var(--line);color:var(--cream);border-radius:10px;padding:9px 11px;font-family:inherit;font-size:14px">' + esc(cust.note || '') + '</textarea>' +
      '<button class="btn btn-wa" id="sendOrder">ابعت الطلب على واتساب</button>' +
      '<div class="hint" style="text-align:center">الأسعار للديمو — السعر النهائي على واتساب بعد التصميم</div>';
    $('#sendOrder').onclick = () => {
      cust.name = $('#cName').value.trim();
      cust.nameOnGift = $('#cGift').value.trim();
      cust.note = $('#cNote').value.trim();
      saveCust();
      const text = window.Store.orderText(DATA, cust);
      window.open(window.Store.waLink(DATA.settings.whatsapp, text), '_blank');
    };
  }
  const n = window.Store.cartCount();
  const cc = $('#cartCount');
  cc.hidden = n === 0;
  cc.textContent = n;
  $('#mCount').textContent = n ? '(' + n + ')' : '';
}

function openCart() { renderCart(); $('#drawer').classList.add('on'); $('#overlay').classList.add('on'); }
function closeCart() { $('#drawer').classList.remove('on'); $('#overlay').classList.remove('on'); }

/* ===== الأحداث ===== */
function bindUI() {
  $('#chips').addEventListener('click', (e) => {
    const b = e.target.closest('[data-cat]');
    if (!b) return;
    activeCat = b.dataset.cat;
    renderChips(); renderGrid();
  });

  $('#grid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-add]');
    if (!b) return;
    window.Store.addToCart(b.dataset.add, 1);
    b.classList.add('done'); b.textContent = '✓';
    setTimeout(() => { b.classList.remove('done'); b.textContent = '+'; }, 900);
    renderCart();
    toast('اتضاف للسلة');
  });

  $('#cartBody').addEventListener('click', (e) => {
    const b = e.target.closest('[data-q]');
    if (!b) return;
    window.Store.addToCart(b.dataset.id, b.dataset.q === '+' ? 1 : -1);
    renderCart();
  });

  $('#cartBtn').onclick = openCart;
  $('#mCart').onclick = openCart;
  $('#closeCart').onclick = closeCart;
  $('#overlay').onclick = closeCart;
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeCart(); });

  const input = $('#nameInput');
  input.value = engraveName;
  const apply = () => window.__setEngraveName(input.value);
  $('#engraveBtn').onclick = () => { apply(); renderGrid(); toast('بيتحفر قدامك…'); };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { apply(); renderGrid(); } });
  let dbt;
  input.addEventListener('input', () => { clearTimeout(dbt); dbt = setTimeout(() => { apply(); }, 550); });
}

applySettings();
renderChips();
renderGrid();
renderCart();
bindUI();
window.__ui = 'ready';
