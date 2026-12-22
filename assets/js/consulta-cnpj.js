/* Consulta CNPJ: dados públicos da Receita Federal via BrasilAPI (com reserva na CNPJ.ws) */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var form = $('cnpj-q-form');
  if (!form) return;
  var input = $('cnpj-q'), out = $('cnpj-q-out'), res = $('cnpj-q-result'), btn = $('cnpj-q-btn');

  function limpa(v) { return String(v).toUpperCase().replace(/[^0-9A-Z]/g, ''); }
  function mask(v) {
    var c = limpa(v).slice(0, 14), o = '';
    for (var i = 0; i < c.length; i++) { if (i === 2 || i === 5) o += '.'; else if (i === 8) o += '/'; else if (i === 12) o += '-'; o += c[i]; }
    return o;
  }
  function dv(chars) { var s = 0, w = chars.length - 7; for (var i = 0; i < chars.length; i++) { s += (chars.charCodeAt(i) - 48) * w; w = w === 2 ? 9 : w - 1; } var r = s % 11; return r < 2 ? 0 : 11 - r; }
  function valido(c) { return c.length === 14 && /^[0-9A-Z]{12}\d{2}$/.test(c) && !/^(\d)\1{13}$/.test(c) && dv(c.slice(0, 12)) === +c[12] && dv(c.slice(0, 13)) === +c[13]; }
  function dataBR(iso) { if (!iso) return ''; var p = String(iso).slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso; }
  function idade(iso) {
    if (!iso) return '';
    var d = new Date(String(iso).slice(0, 10) + 'T12:00:00'), now = new Date();
    var meses = (now.getFullYear() - d.getFullYear()) * 12 + (now.getMonth() - d.getMonth());
    if (meses < 1) return 'menos de 1 mês';
    if (meses < 12) return meses + (meses === 1 ? ' mês' : ' meses');
    var a = Math.floor(meses / 12); return a + (a === 1 ? ' ano' : ' anos');
  }
  function brl(v) { var n = Number(v); return isFinite(n) ? n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : ''; }
  function fone(d) { d = String(d || '').replace(/\D/g, ''); if (d.length < 10) return d; return '(' + d.slice(0, 2) + ') ' + d.slice(2, -4) + '-' + d.slice(-4); }
  function titulo(s) { return String(s || '').toLowerCase().replace(/(^|\s|-)(\S)/g, function (m, a, b) { return a + b.toUpperCase(); }).replace(/\b(De|Da|Do|Das|Dos|E)\b/g, function (w) { return w.toLowerCase(); }); }

  function fromBrasilAPI(d) {
    return {
      cnpj: d.cnpj, razao: d.razao_social, fantasia: d.nome_fantasia, situacao: d.descricao_situacao_cadastral,
      dataSituacao: d.data_situacao_cadastral, motivo: d.descricao_motivo_situacao_cadastral, abertura: d.data_inicio_atividade,
      tipo: d.descricao_identificador_matriz_filial, porte: d.porte, natureza: d.natureza_juridica, capital: d.capital_social,
      cnae: d.cnae_fiscal ? d.cnae_fiscal + ' — ' + d.cnae_fiscal_descricao : '',
      secundarios: (d.cnaes_secundarios || []).filter(function (c) { return c.codigo; }).map(function (c) { return c.codigo + ' — ' + c.descricao; }),
      endereco: [[d.descricao_tipo_de_logradouro, d.logradouro].filter(Boolean).join(' '), d.numero, d.complemento].filter(Boolean).join(', '),
      bairro: d.bairro, cidade: d.municipio, uf: d.uf, cep: d.cep, telefone: fone(d.ddd_telefone_1), email: d.email,
      simples: d.opcao_pelo_simples, mei: d.opcao_pelo_mei,
      socios: (d.qsa || []).map(function (s) { return { nome: s.nome_socio, cargo: s.qualificacao_socio }; })
    };
  }
  function fromCnpjWs(d) {
    var e = d.estabelecimento || {};
    return {
      cnpj: e.cnpj, razao: d.razao_social, fantasia: e.nome_fantasia, situacao: e.situacao_cadastral,
      dataSituacao: e.data_situacao_cadastral, motivo: (e.motivo_situacao_cadastral || {}).descricao, abertura: e.data_inicio_atividade,
      tipo: e.tipo, porte: (d.porte || {}).descricao, natureza: (d.natureza_juridica || {}).descricao, capital: d.capital_social,
      cnae: e.atividade_principal ? e.atividade_principal.id + ' — ' + e.atividade_principal.descricao : '',
      secundarios: (e.atividades_secundarias || []).map(function (c) { return c.id + ' — ' + c.descricao; }),
      endereco: [[e.tipo_logradouro, e.logradouro].filter(Boolean).join(' '), e.numero, e.complemento].filter(Boolean).join(', '),
      bairro: e.bairro, cidade: (e.cidade || {}).nome, uf: (e.estado || {}).sigla, cep: e.cep,
      telefone: fone((e.ddd1 || '') + (e.telefone1 || '')), email: e.email,
      simples: d.simples ? d.simples.simples === 'Sim' : null, mei: d.simples ? d.simples.mei === 'Sim' : null,
      socios: (d.socios || []).map(function (s) { return { nome: s.nome, cargo: (s.qualificacao_socio || {}).descricao }; })
    };
  }
  function getJSON(url) {
    var ctrl = window.AbortController ? new AbortController() : null;
    var t = setTimeout(function () { if (ctrl) ctrl.abort(); }, 12000);
    return fetch(url, ctrl ? { signal: ctrl.signal } : {}).then(function (r) {
      clearTimeout(t);
      if (r.status === 404) { var err = new Error('404'); err.notFound = true; throw err; }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }
  function consulta(c) {
    return getJSON('https://brasilapi.com.br/api/cnpj/v1/' + c).then(fromBrasilAPI).catch(function (e) {
      if (e.notFound) throw e;
      return getJSON('https://publica.cnpj.ws/cnpj/' + c).then(fromCnpjWs);
    });
  }

  function render(d) {
    var sit = String(d.situacao || '').toUpperCase();
    var badge = sit === 'ATIVA' ? 'ok' : (sit ? 'bad' : 'info');
    var row = function (k, v) { return v ? '<div>' + k + '</div><div>' + v + '</div>' : ''; };
    var alerts = [];
    if (sit && sit !== 'ATIVA') alerts.push('A empresa não está ativa na Receita Federal (' + UD.esc(titulo(sit)) + (d.motivo && d.motivo !== 'SEM MOTIVO' ? ' — ' + UD.esc(titulo(d.motivo)) : '') + ').');
    if (d.abertura) {
      var m = (Date.now() - new Date(String(d.abertura).slice(0, 10)).getTime()) / (30.44 * 864e5);
      if (m < 6) alerts.push('CNPJ aberto há ' + idade(d.abertura) + '. Empresas muito novas merecem atenção redobrada em compras de valor alto.');
    }
    var endereco = [d.endereco, d.bairro, (d.cidade ? titulo(d.cidade) : '') + (d.uf ? '/' + d.uf : ''), d.cep ? 'CEP ' + String(d.cep).replace(/^(\d{5})(\d{3})$/, '$1-$2') : ''].filter(Boolean).join(' · ');
    var mapa = endereco ? ' <a href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(endereco.replace(/ · /g, ', ')) + '" target="_blank" rel="noopener">Ver no mapa ↗</a>' : '';
    var simples = d.simples === true ? 'Optante' : d.simples === false ? 'Não optante' : '';
    var html =
      '<div class="panel-head" style="margin:18px 0 0"><div><h2 style="font-size:1.25rem">' + UD.esc(d.razao || '') + '</h2>' +
      (d.fantasia ? '<div class="muted">' + UD.esc(d.fantasia) + '</div>' : '') + '</div>' +
      '<span class="badge ' + badge + '">' + UD.esc(titulo(sit) || 'Situação indisponível') + '</span></div>' +
      (alerts.length ? '<div class="callout warn"><svg class="icon" viewBox="0 0 24 24"><path d="m21.7 18-8-14a2 2 0 0 0-3.4 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3Z"/><path d="M12 9v4M12 17h.01"/></svg><div>' + alerts.map(function (a) { return '<p>' + a + '</p>'; }).join('') + '</div></div>' : '') +
      '<div class="kv">' +
      row('CNPJ', UD.esc(mask(d.cnpj || limpa(input.value))) + (d.tipo ? ' · ' + UD.esc(titulo(d.tipo)) : '')) +
      row('Abertura', d.abertura ? dataBR(d.abertura) + ' <span class="muted">(' + idade(d.abertura) + ')</span>' : '') +
      row('Situação desde', dataBR(d.dataSituacao)) +
      row('Natureza jurídica', UD.esc(d.natureza)) +
      row('Porte', UD.esc(titulo(d.porte))) +
      row('Capital social', d.capital != null && d.capital !== '' ? brl(d.capital) : '') +
      row('Simples Nacional', simples + (d.mei === true ? ' · MEI' : '')) +
      row('Atividade principal', UD.esc(d.cnae)) +
      row('Endereço', UD.esc(endereco) + mapa) +
      row('Telefone', UD.esc(d.telefone)) +
      row('E-mail', d.email ? UD.esc(String(d.email).toLowerCase()) : '') +
      '</div>';
    if (d.secundarios.length) html += '<details class="faq" style="margin-top:14px"><summary>Atividades secundárias (' + d.secundarios.length + ')</summary><ul class="prose">' + d.secundarios.map(function (s) { return '<li>' + UD.esc(s) + '</li>'; }).join('') + '</ul></details>';
    if (d.socios.length) html += '<details class="faq" style="margin-top:10px"><summary>Quadro de sócios e administradores (' + d.socios.length + ')</summary><ul class="prose">' + d.socios.map(function (s) { return '<li><strong>' + UD.esc(titulo(s.nome)) + '</strong>' + (s.cargo ? ' — ' + UD.esc(s.cargo) : '') + '</li>'; }).join('') + '</ul></details>';
    var resumo = [d.razao, d.fantasia, 'CNPJ ' + mask(d.cnpj || ''), 'Situação: ' + titulo(sit), d.abertura ? 'Abertura: ' + dataBR(d.abertura) : '', endereco].filter(Boolean).join('\n');
    html += '<div class="btn-row" style="margin-top:16px"><button type="button" class="btn btn-ghost btn-sm" data-copy="' + UD.esc(resumo) + '">' + UD.ICONS.copy + 'Copiar resumo</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-share>Compartilhar</button></div>' +
      '<p class="hint" style="margin-top:12px">Fonte: base pública de CNPJ da Receita Federal (via BrasilAPI). A base é atualizada periodicamente; para documentos oficiais, emita o comprovante no site da Receita.</p>';
    out.innerHTML = html;
  }

  input.addEventListener('input', function () { input.value = mask(input.value); });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var c = limpa(input.value);
    UD.hide(res); out.innerHTML = '';
    if (!valido(c)) { UD.show(res, 'bad', 'CNPJ inválido. Confira os 14 caracteres — os dígitos verificadores não batem.'); return; }
    if (/[A-Z]/.test(c)) UD.show(res, 'info', 'CNPJ alfanumérico válido. Esse formato é novo e pode ainda não aparecer na base pública — tentando mesmo assim…');
    btn.disabled = true; var label = btn.innerHTML; btn.innerHTML = '<span class="spinner"></span> Consultando…';
    history.replaceState(null, '', '?cnpj=' + c);
    consulta(c).then(function (d) {
      UD.hide(res); render(d); UD.track('consulta_cnpj', 'ok');
      UD.remember('cnpj-hist', { id: c, label: titulo(d.fantasia || d.razao || mask(c)), sub: mask(c) + (d.situacao ? ' · ' + titulo(d.situacao) : '') });
      UD.recentList($('cnpj-recent'), 'cnpj-hist', pick);
    }).catch(function (err) {
      if (err.notFound) UD.show(res, 'warn', 'CNPJ não encontrado na base pública da Receita. Ele pode ser muito recente ou não existir.');
      else UD.show(res, 'bad', 'O serviço de consulta não respondeu agora. Tente de novo em alguns segundos.');
      UD.track('consulta_cnpj', err.notFound ? 'nao_encontrado' : 'erro');
    }).then(function () { btn.disabled = false; btn.innerHTML = label; });
  });
  function pick(x) { input.value = mask(x.id); form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit')); }
  UD.recentList($('cnpj-recent'), 'cnpj-hist', pick);
  var qs = new URLSearchParams(location.search).get('cnpj');
  if (qs) { input.value = mask(qs); form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit')); }
})();
