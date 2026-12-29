// OIDO: escuchar con paciencia. Lo usan todas las asistentes de voz (Nara, Lía, Ada, Hilo).
// - Decide cuánto silencio esperar según lo que se lleva dicho: si la frase quedó a medias («tengo que tomar…»), espera mucho más.
// - Aprende el ritmo de cada persona: a quien hace pausas largas le da más tiempo.
// - Quita muletillas y repeticiones, y separa nombre, hora y frecuencia de los remedios aunque se hable enredado.
var OIDO = (function () {
  'use strict';
  function N(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/([.,:])(?!\d)/g, ' ').replace(/(^|\D)[.,:]/g, '$1 ').replace(/[¿?¡!;"«»“”()…]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function dist(a, b) {
    var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) { var d = p[0]; p[0] = i; for (j = 1; j <= b.length; j++) { var t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, d + (a[i - 1] === b[j - 1] ? 0 : 1)); d = t; } }
    return p[b.length];
  }

  // ---------- juntar lo que entrega el celular ----------
  // En Android, Chrome repite lo ya dicho en cada resultado («tengo», «tengo que», «tengo que tomar»): aquí se une sin duplicar.
  function une(a, b) {
    a = String(a || '').trim(); b = String(b || '').trim(); if (!a) return b; if (!b) return a;
    var x = N(a).split(' '), y = N(b).split(' '), bw = b.split(/\s+/), k;
    if (y.length >= x.length && x.every(function (w, i) { return y[i] === w; })) return b;
    if (y.length >= 3 && y.length <= x.length && y.every(function (w, i) { return x[x.length - y.length + i] === w; })) return a;
    for (k = Math.min(x.length, y.length); k >= 3; k--) if (y.slice(0, k).every(function (w, i) { return x[x.length - k + i] === w; })) return bw.length === y.length ? a + ' ' + bw.slice(k).join(' ') : a + ' ' + b;
    return a + ' ' + b;
  }
  function junta(rs) { var f = '', t = ''; for (var i = 0; i < rs.length; i++) { if (rs[i].isFinal) f = une(f, rs[i][0].transcript); else t += ' ' + rs[i][0].transcript; } return une(f, t.replace(/\s+/g, ' ')).replace(/\s+/g, ' ').trim(); }

  // ---------- cuánto esperar ----------
  var CIERRE = /(^| )(eso es todo|eso seria todo|es todo|nada mas|ya termine|termine|gracias|muchas gracias|listo|eso nomas|eso no mas)( (nara|lia|ada|hilo))?$/;
  var PIENSA = /(^| )(a ver|no se|como se llama|como era|dejame ver|dejame pensar|dejame|espera|esperame|un momento|un ratito|un segundo|ya te digo|que mas|no me acuerdo|se me olvido|como te digo)$/;
  var MEDIAS = /(^| )(y|e|o|u|ni|que|de|del|a|al|en|para|por|con|sin|el|la|los|las|un|una|unos|unas|mi|mis|su|sus|tu|me|te|se|le|les|lo|es|son|era|cada|como|cuando|donde|porque|pero|entonces|tambien|ademas|luego|despues|este|esta|estos|esto|eh|em|mm+|bueno|mira|sea|digamos|osea|tengo|tenemos|necesito|quiero|quisiera|voy|tomar|tomo|dar|darle|anota|anotame|anotar|agendame|agendar|recuerdame|recordar|registra|registrame|registrar|registres|anotes|recuerdes|guarda|guardame|agrega|agregar|pon|ponme|cambia|cambiar|borra|modifica|hay|hasta|desde|entre|mas|muy|no|sobre|llama|llamado|doctor|doctora|don|dona)$/;
  // Aquí la frase no se puede entender sin lo que sigue: en vez de guardarla cortada, la asistente pregunta qué falta.
  var TRUNCA = /(^| )(y|que|de|del|al|para|por|con|el|la|las|un|una|mi|mis|cada|porque|pero|cuando|a|a las|tambien|ademas|tomar|dar|darle|darles|anota|anotame|anotar|agendame|agendar|recuerdame|recordar|registra|registrame|registrar|registres|anotes|recuerdes|guardame|tengo que|necesito|quiero|voy a)$/;
  var GUARDA = /\b(anot|record|recuerd|agend|registr|guard|apunt|agreg|tom[ao]|avis|cita|reserv|gast|pag|compr|cambi|modific|corrig)/;
  var ritmo = 1, clave = 'oido-ritmo';
  try { ritmo = Math.min(2, Math.max(1, +localStorage.getItem(clave) || 1)); } catch (e) {}
  var ESPERA = /^(?:(?:nara|lia|ada|hilo|no|si|ay|a ver|ok|ya|bueno|eh|por favor|dame|dejame|espera|esperame|esperate|un|momento|momentito|ratito|segundo|segundito|pensar|ver|pienso|recordar|acordarme|me|que|como|se|llama|llamaba|era|ya te digo|no se)(?: |$))+$/;
  // «espera, déjame pensar»: no es una orden, solo pide tiempo.
  function soloEspera(t) { var n = N(t); return ESPERA.test(n) && /espera|momento|ratito|segund|pensar|dejame|a ver|como (se llama|era)|ya te digo/.test(n); }
  // Si la frase quedó cortada, la pregunta para completarla; si no, ''.
  function falta(t) {
    var n = N(t), w = n.split(' '); if (w.length < 2 && !/^(anota|anotame|recuerdame|registra|agendame|tomar)$/.test(n)) return ''; if (!TRUNCA.test(n)) return '';
    // «losartán a las 8 de la noche, tengo que tomar»: ya estaba dicho, solo lo repitió
    if (/tomar$/.test(n) && !/\b(y|tambien|ademas|luego|despues)( \w+){0,4} tomar$/.test(n) && remedios(completo(t)).some(function (m) { return m.hora || m.horas; })) return '';
    if (/\btomar( (el|la|las|los|un|una|mi|mis))?$/.test(n)) return '¿Qué tienes que tomar?';
    if (/\bdar(le|les)?$/.test(n)) return '¿Qué tienes que darle?';
    if (/\b(a|para) las$/.test(n)) return '¿A qué hora?';
    if (/\bcada$/.test(n)) return '¿Cada cuánto?';
    if (/\b(recuerdame|recordar|recuerdes)( (que|a|el|la|de))?$/.test(n)) return '¿Qué te recuerdo?';
    if (/\b(anota|anotame|anotar|anotes|registra|registrame|registrar|registres|guardame)( (que|el|la|un|una))?$/.test(n)) return '¿Qué anoto?';
    return 'Te sigo. ¿Qué más?';
  }
  // Lo que sí alcanzó a decir completo («azitromicina una vez al día y tengo que tomar» → «azitromicina una vez al día»)
  function completo(t) { var w = String(t || '').trim().split(/\s+/); while (w.length && (TRUNCA.test(N(w.join(' '))) || /^(tengo|que|voy|necesito|quiero|me|y)$/.test(N(w[w.length - 1])))) w.pop(); return w.join(' '); }
  function medias(t) { var n = N(t); return PIENSA.test(n) || MEDIAS.test(n); }
  // o: {corta: orden de moverse por la app, responde: la app hizo una pregunta, diario: está contando su día}
  function espera(t, o) {
    o = o || {}; var n = N(t), w = n ? n.split(' ').length : 0, ms;
    if (CIERRE.test(n)) return 700;
    if (o.corta) return 900;
    if (PIENSA.test(n)) return 12000;
    if (MEDIAS.test(n)) return o.responde && w <= 1 && /^(no|mi|la|el)$/.test(n) ? 1600 : Math.min(9000, 6000 * ritmo);
    if (o.responde && w <= 4) return 1500;
    if (o.diario) ms = 4500; else if (GUARDA.test(n)) ms = w <= 4 ? 3600 : 3200; else ms = w <= 3 ? 2300 : w <= 15 ? 2800 : 3600;
    return Math.round(ms * ritmo);
  }
  // La persona siguió hablando después de una pausa de g milisegundos: la próxima vez se le espera más.
  function aprende(g) { if (g < 1200 || g > 15000) return; var q = Math.min(2, Math.max(1, g * 1.4 / 3000)); ritmo = q > ritmo ? ritmo + (q - ritmo) * 0.5 : ritmo + (q - ritmo) * 0.05; try { localStorage.setItem(clave, ritmo.toFixed(2)); } catch (e) {} }

  var permiso = '';
  try { navigator.permissions.query({ name: 'microphone' }).then(function (p) { permiso = p.state; p.onchange = function () { permiso = p.state; }; }, function () {}); } catch (e) {}
  // ---------- micrófono que no se cuelga ----------
  // Si el celular todavía no soltó el micrófono, start() falla sin avisar y la app parecía colgada: se vuelve a intentar.
  function arranca(r, falla) {
    var vivo = false, fin = false, os = r.onstart, oe = r.onend, reloj;
    function malo() { if (fin || vivo) return; fin = true; clearTimeout(reloj); r.onend = null; r.onresult = null; r.onerror = null; try { r.abort(); } catch (e) {} falla(); }
    r.onstart = function (e) { vivo = true; clearTimeout(reloj); if (os) os.call(r, e); };
    r.onend = function (e) { fin = true; clearTimeout(reloj); if (oe) oe.call(r, e); };
    try { r.start(); } catch (e) { setTimeout(malo, 350); return; }
    reloj = setTimeout(malo, permiso === 'granted' ? 5000 : 30000); // sin permiso todavía, puede estar abierta la pregunta del celular
  }

  // ---------- «Hola Nara», también si el celular entiende «hola nada» ----------
  var SALUDO = '(?:h?ola|oye|oiga|ey|hey|okey|ok|alo)';
  function esNombre(w, nombre, otros) { return w === nombre || !!(otros && otros.test(w)); }
  function llama(t, nombre, otros) {
    var ws = String(t || '').split(/\s+/), ns = ws.map(N);
    for (var i = ns.length - 1; i >= 0; i--) if (new RegExp('^' + SALUDO + '$').test(ns[i])) for (var j = i + 1; j <= i + 2 && j < ns.length; j++) if (ns[j] && esNombre(ns[j], nombre, otros)) return { resto: ws.slice(j + 1).join(' ').replace(/^[\s,.:;!¡?¿]+/, '') };
    if (ns.length === 1 && ns[0] === nombre) return { resto: '' };
    return null;
  }
  // Quita el saludo del comienzo: «hola nada, anota…» → «anota…»
  function sinSaludo(t, nombre, otros) {
    t = String(t || '').trim(); var q = t.replace(/^(?:(?:e+h+|e+m+|mm+|ay|ah|este|bueno|a ver|ya)[\s,.]+)+/i, ''); if (q !== t && new RegExp('^' + SALUDO + '$').test(N(q.split(/\s+/)[0]))) t = q;
    var ws = t.split(/\s+/), i = 0, n = N(ws[0]);
    if (new RegExp('^' + SALUDO + '$').test(n)) { i = 1; while (i < ws.length && i < 3 && new RegExp('^' + SALUDO + '$').test(N(ws[i]))) i++; if (i < ws.length && esNombre(N(ws[i]), nombre, otros)) i++; else return t; }
    else if (n === nombre && ws.length > 1) i = 1;
    return ws.slice(i).join(' ').replace(/^[\s,.:;]+/, '');
  }

  // ---------- horas dichas de corrido y correcciones al hablar ----------
  var HN = '(?:una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|\\d{1,2})', MN = '(?:(?:veinte|treinta|cuarenta|cincuenta) y (?:uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)|cinco|diez|quince|veinte|veinticinco|treinta|treintaicinco|cuarenta|cincuenta|[1-9])';
  function num(x) { x = N(x); if (/^\d+$/.test(x)) return +x; if (x === 'una' || x === 'uno') return 1; if (x === 'treintaicinco') return 35; var p = x.split(' y '); return p.length > 1 ? num(p[0]) + num(p[1]) : NUMS[x] || 0; }
  function dos(n) { return (n < 10 ? '0' : '') + n; }
  var H24 = { trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19, veinte: 20, veintiuna: 21, veintidos: 22, veintitres: 23 };
  // «a las doce y veinte» → «a las 12:20»; «diez para las ocho» → «a las 7:50»; «a las 8, no, a las 9» → «a las 9»
  function arregla(frase) {
    var s = ' ' + limpia(frase) + ' ';
    s = s.replace(new RegExp('([\\s,])(?:a\\s+)?(?:un\\s+)?(cuarto|' + MN + ')\\s+para\\s+las?\\s+(' + HN + ')(?=[\\s,.])', 'gi'), function (x, a, m, h) { var mi = /cuarto/i.test(m) ? 15 : num(m), H = num(h); if (!H || H > 12) return x; return a + 'a las ' + (H === 1 ? 12 : H - 1) + ':' + dos(60 - mi); });
    s = s.replace(/\blas\s+(trece|catorce|quince|diecis[eé]is|diecisiete|dieciocho|diecinueve|veinte|veintiuna|veintid[oó]s|veintitr[eé]s|1[3-9]|2[0-3])(?:\s+(?:(?:y|con)\s+)?(cero cero|quince|veinte|treinta|media|cuarto|cuarenta(?:\s+y\s+cinco)?|[0-5]\d))?(?:\s+(?:horas|en punto))?(?=[\s,.])(?!\s*(?:personas?|pastillas?|a[nñ]os|d[ií]as?))/gi, function (x, h, m) { h = H24[N(h)] || +h; m = !m || /cero/i.test(m) ? 0 : /media/i.test(m) ? 30 : /cuarto/i.test(m) ? 15 : num(m); return 'las ' + dos(h) + ':' + dos(m); });
    s = s.replace(new RegExp('(\\blas?\\s+)(' + HN + ')\\s+(?:y|con)\\s+(' + MN + ')(?=[\\s,.])(?!\\s*(?:horas?|d[ií]as?|mg|ml|veces|pastillas?|personas?)\\b)', 'gi'), function (x, a, h, m) { return (/^la\s/i.test(a) ? 'las ' : a) + num(h) + ':' + dos(num(m)); });
    s = s.replace(new RegExp('\\b(?:a|para)\\s+las?\\s+' + HN + '(?::\\d{2})?(?:\\s+y\\s+(?:media|cuarto))?(?:\\s+de\\s+la\\s+(?:ma[nñ]ana|tarde|noche))?[\\s,.]+(?:(?:no|perd[oó]n|digo|mejor dicho|mejor|corrijo)[\\s,.]+)+(?=(?:a|para)\\s+las?\\s+' + HN + ')', 'gi'), '');
    s = s.replace(new RegExp('\\b((?:a|para)\\s+las?)\\s+' + HN + '(?::\\d{2})?[\\s,.]+(?:(?:no|perd[oó]n|digo|mejor dicho|mejor|corrijo)[\\s,.]+)+(?=' + HN + '(?:[\\s,.:]))', 'gi'), '$1 ');
    return s.trim();
  }

  // «mira, es que ayer no pude, entonces necesito que me recuerdes…» → «recuérdame…» (sin el rodeo, salvo que ahí esté el día o la hora)
  var PIDE = /^(.*?)(?:^|[\s,.])(?:(?:yo\s+)?(?:necesito|quiero|quisiera|me gustar[ií]a|puedes|podr[ií]as|me puedes|me podr[ií]as)(?:\s+que)?(?:\s+me)?(?:\s+(?:hagas?|hacer)(?:me)?\s+(?:acuerdo|recuerdo)|\s+(recuerdes|recordar|recordarme|avises|avisar|avisarme|anotes|anotar|anotarme|registres|registrar|registrarme|guardes|guardar|guardarme|apuntes|apuntar|agendes|agendar|agendarme))|(?:hazme|hac[eé]me|haceme)\s+(?:acuerdo|recuerdo)|no\s+(?:me\s+)?(?:quiero|puedo|vaya a|tengo que)\s+olvidar(?:me)?)(?=\s)(?:\s+(?:de|que))*/i;
  // «mañana a las 7 gimnasio, recuérdame» → «recuérdame mañana a las 7 gimnasio»
  function alFrente(t) { var m = /^(.{6,}?)[\s,.]+(recu[eé]rdame|recu[eé]rdamelo|an[oó]tame|an[oó]ta|an[oó]talo|av[ií]same|ag[eé]ndame|ag[eé]ndalo)[\s.]*$/i.exec(String(t || '').trim()); return m && (hora(N(m[1])) || /\b(manana|hoy|lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/.test(N(m[1]))) ? m[2].replace(/lo$/, '') + ' ' + m[1] : t; }
  function pedido(frase) {
    var m = PIDE.exec(frase); if (!m) return frase;
    var v = /^anot|^regis|^guard|^apun/i.test(m[2] || '') ? 'anota' : /^agend/i.test(m[2] || '') ? 'agenda' : 'recuérdame', a = m[1].trim();
    if (a && /\d|\b(manana|hoy|lunes|martes|miercoles|jueves|viernes|sabado|domingo|cada|gast\w+|cita|reunion|tomo|tomar)\b/.test(N(a))) return a.replace(/[\s,.]+$/, '') + ' ' + v + frase.slice(m[0].length);
    return v + frase.slice(m[0].length);
  }

  // ---------- limpiar lo dictado ----------
  function limpia(frase) {
    var s = ' ' + String(frase || '').replace(/\s+/g, ' ') + ' ', a;
    s = s.replace(/([\s,.])(?:e+h+|e+m+|m{2,}|aj[aá]|o sea|osea|digamos|este+(?=\s*[,.…])|a ver|mira|sabes|no s[eé]|c[oó]mo se llama|c[oó]mo te digo|qu[eé] m[aá]s|d[eé]jame (?:ver|pensar)|un momento)(?=[\s,.…])/gi, '$1');
    do { a = s; s = s.replace(/(^|\s)([^\s,.]+(?:\s[^\s,.]+){0,3})[\s,.…]+\2(?=[\s,.]|$)/i, '$1$2'); } while (a !== s); // «tengo que tengo que»
    return s.replace(/\s*,(\s*,)+/g, ',').replace(/\s+([,.])/g, '$1').replace(/^[\s,.…]+|[\s,…]+$/g, '').replace(/\s+/g, ' ').trim();
  }
  var ORDEN = /(?:^|[\s,.])(?:(?:me (?:puedes|podr[ií]as)|puedes|podr[ií]as|necesito que|quiero que|quisiera que)(?: me)? (?:recordar|anotar|agendar|registrar|guardar|avisar|recuerdes|anotes|agendes|registres|guardes|avises|hagas acuerdo|hagas recuerdo)(?:me)?(?: de| que)*|recu[eé]rdame(?: de| que)*|record[aá]me(?: que)?|acu[eé]rdame(?: de| que)*|av[ií]same(?! (?:con )?\S+ (?:minutos?|horas?|d[ií]as?) (?:antes|de anticip))(?: de| que)*|an[oó]ta(?:me)?(?: que)?|ag[eé]nda(?:me)?|reg[ií]stra(?:me)?(?: que)?|ap[uú]nta(?:me)?(?: que)?|hazme acuerdo(?: de| que)*|no (?:me )?(?:quiero|puedo) olvidar(?:me)?(?: de| que)*|(?:yo )?(?:tengo|tendr[ií]a|ten[ií]a) que|(?:yo )?debo|hay que)(?=\s)/gi;
  // Título corto para la agenda: sin rodeos ni explicaciones. «Mira, es que ayer… tengo que llamar a Juan porque…» → «Llamar a Juan»
  function titulo(frase, max) {
    var s = limpia(frase), m, fin = 0; max = max || 8; ORDEN.lastIndex = 0;
    while ((m = ORDEN.exec(s))) if (s.slice(m.index + m[0].length).trim().split(/\s+/).filter(function (w) { return w.length > 2; }).length >= 1) fin = m.index + m[0].length;
    if (fin) s = s.slice(fin);
    m = /[\s,.]+(?:porque|por que|ya que|es que|y es que|pero|entonces|o sea|para que no|si no|sino|y no (?:me|quiero|puedo)|que me dijo|la verdad)\s/i.exec(s); if (m && s.slice(0, m.index).trim().split(/\s+/).length >= 2) s = s.slice(0, m.index);
    if (s.split(/\s+/).length > max) { m = /^(.{6,}?)[,.;](?=\s)/.exec(s); if (m && m[1].split(/\s+/).length >= 2) s = m[1]; }
    s = s.replace(/^[\s,.:;]+/, '').replace(/^(?:que|a|de|y|el d[ií]a|lo de) /i, '');
    var w = s.split(/\s+/); if (w.length > max) w = w.slice(0, max);
    while (w.length > 1 && MEDIAS.test(N(w[w.length - 1]))) w.pop();
    s = w.join(' ').replace(/[\s,.:;]+$/, ''); return s.charAt(0).toUpperCase() + s.slice(1);
  }

  // ---------- horas ----------
  var NUMS = { dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, dieciocho: 18, veinte: 20, veinticinco: 25, veinticuatro: 24, treinta: 30, cuarenta: 40, cincuenta: 50 };
  function dig(t) { return t.replace(/\b[a-z]+\b/g, function (w) { return NUMS.hasOwnProperty(w) ? NUMS[w] : w; }).replace(/\b([2-5]0) y (\d)\b/g, function (x, a, b) { return +a + +b; }).replace(/\b(a|para|desde|tipo) la una\b/g, '$1 las 1'); }
  function hora(t) {
    t = dig(t); var re = /\b(?:a|para|desde|tipo|como|es a|son|sobre) las (\d{1,2})(?:(?::| y | con | )([0-5]\d|media|cuarto|5)\b(?! ?(?:horas?|dias?|mg|ml|veces)))?(?: (?:de|en|por) la (manana|tarde|noche|madrugada)| ?(am|pm|a m|p m)\b)?|\b(\d{1,2}):([0-5]\d)(?: (?:de|en|por) la (manana|tarde|noche|madrugada)| ?(am|pm|a m|p m)\b)?/g, u;
    u = re.exec(t);
    if (!u) return /\b(al?|del) mediodia\b/.test(t) ? '12:00' : /\ba medianoche\b/.test(t) ? '00:00' : '';
    var h = +(u[1] || u[5]), mi = u[2] || u[6] || 0, p = u[3] || u[4] || u[7] || u[8] || ''; mi = mi === 'media' ? 30 : mi === 'cuarto' ? 15 : +mi; if (h > 23) return '';
    if (/tarde|noche|p/.test(p) && !/am|a m/.test(p)) { if (h < 12) h += 12; else if (p === 'noche') h = 0; } else if (/manana|madrugada|a/.test(p)) { if (h === 12) h = 0; } else if (h >= 1 && h <= 5) h += 12;
    return (h < 10 ? '0' : '') + h + ':' + (mi < 10 ? '0' : '') + mi;
  }

  // ---------- remedios dichos enredados ----------
  var CONOCIDOS = 'paracetamol ibuprofeno naproxeno diclofenaco ketorolaco aspirina amoxicilina ampicilina azitromicina claritromicina eritromicina ciprofloxacina levofloxacina cefalexina ceftriaxona metronidazol omeprazol pantoprazol esomeprazol ranitidina losartan valsartan enalapril captopril amlodipino atenolol bisoprolol carvedilol hidroclorotiazida furosemida espironolactona metformina glibenclamida glimepirida insulina atorvastatina simvastatina rosuvastatina levotiroxina clonazepam alprazolam diazepam sertralina fluoxetina escitalopram amitriptilina quetiapina gabapentina pregabalina carbamazepina loratadina cetirizina desloratadina prednisona prednisolona dexametasona betametasona salbutamol budesonida montelukast fluconazol aciclovir clotrimazol tramadol novadol dolorub mentisan warfarina clopidogrel melatonina domperidona loperamida albendazol ivermectina acetaminofen complejo'.split(' ');
  var SUF = /^(?!abril$|persona)[a-z]{2,}(micina|cilina|profeno|prazol|sartan|tamol|dipino|statina|formina|zepam|nazol|xacina|fenaco|tadina|rizina|roxeno|pirina|adol|metasona|nisona|vitamina)$/;
  var NOMED = /^(comer|comida|cena|cenar|almuerzo|almorzar|merienda|papilla|papillas|pecho|teta|teton|mamadera|biberon|bano|beso|besos|abrazo|vuelta|vueltas|dinero|plata|fruta|frutas|yogur|galletas?|clases|permiso|gracias|suero|agua|te|cafe|jugo|leche|mate|refresco|gaseosa|cerveza|desayuno|sopa|aire|sol|foto|fotos|descanso|descansos|pausa|pausas|taxi|bus|micro|minibus|avion|decision|decisiones|nota|notas|medidas|asiento|examen|clase|clases|curso|vino|vaso|vasos|algo|nada|todo|todos|todas|eso|esto|cuenta|desayunar|mucha|mucho|mas|medicamentos?|medicinas?|remedios?|pastillas?|tabletas?|capsulas?|jarabes?|inyeccion|dosis|tratamiento|cosas?|siempre|ahora|hoy|manana|tarde|noche|despues|luego|antes|tambien|ademas|otra|otro|otros|otras|bien|mal|tiempo|control|presion|temperatura|receta|acuerdo|recuerdo|razon|hora|horas|minutos|dias?|semanas?|meses|diario|diaria|diariamente|ese|esa|este|esta|aqui|ahi|ella|ellos|nosotros|juntos|solo|cada|unas|unos|doctor|doctora|medico|mi|mis|tengo|necesito|quiero|debo|voy|estoy|fue|era|hasta|desde|entre|para|por|con|sin|que|porque|pero|cuando|como|donde|entonces|bueno|gracias|favor|una|uno|un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|media|cuarto|vez|veces|las|los|la|el|de|del|al|a|en|y|o|e|no|si|me|te|se|le|lo|es|son|nara|lia|ada|hola|oye|perdon|digo|mejor|corrijo|registres|registra|registrame|anota|anotame|recuerdame|avisame|tomar|tomarme|tomarlo|tomarla|tomo|tome|toma|dar|darle|doy|empezar|empiezo|seguir)$/;
  var SEGUNDA = /^(forte|plus|retard|compuesto|sodico|potasico|folico|ferroso|magnesio|calcio|zinc|omega|b12|b6|c|d|d3|e|k|b|noche|dia|flu|gripe|clavulanico|jarabe|infantil|pediatrico)$/;
  function frecuencia(t) {
    t = dig(t); var m = /\bcada (\d{1,2}|una)? ?(?:horas?|hs|hrs)\b/.exec(t); if (m) return m[1] && m[1] !== 'una' ? +m[1] : 1;
    if ((m = /\b(\d{1,2}|una|un) ?(?:vez|veces) (?:al|por|en el|cada) dia\b/.exec(t))) { var v = /^un/.test(m[1]) ? 1 : +m[1]; return v ? Math.round(24 / v) : 0; }
    if (/\b(todos los dias|todas las noches|todas las mananas|cada dia|cada noche|cada manana|a diario|diariamente|diario|una diaria)\b/.test(t)) return 24;
    return 0;
  }
  function dosisDe(t) { var m = /(\d+(?:[.,]\d+)?|media|un|una)\s*(mg|ml|mcg|cc|gramos?|miligramos?|mililitros?|gotas?|pastillas?|tabletas?|capsulas?|cucharadas?|cucharaditas?|comprimidos?|sobres?)\b/.exec(dig(t)); return m ? m[0] : ''; }
  function diasDe(t) { t = dig(t); var m = /\b(?:por|durante|x) (\d{1,3}|una|un) (dias?|semanas?|mes(?:es)?)\b/.exec(t); if (!m) return 0; return (/^un/.test(m[1]) ? 1 : +m[1]) * (/^sem/.test(m[2]) ? 7 : /^mes/.test(m[2]) ? 30 : 1); }
  // «necesito azitromicina una vez al día y tengo que tomar, eh, novadol a las 12 y 20» → [{nombre, dosis, horas, dias, hora}, …]
  function remedios(frase) {
    var o = arregla(frase), ow = o.split(/\s+/), t = N(o); if (!t) return [];
    if (/\?|¿/.test(frase) || /\b(puedo|puede|podria tomar|para que sirve|sirve|es bueno|es malo|que pasa si|efectos|hace dano|cuanto cuesta|compr\w+|farmacia|deberia)\b/.test(t)) return [];
    if (/\b(ya )?(me )?tome\b/.test(t) && !/\bque (me )?tome\b/.test(t)) return [];
    var ws = t.split(' '), pos = [], i, j, k;
    for (i = 0; i < ws.length; i++) {
      var w = ws[i], con = CONOCIDOS.indexOf(w) >= 0 || SUF.test(w);
      if (!con && w.length >= 8) con = CONOCIDOS.some(function (c) { return c.length >= 8 && dist(c, w) <= 2; });
      if (con) { var ya = pos.filter(function (p) { return p.i === i; })[0]; if (ya) ya.dudoso = false; else pos.push({ i: i, l: 1 }); continue; }
      if (/^(tomar|tomarme|tomo|tome|recetaron|receto|mandaron|dieron|llama|llamado|llamada|medicamento|medicina|remedio|pastilla|pastillas|jarabe|antibiotico|tratamiento|dar|darle|darles|dale)$/.test(w) || (/^(de|den|demos)$/.test(w) && /^(le|les)$/.test(ws[i - 1] || ''))) {
        for (j = i + 1, k = 0; j < ws.length && k < 5 && /^(el|la|los|las|un|una|unas|unos|mi|mis|de|del|con|que|se|llama|llamado|llamada|es|eh|em|este|pastillas?|tabletas?|capsulas?|medicamento|medicina|remedio|jarabe|antibiotico|tratamiento|media|comprimidos?|gotas|cucharadas?|tomar|\d+|mg|ml|y|a|las|doce|una|cuarto)$/.test(ws[j]); j++, k++) if (/^(y|a|las)$/.test(ws[j]) && !/^(a|las)$/.test(ws[j + 1] || '') && ws[j] === 'y') break;
        if (j < ws.length && !NOMED.test(ws[j]) && /^[a-z]{4,}$/.test(ws[j]) && !/(ando|iendo|aron|ieron)$/.test(ws[j]) && !pos.some(function (p) { return p.i === j; })) pos.push({ i: j, l: 1, dudoso: true, dar: /^(d[ae])/.test(w) });
      }
    }
    pos.sort(function (a, b) { return a.i - b.i; });
    // el mismo remedio nombrado dos veces es uno solo
    var unicos = []; pos.forEach(function (p) { var n = ws[p.i]; if (/^(complejo|vitamina|acido)$/.test(n) && ws[p.i + 1]) p.l = 2; else while (p.l < 3 && SEGUNDA.test(ws[p.i + p.l] || '')) p.l++; p.n = ws.slice(p.i, p.i + p.l).join(' '); var y = unicos.filter(function (u) { return u.n === p.n || (p.n.length > 6 && dist(u.n, p.n) <= 1); })[0]; if (y) y.otra = (y.otra || []).concat(p); else unicos.push(p); });
    if (!unicos.length) return [];
    var marcas = pos.slice(), ini = ws.slice(0, unicos[0].i).join(' '), antes = !!hora(ini) || (frecuencia(ini) > 0 && !/\by\b/.test(ini));
    function despues(p) { var q = marcas.filter(function (x) { return x.i > p.i; })[0]; return ws.slice(p.i + p.l, q ? q.i : ws.length).join(' '); }
    function previo(p) { var l = marcas.filter(function (x) { return x.i < p.i; }), q = l[l.length - 1]; return ws.slice(q ? q.i + q.l : 0, p.i).join(' '); }
    function corregido(s) { var m = /\b(?:no no|no|perdon|digo|corrijo|mejor dicho|mejor)\b (?=.*\b(?:las \d|cada|\d))/.exec(dig(s)); return m ? s : s; }
    var r = unicos.map(function (p) {
      var tr = [p].concat(p.otra || []), d = corregido(tr.map(despues).join(' ')), a = tr.map(previo).join(' '), or = ow.length === ws.length ? ow.slice(p.i, p.i + p.l).join(' ').replace(/^[^\wÀ-ÿ]+|[^\wÀ-ÿ]+$/g, '') : p.n;
      var h = antes ? hora(a) || hora(d) : hora(d) || (unicos.length === 1 ? hora(a) : ''), c = frecuencia(d) || (antes || unicos.length === 1 ? frecuencia(a) : 0);
      if (!h && /\b(todas las noches|cada noche)\b/.test(d)) h = '20:00'; if (!h && /\b(todas las mananas|cada manana)\b/.test(d)) h = '08:00';
      var ds = dosisDe(d) || dosisDe(ws.slice(Math.max(0, p.i - 4), p.i).join(' ')), sug = parecido(p.n);
      return { nombre: or.charAt(0).toUpperCase() + or.slice(1), dosis: /^(una|un|1) (pastilla|tableta|capsula|comprimido)$/.test(ds) ? '' : ds, horas: c, dias: diasDe(d) || (unicos.length === 1 ? diasDe(a) : 0), hora: h, dudoso: !!p.dudoso, dar: !!p.dar, sugiere: sug };
    });
    return r.filter(function (x) { return !x.dudoso || (x.dar ? x.horas > 0 : x.hora || x.horas || r.length === 1); });
  }
  // «citromicina» no existe: se guarda como se oyó, pero se avisa que quizá era azitromicina.
  function parecido(n) { if (CONOCIDOS.indexOf(n) >= 0 || n.length < 6) return ''; var b = '', bd = 9; CONOCIDOS.forEach(function (c) { var d = dist(c, n); if (d < bd) { bd = d; b = c; } }); return bd <= (n.length >= 9 ? 2 : 1) ? b : ''; }

  return { frecuencia: function (t) { return frecuencia(N(t)); }, soloEspera: soloEspera, falta: falta, completo: completo, arregla: arregla, pedido: pedido, alFrente: alFrente, une: une, junta: junta, espera: espera, medias: medias, aprende: aprende, arranca: arranca, llama: llama, sinSaludo: sinSaludo, limpia: limpia, titulo: titulo, remedios: remedios, hora: function (t) { return hora(N(arregla(t))); }, norm: N, ritmo: function () { return ritmo; } };
})();
if (typeof module !== 'undefined') module.exports = OIDO;
