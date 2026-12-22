/* Gerador de PIX "copia e cola" (BR Code estático, padrão EMV do Banco Central) + QR Code */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  if (!$('pix-form')) return;

  function tlv(id, value) { var len = String(value.length); return id + (len.length < 2 ? '0' + len : len) + value; }
  function crc16(str) { // CRC16/CCITT-FALSE
    var crc = 0xFFFF, bytes = new TextEncoder().encode(str);
    for (var i = 0; i < bytes.length; i++) {
      crc ^= bytes[i] << 8;
      for (var j = 0; j < 8; j++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
    }
    return ('000' + crc.toString(16).toUpperCase()).slice(-4);
  }
  function semAcento(s) { return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 .,\-\/]/g, '').replace(/\s+/g, ' ').trim(); }

  function normalizaChave(tipo, v) {
    v = String(v).trim();
    if (tipo === 'cpf') {
      var d = v.toUpperCase().replace(/[^0-9A-Z]/g, '');
      if (d.length === 11 && UDDocsLite.cpf(d)) return { ok: true, v: d };
      if (d.length === 14 && UDDocsLite.cnpj(d)) return { ok: true, v: d };
      return { ok: false, msg: 'CPF/CNPJ inválido. Confira os números.' };
    }
    if (tipo === 'tel') {
      var t = v.replace(/\D/g, '');
      if (t.indexOf('55') === 0 && (t.length === 12 || t.length === 13)) t = t.slice(2);
      if (t.length !== 10 && t.length !== 11) return { ok: false, msg: 'Celular deve ter DDD + número (ex.: 11 98765-4321).' };
      return { ok: true, v: '+55' + t };
    }
    if (tipo === 'email') {
      var e = v.toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) || e.length > 77) return { ok: false, msg: 'E-mail inválido.' };
      return { ok: true, v: e };
    }
    var k = v.toLowerCase();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(k)) return { ok: false, msg: 'A chave aleatória tem 32 caracteres no formato xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx.' };
    return { ok: true, v: k };
  }
  function payload(o) {
    var gui = tlv('00', 'br.gov.bcb.pix') + tlv('01', o.chave);
    var desc = o.descricao ? semAcento(o.descricao) : '';
    var room = 99 - gui.length - 4;
    if (desc && room > 0) gui += tlv('02', desc.slice(0, room));
    var p = tlv('00', '01') + tlv('26', gui) + tlv('52', '0000') + tlv('53', '986');
    if (o.valor > 0) p += tlv('54', o.valor.toFixed(2));
    p += tlv('58', 'BR') + tlv('59', semAcento(o.nome).slice(0, 25) || 'RECEBEDOR') + tlv('60', semAcento(o.cidade).slice(0, 15) || 'BRASIL');
    p += tlv('62', tlv('05', (o.txid || '***').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***'));
    p += '6304';
    return p + crc16(p);
  }
  // validação mínima de CPF/CNPJ (independente da página de documentos)
  var UDDocsLite = {
    cpf: function (d) {
      if (/^(\d)\1{10}$/.test(d)) return false;
      for (var t = 9; t < 11; t++) {
        var s = 0; for (var i = 0; i < t; i++) s += +d[i] * (t + 1 - i);
        if (((s * 10) % 11) % 10 !== +d[t]) return false;
      }
      return true;
    },
    cnpj: function (c) {
      if (/^(\d)\1{13}$/.test(c)) return false;
      function dv(chars) { var s = 0, w = chars.length - 7; for (var i = 0; i < chars.length; i++) { s += (chars.charCodeAt(i) - 48) * w; w = w === 2 ? 9 : w - 1; } var r = s % 11; return r < 2 ? 0 : 11 - r; }
      return dv(c.slice(0, 12)) === +c[12] && dv(c.slice(0, 13)) === +c[13];
    }
  };

  var PH = { cpf: '000.000.000-00 ou 00.000.000/0000-00', tel: '(11) 98765-4321', email: 'voce@email.com', evp: 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx' };
  $('pix-tipo').addEventListener('change', function () { $('pix-chave').placeholder = PH[this.value]; $('pix-chave').focus(); });
  $('pix-valor').addEventListener('input', function () {
    var d = this.value.replace(/\D/g, '').replace(/^0+/, '');
    if (!d) { this.value = ''; return; }
    while (d.length < 3) d = '0' + d;
    this.value = (+d.slice(0, -2)).toLocaleString('pt-BR') + ',' + d.slice(-2);
  });

  $('pix-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var tipo = $('pix-tipo').value, k = normalizaChave(tipo, $('pix-chave').value);
    if (!k.ok) { UD.show($('pix-result'), 'bad', k.msg); return; }
    if (!$('pix-nome').value.trim() || !$('pix-cidade').value.trim()) { UD.show($('pix-result'), 'bad', 'Preencha o nome de quem recebe e a cidade — são obrigatórios no padrão do PIX.'); return; }
    var valor = parseFloat(($('pix-valor').value || '0').replace(/\./g, '').replace(',', '.')) || 0;
    var code = payload({ chave: k.v, nome: $('pix-nome').value, cidade: $('pix-cidade').value, valor: valor, txid: $('pix-txid').value, descricao: $('pix-desc').value });
    $('pix-code').textContent = code;
    $('pix-code-wrap').hidden = false;
    UD.show($('pix-result'), 'ok', 'PIX gerado' + (valor ? ' no valor de <strong>R$ ' + valor.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) + '</strong>' : ' (valor livre: quem paga digita o valor)') + '. Faça um teste pagando R$ 0,01 antes de divulgar.');
    UDQR.setText(code);
    if ($('pix-lembrar').checked) UD.save('pix', { tipo: tipo, chave: $('pix-chave').value.trim(), nome: $('pix-nome').value.trim(), cidade: $('pix-cidade').value.trim() });
    else UD.save('pix', null);
    UD.track('gerar_pix', tipo, { lembrar: $('pix-lembrar').checked ? 'sim' : 'nao' });
  });
  // dados salvos neste aparelho: na próxima visita é só digitar o valor
  var salvo = UD.load('pix');
  if (salvo && salvo.chave) {
    $('pix-tipo').value = salvo.tipo || 'cpf';
    $('pix-chave').placeholder = PH[$('pix-tipo').value];
    $('pix-chave').value = salvo.chave; $('pix-nome').value = salvo.nome || ''; $('pix-cidade').value = salvo.cidade || '';
    $('pix-memo').hidden = false;
    UD.track('memoria', 'pix_preenchido');
  }
  $('pix-esquecer').addEventListener('click', function () {
    UD.save('pix', null);
    $('pix-chave').value = ''; $('pix-nome').value = ''; $('pix-cidade').value = '';
    $('pix-lembrar').checked = false; $('pix-memo').hidden = true;
    UD.toast('Seus dados foram apagados deste aparelho.');
    UD.track('memoria', 'pix_esquecido');
  });
  $('pix-copy').addEventListener('click', function () { UD.copy($('pix-code').textContent, 'Código PIX copiado!'); });

  window.UDPix = { payload: payload, crc16: crc16, normalizaChave: normalizaChave };
})();
