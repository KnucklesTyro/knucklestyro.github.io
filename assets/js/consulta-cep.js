/* Consulta CEP: CEP → endereço e endereço → CEP (ViaCEP, com reserva na BrasilAPI) */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  if (!$('cep-form')) return;

  function getJSON(url) {
    var ctrl = window.AbortController ? new AbortController() : null;
    var t = setTimeout(function () { if (ctrl) ctrl.abort(); }, 10000);
    return fetch(url, ctrl ? { signal: ctrl.signal } : {}).then(function (r) {
      clearTimeout(t);
      if (r.status === 404) { var e = new Error('404'); e.notFound = true; throw e; }
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }
  function fmtCep(c) { return String(c).replace(/\D/g, '').replace(/^(\d{5})(\d{3})$/, '$1-$2'); }
  function porCep(cep) {
    return getJSON('https://viacep.com.br/ws/' + cep + '/json/').then(function (d) {
      if (d.erro) { var e = new Error('404'); e.notFound = true; throw e; }
      return { cep: d.cep, rua: d.logradouro, complemento: d.complemento, bairro: d.bairro, cidade: d.localidade, uf: d.uf, estado: d.estado, ibge: d.ibge, ddd: d.ddd };
    }).catch(function (e) {
      if (e.notFound) throw e;
      return getJSON('https://brasilapi.com.br/api/cep/v2/' + cep).then(function (d) {
        return { cep: fmtCep(d.cep), rua: d.street, bairro: d.neighborhood, cidade: d.city, uf: d.state, ibge: d.ibge && d.ibge.city };
      });
    });
  }
  function linha(d) { return [d.rua, d.bairro, d.cidade + '/' + d.uf, 'CEP ' + fmtCep(d.cep)].filter(function (x) { return x && x !== '/'; }).join(', '); }
  function card(d) {
    var row = function (k, v) { return v ? '<div>' + k + '</div><div>' + UD.esc(v) + '</div>' : ''; };
    var full = linha(d);
    return '<div class="kv">' + row('CEP', fmtCep(d.cep)) + row('Logradouro', d.rua || '— (CEP geral do município)') + row('Complemento', d.complemento) +
      row('Bairro', d.bairro) + row('Cidade', d.cidade) + row('Estado', (d.estado ? d.estado + ' — ' : '') + d.uf) + row('DDD', d.ddd) + row('Código IBGE', d.ibge) + '</div>' +
      '<div class="btn-row" style="margin-top:14px"><button type="button" class="btn btn-ghost btn-sm" data-copy="' + UD.esc(full) + '">' + UD.ICONS.copy + 'Copiar endereço</button>' +
      '<a class="btn btn-ghost btn-sm" href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(full) + '" target="_blank" rel="noopener">Ver no mapa ↗</a></div>';
  }

  var tabs = $('cep-tabs').querySelectorAll('button');
  tabs.forEach(function (t) {
    t.addEventListener('click', function () {
      tabs.forEach(function (x) { x.setAttribute('aria-selected', x === t ? 'true' : 'false'); });
      $('cep-por-cep').hidden = t.getAttribute('data-tab') !== 'cep';
      $('cep-por-end').hidden = t.getAttribute('data-tab') !== 'end';
    });
  });

  var inp = $('cep-input');
  inp.addEventListener('input', function () {
    inp.value = inp.value.replace(/\D/g, '').slice(0, 8).replace(/^(\d{5})(\d)/, '$1-$2');
    if (inp.value.length === 9) $('cep-form').requestSubmit ? $('cep-form').requestSubmit() : null;
  });
  $('cep-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var cep = inp.value.replace(/\D/g, '');
    $('cep-out').innerHTML = '';
    if (cep.length !== 8) { UD.show($('cep-result'), 'bad', 'O CEP tem 8 números (ex.: 01001-000).'); return; }
    UD.show($('cep-result'), 'info', '<span class="spinner"></span> Buscando…');
    porCep(cep).then(function (d) {
      UD.hide($('cep-result')); $('cep-out').innerHTML = card(d); UD.track('consulta_cep', 'ok');
      UD.remember('cep-hist', { id: cep, label: fmtCep(cep), sub: [d.rua, d.cidade && d.cidade + '/' + d.uf].filter(Boolean).join(' · ') });
      UD.recentList($('cep-recent'), 'cep-hist', pickCep);
    }).catch(function (err) {
      UD.show($('cep-result'), err.notFound ? 'warn' : 'bad', err.notFound ? 'CEP não encontrado. Confira os números ou busque pelo endereço.' : 'O serviço de CEP não respondeu. Tente de novo em instantes.');
      UD.track('consulta_cep', err.notFound ? 'nao_encontrado' : 'erro');
    });
  });

  function pickCep(x) { inp.value = fmtCep(x.id); $('cep-form').requestSubmit ? $('cep-form').requestSubmit() : $('cep-form').dispatchEvent(new Event('submit')); }
  UD.recentList($('cep-recent'), 'cep-hist', pickCep);

  $('end-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var uf = $('end-uf').value, cidade = $('end-cidade').value.trim(), rua = $('end-rua').value.trim();
    $('end-out').innerHTML = '';
    if (!uf || cidade.length < 3 || rua.length < 3) { UD.show($('end-result'), 'bad', 'Escolha o estado e digite pelo menos 3 letras da cidade e da rua.'); return; }
    UD.show($('end-result'), 'info', '<span class="spinner"></span> Buscando…');
    getJSON('https://viacep.com.br/ws/' + uf + '/' + encodeURIComponent(cidade) + '/' + encodeURIComponent(rua) + '/json/').then(function (list) {
      if (!Array.isArray(list) || !list.length) { UD.show($('end-result'), 'warn', 'Nenhum CEP encontrado. Tente só o nome principal da rua (sem “Rua”, “Av.”, número).'); return; }
      UD.show($('end-result'), 'ok', list.length + (list.length === 1 ? ' resultado' : ' resultados') + (list.length >= 50 ? ' (mostrando os 50 primeiros — refine a busca)' : '') + '.');
      $('end-out').innerHTML = '<div class="table-wrap prose"><table><thead><tr><th>CEP</th><th>Logradouro</th><th>Bairro</th><th></th></tr></thead><tbody>' +
        list.map(function (d) {
          return '<tr><td><strong>' + UD.esc(d.cep) + '</strong></td><td>' + UD.esc(d.logradouro) + (d.complemento ? ' <span class="muted">(' + UD.esc(d.complemento) + ')</span>' : '') + '</td><td>' + UD.esc(d.bairro) + '</td>' +
            '<td><button type="button" class="btn btn-ghost btn-sm" data-copy="' + UD.esc(d.cep) + '">Copiar</button></td></tr>';
        }).join('') + '</tbody></table></div>';
      UD.track('consulta_endereco', 'ok');
    }).catch(function () { UD.show($('end-result'), 'bad', 'O serviço de CEP não respondeu. Tente de novo em instantes.'); });
  });
})();
