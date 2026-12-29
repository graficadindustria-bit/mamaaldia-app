// CORREGIR: entiende «cámbialo a las 5», «no, eran 80», «borra la cita de Ana», «deshaz eso», y lo hace de verdad.
// Motor sin internet. Cada app le dice qué cosas tiene (tipos) y cómo se guardan; aquí se busca, se cambia y se cuenta cómo quedó.
var CORREGIR = (function () {
  'use strict';
  var CFG = { tipos: {}, guardar: function () {} }, ultimo = null, antes = [], pend = null, cola = [], RATO = 10 * 60000;
  var CAMBIA = /^(modifica|modificar|modificame|modificalo|modificala|modificale|cambia|cambiar|cambiame|cambiale|cambialo|cambiala|corrige|corregir|corrigelo|corrigela|corrigeme|corrigele|edita|editar|editalo|editala|actualiza|actualizar|actualizalo|actualizala|ponle|ponlo|ponla|pasa|pasar|pasalo|pasala|pasame|mueve|mover|muevelo|muevela|mueveme|reprograma|reprogramar|reprogramalo|reprogramala|posterga|postergar|postergalo|postergala|atrasa|atrasar|atrasalo|atrasala|retrasa|retrasalo|retrasala|adelanta|adelantar|adelantalo|adelantala|sube|subelo|subela|subele|baja|bajalo|bajala|bajale|renombra|renombrar|reemplaza)(?: |$)/;
  var BORRA = /^(borra|borrar|borrame|borralo|borrala|elimina|eliminar|eliminame|eliminalo|eliminala|quita|quitar|quitame|quitalo|quitala|quitale|saca|sacame|sacalo|sacala|cancela|cancelar|cancelame|cancelalo|cancelala|anula|anular|anulalo|anulala)(?: |$)/;
  var SUELTOS = /(lo|la|le)$/;
  var CORRIGE = /^(no|me equivoque|perdon|corrijo|mejor|en realidad|quise decir|queria decir|es que)\b/;
  var SI = /^(si|sip|claro|dale|ok|okay|bueno|correcto|confirmo|confirmar|confirma|exacto|por supuesto|hazlo|borralo|borrala|eliminalo|eliminala|quitalo|quitala|cancelala|cancelalo|adelante|de acuerdo|ya|asi es|esta bien)\b/;
  var NO = /^(no|nada|dejalo|dejala|olvidalo|mejor no|espera|cancela|cancelar|ninguno|ninguna)\b/;
  var VACIAS = /^(el|la|los|las|lo|le|un|una|unos|unas|de|del|al|a|en|por|para|con|que|y|o|mi|mis|me|es|son|era|eran|esta|este|esa|ese|eso|esto|hora|horas|dia|dias|hoy|ayer|manana|tarde|noche|nombre|titulo|favor|ahora|cada|lunes|martes|miercoles|jueves|viernes|sabado|domingo|semana|mes|proximo|proxima|todo|toda|bs|bolivianos|pesos|media|cuarto|mas|menos|antes|despues|ultimo|ultima|primero|primera|segundo|segunda|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)$/;
  var DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'], WD = '(domingo|lunes|martes|miercoles|jueves|viernes|sabado)';
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var NUMS = { dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, dieciocho: 18, veinte: 20, veinticuatro: 24, veinticinco: 25, treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100, doscientos: 200, trescientos: 300, cuatrocientos: 400, quinientos: 500, seiscientos: 600, setecientos: 700, ochocientos: 800, novecientos: 900 };

  function N(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/([.,:])(?!\d)/g, ' ').replace(/(^|\D)[.,:]/g, '$1 ').replace(/[¿?¡!;"«»“”()]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function dig(t) {
    t = t.replace(/\b[a-z]+\b/g, function (w) { return NUMS.hasOwnProperty(w) ? NUMS[w] : w; });
    t = t.replace(/\b([2-9]0) y (\d)\b/g, function (x, a, b) { return +a + +b; }).replace(/\b([1-9]00) (\d{1,2})\b(?! ?(?:de|:|mg|ml|dias?|horas?))/g, function (x, a, b) { return +a + +b; });
    return t.replace(/\b(\d{1,3}) mil (\d{1,3})\b/g, function (x, a, b) { return a * 1000 + +b; }).replace(/\b(\d{1,3}) mil\b/g, function (x, a) { return a * 1000; }).replace(/\bmil (\d{1,3})\b/g, function (x, a) { return 1000 + +a; }).replace(/\bmil\b/g, '1000');
  }
  function cap(s) { s = String(s || '').trim(); return s.charAt(0).toUpperCase() + s.slice(1); }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function deIso(s) { var a = String(s).split('-'); return new Date(+a[0], a[1] - 1, +a[2]); }
  function mas(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function fechaTxt(s) { if (!s) return ''; var d = deIso(s), h = deIso(iso(new Date())), n = Math.round((d - h) / 864e5); return n === 0 ? 'hoy' : n === 1 ? 'mañana' : n === -1 ? 'ayer' : ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'][d.getDay()] + ' ' + d.getDate() + ' de ' + MESES[d.getMonth()]; }
  function horaTxt(h) { if (!h) return ''; var a = h.split(':'), x = +a[0], y = x % 12 || 12; return (y === 1 ? 'a la ' : 'a las ') + y + (a[1] !== '00' ? ':' + a[1] : '') + (x < 12 ? ' de la mañana' : x < 13 ? ' del mediodía' : x < 19 ? ' de la tarde' : ' de la noche'); }

  // ---------- fecha, hora y cantidades ----------
  function hora(t, vieja) {
    t = dig(t).replace(/\b(a|para|desde|de|sobre|era a|es a) la una\b/g, '$1 las 1').replace(/\bla 1\b/g, 'las 1');
    var re = /\b(?:(?:a|para|desde|tipo|sobre|hasta) las (\d{1,2})(?:(?:[:.]| )([0-5]\d))?|(\d{1,2}):([0-5]\d)|(?:las )?(\d{1,2})(?= (?:y media|y cuarto|menos cuarto|en punto|de la (?:manana|tarde|noche|madrugada))|(?: ?(?:am|pm|a m|p m|hs|hrs)\b)))/g, m, u = null, fin;
    while ((m = re.exec(t))) { u = m; fin = re.lastIndex; }
    if (!u) return /\b(al?|del) mediodia\b/.test(t) ? '12:00' : /\ba medianoche\b/.test(t) ? '00:00' : null;
    var h = +(u[1] || u[3] || u[5]), mi = +(u[2] || u[4] || 0), q = t.slice(fin), z;
    if ((z = /^ y (media|cuarto|\d{1,2})\b/.exec(q))) mi = z[1] === 'media' ? 30 : z[1] === 'cuarto' ? 15 : +z[1];
    else if ((z = /^ menos (cuarto|\d{1,2})\b/.exec(q))) { mi = 60 - (z[1] === 'cuarto' ? 15 : +z[1]); h--; }
    if (h > 23 || mi > 59) return null;
    if (/\b(pm|p m)\b|\b(de|en|por|a) la (tarde|noche)\b|\besta (tarde|noche)\b/.test(t)) { if (h < 12) h += 12; }
    else if (/\b(am|a m)\b|\b(de|en|por|a) la (manana|madrugada)\b/.test(t)) { if (h === 12) h = 0; }
    else if (h >= 1 && h <= 6) h += 12;
    else if (h >= 7 && h <= 11 && vieja && +vieja.slice(0, 2) >= 18) h += 12;
    return p2(h) + ':' + p2(mi);
  }
  function fecha(t, pasado) {
    var h = deIso(iso(new Date())), s = dig(t).replace(/\b(de|en|por|a) la manana\b/g, ' '), m, d = null, re, u;
    if (/\banteayer\b|\bantes de ayer\b/.test(s)) return iso(mas(h, -2)); if (/\bayer\b/.test(s)) return iso(mas(h, -1));
    if (/\bpasado manana\b/.test(s)) return iso(mas(h, 2));
    re = new RegExp('\\b(\\d{1,2}) de (' + MESES.join('|') + '|setiembre)(?: del? (\\d{4}))?\\b', 'g'); while ((m = re.exec(s))) u = m;
    if (u) { d = new Date(h.getFullYear(), u[2] === 'setiembre' ? 8 : MESES.indexOf(u[2]), +u[1]); if (u[3]) { d.setFullYear(+u[3]); return iso(d); } if (!pasado && d < h) d.setFullYear(d.getFullYear() + 1); if (pasado && d > h) d.setFullYear(d.getFullYear() - 1); return iso(d); }
    if ((m = /\b(\d{1,2})\/(\d{1,2})\b/.exec(s))) { d = new Date(h.getFullYear(), m[2] - 1, +m[1]); if (!pasado && d < h) d.setFullYear(d.getFullYear() + 1); return iso(d); }
    re = new RegExp('\\b' + WD + '\\b|\\bmanana\\b|\\bhoy\\b', 'g'); u = null; while ((m = re.exec(s))) u = m; // «del viernes al lunes»: manda el último
    if (u) {
      if (u[0] === 'hoy') return iso(h); if (u[0] === 'manana') return iso(mas(h, 1));
      var k = (DIAS.indexOf(u[1]) - h.getDay() + 7) % 7; if (pasado) return iso(mas(h, k ? k - 7 : -7));
      return iso(mas(h, k || 7));
    }
    if ((m = /\b(?:el|al|dia|para el) (?:dia )?(\d{1,2})\b(?! ?(?:bs|bolivianos|mg|ml|horas?|dias?|:|\d))/.exec(s)) && +m[1] >= 1 && +m[1] <= 31) { d = new Date(h.getFullYear(), h.getMonth(), +m[1]); if (!pasado && d < h) d.setMonth(d.getMonth() + 1); if (pasado && d > h) d.setMonth(d.getMonth() - 1); return iso(d); }
    if (/\b(la )?(proxima|otra) semana\b/.test(s)) return iso(mas(h, 7));
    return null;
  }
  function repite(t) {
    var m, r = [], re = new RegExp(WD, 'g');
    if (/\btodos los dias\b|\bcada dia\b/.test(t)) return [0, 1, 2, 3, 4, 5, 6];
    if (/\bde lunes a viernes\b/.test(t)) return [1, 2, 3, 4, 5]; if (/\bde lunes a sabado\b/.test(t)) return [1, 2, 3, 4, 5, 6];
    if (!(m = new RegExp('\\b(?:todos los|los|cada) ' + WD + '(?:(?:,? y |,? e |, | )' + WD + ')*').exec(t))) return null;
    var z; while ((z = re.exec(m[0]))) r.push(DIAS.indexOf(z[1])); return r.filter(function (x, i) { return r.indexOf(x) === i; }).sort();
  }
  function mueve(t, orden) { // «una hora más tarde», «adelanta media hora», «posterga una semana»
    var m = /\b(\d{1,3}|un|una|media) (minutos?|horas?|dias?|semanas?)\b/.exec(dig(t)); if (!m) return 0;
    var sg = /^(adelanta)/.test(orden) || /\b(antes|mas temprano)\b/.test(t) ? -1 : /^(posterga|atrasa|retrasa)/.test(orden) || /\b(mas tarde|despues)\b/.test(t) ? 1 : 0;
    var n = m[1] === 'media' ? 0.5 : /^una?$/.test(m[1]) ? 1 : +m[1];
    return sg * n * (/^min/.test(m[2]) ? 1 : /^hora/.test(m[2]) ? 60 : /^dia/.test(m[2]) ? 1440 : 10080);
  }
  function monto(t) {
    var s = dig(t).replace(/\b(\d{1,3})[.,](\d{3})\b/g, '$1$2').replace(/\b\d{1,2}:\d{2}\b/g, ' '), m = /\bbs ?(\d+(?:[.,]\d+)?)/.exec(s), u = null, re = /(\d+(?:[.,]\d+)?)(?! ?(?:%|kilos?|kg|unidades|horas?|dias?|semanas?|mes(?:es)?\b))/g, x;
    if (!m) while ((x = re.exec(s))) u = x; m = m || u; return m ? parseFloat(m[1].replace(',', '.')) : null;
  }
  function cada(t) {
    t = dig(t); var m = /\bcada (\d{1,2}) ?(?:horas?|hs?|hrs)\b/.exec(t); if (m) return +m[1];
    if (/\bcada hora\b/.test(t)) return 1;
    if ((m = /\b(\d{1,2}|una) (?:vez|veces) (?:al|por) dia\b/.exec(t))) return m[1] === 'una' ? 24 : m[1] > 0 && m[1] <= 24 ? Math.round(24 / m[1]) : 0;
    return /\b(todos los dias|todas las noches|todas las mananas|cada dia|cada noche)\b/.test(t) ? 24 : 0;
  }
  function dosis(frase) { var m = /(\d+(?:[.,]\d+)?|media|un|una|dos|tres|cuatro|cinco)\s*(mg|ml|mcg|cc|gramos?|miligramos?|mililitros?|gotas?|pastillas?|tabletas?|capsulas?|cucharadas?|cucharaditas?|comprimidos?|sobres?|puffs?)\b/i.exec(String(frase).normalize('NFD').replace(/[\u0300-\u036f]/g, '')); return m ? m[0].toLowerCase() : ''; }

  // ---------- qué hay guardado ----------
  function lista(que) {
    var r = [];
    Object.keys(CFG.tipos).forEach(function (k) { if (que && k !== que) return; var t = CFG.tipos[k]; (t.vivos ? t.vivos() : t.todos()).forEach(function (o) { r.push({ que: k, o: o, n: String(t.n(o) || '') }); }); });
    return r;
  }
  function vive(u) { return !!u && !!CFG.tipos[u.que] && lista(u.que).some(function (x) { return x.o === u.o; }); }
  function reciente() {
    if (ultimo && !vive(ultimo) && ultimo.id !== undefined && CFG.tipos[ultimo.que]) { var y = lista(ultimo.que).filter(function (x) { return x.o.id !== undefined && x.o.id === ultimo.id; })[0]; if (y) ultimo.o = y.o; }
    return ultimo && Date.now() - ultimo.ts < RATO && vive(ultimo) ? ultimo : null;
  }
  function tocar(que, o) { ultimo = o ? { que: que, o: o, id: o.id, n: CFG.tipos[que] ? CFG.tipos[que].n(o) : '', ts: Date.now() } : null; }
  function etiqueta(x) { var t = CFG.tipos[x.que]; return t.etiqueta ? t.etiqueta(x.o) : t.un + ' ' + t.n(x.o); }
  function tipoDe(t) { var r = '', p = 1e9; Object.keys(CFG.tipos).forEach(function (k) { var m = CFG.tipos[k].re && CFG.tipos[k].re.exec(t); if (m && m.index < p) { p = m.index; r = k; } }); return r; }
  function dist(a, b) {
    var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) { var d = p[0]; p[0] = i; for (j = 1; j <= b.length; j++) { var t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, d + (a[i - 1] === b[j - 1] ? 0 : 1)); d = t; } }
    return p[b.length];
  }
  function parecida(a, b) { a = a.replace(/(e?s)$/, ''); b = b.replace(/(e?s)$/, ''); return a === b || (Math.min(a.length, b.length) >= 5 && dist(a, b) <= (Math.min(a.length, b.length) >= 8 ? 2 : 1)); }
  function esTipo(p) { return Object.keys(CFG.tipos).some(function (k) { var r = CFG.tipos[k].re, m = r && r.exec(p); return m && m[0].trim() === p; }); }
  function palabras(t) { return N(t).split(' ').filter(function (p) { return (p.length >= 3 || /^[a-z]?\d+[a-z]?$/.test(p)) && !VACIAS.test(p); }); }
  function propias(t) { return sinTipo(palabras(t)).filter(function (p) { return !/^[\d.,:]+$/.test(p); }); }
  function sinTipo(ps) { return ps.filter(function (p) { return !esTipo(p) && !(CFG.vacias && CFG.vacias.test(p)); }); }
  // Devuelve lo que mejor coincide; más de uno = hay que preguntar cuál.
  function buscar(texto, que, entre) {
    var t = N(texto), ps = sinTipo(palabras(t)), mejor = 0, r = [];
    if (!ps.length) return [];
    (entre || lista(que)).forEach(function (x) {
      if (!que && !entre && CFG.tipos[x.que].fijo) return;
      var ns = palabras(x.n), sn = sinTipo(ns); if (sn.length) ns = sn; ns = ns.filter(function (a, i) { return ns.indexOf(a) === i; });
      var p = ns.filter(function (a) { return ps.some(function (b) { return /\d/.test(a) || /\d/.test(b) ? a === b : parecida(a, b); }); }).length;
      if (p && !ns.some(function (a) { return !/^\d+$/.test(a) && ps.some(function (b) { return !/^\d+$/.test(b) && parecida(a, b); }); }) && !/^\d+$/.test(x.n)) p = 0; // un número suelto no es un nombre
      x.todo = p === ns.length; if (p > mejor) { mejor = p; r = [x]; } else if (p && p === mejor) r.push(x);
    });
    if (r.length > 1) { var ex = r.filter(function (x) { return x.todo; }); if (ex.length) r = ex; }
    return r;
  }
  function origen(t, cs) { // «la del viernes», «la de las 4», «la segunda», «la última»
    var s = dig(t), m, k;
    if ((m = /\b(?:el|la) (primer[oa]?|segund[oa]|tercer[oa]?|ultim[oa])\b/.exec(s))) { k = /^prim/.test(m[1]) ? 0 : /^seg/.test(m[1]) ? 1 : /^ter/.test(m[1]) ? 2 : cs.length - 1; if (cs[k]) return [cs[k]]; }
    var et = cs.map(function (x) { return ' ' + N(etiqueta(x)) + ' '; }), claves = [];
    if ((m = new RegExp('\\b(?:de|del|el|la de) (?:dia )?(' + DIAS.join('|') + '|hoy|manana|\\d{1,2} de [a-z]+)\\b').exec(s))) claves.push(m[1]);
    if ((m = /\b(?:de|la de) las (\d{1,2})\b/.exec(s))) claves.push('a las ' + m[1]);
    if (!claves.length) return cs;
    var r = cs.filter(function (x, i) { return claves.every(function (c) { if (/^(hoy|manana)$/.test(c) || DIAS.indexOf(c) < 0) return et[i].indexOf(' ' + c + (/^a las/.test(c) ? '' : ' ')) >= 0; var f = CFG.tipos[x.que].fecha && CFG.tipos[x.que].fecha(x.o); return f ? deIso(f).getDay() === DIAS.indexOf(c) : et[i].indexOf(' ' + c + ' ') >= 0; }); });
    return r.length ? r : cs;
  }

  // ---------- qué hay que cambiar ----------
  function original(frase, trozo) {
    var ps = N(trozo).split(' '), f = String(frase).split(/\s+/).map(function (w) { return w.replace(/^[¿?¡!.,;:"«»]+|[¿?¡!.,;:"«»]+$/g, ''); }).filter(Boolean);
    for (var i = f.length - ps.length; i >= 0; i--) if (ps.every(function (p, j) { return N(f[i + j]) === p; })) return f.slice(i, i + ps.length).join(' ');
    return trozo;
  }
  function nombreNuevo(t) {
    var m = /\bno (?:es|era|se llama) (.+?) (?:es|era|sino|se llama) (?:el |la |un |una )?(.+)$/.exec(t); if (m) return { viejo: m[1], nuevo: m[2] };
    if ((m = /\b(?:se llama|se llamaba|(?:el )?nombre (?:es|a|por|del? .+? (?:a|por))|(?:el )?titulo (?:es|a|por)|quise decir|queria decir|que diga|debe decir) (?:el |la )?(.+)$/.exec(t))) return { nuevo: m[1], viejo: '', claro: 1 };
    if ((m = /^no (?:es|era) (?:el |la |un |una )?(.+?)(?: no (.+))?$/.exec(t))) return { nuevo: m[1], viejo: m[2] || '' };
    if ((m = /^(?:cambia|cambiar|cambiame|corrige|reemplaza|renombra|modifica) (?:el |la |los |las )?(.+?) por (?:el |la |un |una )?(.+)$/.exec(t))) return { viejo: m[1], nuevo: m[2], por: 1 };
    if ((m = /^renombra (?:el |la )?(.+?) (?:a|como) (.+)$/.exec(t))) return { viejo: m[1], nuevo: m[2], claro: 1 };
    return null;
  }
  function cambiosDe(que, frase, o, orden) {
    var T = CFG.tipos[que], t = N(frase), c = {}, x, f = T.campos || [];
    function va(k) { return f.indexOf(k) >= 0; }
    if (o) { var nn = N(T.n(o)).split(' ').filter(function (p) { return /\d/.test(p) || DIAS.indexOf(p) >= 0; }); if (nn.length) t = t.split(' ').filter(function (p) { return nn.indexOf(p) < 0; }).join(' '); }
    var ts = t.replace(/\b(?:de|del) (lunes|martes|miercoles|jueves|viernes|sabado|domingo|hoy|manana|dia \d+|\d{1,2} de [a-z]+)(?= .*\b(?:al?|para)\b .*)/, ' ').replace(/\bde las \S+(?: y (?:media|cuarto))?(?= .*\b(?:a|para) las?\b)/, ' ');
    if (va('antes') && /\b(avisa\w*|recuerda\w*|aviso|recordatorio)\b/.test(t) && (x = /\b(\d{1,3}|una|media) (minutos?|horas?|dias?) antes\b/.exec(dig(t)))) { c.antes = Math.round((x[1] === 'media' ? 0.5 : x[1] === 'una' ? 1 : +x[1]) * (/^min/.test(x[2]) ? 1 : /^hora/.test(x[2]) ? 60 : 1440)); return c; }
    if (va('cada') && (x = cada(t)) >= 1 && x <= 72) c.cada = x;
    if (va('dias')) { if ((x = /\b(?:por|durante|a|son|eran) (\d{1,3}|una) (dias?|semanas?)\b/.exec(dig(t)))) c.dias = (x[1] === 'una' ? 1 : +x[1]) * (/^sem/.test(x[2]) ? 7 : 1); else if (/\b(de siempre|para siempre|permanente|sin fecha de fin)\b/.test(t)) c.dias = 0; }
    if (va('dosis') && (x = dosis(dig(N(frase))))) c.dosis = x;
    if (va('hora') || va('fecha')) { x = mueve(t, orden || ''); if (x && !c.cada) c.mueve = x; }
    if (!c.mueve) {
      if (va('hora') && (x = hora(ts.replace(/\bcada \d+ horas?\b/g, ' '), T.hora && o ? T.hora(o) : ''))) c.hora = x;
      if (va('rep') && (x = repite(ts))) c.rep = x;
      if (va('fecha') && !c.rep && (x = fecha(va('monto') ? ts.replace(/\ba \d+$/, ' ') : ts, T.pasado))) c.fecha = x;
    }
    if (va('monto') && !c.mueve && (x = monto(c.fecha || c.hora ? ts.replace(/\b(al? |el |para el )?(dia )?\d{1,2} de [a-z]+\b|\b(a|para) las \d+\b|\b(el|al|para el) (dia )?\d{1,2}\b/g, ' ') : ts)) !== null && x >= 0) c.monto = x;
    if (T.extra) T.extra(c, t, frase, o);
    return c;
  }
  function vacio(c) { return !Object.keys(c || {}).length; }

  // ---------- hacer ----------
  function copia(o) { return JSON.parse(JSON.stringify(o)); }
  function recordar(a) { a.tanda = tanda; antes.push(a); if (antes.length > 30) antes.shift(); }
  var tanda = 0;
  function aplicar(que, o, c) {
    var T = CFG.tipos[que], viejo = copia(o), aj = T.foto ? T.foto(o) : null;
    if (c.mueve) {
      var f0 = T.fecha ? T.fecha(o) : '', h0 = T.hora ? T.hora(o) : '', d = deIso(f0 || iso(new Date())); if (h0) d.setHours(+h0.slice(0, 2), +h0.slice(3, 5));
      d.setMinutes(d.getMinutes() + c.mueve); c = Object.assign({}, c); if (Math.abs(c.mueve) >= 1440 || iso(d) !== f0) c.fecha = iso(d); if (h0 && Math.abs(c.mueve) < 1440) c.hora = p2(d.getHours()) + ':' + p2(d.getMinutes()); delete c.mueve;
    }
    var mal = T.aplicar(o, c); if (typeof mal === 'string') { if (!T.foto) { Object.keys(o).forEach(function (k) { delete o[k]; }); Object.assign(o, viejo); } return mal; }
    recordar({ que: que, o: o, copia: viejo, foto: aj }); CFG.guardar(que, o); tocar(que, o); return '';
  }
  function borrar(que, o) {
    var T = CFG.tipos[que], l = T.todos(), i = l.indexOf(o), aj = T.foto ? T.foto(o) : null; if (T.fijo) return false;
    if (T.borrar) { recordar({ que: que, o: o, copia: copia(o), foto: aj }); T.borrar(o); }
    else { if (i < 0) return false; recordar({ que: que, o: o, i: i, borrado: true, foto: aj }); l.splice(i, 1); }
    if (ultimo && ultimo.o === o) ultimo = null; CFG.guardar(que, o, true); return true;
  }
  function deshacer() {
    if (!antes.length) return null; var k = antes[antes.length - 1].tanda, r = [], a;
    while (antes.length && antes[antes.length - 1].tanda === k) {
      a = antes.pop(); var T = CFG.tipos[a.que], l = T.todos();
      if (a.nuevo) { var i = l.indexOf(a.o); if (i < 0 && a.o.id !== undefined) l.forEach(function (x, j) { if (x.id === a.o.id) i = j; }); if (i >= 0) l.splice(i, 1); if (T.deshizo) T.deshizo(a); r.push(a); CFG.guardar(a.que, a.o); if (ultimo && ultimo.o === a.o) ultimo = null; continue; }
      if (a.borrado) l.splice(Math.min(a.i, l.length), 0, a.o);
      else { var v = a.o; if (l.indexOf(v) < 0 && v.id !== undefined) v = l.filter(function (x) { return x.id === v.id; })[0] || v; Object.keys(v).forEach(function (q) { delete v[q]; }); Object.assign(v, a.copia); a.o = v; }
      if (a.foto && T.poner) T.poner(a.o, a.foto); CFG.guardar(a.que, a.o); tocar(a.que, a.o); r.push(a);
    }
    return r;
  }
  // La app avisa lo que acaba de crear: así «no, era a las 6» y «deshaz eso» saben de qué se habla.
  function creado(que, o, misma) { if (!CFG.tipos[que] || !o) return; if (!misma) tanda++; recordar({ que: que, o: o, nuevo: true }); tocar(que, o); }

  // ---------- entender ----------
  function limpia(frase) {
    var t = N(frase), s;
    do { s = t; t = t.replace(/^(hola|oye|ey|hey|por favor|porfa|porfavor|quiero que|quiero|quisiera|necesito que|necesito|puedes|podrias|me puedes|me podrias|ahora|bueno|tambien|y|pero|a ver|disculpa) /, ''); if (CFG.asistente) t = t.replace(CFG.asistente, ''); } while (s !== t);
    return t.replace(/ (por favor|porfa|gracias)$/, '');
  }
  function detectar(frase) {
    var t = limpia(frase), u = reciente(), m, x;
    if (/^(deshaz|deshacer|deshazlo|deshace|dejalo como estaba|dejala como estaba|vuelve a como estaba|revierte)\b/.test(t)) return { tipo: 'deshacer' };
    var fin = CFG.terminar && CFG.terminar.re.exec(t), que = tipoDe(t);
    if (fin) que = CFG.terminar.que;
    if (CFG.ajeno && CFG.ajeno.test(t) && !(que && CFG.tipos[que].fijo)) return null;
    if ((m = fin || BORRA.exec(t))) {
      var rb = t.slice(m.index + m[0].length).trim(), cb = buscar(rb, que);
      if (!cb.length && que && !fin) { cb = buscar(rb, ''); }
      cb = origen(rb, cb);
      if (cb.length > 1) { var p1 = cb.filter(function (y) { return u && y.o === u.o; }); if (p1.length && !fin) cb = p1; }
      if (cb.length === 1) return { tipo: 'borrar', x: cb[0], claro: 1 };
      if (cb.length > 1) return { tipo: 'borrar', cual: cb };
      if (!propias(rb).length) {
        if (que && (!u || u.que !== que)) { var solo = origen(rb, lista(que)); return solo.length === 1 ? { tipo: 'borrar', x: solo[0] } : solo.length ? { tipo: 'borrar', cual: solo.slice(-5) } : { tipo: 'borrar', nada: que }; }
        if (que || SUELTOS.test(m[1] || '') || /\b(eso|esa|ese|esto|ultimo|ultima)\b/.test(rb)) return u ? { tipo: 'borrar', x: u } : { tipo: 'borrar', nada: '' };
        return null;
      }
      return { tipo: 'borrar', nada: que, dicho: original(frase, rb), floja: !que && !fin };
    }
    var orden = CAMBIA.exec(t), fe = !orden && u && CORRIGE.test(t);
    if (!orden && !fe) return null;
    var resto = orden ? t.slice(orden[0].length) : t, nn = nombreNuevo(t), cs, ob = null;
    if (nn && (/^(todo|correcto|asi|eso|verdad|mentira|nada|cada|a las?|necesario|importante|urgente|para|el \d|\d)\b/.test(nn.nuevo) || nn.nuevo.split(' ').length > (nn.claro || nn.por ? 25 : 5))) nn = null;
    if (fe) ob = u;
    else {
      cs = buscar(nn && nn.viejo ? nn.viejo : nn && nn.claro && !nn.viejo ? t.slice(orden[0].length, Math.max(orden[0].length, t.lastIndexOf(nn.nuevo))) : resto, que);
      if (!cs.length && que) { cs = buscar(resto, '').filter(function (y) { return !CFG.tipos[y.que].fijo; }); if (cs.length && !CFG.cruzado) cs = []; }
      cs = origen(resto, cs);
      if (cs.length > 1) {
        var mx = 0, ce = cs.map(function (y) { var z = Object.keys(cambiosDe(y.que, frase, y.o, orden[1])).length; mx = Math.max(mx, z); return z; }), pc = cs.filter(function (y, i) { return ce[i] === mx; });
        if (!que && pc.length) cs = pc;
        var pu = cs.filter(function (y) { return u && y.o === u.o; }); if (pu.length) cs = pu;
        if (cs.length > 1 && !que && cs.some(function (y) { return y.que !== cs[0].que; })) { var q0 = Object.keys(CFG.tipos).filter(function (k) { return cs.some(function (y) { return y.que === k; }); })[0]; if (mx) cs = cs.filter(function (y) { return y.que === q0; }); }
      }
      if (cs.length > 1) return { tipo: 'modificar', cual: cs, frase: frase };
      if (cs.length) ob = cs[0];
      else {
        var pr = propias(resto), suelto = SUELTOS.test(orden[1]) || /\b(eso|esa|ese|esto|lo ultimo|la ultima|el ultimo)\b/.test(resto);
        if (que && (!u || u.que !== que)) { var de = origen(resto, lista(que)); if (de.length === 1 && (!pr.length || CFG.tipos[que].fijo)) ob = de[0]; else if (de.length && !pr.length) return { tipo: 'modificar', cual: de.slice(-5), frase: frase }; }
        else if (u && (que === u.que && !pr.length || suelto || (!pr.length && !vacio(cambiosDe(u.que, frase, u.o, orden[1]))))) ob = u;
      }
      if (!ob) return { tipo: 'modificar', nada: que, dicho: propias(resto).length ? original(frase, resto) : '', frase: frase, floja: !que && !(SUELTOS.test(orden[1])) };
    }
    var c = cambiosDe(ob.que, nn && nn.viejo ? (N(CFG.tipos[ob.que].n(ob.o)).indexOf(N(nn.viejo)) >= 0 || nn.por ? nn.nuevo : frase) : frase, ob.o, orden ? orden[1] : '');
    if (nn && nn.nuevo && (vacio(c) || nn.claro || (nn.por && (CFG.tipos[ob.que].campos || []).indexOf('monto') < 0))) { if (nn.claro) c = {}; if (/[a-z]/.test(nn.nuevo)) c.nombre = cap(original(frase, nn.nuevo)); }
    if (vacio(c) && CFG.tipos[ob.que].texto && orden && (x = / (?:a|por|que diga) (.+)$/.exec(resto)) && sinTipo(palabras(x[1])).length) c.nombre = cap(original(frase, x[1]));
    if (vacio(c) && fe) return null;
    return { tipo: 'modificar', x: ob, cambios: c, duda: vacio(c) && propias(resto).length > propias(CFG.tipos[ob.que].n(ob.o)).length };
  }
  function nombres(cs) { return cs.slice(0, 5).map(etiqueta).join('; '); }
  function noHay(a) {
    var T = CFG.tipos[a.nada], de = T ? lista(a.nada).slice(-5) : [];
    if (!T) return 'No encontré ' + (a.dicho ? '«' + a.dicho + '» ' : 'eso ') + 'entre lo que tienes guardado. Dime el nombre tal como lo anotaste.';
    return de.length ? 'No lo encontré. Tienes: ' + nombres(de) + '. ¿Cuál es?' : 'No tienes ' + (T.ninguno || 'nada de eso guardado') + '.';
  }
  function comoQuedo(x) { return CFG.tipos[x.que].resumen(x.o).replace(/\.?$/, '.'); }
  function R(decir, hecho, espera) { return { decir: decir, hecho: !!hecho, espera: !!espera }; }
  function pregBorrar(x) { var T = CFG.tipos[x.que]; if (T.fijo) return R('Eso no se puede borrar, pero sí cambiar. ' + T.pregunta); pend = { k: 'borrar', x: x, ts: Date.now() }; return R((T.verbo || '¿Borro') + ' ' + etiqueta(x) + '?', false, true); }
  function pregCual(a) { pend = { k: 'cual', a: a, ts: Date.now() }; return R('Tengo ' + a.cual.length + ': ' + nombres(a.cual) + '. ¿Cuál ' + (a.tipo === 'borrar' ? 'borro' : 'cambio') + '?', false, true); }
  function hacer(a) {
    pend = null;
    if (a.tipo === 'deshacer') { var d = deshacer(); return d && d.length ? R('Listo, lo dejé como estaba' + (d.length === 1 && !d[0].nuevo && vive(d[0]) ? ': ' + comoQuedo(d[0]) : '.'), true) : R('No tengo ningún cambio para deshacer.'); }
    if (a.cual) return pregCual(a);
    if (a.nada !== undefined) { if (a.nada && lista(a.nada).length) pend = { k: 'quien', a: a, ts: Date.now() }; var r = R(noHay(a), false, !!pend); r.nada = true; r.floja = !!a.floja; return r; }
    if (a.tipo === 'borrar') return pregBorrar(a.x);
    if (vacio(a.cambios)) { pend = { k: 'que', x: a.x, ts: Date.now() }; r = R(cap(etiqueta(a.x)) + '. ' + CFG.tipos[a.x.que].pregunta, false, true); r.dudaIA = !!a.duda; return r; }
    var mal = aplicar(a.x.que, a.x.o, a.cambios); if (mal) { pend = { k: 'que', x: a.x, ts: Date.now() }; return R(mal, false, true); }
    return R('Listo, lo cambié. Quedó así: ' + comoQuedo(a.x), true);
  }
  function seguir(r) { while (cola.length && !(r && r.espera)) { var f = cola.shift(), a = detectar(f), z = a ? hacer(a) : null; if (z) { z.decir = (r ? r.decir + ' ' : '') + z.decir; z.hecho = z.hecho || !!(r && r.hecho); r = z; } } return r; }
  // Todo lo que se dice pasa por aquí. null = no es una corrección, que siga la app.
  function oir(frase) {
    var t = limpia(frase), p = pend, a, r; tanda++;
    if (p && Date.now() - p.ts > 3 * 60000) p = pend = null;
    if (p) {
      var nueva = detectar(frase); if (nueva && (nueva.tipo === 'deshacer' || (nueva.x && nueva.claro) || (nueva.x && nueva.x.o !== (p.x || {}).o && CAMBIA.test(t)))) p = null;
      if (p && p.k === 'borrar') { if (SI.test(t)) { pend = null; var et = etiqueta(p.x), T = CFG.tipos[p.x.que]; return seguir(borrar(p.x.que, p.x.o) ? R('Listo, ' + (T.borre || 'borré') + ' ' + et + '.', true) : R('No pude borrarlo.')); } if (NO.test(t) && t.split(' ').length <= 5) { pend = null; return seguir(R('Está bien, no borro nada.')); } }
      else if (p && NO.test(t) && t.split(' ').length <= 3 && !/\d/.test(t)) { pend = null; cola = []; return R('Está bien, lo dejo como está.'); }
      else if (p && p.k === 'cual') {
        var o1 = origen(t, p.a.cual); if (o1.length === p.a.cual.length) o1 = buscar(t, '', o1);
        if (o1.length === 1) { if (p.a.tipo === 'borrar') return pregBorrar(o1[0]); var c1 = cambiosDe(o1[0].que, p.a.frase || '', o1[0].o, (CAMBIA.exec(limpia(p.a.frase || '')) || [])[1]), n1 = nombreNuevo(limpia(p.a.frase || '')); if (vacio(c1) && n1) c1.nombre = cap(original(p.a.frase, n1.nuevo)); if (p.a.poner) c1 = p.a.poner; return seguir(hacer({ tipo: 'modificar', x: o1[0], cambios: c1 })); }
        if (o1.length > 1 && o1.length < p.a.cual.length) return pregCual(Object.assign({}, p.a, { cual: o1 }));
      } else if (p && p.k === 'que') {
        var c2 = cambiosDe(p.x.que, frase, p.x.o, ''), n2 = nombreNuevo(t); if (n2 && (vacio(c2) || n2.claro)) c2 = { nombre: cap(original(frase, n2.nuevo)) };
        if (vacio(c2) && (CFG.tipos[p.x.que].texto || (t.split(' ').length <= 5 && !/^(que|como|cuando|donde|cual|quien|muestra|abre|ve|lee)\b/.test(t))) && !BORRA.test(t)) c2 = { nombre: cap(original(frase, t.replace(/^(el nombre|a|por|que diga|ponle) /, ''))) };
        if (!vacio(c2)) return seguir(hacer({ tipo: 'modificar', x: p.x, cambios: c2 }));
      } else if (p && p.k === 'quien') {
        var o3 = origen(t, lista(p.a.nada)); if (o3.length === lista(p.a.nada).length) o3 = buscar(t, p.a.nada);
        if (o3.length === 1) { if (p.a.tipo === 'borrar') return pregBorrar(o3[0]); return seguir(hacer({ tipo: 'modificar', x: o3[0], cambios: p.a.poner || cambiosDe(o3[0].que, p.a.frase || '', o3[0].o, '') })); }
      }
      pend = null;
    }
    cola = [];
    var partes = String(frase).split(/[,.;]?\s+(?:y\s+(?:también\s+|tambien\s+)?|después\s+|luego\s+)(?=(?:borra|elimina|quita|cancela|cambia|corrige|modifica|mueve|pasa|anula)(?:me|le|lo|la)?\s)/i);
    if (partes.length > 1 && partes.every(function (f) { return detectar(f); })) { cola = partes.slice(1); frase = partes[0]; }
    a = detectar(frase); if (!a) return null; r = hacer(a); return r && r.nada ? r : seguir(r);
  }
  // Lo que manda la IA: [{accion, que, cual, poner:{…}}]. Trae nombres; aquí se busca y se hace.
  function deIA(l) {
    var ds = [], hecho = false, esp = false; if (!Array.isArray(l) || !l.length) return null; tanda++;
    l.slice(0, 8).forEach(function (a) {
      if (!a || esp) return; var r, que = CFG.tipos[a.que] ? a.que : '', tipo = /borr|elim|cancel|quit/.test(N(a.accion)) ? 'borrar' : /desh/.test(N(a.accion)) ? 'deshacer' : 'modificar', u = reciente();
      if (tipo === 'deshacer') r = hacer({ tipo: tipo });
      else {
        var ab = a.cual ? origen(N(a.cual), buscar(a.cual, que)) : [], c = limpiaIA(que, a.poner); if (ab.length > 1) { var e1 = ab.filter(function (x) { return N(x.n) === N(a.cual); }), p1 = ab.filter(function (x) { return u && x.o === u.o; }); if (p1.length) ab = p1; else if (e1.length === 1) ab = e1; }
        if (!ab.length && que && CFG.tipos[que].fijo) ab = lista(que).slice(0, 1);
        if (!ab.length && !a.cual && u && (!que || u.que === que)) ab = [u];
        r = ab.length === 1 ? hacer(tipo === 'borrar' ? { tipo: tipo, x: ab[0] } : { tipo: tipo, x: ab[0], cambios: c }) : hacer(ab.length ? { tipo: tipo, cual: ab, poner: vacio(c) ? null : c } : { tipo: tipo, nada: que, dicho: a.cual || '', poner: vacio(c) ? null : c });
      }
      ds.push(r.decir); hecho = hecho || r.hecho; esp = esp || r.espera;
    });
    return ds.length ? R(ds.join(' '), hecho, esp) : null;
  }
  function limpiaIA(que, p) {
    var c = {}, x; p = p && typeof p === 'object' ? p : {};
    if (p.nombre && typeof p.nombre === 'string') c.nombre = cap(p.nombre.slice(0, 300));
    if (/^\d{4}-\d{2}-\d{2}$/.test(p.fecha || '')) c.fecha = p.fecha;
    if ((x = /^(\d{1,2}):(\d{2})/.exec(p.hora || '')) && +x[1] < 24) c.hora = p2(+x[1]) + ':' + x[2];
    if (Array.isArray(p.rep) && p.rep.length) { x = p.rep.map(function (d) { return typeof d === 'number' ? d : DIAS.indexOf(N(d)); }).filter(function (d) { return d >= 0 && d <= 6; }); if (x.length) c.rep = x.sort(); }
    ['monto', 'cada', 'dias', 'antes'].forEach(function (k) { if (p[k] !== undefined && p[k] !== null && p[k] !== '' && isFinite(+p[k]) && +p[k] >= 0) c[k] = +p[k]; });
    if (p.dosis) c.dosis = String(p.dosis).slice(0, 60);
    var T = CFG.tipos[que]; (T && T.masIA || []).forEach(function (k) { if (p[k] !== undefined && p[k] !== null && p[k] !== '') c[k] = p[k]; });
    return c;
  }
  // «Listo, lo cambié» sin haber cambiado nada: no se le puede decir eso a la persona.
  function mentira(txt) { return /\b(cambie|modifique|corregi|actualice|borre|elimine|quite|cancele|reprograme|movi|ajuste|he (cambiado|modificado|corregido|actualizado|borrado|eliminado|cancelado)|ya (esta|quedo) (cambiad|corregid|modificad|actualizad|borrad|eliminad|cancelad)[oa]|queda (cancelad|eliminad|borrad|reprogramad)[oa])\b/.test(N(txt)); }
  function paraIA() { var u = reciente(); return { guardado: lista().filter(function (x) { return !CFG.tipos[x.que].fijo; }).slice(-60).map(function (x) { return x.que + ': ' + CFG.tipos[x.que].resumen(x.o).slice(0, 110); }), lo_ultimo: u ? u.que + ': ' + CFG.tipos[u.que].n(u.o) : '' }; }
  var PIDE = /\b(modifi|cambi|corrig|corrij|edit|actualiz|borr|elimin|quit|cancel|anul|reprogram|muev|mover|posterg|adelant|atras)/;
  return { usar: function (c) { CFG = Object.assign({ guardar: function () {} }, c); ultimo = null; antes = []; pend = null; }, oir: oir, deIA: deIA, detectar: detectar, buscar: buscar, tocar: tocar, creado: creado, tanda: function () { tanda++; }, reciente: reciente, mentira: mentira, paraIA: paraIA, pide: function (f) { return PIDE.test(N(f)); }, espera: function () { return pend && Date.now() - pend.ts < 3 * 60000 ? pend.k : ''; }, soltar: function () { pend = null; cola = []; }, fecha: fecha, hora: hora, monto: monto, cada: cada, repite: repite, fechaTxt: fechaTxt, horaTxt: horaTxt, parecida: parecida, norm: N, dig: dig, cap: cap, iso: iso, original: original };
})();
if (typeof module !== 'undefined') module.exports = CORREGIR;
