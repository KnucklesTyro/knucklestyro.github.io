/* Validador e gerador de CPF e CNPJ (inclui o CNPJ alfanumérico da IN RFB 2.229/2024) */
(function () {
  var $ = function (id) { return document.getElementById(id); };

  // ---------- Regras ----------
  var REGIAO_CPF = ['RS', 'DF, GO, MS, MT e TO', 'AC, AM, AP, PA, RO e RR', 'CE, MA e PI', 'AL, PB, PE e RN', 'BA e SE', 'MG', 'ES e RJ', 'SP', 'PR e SC'];

  function cpfDV(nums) { // nums: array de 9 ou 10 dígitos
    var sum = 0, w = nums.length + 1;
    for (var i = 0; i < nums.length; i++) sum += nums[i] * (w - i);
    var r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  }
  function validaCPF(v) {
    var d = String(v).replace(/\D/g, '');
    if (d.length !== 11) return { ok: false, msg: 'O CPF precisa ter 11 dígitos (você digitou ' + d.length + ').' };
    if (/^(\d)\1{10}$/.test(d)) return { ok: false, msg: 'CPF inválido: todos os dígitos são iguais.' };
    var n = d.split('').map(Number);
    if (cpfDV(n.slice(0, 9)) !== n[9] || cpfDV(n.slice(0, 10)) !== n[10]) return { ok: false, msg: 'CPF inválido: os dígitos verificadores não conferem.' };
    return { ok: true, digits: d, regiao: REGIAO_CPF[n[8]] };
  }
  function geraCPF() {
    var n;
    do {
      n = []; for (var i = 0; i < 9; i++) n.push(UD.randInt(10));
    } while (/^(\d)\1+$/.test(n.join('')));
    n.push(cpfDV(n)); n.push(cpfDV(n));
    return n.join('');
  }
  function fmtCPF(d) { return d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4'); }

  // CNPJ: valor de cada caractere = código ASCII − 48 (0–9 → 0–9; A → 17 … Z → 42)
  function cnpjVal(c) { return c.charCodeAt(0) - 48; }
  function cnpjDV(chars) { // 12 ou 13 caracteres
    var sum = 0, w = chars.length - 7;
    for (var i = 0; i < chars.length; i++) {
      sum += cnpjVal(chars[i]) * w;
      w = w === 2 ? 9 : w - 1;
    }
    var r = sum % 11;
    return r < 2 ? 0 : 11 - r;
  }
  function limpaCNPJ(v) { return String(v).toUpperCase().replace(/[^0-9A-Z]/g, ''); }
  function validaCNPJ(v) {
    var c = limpaCNPJ(v);
    if (c.length !== 14) return { ok: false, msg: 'O CNPJ precisa ter 14 caracteres (você digitou ' + c.length + ').' };
    if (!/^[0-9A-Z]{12}\d{2}$/.test(c)) return { ok: false, msg: 'CNPJ inválido: os 2 últimos caracteres (dígitos verificadores) são sempre números.' };
    if (/^(\d)\1{13}$/.test(c)) return { ok: false, msg: 'CNPJ inválido: todos os dígitos são iguais.' };
    var base = c.slice(0, 12).split('');
    var d1 = cnpjDV(base), d2 = cnpjDV(base.concat(String(d1)));
    if (d1 !== +c[12] || d2 !== +c[13]) return { ok: false, msg: 'CNPJ inválido: os dígitos verificadores não conferem.' };
    var alfa = /[A-Z]/.test(c);
    return { ok: true, digits: c, alfa: alfa, filial: c.slice(8, 12) === '0001' ? 'Matriz (0001)' : 'Filial ' + c.slice(8, 12) };
  }
  function geraCNPJ(alfa) {
    var ALNUM = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ', base = [];
    for (var i = 0; i < 8; i++) base.push(alfa ? ALNUM[UD.randInt(36)] : String(UD.randInt(10)));
    base = base.concat(['0', '0', '0', '1']); // matriz
    if (!alfa && /^(\d)\1+$/.test(base.slice(0, 8).join(''))) return geraCNPJ(alfa);
    if (alfa && !/[A-Z]/.test(base.join(''))) base[UD.randInt(8)] = ALNUM[10 + UD.randInt(26)];
    var d1 = cnpjDV(base); base.push(String(d1));
    var d2 = cnpjDV(base); base.push(String(d2));
    return base.join('');
  }
  function fmtCNPJ(c) { return c.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, '$1.$2.$3/$4-$5'); }

  // ---------- Máscaras ----------
  function maskCPF(v) {
    var d = v.replace(/\D/g, '').slice(0, 11);
    return d.replace(/^(\d{3})(\d)/, '$1.$2').replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
  }
  function maskCNPJ(v) {
    var c = limpaCNPJ(v).slice(0, 14);
    var out = '';
    for (var i = 0; i < c.length; i++) {
      if (i === 2 || i === 5) out += '.'; else if (i === 8) out += '/'; else if (i === 12) out += '-';
      out += c[i];
    }
    return out;
  }

  // ---------- Interface ----------
  var tabs = document.querySelectorAll('[data-doc-tab]');
  tabs.forEach(function (t) {
    t.addEventListener('click', function () {
      var mode = t.getAttribute('data-doc-tab');
      tabs.forEach(function (x) { x.setAttribute('aria-selected', x === t ? 'true' : 'false'); });
      $('painel-cpf').hidden = mode !== 'cpf';
      $('painel-cnpj').hidden = mode !== 'cnpj';
      history.replaceState(null, '', mode === 'cnpj' ? '#cnpj' : '#cpf');
    });
  });
  if (location.hash === '#cnpj' && tabs[1]) tabs[1].click();

  var cpfIn = $('cpf-input'), cnpjIn = $('cnpj-input');
  if (cpfIn) {
    cpfIn.addEventListener('input', function () { cpfIn.value = maskCPF(cpfIn.value); UD.hide($('cpf-result')); });
    $('cpf-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var r = validaCPF(cpfIn.value);
      if (r.ok) UD.show($('cpf-result'), 'ok', '<strong>CPF válido.</strong> ' + fmtCPF(r.digits) + ' · emitido na região fiscal de ' + r.regiao + '.');
      else UD.show($('cpf-result'), 'bad', r.msg);
      UD.track('validar_cpf', r.ok ? 'valido' : 'invalido');
    });
    $('cpf-gerar').addEventListener('click', function () {
      var qtd = Math.min(50, Math.max(1, parseInt($('cpf-qtd').value, 10) || 1));
      var pont = $('cpf-pontuacao').checked, list = [];
      for (var i = 0; i < qtd; i++) { var c = geraCPF(); list.push(pont ? fmtCPF(c) : c); }
      renderList($('cpf-gerados'), list, 'CPF');
      UD.track('gerar_cpf', String(qtd));
    });
  }
  if (cnpjIn) {
    cnpjIn.addEventListener('input', function () { cnpjIn.value = maskCNPJ(cnpjIn.value); UD.hide($('cnpj-result')); });
    $('cnpj-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var r = validaCNPJ(cnpjIn.value);
      if (r.ok) {
        var extra = r.alfa ? ' · formato <strong>alfanumérico</strong> (novo padrão)' : '';
        var link = r.alfa ? '' : ' <a href="/consulta-cnpj?cnpj=' + r.digits + '">Ver dados da empresa →</a>';
        UD.show($('cnpj-result'), 'ok', '<strong>CNPJ válido.</strong> ' + fmtCNPJ(r.digits) + ' · ' + r.filial + extra + '.' + link);
      } else UD.show($('cnpj-result'), 'bad', r.msg);
      UD.track('validar_cnpj', r.ok ? 'valido' : 'invalido');
    });
    $('cnpj-gerar').addEventListener('click', function () {
      var qtd = Math.min(50, Math.max(1, parseInt($('cnpj-qtd').value, 10) || 1));
      var pont = $('cnpj-pontuacao').checked, alfa = $('cnpj-alfa').checked, list = [];
      for (var i = 0; i < qtd; i++) { var c = geraCNPJ(alfa); list.push(pont ? fmtCNPJ(c) : c); }
      renderList($('cnpj-gerados'), list, 'CNPJ');
      UD.track('gerar_cnpj', alfa ? 'alfa' : 'numerico');
    });
  }

  function renderList(box, list, label) {
    var html = list.map(function (v) { return UD.outputRow(v, label); }).join('');
    if (list.length > 1) html += '<div class="btn-row" style="margin-top:10px"><button type="button" class="btn btn-ghost btn-sm" data-copy="' + UD.esc(list.join('\n')) + '">' + UD.ICONS.copy + 'Copiar todos (' + list.length + ')</button></div>';
    box.innerHTML = '<div class="pw-list">' + html + '</div>';
  }

  // exposto para testes
  window.UDDocs = { validaCPF: validaCPF, geraCPF: geraCPF, validaCNPJ: validaCNPJ, geraCNPJ: geraCNPJ, maskCNPJ: maskCNPJ, maskCPF: maskCPF };
})();
