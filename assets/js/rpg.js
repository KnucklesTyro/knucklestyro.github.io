/* Calculadora de atributos de RPG (sistema caseiro da UtiliDigital) */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  if (!$('rpg-form')) return;
  var ids = ['forca', 'precisao', 'energia', 'velocidade', 'vitalidade', 'magia', 'arma'];
  function v(id) { return Math.max(0, parseInt($(id).value, 10) || 0); }
  function calc() {
    var r = {
      'Vida': 20 + v('vitalidade') * 5,
      'Energia': 10 + v('energia') * 3,
      'Defesa': 10 + v('velocidade'),
      'Ataque': '1d20 + ' + v('precisao'),
      'Dano físico': v('arma') + v('forca'),
      'Dano mágico': v('arma') + v('magia')
    };
    $('rpg-out').innerHTML = Object.keys(r).map(function (k) { return '<div>' + k + '</div><div><strong>' + r[k] + '</strong></div>'; }).join('');
    return r;
  }
  ids.forEach(function (id) { $(id).addEventListener('input', calc); });
  $('rpg-copy').addEventListener('click', function () {
    var r = calc();
    UD.copy(Object.keys(r).map(function (k) { return k + ': ' + r[k]; }).join('\n'), 'Ficha copiada!');
  });
  $('rpg-roll').addEventListener('click', function () {
    var d = UD.randInt(20) + 1, total = d + v('precisao');
    var kind = d === 20 ? 'ok' : d === 1 ? 'bad' : 'info';
    UD.show($('rpg-roll-out'), kind, 'Dado: <strong>' + d + '</strong> + Precisão ' + v('precisao') + ' = <strong>' + total + '</strong>' + (d === 20 ? ' — acerto crítico!' : d === 1 ? ' — falha crítica!' : ''));
  });
  calc();
})();
