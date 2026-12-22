/* UtiliDigital — comportamento comum a todas as páginas */
(function () {
  var root = document.documentElement;

  // ---------- Tema (claro/escuro), lembrado no aparelho ----------
  function setTheme(t) {
    root.setAttribute('data-theme', t);
    try { localStorage.setItem('ud-theme', t); } catch (e) {}
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#0a0f1c' : '#f6f7fb');
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-theme-toggle]');
    if (t) setTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
  });

  // ---------- Menu ----------
  var menuBtn = document.querySelector('[data-menu]');
  if (menuBtn) menuBtn.addEventListener('click', function () {
    var open = document.body.classList.toggle('menu-open');
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  var drop = document.querySelector('.nav-drop');
  if (drop) {
    var dbtn = drop.querySelector('button');
    dbtn.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = drop.classList.toggle('open');
      dbtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.addEventListener('click', function (e) {
      if (!drop.contains(e.target)) { drop.classList.remove('open'); dbtn.setAttribute('aria-expanded', 'false'); }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { drop.classList.remove('open'); document.body.classList.remove('menu-open'); }
    });
  }

  // ---------- Utilitários expostos ----------
  var toastEl;
  function toast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast';
      toastEl.setAttribute('role', 'status');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }
  function copy(text, msg) {
    if (!text) { toast('Nada para copiar ainda.'); return Promise.resolve(false); }
    var done = function () { toast(msg || 'Copiado!'); track('copiar'); return true; };
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(done, function () { return fallback(); });
    }
    return Promise.resolve(fallback());
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) {}
      ta.remove();
      if (ok) return done();
      toast('Não foi possível copiar. Selecione e copie manualmente.');
      return false;
    }
  }
  function download(name, blobOrUrl) {
    var url = typeof blobOrUrl === 'string' ? blobOrUrl : URL.createObjectURL(blobOrUrl);
    var a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    if (typeof blobOrUrl !== 'string') setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    track('baixar', (name.split('.').pop() || '').toLowerCase());
  }
  // Eventos do Google Analytics: cada uso leva a ferramenta da página e o resultado
  var PG = window.UD_PAGE || {};
  function track(action, label, extra) {
    try {
      if (!window.gtag) return;
      var p = { ferramenta: PG.ferramenta || '(nenhuma)', grupo_pagina: PG.grupo || '' };
      if (label) p.resultado = String(label);
      if (extra) for (var k in extra) p[k] = extra[k];
      window.gtag('event', action, p);
    } catch (e) {}
  }
  // Clique que leva a uma ferramenta: de onde veio (menu, início, post, rodapé...)
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || !PG.ferramentas) return;
    var path = (a.getAttribute('href') || '').split(/[?#]/)[0].replace(/\/$/, '');
    var id = PG.ferramentas[path];
    if (!id) return;
    var origem = a.closest('header') ? 'menu' : a.closest('footer') ? 'rodape' : a.closest('article.article') ? 'post' : (PG.grupo || 'pagina');
    track('abrir_ferramenta', null, { ferramenta: id, origem: origem });
  });
  if (PG.grupo === 'erro_404') setTimeout(function () { track('pagina_nao_encontrada', location.pathname + location.search); }, 0);
  // números aleatórios criptograficamente seguros
  function randInt(max) {
    if (window.crypto && crypto.getRandomValues) {
      var buf = new Uint32Array(1), limit = Math.floor(0x100000000 / max) * max;
      do { crypto.getRandomValues(buf); } while (buf[0] >= limit);
      return buf[0] % max;
    }
    return Math.floor(Math.random() * max);
  }
  var ICONS = {
    ok: '<svg class="icon" viewBox="0 0 24 24"><path d="M22 11.1V12a10 10 0 1 1-5.9-9.1"/><path d="m22 4-10 10-3-3"/></svg>',
    bad: '<svg class="icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/></svg>',
    info: '<svg class="icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>',
    warn: '<svg class="icon" viewBox="0 0 24 24"><path d="m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3Z"/><path d="M12 9v4M12 17h.01"/></svg>',
    copy: '<svg class="icon" viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>'
  };
  function show(el, kind, html) {
    if (!el) return;
    el.className = 'result show ' + kind;
    el.innerHTML = (ICONS[kind] || '') + '<span>' + html + '</span>';
  }
  function hide(el) { if (el) { el.className = 'result'; el.innerHTML = ''; } }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function outputRow(value, label) {
    return '<div class="output"><code>' + esc(value) + '</code><button type="button" class="btn btn-ghost btn-sm" data-copy="' + esc(value) + '" aria-label="Copiar ' + esc(label || '') + '">' + ICONS.copy + 'Copiar</button></div>';
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-copy]');
    if (b) copy(b.getAttribute('data-copy'));
    var s = e.target.closest('[data-share]');
    if (s) {
      var data = { title: document.title, url: location.href };
      if (navigator.share) navigator.share(data).catch(function () {});
      else copy(location.href, 'Link copiado!');
    }
  });

  // ---------- Busca de ferramentas na home ----------
  var q = document.getElementById('tool-search');
  if (q) {
    var cards = Array.prototype.slice.call(document.querySelectorAll('.tool-card'));
    var empty = document.getElementById('tools-empty');
    var norm = function (s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); };
    q.addEventListener('input', function () {
      var term = norm(q.value.trim()), shown = 0;
      cards.forEach(function (c) {
        var hit = !term || norm(c.textContent + ' ' + (c.getAttribute('data-keys') || '')).indexOf(term) >= 0;
        c.hidden = !hit; if (hit) shown++;
      });
      document.querySelectorAll('[data-cat]').forEach(function (sec) {
        sec.hidden = !sec.querySelector('.tool-card:not([hidden])');
      });
      if (empty) empty.style.display = shown ? 'none' : 'block';
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') { e.preventDefault(); q.focus(); }
    });
  }

  // ---------- Filtro do blog ----------
  var chips = document.querySelectorAll('.chip[data-filter]');
  if (chips.length) {
    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        var f = chip.getAttribute('data-filter');
        chips.forEach(function (c) { c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'); });
        document.querySelectorAll('.post-card').forEach(function (p) {
          p.hidden = f !== 'all' && p.getAttribute('data-category') !== f;
        });
      });
    });
  }

  // ---------- Memória no aparelho (localStorage; nada sai do navegador) ----------
  function load(key, def) { try { var v = localStorage.getItem('ud-' + key); return v ? JSON.parse(v) : def; } catch (e) { return def; } }
  function save(key, val) { try { if (val == null) localStorage.removeItem('ud-' + key); else localStorage.setItem('ud-' + key, JSON.stringify(val)); } catch (e) {} }
  // lista das últimas N consultas, sem repetir (a mais recente primeiro)
  function remember(key, item, max) {
    var list = load(key, []).filter(function (x) { return x.id !== item.id; });
    list.unshift(item); save(key, list.slice(0, max || 6)); return list;
  }
  // chips "Últimas consultas" com botão de limpar
  function recentList(el, key, onPick) {
    if (!el) return;
    var list = load(key, []);
    if (!list.length) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    el.innerHTML = '<div class="recent-head"><span class="label">Suas últimas consultas</span><button type="button" class="link-btn" data-recent-clear>Limpar</button></div>' +
      '<div class="recent-list">' + list.map(function (x, i) { return '<button type="button" class="chip" data-recent="' + i + '">' + esc(x.label) + (x.sub ? '<small>' + esc(x.sub) + '</small>' : '') + '</button>'; }).join('') + '</div>' +
      '<p class="hint">Guardado só neste aparelho, para você não precisar digitar de novo.</p>';
    el.onclick = function (e) {
      var c = e.target.closest('[data-recent-clear]');
      if (c) { save(key, null); recentList(el, key, onPick); track('memoria', 'limpar_historico'); return; }
      var b = e.target.closest('[data-recent]');
      if (b) { track('memoria', 'usar_historico'); onPick(list[+b.getAttribute('data-recent')]); }
    };
  }

  // ---------- App na tela inicial (PWA) ----------
  var standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () {}); });
  }
  if (standalone) {
    try { if (!sessionStorage.getItem('ud-app-aberto')) { sessionStorage.setItem('ud-app-aberto', '1'); setTimeout(function () { track('app_aberto'); }, 0); } } catch (e) {}
  }
  var installEvt = null;
  var ua = navigator.userAgent || '';
  var iosSafari = /iP(hone|ad|od)/.test(ua) && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|Instagram|FBAN|FBAV/.test(ua);
  // botões fixos "Instalar app" (rodapé e menu): só aparecem quando o aparelho permite instalar
  function installButtons(show) {
    document.querySelectorAll('[data-install]').forEach(function (b) { b.hidden = !show; });
  }
  if (!standalone && iosSafari) installButtons(true);
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installEvt = e; if (!standalone) installButtons(true); });
  window.addEventListener('appinstalled', function () { save('app-instalado', 1); hideInvite(); installButtons(false); track('app_instalado'); });
  var inviteEl, invited = false;
  function hideInvite() { if (inviteEl) inviteEl.classList.remove('show'); }
  function askBrowser(origem) {
    var ev = installEvt; installEvt = null; hideInvite();
    ev.prompt();
    ev.userChoice.then(function (c) {
      track('app_convite', c.outcome === 'accepted' ? 'aceito' : 'recusado_no_navegador', { origem: origem });
      if (c.outcome === 'accepted') installButtons(false);
      else if (origem === 'convite') save('app-convite-ate', Date.now() + 14 * 864e5);
    });
  }
  function showCard(origem) {
    if (inviteEl) inviteEl.remove();
    inviteEl = document.createElement('div');
    inviteEl.className = 'install-card';
    inviteEl.setAttribute('role', 'dialog');
    inviteEl.setAttribute('aria-label', 'Adicionar a UtiliDigital à tela inicial');
    inviteEl.innerHTML = '<img src="/assets/img/icon-192.png" alt="" width="44" height="44">' +
      '<div class="install-txt"><strong>Deixe a UtiliDigital a um toque</strong><span>' +
      (installEvt ? 'Adicione o ícone à tela inicial e abra suas ferramentas como um app, sem pesquisar de novo.'
        : 'Toque em <b>Compartilhar</b> <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg> e depois em <b>Adicionar à Tela de Início</b>.') +
      '</span></div><div class="install-act">' +
      (installEvt ? '<button type="button" class="btn btn-sm" data-install-ok>Adicionar</button>' : '') +
      '<button type="button" class="btn btn-ghost btn-sm" data-install-no>' + (installEvt ? 'Agora não' : 'Entendi') + '</button></div>';
    document.body.appendChild(inviteEl);
    requestAnimationFrame(function () { inviteEl.classList.add('show'); });
    track('app_convite', 'exibido', { plataforma: installEvt ? 'android_pc' : 'iphone', origem: origem });
    inviteEl.addEventListener('click', function (e) {
      if (e.target.closest('[data-install-ok]') && installEvt) askBrowser(origem);
      else if (e.target.closest('[data-install-no]')) {
        hideInvite();
        if (origem === 'convite') save('app-convite-ate', Date.now() + 30 * 864e5);
        track('app_convite', installEvt ? 'agora_nao' : 'entendi', { origem: origem });
      }
    });
  }
  // clique no botão fixo: pede direto ao navegador (ou mostra o passo a passo no iPhone)
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-install]');
    if (!b) return;
    document.body.classList.remove('menu-open');
    var origem = b.closest('footer') ? 'rodape' : 'menu';
    if (installEvt) { track('app_convite', 'exibido', { plataforma: 'android_pc', origem: origem }); askBrowser(origem); }
    else showCard(origem);
  });
  function maybeInvite() {
    if (invited || standalone || load('app-instalado') || PG.grupo !== 'ferramenta') return;
    if (Date.now() < (load('app-convite-ate') || 0)) return;
    if (!installEvt && !iosSafari) return;
    invited = true;
    setTimeout(function () { if (installEvt || iosSafari) showCard('convite'); }, 1800);
  }
  // o convite aparece logo depois que a pessoa conseguiu o que veio buscar
  var SUCESSO = /^(gerar_|pegar_cor$|copiar$|baixar$|validar_c)|^consulta_(cnpj|cep|endereco)$|^reparar_json$/;
  var track0 = track;
  track = function (action, label, extra) {
    track0(action, label, extra);
    if (SUCESSO.test(action) && !/erro|nao_encontrado|falhou/.test(String(label || ''))) maybeInvite();
  };

  window.UD = { toast: toast, copy: copy, download: download, track: function (a, l, x) { track(a, l, x); }, randInt: randInt, show: show, hide: hide, esc: esc, outputRow: outputRow, ICONS: ICONS, load: load, save: save, remember: remember, recentList: recentList };
})();
