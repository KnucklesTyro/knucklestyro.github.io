/* Conversor Base64: arquivo → Base64, texto ⇄ Base64 e Base64 → arquivo. Tudo local. */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var MAX = 10 * 1024 * 1024;
  if (!$('b64-tabs')) return;

  function fmtBytes(b) {
    if (!b) return '0 B';
    var u = ['B', 'KB', 'MB', 'GB'], i = Math.floor(Math.log(b) / Math.log(1024));
    return (b / Math.pow(1024, i)).toFixed(i ? 1 : 0).replace('.', ',') + ' ' + u[i];
  }
  // ---------- abas ----------
  var tabs = $('b64-tabs').querySelectorAll('button');
  tabs.forEach(function (t) {
    t.addEventListener('click', function () {
      tabs.forEach(function (x) { x.setAttribute('aria-selected', x === t ? 'true' : 'false'); });
      ['arquivo', 'texto', 'decodificar'].forEach(function (k) { $('b64-' + k).hidden = t.getAttribute('data-tab') !== k; });
    });
  });

  // ---------- Arquivo → Base64 ----------
  var drop = $('b64-drop'), input = $('b64-file'), file = null;
  drop.addEventListener('click', function () { input.click(); });
  drop.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
  ['dragenter', 'dragover'].forEach(function (ev) { drop.addEventListener(ev, function (e) { e.preventDefault(); drop.classList.add('over'); }); });
  ['dragleave', 'drop'].forEach(function (ev) { drop.addEventListener(ev, function () { drop.classList.remove('over'); }); });
  drop.addEventListener('drop', function (e) { e.preventDefault(); if (e.dataTransfer.files[0]) pick(e.dataTransfer.files[0]); });
  input.addEventListener('change', function () { if (input.files[0]) pick(input.files[0]); });

  function pick(f) {
    if (f.size > MAX) {
      UD.show($('b64-status'), 'bad', 'O arquivo "' + UD.esc(f.name) + '" tem ' + fmtBytes(f.size) + ' — o limite é 10 MB.');
      return;
    }
    file = f;
    $('b64-fileinfo').innerHTML = '<span class="badge info">' + UD.esc(f.type || 'tipo desconhecido') + '</span> <strong>' + UD.esc(f.name) + '</strong> · ' + fmtBytes(f.size);
    convert();
  }
  function convert() {
    if (!file) { UD.show($('b64-status'), 'warn', 'Escolha ou arraste um arquivo primeiro.'); return; }
    var reader = new FileReader();
    reader.onload = function () {
      var dataUrl = reader.result, i = dataUrl.indexOf(',');
      var full = $('b64-mode-full').checked;
      $('b64-out').value = full ? dataUrl : dataUrl.slice(i + 1);
      var prev = $('b64-preview');
      prev.innerHTML = '';
      if ((file.type || '').indexOf('image/') === 0) {
        var img = new Image(); img.src = dataUrl; img.alt = 'Pré-visualização de ' + file.name;
        img.style.maxHeight = '160px'; img.style.borderRadius = '10px'; img.style.border = '1px solid var(--border)';
        prev.appendChild(img);
      }
      UD.show($('b64-status'), 'ok', 'Pronto! ' + fmtBytes(file.size) + ' viraram ' + fmtBytes($('b64-out').value.length) + ' de texto (Base64 é ~33% maior).');
      UD.track('base64_arquivo');
    };
    reader.onerror = function () { UD.show($('b64-status'), 'bad', 'Não foi possível ler o arquivo.'); };
    reader.readAsDataURL(file);
  }
  $('b64-mode-full').addEventListener('change', function () { if (file) convert(); });
  $('b64-mode-body').addEventListener('change', function () { if (file) convert(); });
  $('b64-copy').addEventListener('click', function () { UD.copy($('b64-out').value, 'Base64 copiado!'); });
  $('b64-download').addEventListener('click', function () {
    var v = $('b64-out').value;
    if (!v) { UD.toast('Converta um arquivo primeiro.'); return; }
    UD.download((file ? file.name : 'arquivo') + '.base64.txt', new Blob([v], { type: 'text/plain;charset=utf-8' }));
  });
  $('b64-clear').addEventListener('click', function () {
    file = null; input.value = ''; $('b64-out').value = ''; $('b64-preview').innerHTML = '';
    $('b64-fileinfo').textContent = ''; UD.hide($('b64-status'));
  });

  // ---------- Texto ⇄ Base64 (UTF-8, com opção URL-safe) ----------
  function encText(s, urlsafe) {
    var bytes = new TextEncoder().encode(s), bin = '';
    for (var i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    var out = btoa(bin);
    return urlsafe ? out.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : out;
  }
  function decBytes(s) {
    var clean = String(s).trim().replace(/^data:[^,]*,/, '').replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
    while (clean.length % 4) clean += '=';
    var bin = atob(clean), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }
  $('txt-encode').addEventListener('click', function () {
    $('txt-out').value = encText($('txt-in').value, $('txt-urlsafe').checked);
    UD.hide($('txt-status')); UD.track('base64_texto_codificar');
  });
  $('txt-decode').addEventListener('click', function () {
    try {
      $('txt-out').value = new TextDecoder('utf-8', { fatal: false }).decode(decBytes($('txt-in').value));
      UD.hide($('txt-status')); UD.track('base64_texto_decodificar');
    } catch (e) { UD.show($('txt-status'), 'bad', 'Isso não parece ser um Base64 válido.'); }
  });
  $('txt-copy').addEventListener('click', function () { UD.copy($('txt-out').value); });
  $('txt-swap').addEventListener('click', function () { var a = $('txt-in').value; $('txt-in').value = $('txt-out').value; $('txt-out').value = a; });

  // ---------- Base64 → arquivo ----------
  var SIGS = [
    ['89504E47', 'image/png', 'png'], ['FFD8FF', 'image/jpeg', 'jpg'], ['47494638', 'image/gif', 'gif'],
    ['25504446', 'application/pdf', 'pdf'], ['504B0304', 'application/zip', 'zip'], ['52494646', 'image/webp', 'webp'],
    ['3C737667', 'image/svg+xml', 'svg'], ['49443303', 'audio/mpeg', 'mp3']
  ];
  $('dec-run').addEventListener('click', function () {
    var raw = $('dec-in').value.trim();
    if (!raw) { UD.show($('dec-status'), 'warn', 'Cole um texto em Base64.'); return; }
    try {
      var bytes = decBytes(raw), hex = '';
      for (var i = 0; i < Math.min(4, bytes.length); i++) hex += ('0' + bytes[i].toString(16)).slice(-2).toUpperCase();
      var m = /^data:([^;,]+)/.exec(raw), mime = m ? m[1] : 'application/octet-stream', ext = 'bin';
      SIGS.forEach(function (s) { if (hex.indexOf(s[0]) === 0) { mime = m ? mime : s[1]; ext = s[2]; } });
      if (ext === 'bin' && m) ext = (m[1].split('/')[1] || 'bin').replace('jpeg', 'jpg').replace('svg+xml', 'svg');
      var blob = new Blob([bytes], { type: mime });
      var prev = $('dec-preview'); prev.innerHTML = '';
      if (mime.indexOf('image/') === 0) {
        var img = new Image(); img.src = URL.createObjectURL(blob); img.alt = 'Imagem decodificada';
        img.style.maxHeight = '200px'; img.style.borderRadius = '10px'; img.style.border = '1px solid var(--border)';
        prev.appendChild(img);
      }
      UD.show($('dec-status'), 'ok', 'Arquivo identificado: <strong>' + UD.esc(mime) + '</strong> · ' + fmtBytes(bytes.length) + '.');
      $('dec-download').onclick = function () { UD.download('arquivo-decodificado.' + ext, blob); };
      $('dec-download').disabled = false;
      UD.track('base64_decodificar_arquivo');
    } catch (e) { UD.show($('dec-status'), 'bad', 'Não foi possível decodificar: confira se o texto é Base64 válido.'); }
  });
})();
