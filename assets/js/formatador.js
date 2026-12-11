/* Formatador e validador de JSON e XML. Tudo roda no navegador; nada é enviado.
   Os analisadores são próprios (não usam JSON.parse/DOMParser) para dar a linha, a coluna
   e uma explicação em português de cada problema, e para formatar sem perder nada
   (números grandes, chaves repetidas, espaços dentro de textos). */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var root = document.querySelector('[data-fmt]');
  if (!root) return;
  var MODE = root.getAttribute('data-fmt');

  // ------------------------------------------------------------ utilidades
  function lineCol(src, pos) {
    var line = 1, col = 1;
    for (var i = 0; i < pos && i < src.length; i++) {
      if (src.charCodeAt(i) === 10) { line++; col = 1; } else col++;
    }
    return { line: line, col: col };
  }
  function Fail(pos, msg) { this.pos = pos; this.msg = msg; }
  function fail(pos, msg) { throw new Fail(pos, msg); }
  function show(ch) {
    if (ch === undefined || ch === '') return 'o fim do texto';
    if (ch === '\n') return 'uma quebra de linha';
    if (ch === '\t') return 'uma tabulação';
    if (ch === ' ') return 'um espaço';
    return '<code>' + UD.esc(ch) + '</code>';
  }
  function fmtBytes(b) {
    if (b < 1024) return b + ' B';
    if (b < 1048576) return (b / 1024).toFixed(1).replace('.', ',') + ' KB';
    return (b / 1048576).toFixed(1).replace('.', ',') + ' MB';
  }
  function plural(n, um, varios) { return n.toLocaleString('pt-BR') + ' ' + (n === 1 ? um : varios); }

  // ============================================================ JSON
  var OPEN_NAME = { '{': 'o objeto <code>{</code>', '[': 'a lista <code>[</code>' };
  function parseJSON(src) {
    var i = 0, n = src.length, stack = [], warnings = [];
    function ws() {
      for (;;) {
        var c = src[i];
        if (c === ' ' || c === '\t' || c === '\n' || c === '\r') { i++; continue; }
        if (c === '/' && (src[i + 1] === '/' || src[i + 1] === '*')) fail(i, 'Comentários (<code>//</code> ou <code>/* */</code>) não são permitidos em JSON. Apague o comentário ou use o botão <strong>Reparar</strong>.');
        if (c === '﻿') { i++; continue; }
        return;
      }
    }
    function unexpectedEnd() {
      var top = stack[stack.length - 1];
      if (top) { var lc = lineCol(src, top.pos); fail(n, 'O JSON terminou antes da hora: ' + OPEN_NAME[top.ch] + ' aberto na <strong>linha ' + lc.line + '</strong> não foi fechado com <code>' + (top.ch === '{' ? '}' : ']') + '</code>.'); }
      fail(n, 'O JSON terminou antes da hora.');
    }
    function badValue() {
      var c = src[i];
      if (c === undefined) unexpectedEnd();
      if (c === "'") fail(i, 'Texto entre aspas simples. O JSON só aceita <strong>aspas duplas</strong>: troque <code>\'texto\'</code> por <code>"texto"</code>.');
      if (c === '“' || c === '”') fail(i, 'Aspas “curvas” (de editor de texto). O JSON só aceita aspas retas <code>"</code>.');
      if (c === ',') fail(i, 'Vírgula no lugar errado: esperava um valor aqui. Talvez haja duas vírgulas seguidas ou uma vírgula logo depois de <code>[</code>.');
      if (c === '}' || c === ']') fail(i, 'Esperava um valor, mas encontrei ' + show(c) + '.');
      var w = /^[A-Za-z_$][\w$]*/.exec(src.slice(i, i + 40));
      if (w) {
        var m = { True: 'true', False: 'false', None: 'null', TRUE: 'true', FALSE: 'false', NULL: 'null', Null: 'null', undefined: 'null', NaN: 'null', Infinity: 'null' }[w[0]];
        if (m) fail(i, 'Valor <code>' + UD.esc(w[0]) + '</code> não existe em JSON. Use <code>' + m + '</code>' + (w[0] === 'NaN' || w[0] === 'Infinity' || w[0] === 'undefined' ? ' ou um número/texto' : ' (tudo minúsculo)') + '.');
        fail(i, 'Texto sem aspas: <code>' + UD.esc(w[0]) + '</code>. Em JSON, todo texto precisa estar entre aspas duplas: <code>"' + UD.esc(w[0]) + '"</code>.');
      }
      fail(i, 'Esperava um valor (texto entre aspas, número, objeto, lista, true, false ou null), mas encontrei ' + show(c) + '.');
    }
    function str() {
      var start = i; i++;
      for (;;) {
        var c = src[i];
        if (c === undefined) fail(start, 'Este texto abre aspas e nunca fecha. Falta um <code>"</code> no final.');
        if (c === '"') { i++; return src.slice(start, i); }
        if (c === '\\') {
          var e = src[i + 1];
          if (e === 'u') { if (!/^[0-9a-fA-F]{4}$/.test(src.substr(i + 2, 4))) fail(i, 'Código <code>\\u</code> inválido: precisa de 4 dígitos hexadecimais, como <code>\\u00e9</code>.'); i += 6; continue; }
          if ('"\\/bfnrt'.indexOf(e) < 0 || e === undefined) fail(i, 'Barra invertida inválida: <code>\\' + UD.esc(e || '') + '</code>. Para escrever uma barra <code>\\</code> dentro do texto use <code>\\\\</code> (comum em caminhos do Windows).');
          i += 2; continue;
        }
        if (c === '\n' || c === '\r') fail(i, 'Quebra de linha dentro de um texto. Em JSON, o texto precisa ficar numa linha só; use <code>\\n</code> para indicar a quebra — ou faltou fechar as aspas.');
        if (c === '\t') fail(i, 'Tabulação dentro de um texto. Use <code>\\t</code> no lugar.');
        if (c.charCodeAt(0) < 32) fail(i, 'Caractere de controle invisível dentro do texto. Apague-o ou use o botão <strong>Reparar</strong>.');
        i++;
      }
    }
    function num() {
      var m = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(src.slice(i, i + 400));
      var loose = /^[+-]?[\d.]+([eE][+-]?\d+)?/.exec(src.slice(i, i + 400));
      if (!m || (loose && loose[0].length > m[0].length)) {
        var t = loose ? loose[0] : src[i];
        var why = /^[+]/.test(t) ? 'o sinal <code>+</code> não é permitido' : /^-?0\d/.test(t) ? 'zeros à esquerda não são permitidos' : /^-?\./.test(t) ? 'precisa de um zero antes do ponto (<code>0.5</code>)' : /\.$|\.(?!\d)/.test(t) ? 'precisa de dígitos depois do ponto' : 'formato inválido';
        if (/^-?\d+,\d/.test(src.slice(i, i + 40))) why = 'use <strong>ponto</strong> como separador decimal, não vírgula';
        fail(i, 'Número inválido <code>' + UD.esc(t) + '</code>: ' + why + '.');
      }
      i += m[0].length;
      if (!m[2] && !m[3] && Math.abs(Number(m[0])) > 9007199254740991) warnings.push({ pos: i - m[0].length, msg: 'O número <code>' + m[0] + '</code> é grande demais para JavaScript guardar com exatidão (acima de 9.007.199.254.740.991). Aqui ele é mantido como está, mas alguns sistemas podem arredondá-lo — se for um código ou ID, considere enviá-lo como texto.' });
      return m[0];
    }
    function value() {
      ws();
      var c = src[i];
      if (c === '{') return obj();
      if (c === '[') return arr();
      if (c === '"') return { t: 'lit', raw: str() };
      if (c === '-' || (c >= '0' && c <= '9') || c === '.' || c === '+') return { t: 'lit', raw: num() };
      if (src.startsWith('true', i) && !/[\w$]/.test(src[i + 4] || '')) { i += 4; return { t: 'lit', raw: 'true' }; }
      if (src.startsWith('false', i) && !/[\w$]/.test(src[i + 5] || '')) { i += 5; return { t: 'lit', raw: 'false' }; }
      if (src.startsWith('null', i) && !/[\w$]/.test(src[i + 4] || '')) { i += 4; return { t: 'lit', raw: 'null' }; }
      badValue();
    }
    function obj() {
      stack.push({ ch: '{', pos: i }); i++;
      var items = [], seen = {};
      ws();
      if (src[i] === '}') { i++; stack.pop(); return { t: 'obj', items: items }; }
      for (;;) {
        ws();
        var c = src[i];
        if (c === undefined) unexpectedEnd();
        if (c !== '"') {
          if (c === '}') fail(i, 'Vírgula sobrando antes de <code>}</code>. O último item de um objeto não pode ter vírgula depois.');
          if (c === "'") fail(i, 'Nome de campo entre aspas simples. Use aspas duplas: <code>"nome"</code>.');
          if (c === ',') fail(i, 'Duas vírgulas seguidas.');
          var w = /^[^\s:,{}\[\]"]+/.exec(src.slice(i, i + 60));
          if (w && /^\d+$/.test(w[0]) && src[i - 1] === ',' && /\d$/.test(src.slice(0, i - 1))) fail(i - 1, 'Vírgula dentro de um número? Em JSON o separador decimal é o <strong>ponto</strong>: escreva <code>1.5</code>, não <code>1,5</code>.');
          if (w) fail(i, 'Nome de campo sem aspas: <code>' + UD.esc(w[0]) + '</code>. Em JSON escreva <code>"' + UD.esc(w[0]) + '"</code>.');
          fail(i, 'Esperava o nome de um campo entre aspas duplas, mas encontrei ' + show(c) + '.');
        }
        var kpos = i, key = str();
        var kdec; try { kdec = JSON.parse(key); } catch (e) { kdec = key; }
        if (Object.prototype.hasOwnProperty.call(seen, kdec)) warnings.push({ pos: kpos, msg: 'O campo <code>' + UD.esc(key) + '</code> aparece duas vezes no mesmo objeto (a primeira na linha ' + lineCol(src, seen[kdec]).line + '). A maioria dos sistemas fica só com o último valor.' });
        else seen[kdec] = kpos;
        ws();
        if (src[i] !== ':') {
          if (src[i] === '=') fail(i, 'Use dois-pontos <code>:</code> entre o nome do campo e o valor, não <code>=</code>.');
          fail(i, 'Falta o dois-pontos <code>:</code> depois do campo <code>' + UD.esc(key) + '</code>.');
        }
        i++;
        var v = value();
        items.push({ k: key, v: v });
        ws();
        c = src[i];
        if (c === ',') { i++; continue; }
        if (c === '}') { i++; stack.pop(); return { t: 'obj', items: items }; }
        if (c === undefined) unexpectedEnd();
        if (c === '"' || /[\w$']/.test(c)) fail(i, 'Falta uma <strong>vírgula</strong> antes deste campo (entre ele e o valor anterior).');
        if (c === ']') { var lc = lineCol(src, stack[stack.length - 1].pos); fail(i, 'Encontrei <code>]</code>, mas o que está aberto é o objeto <code>{</code> da linha ' + lc.line + '. Feche com <code>}</code>.'); }
        fail(i, 'Depois de um valor, esperava <code>,</code> ou <code>}</code>, mas encontrei ' + show(c) + '.');
      }
    }
    function arr() {
      stack.push({ ch: '[', pos: i }); i++;
      var items = [];
      ws();
      if (src[i] === ']') { i++; stack.pop(); return { t: 'arr', items: items }; }
      for (;;) {
        ws();
        if (src[i] === ']') fail(i, 'Vírgula sobrando antes de <code>]</code>. O último item de uma lista não pode ter vírgula depois.');
        items.push(value());
        ws();
        var c = src[i];
        if (c === ',') { i++; continue; }
        if (c === ']') { i++; stack.pop(); return { t: 'arr', items: items }; }
        if (c === undefined) unexpectedEnd();
        if (c === '}') { var lc = lineCol(src, stack[stack.length - 1].pos); fail(i, 'Encontrei <code>}</code>, mas o que está aberto é a lista <code>[</code> da linha ' + lc.line + '. Feche com <code>]</code>.'); }
        if (c === ':') fail(i, 'Dois-pontos dentro de uma lista. Se são pares nome/valor, a lista <code>[ ]</code> deveria ser um objeto <code>{ }</code>.');
        fail(i, 'Falta uma <strong>vírgula</strong> entre os itens da lista (antes de ' + show(c) + ').');
      }
    }
    ws();
    if (i >= n) fail(0, 'Cole um JSON para começar.');
    var tree = value();
    ws();
    if (i < n) {
      var c = src[i];
      if (c === '}' || c === ']') fail(i, 'Tem um <code>' + c + '</code> sobrando: tudo já estava fechado antes dele.');
      if (c === ',') fail(i, 'Vírgula depois do fim do JSON. Se são vários itens, coloque-os dentro de uma lista <code>[ ]</code>.');
      fail(i, 'Há conteúdo depois do fim do JSON. Parecem dois JSONs colados — se forem vários itens, coloque-os dentro de uma lista <code>[ ... ]</code>, separados por vírgula.');
    }
    return { tree: tree, warnings: warnings };
  }

  function printJSON(node, ind, sort, depth) {
    depth = depth || 0;
    if (node.t === 'lit') return node.raw;
    var open = node.t === 'obj' ? '{' : '[', close = node.t === 'obj' ? '}' : ']';
    if (!node.items.length) return open + close;
    var items = node.items;
    if (sort && node.t === 'obj') items = items.slice().sort(function (a, b) { return a.k < b.k ? -1 : a.k > b.k ? 1 : 0; });
    var parts = items.map(function (it) {
      return node.t === 'obj' ? it.k + (ind === null ? ':' : ': ') + printJSON(it.v, ind, sort, depth + 1) : printJSON(it, ind, sort, depth + 1);
    });
    if (ind === null) return open + parts.join(',') + close;
    var pad = repeat(ind, depth + 1), padEnd = repeat(ind, depth);
    return open + '\n' + pad + parts.join(',\n' + pad) + '\n' + padEnd + close;
  }
  function repeat(s, k) { var r = ''; while (k-- > 0) r += s; return r; }
  function statsJSON(node) {
    var s = { obj: 0, arr: 0, vals: 0, depth: 0 };
    (function walk(nd, d) {
      if (d > s.depth) s.depth = d;
      if (nd.t === 'lit') { s.vals++; return; }
      s[nd.t]++;
      nd.items.forEach(function (it) { walk(nd.t === 'obj' ? it.v : it, d + 1); });
    })(node, 0);
    return plural(s.obj, 'objeto', 'objetos') + ' · ' + plural(s.arr, 'lista', 'listas') + ' · ' + plural(s.vals, 'valor', 'valores') + ' · ' + plural(s.depth, 'nível', 'níveis');
  }

  // Reparo automático dos erros mais comuns (vindos de JavaScript, Python, planilhas e editores)
  function repairJSON(src) {
    var fixes = {}, add = function (k) { fixes[k] = (fixes[k] || 0) + 1; };
    var toks = [], i = 0, n = src.length;
    if (src.charCodeAt(0) === 0xFEFF) i = 1;
    while (i < n) {
      var c = src[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === '/' && src[i + 1] === '/') { var e = src.indexOf('\n', i); i = e < 0 ? n : e; add('comentários removidos'); continue; }
      if (c === '/' && src[i + 1] === '*') { var e2 = src.indexOf('*/', i + 2); i = e2 < 0 ? n : e2 + 2; add('comentários removidos'); continue; }
      if (c === '#') { var e3 = src.indexOf('\n', i); i = e3 < 0 ? n : e3; add('comentários removidos'); continue; }
      if ('{}[],:'.indexOf(c) >= 0) { toks.push({ t: c }); i++; continue; }
      if (c === '"' || c === "'" || c === '“' || c === '‘' || c === '`') {
        var close = c === '“' ? /[”“"]/ : c === '‘' ? /[’‘']/ : null, j = i + 1, val = '';
        while (j < n) {
          var d = src[j];
          if (d === '\\' && j + 1 < n) {
            var nx = src[j + 1];
            if (nx === "'" ) { val += "'"; j += 2; continue; }
            if ('"\\/bfnrtu'.indexOf(nx) >= 0) { val += d + nx; j += 2; continue; }
            val += '\\\\'; j++; add('barras invertidas corrigidas'); continue;
          }
          if (close ? close.test(d) : d === c) break;
          if (d === '"') { val += '\\"'; j++; continue; }
          if (d === '\n') { val += '\\n'; j++; add('quebras de linha dentro de textos'); continue; }
          if (d === '\r') { j++; continue; }
          if (d === '\t') { val += '\\t'; j++; continue; }
          if (d.charCodeAt(0) < 32) { j++; continue; }
          val += d; j++;
        }
        if (c !== '"') add(c === "'" ? 'aspas simples trocadas por duplas' : 'aspas trocadas por aspas retas');
        if (j >= n) add('aspas fechadas no fim');
        toks.push({ t: 's', v: '"' + val + '"' }); i = j + 1; continue;
      }
      var m = /^[^\s{}\[\],:"'“‘`]+/.exec(src.slice(i, i + 200));
      if (!m) { i++; continue; }
      toks.push({ t: 'w', v: m[0] }); i += m[0].length;
    }
    // reconstrói com as regras do JSON
    var out = [], stack = [], expectKey = function () { var top = stack[stack.length - 1]; var last = out[out.length - 1]; return top === '{' && (last === '{' || last === ','); };
    var isEnd = function (x) { return x !== undefined && x !== '{' && x !== '[' && x !== ',' && x !== ':'; };
    var LIT = { 'true': 'true', 'false': 'false', 'null': 'null', True: 'true', False: 'false', None: 'null', TRUE: 'true', FALSE: 'false', NULL: 'null', Null: 'null', undefined: 'null', NaN: 'null', Infinity: 'null', '-Infinity': 'null' };
    for (var k = 0; k < toks.length; k++) {
      var tk = toks[k], last = out[out.length - 1];
      if (tk.t === ',') {
        var nxt = toks[k + 1];
        if (!nxt || nxt.t === '}' || nxt.t === ']') { add('vírgulas sobrando removidas'); continue; }
        if (last === ',' || last === '[' || last === '{' || last === undefined) { add('vírgulas sobrando removidas'); continue; }
        out.push(','); continue;
      }
      if (tk.t === ':') { out.push(':'); continue; }
      if (tk.t === '}' || tk.t === ']') {
        if (!stack.length) { add('fechamentos sobrando removidos'); continue; }
        var want = stack[stack.length - 1] === '{' ? '}' : ']';
        if (tk.t !== want) add('fechamentos trocados corrigidos');
        stack.pop(); out.push(want); continue;
      }
      // é início de valor ou chave
      if (isEnd(last) && stack.length) { out.push(','); add('vírgulas que faltavam'); }
      else if (isEnd(last) && !stack.length) break; // conteúdo depois do fim
      if (tk.t === '{' || tk.t === '[') { stack.push(tk.t); out.push(tk.t); continue; }
      var key = expectKey();
      if (tk.t === 's') { out.push(tk.v); }
      else {
        var w = tk.v;
        if (key) { out.push(JSON.stringify(w)); add('nomes de campo sem aspas'); }
        else if (Object.prototype.hasOwnProperty.call(LIT, w)) { if (LIT[w] !== w) add('valores ajustados (True, None, NaN…)'); out.push(LIT[w]); }
        else if (/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(w)) {
          var num = Number(w), raw = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/.test(w) ? w : String(num);
          if (raw !== w) add('números ajustados');
          out.push(isFinite(num) ? raw : 'null');
        } else { out.push(JSON.stringify(w)); add('textos sem aspas'); }
      }
      if (key) { var nt = toks[k + 1]; if (!nt || nt.t !== ':') { out.push(':'); add('dois-pontos que faltavam'); } }
    }
    while (stack.length) { out.push(stack.pop() === '{' ? '}' : ']'); add('fechamentos que faltavam'); }
    return { text: out.join(''), fixes: fixes };
  }

  // ============================================================ XML
  var NAME = /[A-Za-z_:À-￯][\w.\-:·À-￯]*/y;
  var XML_ENT = { amp: 1, lt: 1, gt: 1, quot: 1, apos: 1 };
  function parseXML(src) {
    var i = 0, n = src.length, stack = [], doc = [], warnings = [], rootSeen = false, rootClosed = false, hasDoctype = false;
    if (src.charCodeAt(0) === 0xFEFF) i = 1;
    var cur = function () { return stack.length ? stack[stack.length - 1].children : doc; };
    function readName(at) { NAME.lastIndex = at; var m = NAME.exec(src); return m ? m[0] : null; }
    function checkEntities(text, base, where) {
      var re = /&/g, m;
      while ((m = re.exec(text))) {
        var rest = text.slice(m.index, m.index + 40), e = /^&(#\d+|#x[0-9a-fA-F]+|[A-Za-z_:][\w.\-:]*);/.exec(rest);
        if (!e) fail(base + m.index, 'Caractere <code>&amp;</code> solto ' + where + '. Em XML ele precisa ser escrito como <code>&amp;amp;</code> (ex.: <code>Silva &amp;amp; Souza</code>).');
        var name = e[1];
        if (name[0] !== '#' && !XML_ENT[name] && !hasDoctype) fail(base + m.index, 'A entidade <code>&amp;' + UD.esc(name) + ';</code> não existe em XML (ela é do HTML). O XML só conhece <code>&amp;amp; &amp;lt; &amp;gt; &amp;quot; &amp;apos;</code>' + (name === 'nbsp' ? ' — use <code>&amp;#160;</code> no lugar.' : ' ou códigos numéricos como <code>&amp;#233;</code>.'));
      }
    }
    while (i < n) {
      if (src[i] === '<') {
        if (src.startsWith('<?', i)) {
          var e = src.indexOf('?>', i);
          if (e < 0) fail(i, 'Instrução <code>&lt;?</code> sem o fechamento <code>?&gt;</code>.');
          var body = src.slice(i, e + 2);
          if (/^<\?xml[\s?]/i.test(body)) {
            if (src.slice(0, i).replace(/^﻿/, '') !== '') fail(i, 'A declaração <code>&lt;?xml ...?&gt;</code> precisa ser a <strong>primeira coisa</strong> do arquivo — não pode ter espaço, linha em branco ou texto antes dela.');
            doc.push({ t: 'raw', v: body });
          } else cur().push({ t: 'raw', v: body });
          i = e + 2; continue;
        }
        if (src.startsWith('<!--', i)) {
          var ce = src.indexOf('-->', i + 4);
          if (ce < 0) fail(i, 'Comentário <code>&lt;!--</code> sem o fechamento <code>--&gt;</code>.');
          var dd = src.indexOf('--', i + 4);
          if (dd < ce) fail(dd, 'Um comentário XML não pode ter <code>--</code> no meio.');
          cur().push({ t: 'raw', v: src.slice(i, ce + 3) }); i = ce + 3; continue;
        }
        if (src.startsWith('<![CDATA[', i)) {
          if (!stack.length) fail(i, 'Bloco <code>CDATA</code> fora do elemento principal.');
          var cd = src.indexOf(']]>', i);
          if (cd < 0) fail(i, 'Bloco <code>&lt;![CDATA[</code> sem o fechamento <code>]]&gt;</code>.');
          cur().push({ t: 'cdata', v: src.slice(i, cd + 3) }); i = cd + 3; continue;
        }
        if (src.startsWith('<!DOCTYPE', i) || src.startsWith('<!doctype', i)) {
          if (rootSeen) fail(i, 'O <code>DOCTYPE</code> precisa vir antes do elemento principal.');
          var j = i + 9, depth = 0;
          for (; j < n; j++) { var ch = src[j]; if (ch === '[') depth++; else if (ch === ']') depth--; else if (ch === '>' && depth <= 0) break; }
          if (j >= n) fail(i, '<code>DOCTYPE</code> sem fechamento <code>&gt;</code>.');
          hasDoctype = true; doc.push({ t: 'raw', v: src.slice(i, j + 1) }); i = j + 1; continue;
        }
        if (src[i + 1] === '/') {
          var nm = readName(i + 2);
          if (!nm) fail(i, 'Tag de fechamento sem nome: depois de <code>&lt;/</code> deve vir o nome da tag.');
          var k = i + 2 + nm.length; while (/\s/.test(src[k] || '')) k++;
          if (src[k] !== '>') fail(k, 'A tag de fechamento <code>&lt;/' + UD.esc(nm) + '&gt;</code> não pode ter atributos nem outros caracteres — esperava <code>&gt;</code>.');
          var top = stack[stack.length - 1];
          if (!top) fail(i, 'Fechamento <code>&lt;/' + UD.esc(nm) + '&gt;</code> sem nenhuma tag aberta correspondente.');
          if (top.name !== nm) {
            var inStack = stack.some(function (s) { return s.name === nm; });
            var lc = lineCol(src, top.pos);
            if (inStack) fail(i, 'A tag <code>&lt;' + UD.esc(top.name) + '&gt;</code> aberta na <strong>linha ' + lc.line + '</strong> não foi fechada antes de <code>&lt;/' + UD.esc(nm) + '&gt;</code>. Falta <code>&lt;/' + UD.esc(top.name) + '&gt;</code>.');
            fail(i, 'O fechamento <code>&lt;/' + UD.esc(nm) + '&gt;</code> não corresponde à tag aberta <code>&lt;' + UD.esc(top.name) + '&gt;</code> (linha ' + lc.line + ').' + (top.name.toLowerCase() === nm.toLowerCase() ? ' Atenção: XML diferencia <strong>maiúsculas de minúsculas</strong>.' : ''));
          }
          stack.pop(); if (!stack.length) rootClosed = true;
          i = k + 1; continue;
        }
        // tag de abertura
        var name = readName(i + 1);
        if (!name) fail(i, 'Sinal <code>&lt;</code> solto' + (stack.length ? ' dentro do texto' : '') + '. Se for “menor que”, escreva <code>&amp;lt;</code>; se for uma tag, o nome deve começar com letra ou <code>_</code>.');
        if (rootClosed) fail(i, 'Só pode existir <strong>um elemento principal</strong> (raiz). Encontrei <code>&lt;' + UD.esc(name) + '&gt;</code> depois que <code>&lt;' + UD.esc(doc.filter(function (x) { return x.t === 'el'; })[0].name) + '&gt;</code> já tinha fechado. Envolva tudo em uma tag só.');
        var el = { t: 'el', name: name, attrs: [], children: [], pos: i, empty: false };
        var p = i + 1 + name.length, seenA = {};
        for (;;) {
          var sp = p; while (/\s/.test(src[p] || '')) p++;
          var c = src[p];
          if (c === undefined) fail(i, 'A tag <code>&lt;' + UD.esc(name) + '</code> não foi fechada com <code>&gt;</code>.');
          if (c === '>') { p++; break; }
          if (c === '/' && src[p + 1] === '>') { el.empty = true; p += 2; break; }
          if (c === '<') fail(p, 'A tag <code>&lt;' + UD.esc(name) + '</code> não foi fechada com <code>&gt;</code> antes da próxima tag.');
          var an = readName(p);
          if (!an) fail(p, 'Caractere inesperado ' + show(c) + ' dentro da tag <code>&lt;' + UD.esc(name) + '&gt;</code>.');
          if (sp === p) fail(p, 'Falta um espaço antes do atributo <code>' + UD.esc(an) + '</code>.');
          if (seenA[an]) fail(p, 'O atributo <code>' + UD.esc(an) + '</code> aparece duas vezes na mesma tag.');
          seenA[an] = 1; p += an.length;
          while (/\s/.test(src[p] || '')) p++;
          if (src[p] !== '=') fail(p, 'O atributo <code>' + UD.esc(an) + '</code> não tem valor. Em XML todo atributo precisa de <code>' + UD.esc(an) + '="valor"</code>.');
          p++; while (/\s/.test(src[p] || '')) p++;
          var q = src[p];
          if (q !== '"' && q !== "'") fail(p, 'O valor do atributo <code>' + UD.esc(an) + '</code> precisa estar entre aspas: <code>' + UD.esc(an) + '="..."</code>.');
          var qe = src.indexOf(q, p + 1);
          if (qe < 0) fail(p, 'As aspas do atributo <code>' + UD.esc(an) + '</code> nunca fecham.');
          var av = src.slice(p + 1, qe);
          var lt = av.indexOf('<');
          if (lt >= 0) fail(p + 1 + lt, 'O valor do atributo <code>' + UD.esc(an) + '</code> não pode conter <code>&lt;</code> — use <code>&amp;lt;</code>. (Ou faltou fechar as aspas.)');
          checkEntities(av, p + 1, 'no atributo <code>' + UD.esc(an) + '</code>');
          el.attrs.push([an, q + av + q]); p = qe + 1;
        }
        cur().push(el); rootSeen = true;
        if (!el.empty) stack.push(el); else if (!stack.length) rootClosed = true;
        i = p; continue;
      }
      // texto
      var nt = src.indexOf('<', i); if (nt < 0) nt = n;
      var text = src.slice(i, nt);
      if (!stack.length) {
        var tr = text.search(/\S/);
        if (tr >= 0) fail(i + tr, rootClosed ? 'Há texto depois do fim do elemento principal.' : 'Há texto antes do elemento principal. Todo conteúdo precisa estar dentro de uma tag.');
      } else {
        var bad = text.indexOf(']]>'); if (bad >= 0) fail(i + bad, 'A sequência <code>]]&gt;</code> não pode aparecer solta no texto.');
        checkEntities(text, i, 'no texto');
        cur().push({ t: 'text', v: text });
      }
      i = nt;
    }
    if (stack.length) {
      var open = stack[stack.length - 1], lc2 = lineCol(src, open.pos);
      fail(open.pos, 'A tag <code>&lt;' + UD.esc(open.name) + '&gt;</code> aberta na <strong>linha ' + lc2.line + '</strong> nunca foi fechada. Falta <code>&lt;/' + UD.esc(open.name) + '&gt;</code>' + (stack.length > 1 ? ' (e mais ' + (stack.length - 1) + ' tag' + (stack.length > 2 ? 's' : '') + ' por fora dela)' : '') + '.');
    }
    if (!rootSeen) fail(0, src.trim() ? 'Não encontrei nenhuma tag XML.' : 'Cole um XML para começar.');
    // avisos: prefixos de namespace não declarados
    (function walk(nodes, ns) {
      nodes.forEach(function (nd) {
        if (nd.t !== 'el') return;
        var mine = Object.create(ns);
        nd.attrs.forEach(function (a) { var m = /^xmlns:(.+)$/.exec(a[0]); if (m) mine[m[1]] = 1; });
        [nd.name].concat(nd.attrs.map(function (a) { return a[0]; })).forEach(function (nm) {
          var pre = nm.indexOf(':') > 0 ? nm.split(':')[0] : null;
          if (pre && pre !== 'xml' && pre !== 'xmlns' && !mine[pre] && !warnings.some(function (w) { return w.pre === pre; }))
            warnings.push({ pos: nd.pos, pre: pre, msg: 'O prefixo <code>' + UD.esc(pre) + ':</code> é usado mas não foi declarado com <code>xmlns:' + UD.esc(pre) + '="..."</code>. Leitores que entendem namespaces vão recusar o arquivo.' });
        });
        walk(nd.children, mine);
      });
    })(doc, {});
    return { doc: doc, warnings: warnings };
  }

  function printXML(doc, ind) {
    var out = [], mini = ind === null;
    function attrs(el) { return el.attrs.map(function (a) { return ' ' + a[0] + '=' + a[1]; }).join(''); }
    function emit(nd, d) {
      var pad = mini ? '' : repeat(ind, d);
      if (nd.t === 'raw' || nd.t === 'cdata') { out.push(pad + nd.v); return; }
      if (nd.t === 'text') { var tv = nd.v.trim(); if (tv) out.push(pad + (mini ? nd.v.replace(/^\s+|\s+$/g, '') : tv)); return; }
      var kids = nd.children.filter(function (c) { return !(c.t === 'text' && !c.v.trim()); });
      var head = '<' + nd.name + attrs(nd);
      if (!kids.length) { out.push(pad + head + (nd.empty || !nd.children.length ? (nd.empty ? '/>' : '></' + nd.name + '>') : '></' + nd.name + '>')); return; }
      if (kids.every(function (c) { return c.t === 'text' || c.t === 'cdata'; })) {
        out.push(pad + head + '>' + nd.children.map(function (c) { return c.v; }).join('') + '</' + nd.name + '>'); return;
      }
      out.push(pad + head + '>');
      kids.forEach(function (c) { emit(c, d + 1); });
      out.push(pad + '</' + nd.name + '>');
    }
    doc.forEach(function (nd) { emit(nd, 0); });
    return out.join(mini ? '' : '\n');
  }
  function textOf(el) { return el.children.map(function (c) { return c.t === 'text' ? c.v : c.t === 'el' ? textOf(c) : ''; }).join('').trim(); }
  function find(nodes, name) {
    for (var k = 0; k < nodes.length; k++) {
      var nd = nodes[k]; if (nd.t !== 'el') continue;
      if (nd.name.replace(/^.*:/, '') === name) return nd;
      var r = find(nd.children, name); if (r) return r;
    }
    return null;
  }
  function statsXML(doc) {
    var s = { el: 0, at: 0, depth: 0 }, rootEl = doc.filter(function (x) { return x.t === 'el'; })[0];
    (function walk(nodes, d) { nodes.forEach(function (nd) { if (nd.t !== 'el') return; s.el++; s.at += nd.attrs.length; if (d > s.depth) s.depth = d; walk(nd.children, d + 1); }); })(doc, 1);
    return 'Raiz <code>&lt;' + UD.esc(rootEl.name) + '&gt;</code> · ' + plural(s.el, 'elemento', 'elementos') + ' · ' + plural(s.at, 'atributo', 'atributos') + ' · ' + plural(s.depth, 'nível', 'níveis');
  }
  // Resumo quando o XML é uma nota fiscal eletrônica (NF-e / NFC-e)
  function nfeInfo(doc) {
    var inf = find(doc, 'infNFe'); if (!inf) return '';
    var id = (inf.attrs.filter(function (a) { return a[0] === 'Id'; })[0] || [])[1] || '';
    var chave = id.replace(/["']/g, '').replace(/^NFe/, '');
    var get = function (parent, name) { var p = parent && find(parent.children, name); return p ? textOf(p) : ''; };
    var ide = find(inf.children, 'ide'), emit = find(inf.children, 'emit'), dest = find(inf.children, 'dest'), tot = find(inf.children, 'ICMSTot');
    var rows = [];
    if (chave) rows.push(['Chave de acesso', chave.replace(/(\d{4})(?=\d)/g, '$1 ')]);
    var nNF = get({ children: [ide] }, 'nNF'), serie = get({ children: [ide] }, 'serie');
    if (nNF) rows.push(['Número / série', nNF + (serie ? ' / ' + serie : '')]);
    var dh = get({ children: [ide] }, 'dhEmi') || get({ children: [ide] }, 'dEmi');
    if (dh) { var dm = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}:\d{2}))?/.exec(dh); rows.push(['Emissão', dm ? dm[3] + '/' + dm[2] + '/' + dm[1] + (dm[4] ? ' ' + dm[4] : '') : dh]); }
    if (emit) rows.push(['Emitente', get({ children: [emit] }, 'xNome') + (get({ children: [emit] }, 'CNPJ') ? ' — CNPJ ' + get({ children: [emit] }, 'CNPJ').replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : '')]);
    if (dest) rows.push(['Destinatário', get({ children: [dest] }, 'xNome') || get({ children: [dest] }, 'CPF') || get({ children: [dest] }, 'CNPJ')]);
    var v = tot && get({ children: [tot] }, 'vNF');
    if (v) rows.push(['Valor total', 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })]);
    if (!rows.length) return '';
    return '<h3 style="margin:18px 0 0">Nota fiscal eletrônica encontrada</h3><div class="kv">' + rows.map(function (r) { return '<div>' + r[0] + '</div><div>' + UD.esc(r[1]) + '</div>'; }).join('') + '</div>';
  }

  // ============================================================ interface
  var inp = $('fmt-in'), out = $('fmt-out'), status = $('fmt-status'), where = $('fmt-where'), warnBox = $('fmt-warn'), stats = $('fmt-stats'), extra = $('fmt-extra');
  var lastErr = null;
  function indent() { var v = $('fmt-indent').value; return v === 'tab' ? '\t' : repeat(' ', +v); }
  function clearMarks() { UD.hide(status); where.hidden = true; warnBox.innerHTML = ''; stats.textContent = ''; if (extra) extra.innerHTML = ''; lastErr = null; }
  function parse(src) { return MODE === 'json' ? parseJSON(src) : parseXML(src); }
  function showError(src, err) {
    var lc = lineCol(src, err.pos), lines = src.split('\n');
    UD.show(status, 'bad', '<strong>Linha ' + lc.line + ', coluna ' + lc.col + ':</strong> ' + err.msg);
    var from = Math.max(0, lc.line - 3), html = '';
    for (var l = from; l < Math.min(lines.length, lc.line + 1); l++) {
      var num = String(l + 1).padStart(String(lc.line + 1).length, ' ');
      var txt = lines[l].replace(/\r$/, '');
      if (txt.length > 160) { var s0 = l + 1 === lc.line ? Math.max(0, lc.col - 80) : 0; txt = (s0 ? '…' : '') + txt.slice(s0, s0 + 160); if (l + 1 === lc.line && s0) lc = { line: lc.line, col: lc.col - s0 + 1 }; }
      html += '<span class="ln' + (l + 1 === lc.line ? ' err' : '') + '">' + num + ' │ ' + UD.esc(txt.replace(/\t/g, '  ')) + '</span>\n';
      if (l + 1 === lc.line) html += '<span class="caret">' + repeat(' ', num.length + 3 + lc.col - 1 + (txt.slice(0, lc.col - 1).split('\t').length - 1)) + '^</span>\n';
    }
    where.querySelector('pre').innerHTML = html;
    where.hidden = false; lastErr = err.pos;
  }
  function showWarnings(src, ws) {
    if (!ws.length) return;
    warnBox.innerHTML = '<div class="result show warn">' + UD.ICONS.warn + '<span><strong>' + plural(ws.length, 'ponto de atenção', 'pontos de atenção') + '</strong> (não impedem o uso):<ul style="margin:6px 0 0;padding-left:18px">' +
      ws.slice(0, 20).map(function (w) { return '<li>Linha ' + lineCol(src, w.pos).line + ': ' + w.msg + '</li>'; }).join('') + (ws.length > 20 ? '<li>…e mais ' + (ws.length - 20) + '.</li>' : '') + '</ul></span></div>';
  }
  function run(action) {
    var src = inp.value;
    clearMarks();
    if (!src.trim()) { UD.show(status, 'warn', 'Cole ' + (MODE === 'json' ? 'um JSON' : 'um XML') + ' no campo acima, abra um arquivo ou use o exemplo.'); return; }
    var r;
    try { r = parse(src); }
    catch (e) {
      if (!(e instanceof Fail)) throw e;
      showError(src, e); UD.track('validar_' + MODE, 'erro');
      if (action !== 'check') out.value = '';
      return;
    }
    var tree = MODE === 'json' ? r.tree : r.doc;
    var label = MODE === 'json' ? 'JSON' : 'XML';
    stats.innerHTML = (MODE === 'json' ? statsJSON(tree) : statsXML(tree)) + ' · ' + fmtBytes(new Blob([src]).size);
    if (action === 'check') {
      UD.show(status, 'ok', '<strong>' + label + ' válido.</strong> Nenhum erro de estrutura encontrado' + (r.warnings.length ? ', mas veja os pontos de atenção abaixo.' : '.'));
    } else {
      var mini = action === 'min';
      out.value = MODE === 'json' ? printJSON(tree, mini ? null : indent(), $('fmt-sort') && $('fmt-sort').checked) : printXML(tree, mini ? null : indent());
      UD.show(status, 'ok', '<strong>' + label + ' válido</strong> e ' + (mini ? 'minificado' : 'formatado') + '. ' + (mini ? 'Ficou com ' + fmtBytes(new Blob([out.value]).size) + '.' : ''));
    }
    showWarnings(src, r.warnings);
    if (extra && MODE === 'xml') extra.innerHTML = nfeInfo(tree);
    UD.track(action === 'check' ? 'validar_' + MODE : 'formatar_' + MODE, action === 'check' ? (r.warnings.length ? 'avisos' : 'ok') : action);
  }
  $('fmt-pretty').addEventListener('click', function () { run('pretty'); });
  $('fmt-min').addEventListener('click', function () { run('min'); });
  $('fmt-check').addEventListener('click', function () { run('check'); });
  if ($('fmt-repair')) $('fmt-repair').addEventListener('click', function () {
    if (!inp.value.trim()) { run('check'); return; }
    try { parseJSON(inp.value); UD.toast('O JSON já está válido.'); run('pretty'); return; } catch (e) { if (!(e instanceof Fail)) throw e; }
    var rep = repairJSON(inp.value);
    try { parseJSON(rep.text); }
    catch (e2) { run('check'); UD.show(status, 'bad', 'Não consegui reparar sozinho. ' + status.querySelector('span').innerHTML); UD.track('reparar_json', 'falhou'); return; }
    var antes = inp.value;
    inp.value = rep.text; run('pretty'); inp.value = out.value;
    var list = Object.keys(rep.fixes).map(function (k) { return k + ' (' + rep.fixes[k] + ')'; });
    UD.show(status, 'ok', '<strong>JSON reparado.</strong> ' + (list.length ? 'Correções: ' + list.join(', ') + '.' : '') + ' Confira o resultado — <a href="#" id="fmt-undo">desfazer</a>.');
    $('fmt-undo').addEventListener('click', function (ev) { ev.preventDefault(); inp.value = antes; clearMarks(); out.value = ''; });
    UD.track('reparar_json', 'ok');
  });
  $('fmt-goto').addEventListener('click', function () {
    if (lastErr == null) return;
    inp.focus(); inp.setSelectionRange(lastErr, Math.min(inp.value.length, lastErr + 1));
    var lh = parseFloat(getComputedStyle(inp).lineHeight) || 20;
    inp.scrollTop = Math.max(0, (lineCol(inp.value, lastErr).line - 4) * lh);
  });
  $('fmt-copy').addEventListener('click', function () { if (out.value) UD.copy(out.value); else UD.toast('Formate primeiro.'); });
  $('fmt-download').addEventListener('click', function () {
    if (!out.value) { UD.toast('Formate primeiro.'); return; }
    UD.download((MODE === 'json' ? 'formatado.json' : 'formatado.xml'), new Blob([out.value], { type: MODE === 'json' ? 'application/json' : 'application/xml' }));
  });
  $('fmt-use').addEventListener('click', function () { if (out.value) { inp.value = out.value; out.value = ''; clearMarks(); inp.focus(); } });
  $('fmt-clear').addEventListener('click', function () { inp.value = ''; out.value = ''; clearMarks(); inp.focus(); });
  $('fmt-sample').addEventListener('click', function () { inp.value = $('fmt-sample-data').textContent.replace(/^\n/, ''); clearMarks(); out.value = ''; run('check'); });
  var file = $('fmt-file');
  $('fmt-open').addEventListener('click', function () { file.click(); });
  file.addEventListener('change', function () {
    var f = file.files[0]; if (!f) return;
    if (f.size > 20 * 1048576) { UD.show(status, 'bad', 'Arquivo grande demais (limite de 20 MB).'); return; }
    f.text().then(function (t) { inp.value = t; out.value = ''; run('pretty'); });
    file.value = '';
  });
  ['dragover', 'drop'].forEach(function (ev) {
    inp.addEventListener(ev, function (e) {
      if (!e.dataTransfer || !e.dataTransfer.types || Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') < 0) return;
      e.preventDefault();
      if (ev === 'drop' && e.dataTransfer.files[0]) e.dataTransfer.files[0].text().then(function (t) { inp.value = t; out.value = ''; run('pretty'); });
    });
  });
  // validação enquanto digita (só a mensagem; o resultado é gerado pelos botões)
  var timer;
  inp.addEventListener('input', function () {
    clearTimeout(timer);
    if (inp.value.length > 2 * 1048576) return;
    timer = setTimeout(function () {
      var src = inp.value; clearMarks();
      if (!src.trim()) return;
      try { var r = parse(src); UD.show(status, 'ok', (MODE === 'json' ? 'JSON' : 'XML') + ' válido.' + (r.warnings.length ? ' Clique em <strong>Encontrar problemas</strong> para ver ' + plural(r.warnings.length, 'ponto de atenção', 'pontos de atenção') + '.' : '')); }
      catch (e) { if (e instanceof Fail) showError(src, e); }
    }, 450);
  });
  // atalho: Ctrl+Enter formata
  inp.addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run('pretty'); } });

  // para testes automatizados
  window.UD_FMT = { parseJSON: parseJSON, printJSON: printJSON, repairJSON: repairJSON, parseXML: parseXML, printXML: printXML, Fail: Fail };
})();
