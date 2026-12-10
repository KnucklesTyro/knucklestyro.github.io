/* Gerador de senhas seguras — usa crypto.getRandomValues, nada sai do navegador */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var SETS = {
    lower: 'abcdefghijklmnopqrstuvwxyz',
    upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    digits: '0123456789',
    symbols: '!@#$%&*?-_=+.:;'
  };
  var AMBIG = /[Il1O0o]/g;

  function pool(opts) {
    var sets = [];
    ['lower', 'upper', 'digits', 'symbols'].forEach(function (k) {
      if (opts[k]) sets.push(opts.noAmbig ? SETS[k].replace(AMBIG, '') : SETS[k]);
    });
    return sets;
  }
  function gerar(len, opts) {
    var sets = pool(opts);
    if (!sets.length) return '';
    var all = sets.join(''), out = [];
    // garante ao menos 1 caractere de cada grupo escolhido
    sets.forEach(function (s) { out.push(s[UD.randInt(s.length)]); });
    var guard = 0;
    while (out.length < len && guard++ < 10000) {
      var ch = all[UD.randInt(all.length)], prev = out[out.length - 1];
      if (opts.noRepeat && prev !== undefined) {
        if (ch === prev) continue;
        if (/\d/.test(ch) && /\d/.test(prev) && Math.abs(+ch - +prev) === 1) continue;
        if (/[a-z]/i.test(ch) && /[a-z]/i.test(prev) && Math.abs(ch.toLowerCase().charCodeAt(0) - prev.toLowerCase().charCodeAt(0)) === 1) continue;
      }
      out.push(ch);
    }
    // embaralha (Fisher–Yates)
    for (var i = out.length - 1; i > 0; i--) { var j = UD.randInt(i + 1); var t = out[i]; out[i] = out[j]; out[j] = t; }
    if (opts.noRepeat) { // depois do embaralho, desfaz vizinhos iguais
      for (var k = 1; k < out.length; k++) if (out[k] === out[k - 1]) { var m = UD.randInt(out.length); var tt = out[k]; out[k] = out[m]; out[m] = tt; }
    }
    return out.slice(0, len).join('');
  }
  function entropia(len, opts) {
    var n = pool(opts).join('').length;
    return n ? Math.round(len * Math.log2(n)) : 0;
  }
  function forca(bits) {
    if (bits < 40) return { t: 'Fraca', c: 'var(--bad)', p: 20 };
    if (bits < 60) return { t: 'Razoável', c: 'var(--warn)', p: 45 };
    if (bits < 80) return { t: 'Forte', c: 'var(--ok)', p: 72 };
    return { t: 'Muito forte', c: 'var(--ok)', p: 100 };
  }
  function tempo(bits) { // estimativa com 100 bilhões de tentativas/s (ataque offline)
    var s = Math.pow(2, bits - 1) / 1e11;
    if (s < 1) return 'menos de 1 segundo';
    var u = [['séculos', 3.15e9], ['anos', 3.15e7], ['dias', 86400], ['horas', 3600], ['minutos', 60], ['segundos', 1]];
    for (var i = 0; i < u.length; i++) if (s >= u[i][1]) {
      var v = s / u[i][1];
      if (u[i][0] === 'séculos' && v > 1e6) return 'mais de 1 milhão de séculos';
      return Math.round(v).toLocaleString('pt-BR') + ' ' + u[i][0];
    }
    return '';
  }

  var len = $('pw-len');
  if (!len) return;
  function opts() {
    return { lower: $('pw-lower').checked, upper: $('pw-upper').checked, digits: $('pw-digits').checked, symbols: $('pw-symbols').checked, noAmbig: $('pw-ambig').checked, noRepeat: $('pw-repeat').checked };
  }
  function run() {
    var o = opts(), L = +len.value, qtd = +$('pw-qtd').value;
    $('pw-len-label').textContent = L;
    if (!o.lower && !o.upper && !o.digits && !o.symbols) {
      $('pw-out').innerHTML = '';
      UD.show($('pw-result'), 'warn', 'Escolha pelo menos um tipo de caractere.');
      return;
    }
    UD.hide($('pw-result'));
    var list = [];
    for (var i = 0; i < qtd; i++) list.push(gerar(L, o));
    $('pw-out').innerHTML = list.map(function (p) { return UD.outputRow(p, 'senha'); }).join('');
    var bits = entropia(L, o), f = forca(bits);
    var bar = $('pw-meter');
    bar.style.width = f.p + '%'; bar.style.background = f.c;
    $('pw-strength').innerHTML = '<strong style="color:' + f.c + '">' + f.t + '</strong> · cerca de ' + bits + ' bits de entropia · levaria ' + tempo(bits) + ' para ser descoberta por força bruta.';
  }
  ['pw-lower', 'pw-upper', 'pw-digits', 'pw-symbols', 'pw-ambig', 'pw-repeat', 'pw-qtd'].forEach(function (id) { $(id).addEventListener('change', run); });
  len.addEventListener('input', run);
  $('pw-gerar').addEventListener('click', function () { run(); UD.track('gerar_senha', String(len.value)); });
  run();
  window.UDPass = { gerar: gerar, entropia: entropia };
})();
