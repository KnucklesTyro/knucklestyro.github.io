/* Estúdio de QR Code compartilhado (QR genérico, PIX e WhatsApp).
   Usa qrcode-generator (MIT, Kazuhiko Arase) e desenha no canvas: cores, logo, PNG e SVG. */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var canvas = $('qr-canvas');
  if (!canvas || !window.qrcode) return;
  qrcode.stringToBytes = qrcode.stringToBytesFuncs['UTF-8'];

  var state = { text: '', fg: '#0e1526', bg: '#ffffff', logo: null, logoUrl: null, matrix: null };

  function build(text, ecl) {
    var qr = qrcode(0, ecl);
    qr.addData(text, 'Byte');
    qr.make();
    var n = qr.getModuleCount(), m = [];
    for (var r = 0; r < n; r++) { m.push([]); for (var c = 0; c < n; c++) m[r].push(qr.isDark(r, c)); }
    return m;
  }
  function lum(hex) {
    var v = hex.replace('#', ''), rgb = [0, 2, 4].map(function (i) {
      var x = parseInt(v.substr(i, 2), 16) / 255;
      return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  }
  function contrast(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }

  function logoBox(px) { // área central reservada à logo: ~22% do lado
    var s = Math.round(px * 0.22);
    return { s: s, x: Math.round((px - s) / 2), y: Math.round((px - s) / 2), pad: Math.round(s * 0.12) };
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function draw(target, px) {
    var m = state.matrix, n = m.length, quiet = 4, cell = px / (n + quiet * 2);
    target.width = px; target.height = px;
    var ctx = target.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = state.bg; ctx.fillRect(0, 0, px, px);
    ctx.fillStyle = state.fg;
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (m[r][c]) {
      var x = Math.floor((c + quiet) * cell), y = Math.floor((r + quiet) * cell);
      ctx.fillRect(x, y, Math.ceil((c + quiet + 1) * cell) - x, Math.ceil((r + quiet + 1) * cell) - y);
    }
    if (state.logo) {
      var b = logoBox(px);
      ctx.imageSmoothingEnabled = true;
      ctx.fillStyle = state.bg;
      roundRect(ctx, b.x - b.pad, b.y - b.pad, b.s + b.pad * 2, b.s + b.pad * 2, b.pad * 1.4); ctx.fill();
      var lw = state.logo.naturalWidth || state.logo.width, lh = state.logo.naturalHeight || state.logo.height;
      var k = Math.min(b.s / lw, b.s / lh), dw = lw * k, dh = lh * k;
      ctx.drawImage(state.logo, b.x + (b.s - dw) / 2, b.y + (b.s - dh) / 2, dw, dh);
    }
    return target;
  }
  function svg() {
    var m = state.matrix, n = m.length, q = 4, size = n + q * 2, d = '';
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (m[r][c]) d += 'M' + (c + q) + ' ' + (r + q) + 'h1v1h-1z';
    var out = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + size + ' ' + size + '" width="1024" height="1024" shape-rendering="crispEdges">' +
      '<rect width="100%" height="100%" fill="' + state.bg + '"/><path fill="' + state.fg + '" d="' + d + '"/>';
    if (state.logoUrl) {
      var s = size * 0.22, x = (size - s) / 2, pad = s * 0.12;
      out += '<rect x="' + (x - pad) + '" y="' + (x - pad) + '" width="' + (s + pad * 2) + '" height="' + (s + pad * 2) + '" rx="' + pad * 1.4 + '" fill="' + state.bg + '"/>' +
        '<image href="' + state.logoUrl + '" x="' + x + '" y="' + x + '" width="' + s + '" height="' + s + '" preserveAspectRatio="xMidYMid meet"/>';
    }
    return out + '</svg>';
  }

  function render() {
    var ph = $('qr-placeholder'), warn = $('qr-warn');
    UD.hide(warn);
    if (!state.text) { canvas.hidden = true; ph.hidden = false; setButtons(false); return; }
    try {
      state.matrix = build(state.text, state.logo ? 'H' : 'M');
    } catch (e) {
      canvas.hidden = true; ph.hidden = false; setButtons(false);
      UD.show(warn, 'bad', 'Texto longo demais para um QR Code. Encurte o conteúdo (limite ≈ 1.200 caracteres com logo).');
      return;
    }
    draw(canvas, 520);
    canvas.hidden = false; ph.hidden = true; setButtons(true);
    var cr = contrast(state.fg, state.bg);
    if (cr < 3) UD.show(warn, 'warn', 'Contraste baixo entre as cores (' + cr.toFixed(1) + ':1). Alguns leitores podem falhar — prefira um tom mais escuro sobre fundo claro.');
    else if (lum(state.fg) > lum(state.bg)) UD.show(warn, 'warn', 'QR Code “invertido” (claro sobre escuro) não é lido por alguns celulares antigos.');
  }
  function setButtons(on) { document.querySelectorAll('[data-qr-dl]').forEach(function (b) { b.disabled = !on; }); }

  // ---------- controles ----------
  document.querySelectorAll('.swatch[data-color]').forEach(function (sw) {
    sw.addEventListener('click', function () {
      document.querySelectorAll('.swatch').forEach(function (x) { x.setAttribute('aria-pressed', x === sw ? 'true' : 'false'); });
      state.fg = sw.getAttribute('data-color'); $('qr-fg').value = state.fg; render();
    });
  });
  $('qr-fg').addEventListener('input', function () { state.fg = this.value; document.querySelectorAll('.swatch').forEach(function (x) { x.setAttribute('aria-pressed', 'false'); }); render(); });
  $('qr-bg').addEventListener('input', function () { state.bg = this.value; render(); });
  $('qr-logo').addEventListener('change', function () {
    var f = this.files[0];
    if (!f) return;
    if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(f.type)) { UD.toast('Use uma imagem PNG, JPG, WEBP ou SVG.'); this.value = ''; return; }
    var rd = new FileReader();
    rd.onload = function () {
      var img = new Image();
      img.onload = function () {
        state.logo = img; state.logoUrl = rd.result;
        $('qr-logo-preview').innerHTML = '<img src="' + rd.result + '" alt="Logo escolhida"><button type="button" class="btn btn-ghost btn-sm" id="qr-logo-remove">Remover logo</button>';
        $('qr-logo-remove').onclick = function () { state.logo = null; state.logoUrl = null; $('qr-logo').value = ''; $('qr-logo-preview').innerHTML = ''; render(); };
        render();
      };
      img.src = rd.result;
    };
    rd.readAsDataURL(f);
  });
  document.querySelectorAll('[data-qr-dl]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (!state.matrix) return;
      var kind = b.getAttribute('data-qr-dl'), name = (document.body.getAttribute('data-qr-name') || 'qrcode');
      if (kind === 'svg') UD.download(name + '.svg', new Blob([svg()], { type: 'image/svg+xml' }));
      else {
        var c = document.createElement('canvas');
        draw(c, parseInt(kind, 10) || 1024);
        c.toBlob(function (blob) { UD.download(name + '.png', blob); }, 'image/png');
      }
    });
  });

  window.UDQR = {
    setText: function (t) { state.text = t || ''; render(); },
    getText: function () { return state.text; },
    _build: build
  };
  var src = $('qr-text');
  if (src) {
    var t;
    src.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { UDQR.setText(src.value.trim()); }, 150); });
    if (src.value.trim()) UDQR.setText(src.value.trim());
  }
  setButtons(false);
})();
