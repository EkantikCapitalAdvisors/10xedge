/* Ascent · one portfolio, two sleeves. Share of the combined portfolio from a small
   sleeve at a high rate and a large one at 15%. Pure arithmetic, no data. */
(function () {
  var root = document.getElementById('compound-pie');
  if (!root) return;
  var A = +root.dataset.a, B = +root.dataset.b, BR = +root.dataset.brate / 100;
  var arc = root.querySelector('.xp2__a'), range = root.querySelector('input[type=range]');
  var out = function (k) { return root.querySelector('[data-out="' + k + '"]'); };
  var usd = function (v) {
    if (v >= 1e9) return '$' + (v / 1e9).toFixed(2) + 'B';
    if (v >= 1e6) return '$' + (v / 1e6).toFixed(2) + 'M';
    return '$' + Math.round(v).toLocaleString('en-US');
  };
  function draw() {
    var rateEl = root.querySelector('input[name="xp2-rate"]:checked');
    var r = +(rateEl ? rateEl.value : 100) / 100, y = +range.value;
    var a = A * Math.pow(1 + r, y), b = B * Math.pow(1 + BR, y), t = a + b;
    var pa = a / t * 100, pb = 100 - pa;
    arc.setAttribute('stroke-dasharray', pa.toFixed(2) + ' ' + pb.toFixed(2));
    var pr = function (p) { return (p < 10 ? p.toFixed(1) : Math.round(p)) + '%'; };
    out('pct').textContent = pr(pa);
    out('year').textContent = y;
    out('rate').textContent = Math.round(r * 100);
    out('aVal').textContent = usd(a);
    out('bVal').textContent = usd(b);
    out('aPct').textContent = pr(pa) + ' of the total';
    out('bPct').textContent = pr(pb) + ' of the total';
    var by = Math.log(B / A) / Math.log((1 + r) / (1 + BR));
    out('note').textContent = 'Total ' + usd(t) + '. At ' + Math.round(r * 100) + '%, the small sleeve becomes the larger one after about ' + by.toFixed(1) + ' years.';
  }
  root.addEventListener('input', draw);
  root.addEventListener('change', draw);
  draw();
})();
