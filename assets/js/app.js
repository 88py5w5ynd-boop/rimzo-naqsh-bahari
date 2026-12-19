/* app.js — نقش */
window.afterBind = function () {
  var D = window.DATA, m = window.money, wa = window.waLink;

  document.getElementById('why').innerHTML = (D.why || []).map(function (w) {
    return '<div class="why"><b>' + w.title + '</b><span>' + w.text + '</span></div>';
  }).join('');

  document.getElementById('prod-grid').innerHTML = (D.products || []).map(function (p, i) {
    return '<article class="prod rv" style="transition-delay:' + (i % 4) * 60 + 'ms">' +
      '<div class="prod-img">' + (p.badge ? '<span class="badge">' + p.badge + '</span>' : '') +
      '<img src="' + p.img + '" alt="' + p.name + '" loading="lazy" width="900" height="900"></div>' +
      '<div class="prod-body"><h3>' + p.name + '</h3><p>' + p.desc + '</p>' +
      '<div class="prod-foot"><span class="price">' + m(p.price) + ' <small>ج.م</small></span>' +
      (p.unit ? '<span class="unit">' + p.unit + '</span>' : '') + '</div>' +
      '<a class="btn small" target="_blank" rel="noopener" href="' + wa('عايز أطلب: ' + p.name) + '">اطلب</a>' +
      '</div></article>';
  }).join('');

  var sel = document.getElementById('prod-select');
  if (sel) sel.innerHTML = (D.products || []).map(function (p) {
    return '<option>' + p.name + ' — ' + m(p.price) + ' ج.م</option>';
  }).join('');

  document.getElementById('steps-grid').innerHTML = (D.steps || []).map(function (s, i) {
    return '<div class="step rv" style="transition-delay:' + i * 90 + 'ms"><span class="step-n">' + s.n + '</span>' +
      '<h3>' + s.title + '</h3><p>' + s.text + '</p></div>';
  }).join('');

  document.getElementById('ship-list').innerHTML = (D.shipping || []).map(function (s) {
    return '<div class="ship-row"><span>' + s.label + '</span><b>' + (Number(s.price) ? m(s.price) + ' ج.م' : 'مجانًا') +
      '</b><small>' + (s.note || '') + '</small></div>';
  }).join('');

  document.getElementById('faq-list').innerHTML = (D.faq || []).map(function (f) {
    return '<details class="q rv"><summary>' + f.q + '</summary><p>' + f.a + '</p></details>';
  }).join('');
};
