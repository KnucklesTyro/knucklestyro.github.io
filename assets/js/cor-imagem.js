/* Pegar cor de imagem: clique num ponto e veja HEX, RGB, CMYK e HSL. Tudo local (canvas). */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  if (!$('pk-stage')) return;

  var MAX_SIDE = 8000;           // imagens maiores são reduzidas (memória do celular)
  var stage = $('pk-stage'), drop = $('pk-drop'), input = $('pk-file');
  var view = $('pk-view'), vctx = view.getContext('2d');
  var loupe = $('pk-loupe'), lctx = loupe.getContext('2d');
  var mark = $('pk-mark');
  var src = document.createElement('canvas'), sctx = src.getContext('2d', { willReadFrequently: true });
  var W = 0, H = 0, data = null, picked = null, history = [], sample = 1, fileName = '';

  // ---------- conversões ----------
  var hex2 = function (n) { return (n < 16 ? '0' : '') + n.toString(16); };
  function toHex(c) { return ('#' + hex2(c[0]) + hex2(c[1]) + hex2(c[2])).toUpperCase(); }
  function toCmyk(c) {
    var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, k = 1 - Math.max(r, g, b);
    if (k >= 1) return [0, 0, 0, 100];
    return [(1 - r - k) / (1 - k), (1 - g - k) / (1 - k), (1 - b - k) / (1 - k), k].map(function (v) { return Math.round(v * 100); });
  }
  function toHsl(c) {
    var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, max = Math.max(r, g, b), min = Math.min(r, g, b);
    var h = 0, s = 0, l = (max + min) / 2, d = max - min;
    if (d) {
      s = d / (1 - Math.abs(2 * l - 1));
      h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h = Math.round(h * 60); if (h < 0) h += 360;
    }
    return [h, Math.round(s * 100), Math.round(l * 100)];
  }
  function formats(c) {
    var k = toCmyk(c), h = toHsl(c);
    return {
      hex: toHex(c),
      rgb: 'rgb(' + c[0] + ', ' + c[1] + ', ' + c[2] + ')',
      cmyk: 'cmyk(' + k[0] + '%, ' + k[1] + '%, ' + k[2] + '%, ' + k[3] + '%)',
      hsl: 'hsl(' + h[0] + ', ' + h[1] + '%, ' + h[2] + '%)'
    };
  }
  // texto legível sobre a cor (preto ou branco)
  function ink(c) { return (c[0] * 299 + c[1] * 587 + c[2] * 114) / 1000 > 150 ? '#0e1526' : '#ffffff'; }

  // ---------- carregar imagem ----------
  function load(blob, name) {
    if (!blob || !/^image\//.test(blob.type || '')) { UD.show($('pk-status'), 'bad', 'Esse arquivo não é uma imagem. Use JPG, PNG, WebP, GIF, BMP ou SVG.'); return; }
    var url = URL.createObjectURL(blob), img = new Image();
    img.onload = function () { fileName = name || 'imagem colada'; useImage(img); URL.revokeObjectURL(url); };
    img.onerror = function () { URL.revokeObjectURL(url); UD.show($('pk-status'), 'bad', 'Não foi possível abrir essa imagem. Formatos como HEIC (fotos de iPhone) podem não abrir em todos os navegadores: tente exportar como JPG.'); };
    img.src = url;
  }
  function useImage(img) {
    var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    if (!w || !h) { w = 800; h = 600; }   // SVG sem tamanho
    var scale = Math.min(1, MAX_SIDE / Math.max(w, h));
    W = Math.max(1, Math.round(w * scale)); H = Math.max(1, Math.round(h * scale));
    src.width = W; src.height = H;
    sctx.clearRect(0, 0, W, H);
    sctx.drawImage(img, 0, 0, W, H);
    data = sctx.getImageData(0, 0, W, H).data;
    view.width = W; view.height = H;
    vctx.drawImage(src, 0, 0);
    stage.classList.add('has-img');
    drop.hidden = true; view.hidden = false; mark.hidden = true;
    $('pk-info').textContent = fileName + ' · ' + W + ' × ' + H + ' px' + (scale < 1 ? ' (reduzida para caber na memória)' : '');
    UD.hide($('pk-status'));
    $('pk-tip').hidden = false;
    palette();
    UD.track('carregar_imagem', null, { ferramenta: 'cor-imagem' });
  }

  // ---------- ler cor ----------
  function colorAt(x, y) {
    var r = Math.floor(sample / 2), t = [0, 0, 0], n = 0, a = 0;
    for (var yy = y - r; yy <= y + r; yy++) for (var xx = x - r; xx <= x + r; xx++) {
      if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
      var i = (yy * W + xx) * 4;
      t[0] += data[i]; t[1] += data[i + 1]; t[2] += data[i + 2]; a += data[i + 3]; n++;
    }
    return { c: [Math.round(t[0] / n), Math.round(t[1] / n), Math.round(t[2] / n)], alpha: a / n / 255 };
  }
  function posFrom(e) {
    var r = view.getBoundingClientRect();
    var x = Math.floor((e.clientX - r.left) / r.width * W), y = Math.floor((e.clientY - r.top) / r.height * H);
    return { x: Math.min(W - 1, Math.max(0, x)), y: Math.min(H - 1, Math.max(0, y)), px: e.clientX - r.left, py: e.clientY - r.top, rw: r.width, rh: r.height };
  }

  // ---------- lupa ----------
  var GRID = 11, CELL = 12;     // 11×11 pixels ampliados 12×
  loupe.width = loupe.height = GRID * CELL;
  function drawLoupe(p, touch) {
    var half = (GRID - 1) / 2;
    lctx.imageSmoothingEnabled = false;
    lctx.fillStyle = '#fff'; lctx.fillRect(0, 0, loupe.width, loupe.height);
    lctx.drawImage(src, p.x - half, p.y - half, GRID, GRID, 0, 0, loupe.width, loupe.height);
    lctx.strokeStyle = 'rgba(0,0,0,.12)'; lctx.lineWidth = 1;
    for (var i = 1; i < GRID; i++) { lctx.beginPath(); lctx.moveTo(i * CELL + .5, 0); lctx.lineTo(i * CELL + .5, loupe.height); lctx.moveTo(0, i * CELL + .5); lctx.lineTo(loupe.width, i * CELL + .5); lctx.stroke(); }
    var o = half * CELL, s = CELL * sample, off = o - CELL * Math.floor(sample / 2);
    lctx.lineWidth = 2; lctx.strokeStyle = '#000'; lctx.strokeRect(off + 1, off + 1, s - 2, s - 2);
    lctx.strokeStyle = '#fff'; lctx.strokeRect(off - 1, off - 1, s + 2, s + 2);
    var col = colorAt(p.x, p.y).c;
    $('pk-loupe-hex').textContent = toHex(col);
    // posição: ao lado do cursor; no toque, acima do dedo
    var L = loupe.width + 4, lx = p.px + 22, ly = touch ? p.py - L - 40 : p.py + 22;
    if (lx + L > p.rw) lx = p.px - L - 22;
    if (ly + L + 26 > p.rh) ly = p.py - L - 48;
    if (ly < 0) ly = Math.min(p.rh - L - 26, p.py + 40);
    $('pk-loupe-box').style.transform = 'translate(' + Math.max(0, lx) + 'px,' + Math.max(0, ly) + 'px)';
    $('pk-loupe-box').hidden = false;
  }
  function hideLoupe() { $('pk-loupe-box').hidden = true; }

  // ---------- escolher ----------
  function pick(p, save) {
    var r = colorAt(p.x, p.y);
    picked = { c: r.c, x: p.x, y: p.y, alpha: r.alpha };
    show(picked);
    mark.style.left = (p.x + .5) / W * 100 + '%'; mark.style.top = (p.y + .5) / H * 100 + '%';
    mark.style.background = toHex(r.c); mark.hidden = false;
    if (save) addHistory(r.c);
  }
  function show(pk) {
    var f = formats(pk.c), sw = $('pk-swatch');
    sw.style.background = f.hex; sw.style.color = ink(pk.c);
    sw.innerHTML = '<strong>' + f.hex + '</strong>' + (pk.x != null ? '<span>x ' + pk.x + ' · y ' + pk.y + '</span>' : '');
    ['hex', 'rgb', 'cmyk', 'hsl'].forEach(function (k) {
      $('pk-' + k).textContent = f[k];
      $('pk-' + k + '-copy').setAttribute('data-copy', f[k]); $('pk-' + k + '-copy').disabled = false;
    });
    $('pk-values').classList.remove('empty');
    $('pk-quick').hidden = false; $('pk-quick-dot').style.background = f.hex; $('pk-quick-hex').textContent = f.hex; $('pk-quick-copy').setAttribute('data-copy', f.hex);
    $('pk-alpha').hidden = !(pk.alpha != null && pk.alpha < .99);
    if (pk.alpha != null && pk.alpha < .99) $('pk-alpha').textContent = 'Esse ponto é ' + Math.round((1 - pk.alpha) * 100) + '% transparente: a cor mostrada é a do pixel sem o fundo.';
  }
  function addHistory(c) {
    var h = toHex(c);
    history = history.filter(function (x) { return toHex(x) !== h; });
    history.unshift(c); history = history.slice(0, 16);
    renderHistory();
    UD.track('pegar_cor', null, { ferramenta: 'cor-imagem', resultado: h });
  }
  function swatchBtn(c, label) {
    var h = toHex(c);
    return '<button type="button" class="pk-chip" style="background:' + h + ';color:' + ink(c) + '" data-c="' + c.join(',') + '" title="' + label + ' ' + h + '" aria-label="' + label + ' ' + h + '"><span>' + h + '</span></button>';
  }
  function renderHistory() {
    $('pk-history').innerHTML = history.length ? history.map(function (c) { return swatchBtn(c, 'Cor escolhida'); }).join('') : '<p class="hint">As cores que você clicar ficam guardadas aqui.</p>';
    $('pk-history-actions').hidden = !history.length;
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.pk-chip');
    if (!b) return;
    var c = b.getAttribute('data-c').split(',').map(Number);
    picked = { c: c };
    show(picked);
    if (b.closest('#pk-palette')) addHistory(c);
  });

  // ---------- cores principais da imagem ----------
  function palette() {
    var step = Math.max(1, Math.floor(Math.sqrt(W * H / 40000))), buckets = {};
    for (var y = 0; y < H; y += step) for (var x = 0; x < W; x += step) {
      var i = (y * W + x) * 4;
      if (data[i + 3] < 128) continue;
      var key = (data[i] >> 4) + ',' + (data[i + 1] >> 4) + ',' + (data[i + 2] >> 4);
      var b = buckets[key] || (buckets[key] = [0, 0, 0, 0]);
      b[0] += data[i]; b[1] += data[i + 1]; b[2] += data[i + 2]; b[3]++;
    }
    var list = Object.keys(buckets).map(function (k) { var b = buckets[k]; return { c: [b[0] / b[3], b[1] / b[3], b[2] / b[3]].map(Math.round), n: b[3] }; })
      .sort(function (a, b) { return b.n - a.n; });
    var out = [];
    for (var j = 0; j < list.length && out.length < 8; j++) {
      var c = list[j].c, near = out.some(function (o) { var d = 0; for (var q = 0; q < 3; q++) d += (o[q] - c[q]) * (o[q] - c[q]); return d < 1600; });
      if (!near) out.push(c);
    }
    $('pk-palette').innerHTML = out.map(function (c) { return swatchBtn(c, 'Cor principal'); }).join('');
    $('pk-palette-wrap').hidden = !out.length;
  }

  // ---------- eventos do mouse / toque ----------
  var touching = false;
  view.addEventListener('pointermove', function (e) {
    if (!data) return;
    if (e.pointerType === 'touch' && !touching) return;
    var p = posFrom(e); drawLoupe(p, e.pointerType === 'touch');
    if (touching) pick(p, false);
  });
  view.addEventListener('pointerleave', function () { if (!touching) hideLoupe(); });
  view.addEventListener('pointerdown', function (e) {
    if (!data) return;
    if (e.pointerType === 'touch') { touching = true; view.setPointerCapture(e.pointerId); e.preventDefault(); }
    var p = posFrom(e); drawLoupe(p, e.pointerType === 'touch'); pick(p, false);
  });
  view.addEventListener('pointerup', function (e) {
    if (!data) return;
    var p = posFrom(e); pick(p, true);
    if (e.pointerType === 'touch') { touching = false; hideLoupe(); }
  });
  view.addEventListener('pointercancel', function () { touching = false; hideLoupe(); });

  // teclado: setas movem o ponto, Enter guarda
  view.tabIndex = 0;
  view.addEventListener('keydown', function (e) {
    if (!data) return;
    var d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    var cur = picked && picked.x != null ? picked : { x: W >> 1, y: H >> 1 };
    if (d) {
      e.preventDefault();
      var m = e.shiftKey ? 10 : 1;
      pick({ x: Math.min(W - 1, Math.max(0, cur.x + d[0] * m)), y: Math.min(H - 1, Math.max(0, cur.y + d[1] * m)) }, false);
    } else if (e.key === 'Enter' && picked) { e.preventDefault(); addHistory(picked.c); }
  });

  // ---------- entrada da imagem ----------
  drop.addEventListener('click', function () { input.click(); });
  drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  $('pk-open').addEventListener('click', function () { input.click(); });
  input.addEventListener('change', function () { if (input.files[0]) load(input.files[0], input.files[0].name); input.value = ''; });
  ['dragenter', 'dragover'].forEach(function (ev) { stage.addEventListener(ev, function (e) { e.preventDefault(); stage.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { stage.addEventListener(ev, function () { stage.classList.remove('over'); }); });
  stage.addEventListener('drop', function (e) { e.preventDefault(); var f = e.dataTransfer.files[0]; if (f) load(f, f.name); });
  document.addEventListener('paste', function (e) {
    var items = (e.clipboardData && e.clipboardData.items) || [];
    for (var i = 0; i < items.length; i++) if (items[i].type.indexOf('image/') === 0) { load(items[i].getAsFile(), 'imagem colada'); e.preventDefault(); return; }
  });

  // imagem de exemplo, desenhada na hora (sem baixar nada)
  $('pk-sample').addEventListener('click', function () {
    var c = document.createElement('canvas'); c.width = 960; c.height = 540;
    var g = c.getContext('2d'), grd = g.createLinearGradient(0, 0, 960, 0);
    ['#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#00c7be', '#007aff', '#5856d6', '#af52de', '#ff2d55'].forEach(function (col, i, a) { grd.addColorStop(i / (a.length - 1), col); });
    g.fillStyle = grd; g.fillRect(0, 0, 960, 300);
    var v = g.createLinearGradient(0, 0, 0, 300); v.addColorStop(0, 'rgba(255,255,255,0)'); v.addColorStop(1, 'rgba(255,255,255,.85)');
    g.fillStyle = v; g.fillRect(0, 0, 960, 300);
    ['#1f6feb', '#0f9f6e', '#d92d20', '#f5b400', '#0e1526', '#ffffff', '#8a5cf6', '#ec4899'].forEach(function (col, i) { g.fillStyle = col; g.fillRect(i * 120, 300, 120, 160); });
    var gr = g.createLinearGradient(0, 0, 960, 0); gr.addColorStop(0, '#000'); gr.addColorStop(1, '#fff');
    g.fillStyle = gr; g.fillRect(0, 460, 960, 80);
    var img = new Image(); img.onload = function () { fileName = 'imagem de exemplo'; useImage(img); };
    img.src = c.toDataURL('image/png');
  });

  // tamanho da amostra
  document.querySelectorAll('input[name="pk-sample"]').forEach(function (r) {
    r.addEventListener('change', function () { sample = +r.value; if (picked && picked.x != null) pick(picked, false); });
  });

  $('pk-history-copy').addEventListener('click', function () { UD.copy(history.map(toHex).join('\n'), 'Cores copiadas!'); });
  $('pk-history-clear').addEventListener('click', function () { history = []; renderHistory(); });
  $('pk-clear').addEventListener('click', function () {
    data = null; W = H = 0; picked = null;
    view.hidden = true; mark.hidden = true; drop.hidden = false; hideLoupe();
    stage.classList.remove('has-img'); $('pk-info').textContent = ''; $('pk-tip').hidden = true;
    $('pk-palette-wrap').hidden = true; $('pk-values').classList.add('empty');
    $('pk-swatch').style.background = ''; $('pk-swatch').style.color = ''; $('pk-swatch').innerHTML = '<span>Clique na imagem</span>';
    ['hex', 'rgb', 'cmyk', 'hsl'].forEach(function (k) { $('pk-' + k).textContent = '—'; $('pk-' + k + '-copy').setAttribute('data-copy', ''); $('pk-' + k + '-copy').disabled = true; });
    $('pk-alpha').hidden = true; $('pk-quick').hidden = true;
  });
  renderHistory();

  // para testes automatizados
  window.UD_COR = { toHex: toHex, toCmyk: toCmyk, toHsl: toHsl, colorAt: function (x, y) { return colorAt(x, y); }, size: function () { return [W, H]; } };
})();
