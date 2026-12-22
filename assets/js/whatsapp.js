/* Link e QR Code de WhatsApp (wa.me) com mensagem pronta */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  if (!$('wa-form')) return;
  $('wa-tel').addEventListener('input', function () {
    var d = this.value.replace(/\D/g, '').slice(0, 11);
    if ($('wa-ddi').value !== '55') { this.value = d; return; }
    this.value = d.replace(/^(\d{2})(\d)/, '($1) $2').replace(/(\d)(\d{4})$/, '$1-$2');
  });
  $('wa-msg').addEventListener('input', function () { $('wa-count').textContent = this.value.length; });
  $('wa-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var ddi = $('wa-ddi').value.replace(/\D/g, ''), tel = $('wa-tel').value.replace(/\D/g, '');
    if (ddi === '55' && tel.length !== 10 && tel.length !== 11) { UD.show($('wa-result'), 'bad', 'Digite o DDD e o número (ex.: 11 98765-4321).'); return; }
    if (tel.length < 6) { UD.show($('wa-result'), 'bad', 'Número muito curto.'); return; }
    var msg = $('wa-msg').value.trim();
    var link = 'https://wa.me/' + ddi + tel + (msg ? '?text=' + encodeURIComponent(msg) : '');
    $('wa-link').textContent = link;
    $('wa-open').href = link;
    $('wa-link-wrap').hidden = false;
    UD.show($('wa-result'), 'ok', 'Link pronto! Quem escanear o QR Code abre a conversa' + (msg ? ' com a mensagem já escrita.' : '.'));
    UDQR.setText(link);
    if ($('wa-lembrar').checked) UD.save('whatsapp', { ddi: ddi, tel: $('wa-tel').value, msg: msg });
    else UD.save('whatsapp', null);
    UD.track('gerar_whatsapp', null, { lembrar: $('wa-lembrar').checked ? 'sim' : 'nao' });
  });
  var salvo = UD.load('whatsapp');
  if (salvo && salvo.tel) {
    $('wa-ddi').value = salvo.ddi || '55'; $('wa-tel').value = salvo.tel; $('wa-msg').value = salvo.msg || '';
    $('wa-count').textContent = $('wa-msg').value.length;
    $('wa-memo').hidden = false;
    UD.track('memoria', 'whatsapp_preenchido');
  }
  $('wa-esquecer').addEventListener('click', function () {
    UD.save('whatsapp', null);
    $('wa-tel').value = ''; $('wa-msg').value = ''; $('wa-count').textContent = '0';
    $('wa-lembrar').checked = false; $('wa-memo').hidden = true;
    UD.toast('Seus dados foram apagados deste aparelho.');
    UD.track('memoria', 'whatsapp_esquecido');
  });
  $('wa-copy').addEventListener('click', function () { UD.copy($('wa-link').textContent, 'Link copiado!'); });
})();
