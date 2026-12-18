/* نُقش بحري — طبقة البيانات (localStorage) */
(function (global) {
  'use strict';
  var KEY = 'naqsh_store_v2';
  var CART_KEY = 'naqsh_cart_v2';

  var DEFAULT = {
    version: 2,
    settings: {
      brand: 'نُقش بحري',
      tagline: 'حَرفة إسكندرية بالاسم',
      phone: '0100 0000 0000',
      whatsapp: '201000000000',
      address: 'ورشة نُقش بحري — الأنفوشي، إسكندرية',
      hours: 'كل يوم من ١١ الصبح لـ ٩ بالليل — الجمعة إجازة',
      currency: 'ج.م',
      adminPass: 'naqsh2026',
      deliver: 'استلام من الورشة أو توصيل داخل إسكندرية، وشحن لكل المحافظات.'
    },
    categories: [
      { id: 'mugs', name: 'مجات', order: 1, discount: 0 },
      { id: 'frames', name: 'براويز', order: 2, discount: 0 },
      { id: 'photo', name: 'إطارات', order: 3, discount: 0 },
      { id: 'trophy', name: 'دروع وميداليات', order: 4, discount: 10 }
    ],
    products: [
      { id: 'p1', name: 'مج سيراميك — اسم محفور', desc: 'مج أبيض بحفر دقيق للاسم، يفضل مع الغسيل المتكرر.', price: 250, categoryId: 'mugs', order: 1, discount: 0, bogo: false, image: '' },
      { id: 'p2', name: 'مج بحرف مزخرف', desc: 'حرف واحد بحفر مزخرف داخل دايرة، مناسب كهدية سريعة.', price: 220, categoryId: 'mugs', order: 2, discount: 0, bogo: true, image: '' },
      { id: 'p3', name: 'طقم مج وزوجته', desc: 'مجين بحفر اسمين، بيتغلفوا في علبة كرتون أنيقة.', price: 520, categoryId: 'mugs', order: 3, discount: 0, bogo: false, image: '' },
      { id: 'p4', name: 'برواز خشب بحفر الاسم', desc: 'برواز خشب زان بحفر الاسم والتاريخ على الحرف.', price: 450, categoryId: 'frames', order: 1, discount: 0, bogo: false, image: '' },
      { id: 'p5', name: 'برواز تخرج', desc: 'برواز بحفر الاسم والكلية وسنة التخرج.', price: 520, categoryId: 'frames', order: 2, discount: 0, bogo: false, image: '' },
      { id: 'p6', name: 'إطار صور بحفر على الحرف', desc: 'إطار خشبي بحفر الاسم والمناسبة، بياخد مقاس ١٥×٢٠.', price: 380, categoryId: 'photo', order: 1, discount: 0, bogo: false, image: '' },
      { id: 'p7', name: 'إطار مزدوج', desc: 'إطار لصورتين بحفر الاسم في النص.', price: 460, categoryId: 'photo', order: 2, discount: 0, bogo: false, image: '' },
      { id: 'p8', name: 'درع تكريم', desc: 'درع أكريليك بقاعدة خشب، بحفر الاسم والجهة.', price: 650, categoryId: 'trophy', order: 1, discount: 0, bogo: false, image: '' },
      { id: 'p9', name: 'ميدالية بحفر الاسم', desc: 'ميدالية معدنية بحفر الاسم والمركز، بعلبة مخملية.', price: 180, categoryId: 'trophy', order: 2, discount: 0, bogo: false, image: '' },
      { id: 'p10', name: 'طقم ٣ دروع', desc: 'ثلاث دروع صغيرة بحفر الأسماء، للمسابقات والفرق.', price: 1500, categoryId: 'trophy', order: 3, discount: 0, bogo: false, image: '' }
    ]
  };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function uid(p) { return (p || 'id') + Math.random().toString(36).slice(2, 8); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(n) {
    n = Number(n) || 0;
    return (Math.round(n * 100) / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function load() {
    var raw;
    try { raw = localStorage.getItem(KEY); } catch (e) { raw = null; }
    if (!raw) return clone(DEFAULT);
    try {
      var d = JSON.parse(raw);
      if (!d || !Array.isArray(d.products) || !Array.isArray(d.categories)) return clone(DEFAULT);
      d.settings = Object.assign(clone(DEFAULT.settings), d.settings || {});
      return d;
    } catch (e) { return clone(DEFAULT); }
  }

  function save(data) {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      return false;
    }
  }

  function reset() {
    try { localStorage.removeItem(KEY); localStorage.removeItem(CART_KEY); } catch (e) {}
    return clone(DEFAULT);
  }

  function categories(data) {
    return data.categories.slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
  }
  function catName(data, id) {
    var c = data.categories.filter(function (x) { return x.id === id; })[0];
    return c ? c.name : '';
  }
  function catOf(data, id) {
    return data.categories.filter(function (x) { return x.id === id; })[0] || null;
  }
  function products(data, catId) {
    var list = data.products.slice().sort(function (a, b) {
      var ca = (catOf(data, a.categoryId) || {}).order || 0;
      var cb = (catOf(data, b.categoryId) || {}).order || 0;
      if (ca !== cb) return ca - cb;
      return (a.order || 0) - (b.order || 0);
    });
    if (catId && catId !== 'all') list = list.filter(function (p) { return p.categoryId === catId; });
    return list;
  }

  /* سعر البيع بعد الخصم: خصم المنتج، وإلا خصم القسم */
  function priceOf(data, p) {
    var base = Number(p.price) || 0;
    var pct = Number(p.discount) || 0;
    if (!pct) {
      var c = catOf(data, p.categoryId);
      pct = c ? Number(c.discount) || 0 : 0;
    }
    pct = Math.max(0, Math.min(90, pct));
    return Math.round(base * (1 - pct / 100));
  }
  function baseOf(p) { return Number(p.price) || 0; }

  /* ===== السلة ===== */
  function getCart() {
    try {
      var d = JSON.parse(localStorage.getItem(CART_KEY) || '{}');
      return d && typeof d === 'object' ? d : {};
    } catch (e) { return {}; }
  }
  function setCart(c) {
    try { localStorage.setItem(CART_KEY, JSON.stringify(c)); } catch (e) {}
  }
  function addToCart(id, n) {
    var c = getCart();
    c[id] = Math.max(0, (Number(c[id]) || 0) + (n || 1));
    if (!c[id]) delete c[id];
    setCart(c);
    return c;
  }
  function cartCount() {
    var c = getCart(), t = 0;
    for (var k in c) t += Number(c[k]) || 0;
    return t;
  }

  /* يحسب السطور والإجمالي، ويطبق «اشترِ ٢ والتالت هدية» */
  function totals(data) {
    var c = getCart(), lines = [], sub = 0, gift = 0;
    Object.keys(c).forEach(function (id) {
      var p = data.products.filter(function (x) { return x.id === id; })[0];
      var qty = Number(c[id]) || 0;
      if (!p || qty <= 0) return;
      var unit = priceOf(data, p);
      var lineSub = unit * qty;
      var free = 0;
      if (p.bogo) free = Math.floor(qty / 3);
      var freeVal = free * unit;
      lines.push({ p: p, qty: qty, unit: unit, free: free, line: lineSub - freeVal });
      sub += lineSub;
      gift += freeVal;
    });
    return { lines: lines, sub: sub, gift: gift, total: sub - gift };
  }

  function orderText(data, customer) {
    var t = totals(data), s = data.settings;
    var L = [];
    L.push('طلب جديد من موقع ' + s.brand);
    L.push('');
    t.lines.forEach(function (l) {
      L.push('• ' + l.p.name + ' × ' + l.qty + ' — ' + num(l.unit * l.qty) + ' ' + s.currency + (l.free ? ' (فيه ' + l.free + ' هدية)' : ''));
    });
    if (t.gift) L.push('الهدايا: -' + num(t.gift) + ' ' + s.currency);
    L.push('');
    L.push('الإجمالي: ' + num(t.total) + ' ' + s.currency);
    if (customer && customer.name) L.push('الاسم: ' + customer.name);
    if (customer && customer.nameOnGift) L.push('الاسم اللي هيتحفر: ' + customer.nameOnGift);
    if (customer && customer.note) L.push('ملاحظات: ' + customer.note);
    return L.join('\n');
  }

  function waLink(number, text) {
    var n = String(number || '').replace(/\D/g, '');
    return 'https://wa.me/' + n + '?text=' + encodeURIComponent(text);
  }

  global.Store = {
    KEY: KEY, DEFAULT: DEFAULT,
    load: load, save: save, reset: reset, clone: clone, uid: uid, esc: esc, num: num,
    categories: categories, catName: catName, catOf: catOf, products: products,
    priceOf: priceOf, baseOf: baseOf,
    getCart: getCart, setCart: setCart, addToCart: addToCart, cartCount: cartCount,
    totals: totals, orderText: orderText, waLink: waLink
  };
})(window);
