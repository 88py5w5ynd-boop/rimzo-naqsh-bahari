/* لوحة إدارة نُقش بحري — localStorage */
(function () {
  'use strict';
  var S = window.Store, $ = function (s) { return document.querySelector(s); };
  var esc = S.esc, num = S.num;
  var DATA = S.load();
  var editing = null; // id المنتج اللي بيتعدل، أو 'new'
  var pendingImg = '';

  function save() {
    var ok = S.save(DATA);
    if (!ok) {
      alert('المساحة على المتصفح امتلت. امسح صورة أو اتنين من المنتجات، أو استخدم صور أصغر.');
      return false;
    }
    return true;
  }

  /* ===== الدخول ===== */
  function isIn() { return sessionStorage.getItem('naqsh_admin') === '1'; }
  function enter() { $('#login').style.display = 'none'; $('#app').style.display = 'block'; renderAll(); }

  $('#loginBtn').addEventListener('click', function () {
    var v = $('#pw').value;
    if (window.CLOUD && window.CLOUD.has()) {
      sessionStorage.setItem('naqsh_admin', '1');
      $('#pwErr').textContent = '';
      enter();
    } else {
      $('#pwErr').textContent = 'الباسورد غلط، جرب تاني.';
    }
  });
  $('#pw').addEventListener('keydown', function (e) { if (e.key === 'Enter') $('#loginBtn').click(); });
  $('#logout').addEventListener('click', function () {
    sessionStorage.removeItem('naqsh_admin');
    location.reload();
  });

  /* ===== التبويبات ===== */
  $('#tabs').addEventListener('click', function (e) {
    var b = e.target.closest('.tab');
    if (!b) return;
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (t) { t.classList.toggle('on', t === b); });
    Array.prototype.forEach.call(document.querySelectorAll('.panel'), function (p) { p.classList.remove('on'); });
    $('#p-' + b.dataset.tab).classList.add('on');
  });

  /* ===== المنتجات ===== */
  function renderProducts() {
    var cats = S.categories(DATA);
    var html = '';
    cats.forEach(function (c) {
      var list = S.products(DATA, c.id);
      html += '<div class="box"><h3>' + esc(c.name) + ' <span class="hint">(' + list.length + ')</span></h3>';
      if (!list.length) html += '<p class="hint">مفيش منتجات في القسم ده.</p>';
      html += '<div class="list">';
      list.forEach(function (p, i) {
        var price = S.priceOf(DATA, p);
        var base = S.baseOf(p);
        var meta = num(price) + ' ' + esc(DATA.settings.currency) + (base > price ? ' (قبل: ' + num(base) + ')' : '') +
          (p.bogo ? ' · التالت هدية' : '');
        html += '<div class="item">' +
          '<div class="th">' + (p.image ? '<img src="' + p.image + '" alt="">' : esc(c.name.slice(0, 3))) + '</div>' +
          '<div><div class="nm">' + esc(p.name) + '</div><div class="meta">' + meta + '</div></div>' +
          '<div class="acts">' +
            '<button class="mini" data-up="' + esc(p.id) + '" title="لأعلى"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
            '<button class="mini" data-down="' + esc(p.id) + '" title="لأسفل"' + (i === list.length - 1 ? ' disabled' : '') + '>↓</button>' +
            '<button class="mini" data-edit="' + esc(p.id) + '" title="تعديل">✎</button>' +
            '<button class="mini del" data-del="' + esc(p.id) + '" title="مسح">✕</button>' +
          '</div></div>';
      });
      html += '</div></div>';
    });
    $('#prodList').innerHTML = html;
  }

  $('#prodList').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    var id = b.dataset.up || b.dataset.down || b.dataset.edit || b.dataset.del;
    var p = DATA.products.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    if (b.dataset.edit) { openProduct(p.id); return; }
    if (b.dataset.del) {
      if (!confirm('تمسح «' + p.name + '»؟')) return;
      DATA.products = DATA.products.filter(function (x) { return x.id !== id; });
      if (save()) renderAll();
      return;
    }
    // ترتيب داخل نفس القسم
    var sibs = S.products(DATA, p.categoryId);
    var i = sibs.indexOf(p);
    var j = b.dataset.up ? i - 1 : i + 1;
    if (j < 0 || j >= sibs.length) return;
    var other = sibs[j];
    var tmp = p.order; p.order = other.order; other.order = tmp;
    if (p.order === other.order) { p.order = j + 1; other.order = i + 1; }
    if (save()) renderProducts();
  });

  /* ===== نافذة المنتج ===== */
  function fillCats(sel, val) {
    sel.innerHTML = S.categories(DATA).map(function (c) {
      return '<option value="' + esc(c.id) + '"' + (c.id === val ? ' selected' : '') + '>' + esc(c.name) + '</option>';
    }).join('');
  }

  function openProduct(id) {
    editing = id || 'new';
    var p = id ? DATA.products.filter(function (x) { return x.id === id; })[0] : null;
    $('#mTitle').textContent = p ? 'تعديل منتج' : 'منتج جديد';
    $('#fName').value = p ? p.name : '';
    $('#fDesc').value = p ? p.desc : '';
    $('#fPrice').value = p ? p.price : '';
    $('#fDisc').value = p && p.discount ? p.discount : '';
    $('#fBogo').checked = !!(p && p.bogo);
    fillCats($('#fCat'), p ? p.categoryId : (S.categories(DATA)[0] || {}).id);
    pendingImg = p ? (p.image || '') : '';
    $('#fPv').innerHTML = pendingImg ? '<img src="' + pendingImg + '" alt="">' : '—';
    $('#fErr').textContent = '';
    $('#modalBg').classList.add('on');
  }
  function closeProduct() { $('#modalBg').classList.remove('on'); editing = null; }

  $('#addProduct').addEventListener('click', function () { openProduct(null); });
  $('#fCancel').addEventListener('click', closeProduct);
  $('#modalBg').addEventListener('click', function (e) { if (e.target === $('#modalBg')) closeProduct(); });
  $('#fImgClear').addEventListener('click', function () { pendingImg = ''; $('#fPv').innerHTML = '—'; });

  $('#fImg').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0];
    if (!f) return;
    shrink(f, function (dataUrl) {
      pendingImg = dataUrl;
      $('#fPv').innerHTML = '<img src="' + dataUrl + '" alt="">';
    });
  });

  function shrink(file, cb) {
    var fr = new FileReader();
    fr.onload = function () {
      var img = new Image();
      img.onload = function () {
        var max = 820;
        var s = Math.min(1, max / Math.max(img.width, img.height));
        var c = document.createElement('canvas');
        c.width = Math.round(img.width * s);
        c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        cb(c.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = function () { alert('الصورة مش مقروءة، جرب صورة تانية.'); };
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  }

  $('#fSave').addEventListener('click', function () {
    var name = $('#fName').value.trim();
    var price = Number($('#fPrice').value);
    if (!name) { $('#fErr').textContent = 'اكتب اسم المنتج.'; return; }
    if (!(price >= 0)) { $('#fErr').textContent = 'اكتب سعر صحيح.'; return; }
    var rec = {
      name: name,
      desc: $('#fDesc').value.trim(),
      price: price,
      categoryId: $('#fCat').value,
      discount: Math.max(0, Math.min(90, Number($('#fDisc').value) || 0)),
      bogo: $('#fBogo').checked,
      image: pendingImg
    };
    if (editing === 'new') {
      rec.id = S.uid('p');
      rec.order = (DATA.products.filter(function (x) { return x.categoryId === rec.categoryId; }).length) + 1;
      DATA.products.push(rec);
    } else {
      var p = DATA.products.filter(function (x) { return x.id === editing; })[0];
      if (p) Object.assign(p, rec);
    }
    if (save()) { closeProduct(); renderAll(); }
  });

  /* ===== الأقسام ===== */
  function renderCats() {
    var cats = S.categories(DATA);
    $('#catList').innerHTML = cats.map(function (c, i) {
      var n = DATA.products.filter(function (p) { return p.categoryId === c.id; }).length;
      return '<div class="box" style="margin-bottom:8px">' +
        '<div class="row">' +
          '<input value="' + esc(c.name) + '" data-cname="' + esc(c.id) + '" style="flex:1;min-width:120px;background:rgba(0,0,0,.35);border:1px solid var(--line);color:var(--cream);border-radius:10px;padding:9px 11px;font-family:inherit;font-size:15px">' +
          '<span class="hint">خصم القسم ٪</span>' +
          '<input type="number" min="0" max="90" value="' + (c.discount || 0) + '" data-cdisc="' + esc(c.id) + '" style="width:74px;background:rgba(0,0,0,.35);border:1px solid var(--line);color:var(--cream);border-radius:10px;padding:9px 11px;font-family:inherit">' +
          '<button class="mini" data-cup="' + esc(c.id) + '"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
          '<button class="mini" data-cdown="' + esc(c.id) + '"' + (i === cats.length - 1 ? ' disabled' : '') + '>↓</button>' +
          '<button class="mini del" data-cdel="' + esc(c.id) + '">✕</button>' +
          '<span class="hint">' + n + ' منتج</span>' +
        '</div></div>';
    }).join('');
  }

  $('#addCat').addEventListener('click', function () {
    var name = prompt('اسم القسم الجديد؟');
    if (!name || !name.trim()) return;
    DATA.categories.push({ id: S.uid('c'), name: name.trim(), order: DATA.categories.length + 1, discount: 0 });
    if (save()) renderAll();
  });

  $('#catList').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    var id = b.dataset.cup || b.dataset.cdown || b.dataset.cdel;
    var cats = S.categories(DATA);
    var c = cats.filter(function (x) { return x.id === id; })[0];
    if (!c) return;
    if (b.dataset.cdel) {
      var n = DATA.products.filter(function (p) { return p.categoryId === id; }).length;
      if (!confirm('تمسح قسم «' + c.name + '»' + (n ? ' و' + n + ' منتج جواه؟' : '؟'))) return;
      DATA.categories = DATA.categories.filter(function (x) { return x.id !== id; });
      DATA.products = DATA.products.filter(function (p) { return p.categoryId !== id; });
      if (save()) renderAll();
      return;
    }
    var i = cats.indexOf(c);
    var j = b.dataset.cup ? i - 1 : i + 1;
    if (j < 0 || j >= cats.length) return;
    var other = cats[j];
    var tmp = c.order; c.order = other.order; other.order = tmp;
    if (c.order === other.order) { c.order = j + 1; other.order = i + 1; }
    if (save()) renderAll();
  });

  $('#catList').addEventListener('change', function (e) {
    var t = e.target;
    if (t.dataset.cname) {
      var c = S.catOf(DATA, t.dataset.cname);
      if (c && t.value.trim()) { c.name = t.value.trim(); save(); }
    }
    if (t.dataset.cdisc) {
      var c2 = S.catOf(DATA, t.dataset.cdisc);
      if (c2) { c2.discount = Math.max(0, Math.min(90, Number(t.value) || 0)); save(); }
    }
    renderProducts();
  });

  window.__renderProducts = renderProducts;
  window.__renderCats = renderCats;
  window.__adminState = function () { return DATA; };
  window.__adminSave = save;

  function renderAll() {
    renderProducts();
    renderCats();
    if (window.__renderOffers) window.__renderOffers();
    if (window.__renderSettings) window.__renderSettings();
    if (window.__renderData) window.__renderData();
  }
  window.__adminRenderAll = renderAll;

  if (isIn()) enter();
})();

/* ===== العروض والإعدادات والبيانات ===== */
(function () {
  'use strict';
  var S = window.Store, $ = function (s) { return document.querySelector(s); };
  var esc = S.esc, num = S.num;
  var D = function () { return window.__adminState(); };
  var save = function () { return window.__adminSave(); };
  var refresh = function () { window.__adminRenderAll(); };

  /* ---- العروض ---- */
  function renderOffers() {
    var d = D();
    var h = '<div class="box"><h3>خصم على قسم كله</h3><div class="list">';
    S.categories(d).forEach(function (c) {
      h += '<div class="item" style="grid-template-columns:1fr 90px">' +
        '<div class="nm">' + esc(c.name) + '</div>' +
        '<input type="number" min="0" max="90" value="' + (c.discount || 0) + '" data-odisc="' + esc(c.id) + '" style="width:90px;background:rgba(0,0,0,.35);border:1px solid var(--line);color:var(--cream);border-radius:10px;padding:8px 10px;font-family:inherit">' +
        '</div>';
    });
    h += '</div></div>';

    h += '<div class="box"><h3>خصم على منتج / هدية التالت</h3><div class="list">';
    S.products(d).forEach(function (p) {
      h += '<div class="item" style="grid-template-columns:1fr 76px auto">' +
        '<div><div class="nm">' + esc(p.name) + '</div><div class="meta">' + esc(S.catName(d, p.categoryId)) + ' — ' + num(S.priceOf(d, p)) + ' ' + esc(d.settings.currency) + '</div></div>' +
        '<input type="number" min="0" max="90" value="' + (p.discount || 0) + '" data-pdisc="' + esc(p.id) + '" style="width:76px;background:rgba(0,0,0,.35);border:1px solid var(--line);color:var(--cream);border-radius:10px;padding:8px 10px;font-family:inherit">' +
        '<label class="switch"><input type="checkbox" data-pbogo="' + esc(p.id) + '"' + (p.bogo ? ' checked' : '') + '> التالت هدية</label>' +
        '</div>';
    });
    h += '</div></div>';
    $('#offersList').innerHTML = h;
  }
  window.__renderOffers = renderOffers;

  $('#offersList').addEventListener('change', function (e) {
    var t = e.target, d = D();
    if (t.dataset.odisc) {
      var c = S.catOf(d, t.dataset.odisc);
      if (c) { c.discount = Math.max(0, Math.min(90, Number(t.value) || 0)); save(); refresh(); }
    }
    if (t.dataset.pdisc) {
      var p = d.products.filter(function (x) { return x.id === t.dataset.pdisc; })[0];
      if (p) { p.discount = Math.max(0, Math.min(90, Number(t.value) || 0)); save(); refresh(); }
    }
    if (t.dataset.pbogo) {
      var p2 = d.products.filter(function (x) { return x.id === t.dataset.pbogo; })[0];
      if (p2) { p2.bogo = t.checked; save(); refresh(); }
    }
  });

  /* ---- الإعدادات ---- */
  function renderSettings() {
    var s = D().settings;
    $('#sBrand').value = s.brand || '';
    $('#sTagline').value = s.tagline || '';
    $('#sPhone').value = s.phone || '';
    $('#sWa').value = s.whatsapp || '';
    $('#sCur').value = s.currency || '';
    $('#sAddr').value = s.address || '';
    $('#sHours').value = s.hours || '';
    $('#sDeliver').value = s.deliver || '';
  }
  window.__renderSettings = renderSettings;

  $('#saveSettings').addEventListener('click', function () {
    var d = D();
    d.settings.brand = $('#sBrand').value.trim() || d.settings.brand;
    d.settings.tagline = $('#sTagline').value.trim();
    d.settings.phone = $('#sPhone').value.trim();
    d.settings.whatsapp = $('#sWa').value.replace(/[^\d]/g, '');
    d.settings.currency = $('#sCur').value.trim() || 'ج.م';
    d.settings.address = $('#sAddr').value.trim();
    d.settings.hours = $('#sHours').value.trim();
    d.settings.deliver = $('#sDeliver').value.trim();
    if (save()) { alert('اتحفظت. افتح الموقع وشوف التغيير.'); refresh(); }
  });

  $('#savePw').addEventListener('click', function () {
    var d = D(), msg = $('#pwMsg');
    if ($('#pwOld').value !== d.settings.adminPass) { msg.textContent = 'الباسورد الحالي غلط.'; return; }
    var nw = $('#pwNew').value.trim();
    if (nw.length < 4) { msg.textContent = 'الباسورد الجديد قصير (٤ حروف على الأقل).'; return; }
    d.settings.adminPass = nw;
    if (save()) { msg.textContent = 'اتغير. متنساهوش.'; $('#pwOld').value = ''; $('#pwNew').value = ''; }
  });

  /* ---- البيانات ---- */
  function renderData() {
    var raw = JSON.stringify(D());
    var kb = Math.round(raw.length / 1024);
    $('#sizeInfo').textContent = 'البيانات الحالية: ' + kb + ' كيلوبايت — ' + D().products.length + ' منتج، ' + D().categories.length + ' قسم. (حد المتصفح عادةً حوالي ٥ ميجا)';
  }
  window.__renderData = renderData;

  $('#exportBtn').addEventListener('click', function () {
    var blob = new Blob([JSON.stringify(D(), null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'naqsh-bahari-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    $('#dataMsg').textContent = 'اتصدّر الملف.';
  });

  $('#importFile').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0];
    if (!f) return;
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var d = JSON.parse(fr.result);
        if (!d || !Array.isArray(d.products) || !Array.isArray(d.categories)) throw new Error('bad');
        d.settings = Object.assign({}, S.DEFAULT.settings, d.settings || {});
        if (!S.save(d)) throw new Error('quota');
        $('#dataMsg').textContent = 'اتستورد. اللوحة هتتحدث.';
        setTimeout(function () { location.reload(); }, 700);
      } catch (err) {
        $('#dataMsg').textContent = 'الملف مش صالح أو المساحة امتلت.';
      }
    };
    fr.readAsText(f);
    e.target.value = '';
  });

  $('#resetBtn').addEventListener('click', function () {
    if (!confirm('ترجع كل حاجة للبيانات الأصلية؟ ده هيمسح المنتجات والصور اللي انت ضفتها.')) return;
    S.reset();
    location.reload();
  });

  refresh();
})();
