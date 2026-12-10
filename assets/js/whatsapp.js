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
    UD.track('gerar_whatsapp');
  });
  $('wa-copy').addEventListener('click', function () { UD.copy($('wa-link').textContent, 'Link copiado!'); });
})();
