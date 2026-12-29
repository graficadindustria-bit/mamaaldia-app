// Qué puede cambiar, corregir y borrar Lía con la voz (el motor está en corregir.js).
var LIA_CORRIGE = (function () {
  'use strict';
  var C = CORREGIR, ajNombre = { id: 'nombre' }, ajCiudad = { id: 'ciudad' }, ajPres = { id: 'presupuesto' }, topes = null, tsCambio = 0;
  function txt(o) { return String(o || ''); }
  function olvidaAviso(pre) { Object.keys(S.notified).forEach(function (k) { if (k.indexOf(pre) === 0 || k.indexOf('x' + pre) === 0) delete S.notified[k]; }); }
  function aTs(ts, c) { var d = new Date(ts || Date.now()), f = c.fecha || ymd(d), h = c.hora || (ts ? hm(d) : '09:00'); return at(f, h).getTime(); }
  function cuando(e) { return e.recur ? 'los ' + e.recur.map(function (d) { return DAYS[d].toLowerCase(); }).join(', ') : e.date ? C.fechaTxt(e.date) : ''; }
  function corto(s, n) { s = txt(s); return s.length > n ? s.slice(0, n).replace(/\s\S*$/, '') + '…' : s; }
  function dinero(n) { return (Math.round(n * 100) / 100).toLocaleString('es-BO') + ' ' + curN(); }
  function ajuste(o, re, un, get, set, preg, mas) { return Object.assign({ re: re, un: un, fijo: 1, todos: function () { return [o]; }, n: function () { return un.replace(/^(tu|el) /, ''); }, etiqueta: function () { return un; }, foto: function () { return { v: get() }; }, poner: function (x, f) { set(f.v); }, aplicar: function (x, c) { var v = c.monto !== undefined ? c.monto : c.nombre; if (v === undefined || v === '') return preg; set(v); }, resumen: function () { return un + ': ' + (typeof get() === 'number' ? dinero(get()) : get()); }, pregunta: preg }, mas); }
  var tipos = {
    ajuste_nombre: ajuste(ajNombre, /\bmi nombre\b/, 'tu nombre', function () { return S.profile.mom; }, function (v) { S.profile.mom = v; }, '¿Cómo quieres que te llame?', { texto: 1 }),
    ajuste_ciudad: ajuste(ajCiudad, /\bmi ciudad\b|\bla ciudad donde\b/, 'tu ciudad', function () { return S.profile.city; }, function (v) { S.profile.city = v; }, '¿En qué ciudad estás?', { texto: 1 }),
    ajuste_presupuesto: ajuste(ajPres, /\bpresupuesto\b/, 'el presupuesto del mes', function () { return +S.profile.mbudget || 0; }, function (v) { S.profile.mbudget = +v; }, '¿De cuánto es el presupuesto del mes?', { campos: ['monto'] }),
    medicamento: {
      re: /\b(medicamentos?|medicinas?|remedios?|jarabe|dosis|tratamiento|pastillas?|gotas|antibiotico)\b/, un: 'el medicamento', ninguno: 'medicamentos activos', verbo: '¿Quito de tu día', borre: 'quité',
      n: function (m) { return m.name; }, todos: function () { return S.meds; }, vivos: function () { return S.meds.filter(medActive); }, campos: ['cada', 'dias', 'dosis', 'hora'],
      etiqueta: function (m) { return m.name + ' cada ' + m.every + ' horas'; },
      aplicar: function (m, c) {
        if (c.nombre) m.name = c.nombre; if (c.dosis) m.dose = c.dosis; if (c.cada) m.every = Math.max(1, Math.min(72, c.cada)); if (c.dias !== undefined) m.days = c.dias || null;
        if (c.hora) { var d = at(ymd(new Date()), c.hora); if (d.getTime() < Date.now() - 6e5) d.setDate(d.getDate() + 1); m.prox = d.getTime(); if (!m.given.length) m.start = d.getTime(); }
        else if (c.cada) delete m.prox;
      },
      borrar: function (m) { m.stopped = true; },
      resumen: function (m) { var nx = medNext(m); return m.name + (m.dose ? ', ' + m.dose : '') + ', cada ' + m.every + (m.every === 1 ? ' hora' : ' horas') + (m.days ? ', por ' + m.days + (m.days === 1 ? ' día' : ' días') : '') + (nx && !m.stopped ? '. Próxima dosis ' + C.fechaTxt(ymd(new Date(nx))) + ' ' + C.horaTxt(hm(new Date(nx))) : ''); },
      pregunta: '¿Qué le cambio: el nombre, la dosis, cada cuántas horas, por cuántos días o la hora?'
    },
    cita: {
      re: /\b(citas?|clases?|eventos?|compromisos?|reunion|turno|actividad)\b/, un: 'la cita', ninguno: 'citas anotadas',
      n: function (e) { return e.title; }, todos: function () { return S.events; }, vivos: function () { var h = ymd(new Date()); return S.events.filter(function (e) { return e.recur || e.date >= h; }).sort(function (a, b) { return (a.date || '9').localeCompare(b.date || '9'); }); },
      campos: ['fecha', 'hora', 'rep', 'antes'], fecha: function (e) { return e.date; }, hora: function (e) { return e.time; }, masIA: ['desdeDia'],
      extra: function (c, t) { var m = /\b(?:de|del|la del|los) (domingo|lunes|martes|miercoles|jueves|viernes|sabado)s? (?:al?|para|por) (?:el |la |los )?(domingo|lunes|martes|miercoles|jueves|viernes|sabado)/.exec(t); if (m) c.desdeDia = DAYN.indexOf(m[1]); else delete c.desdeDia; if (c.desdeDia !== undefined && !c.fecha) delete c.desdeDia; },
      etiqueta: function (e) { return '«' + e.title + '» ' + cuando(e) + (e.time ? ' ' + C.horaTxt(e.time) : ''); },
      aplicar: function (e, c) {
        if (c.nombre) e.title = c.nombre;
        if (c.rep) { e.recur = c.rep; e.date = null; }
        else if (c.fecha) {
          if (!e.recur) e.date = c.fecha;
          else { var d = fromYmd(c.fecha).getDay(); if (e.recur.length === 1) e.recur = [d]; else if (e.recur.indexOf(c.desdeDia) >= 0) e.recur = e.recur.map(function (x) { return x === c.desdeDia ? d : x; }).filter(function (x, i, l) { return l.indexOf(x) === i; }).sort(); else return '«' + e.title + '» es ' + cuando(e) + '. ¿Qué días queda? Dime, por ejemplo, «los martes y jueves».'; }
        }
        if (c.hora) { if (e.time && e.end) { var a = e.time.split(':'), b = e.end.split(':'), h = c.hora.split(':'), t = Math.min(1439, +h[0] * 60 + +h[1] + (b[0] * 60 + +b[1]) - (a[0] * 60 + +a[1])); e.end = pad(Math.floor(t / 60)) + ':' + pad(t % 60); } e.time = c.hora; }
        if (c.antes) e.remind = c.antes;
        delete e.hecho; olvidaAviso('ev:' + e.id + ':');
      },
      resumen: function (e) { return e.title + ', ' + cuando(e) + (e.time ? ' ' + C.horaTxt(e.time) : '') + (e.remind && e.remind !== 30 && e.remind !== 60 ? '. Te aviso ' + e.remind + ' minutos antes' : ''); },
      pregunta: '¿Qué le cambio: el nombre, el día o la hora?'
    },
    pago: {
      re: /\bpagos?\b/, un: 'el pago', ninguno: 'pagos fijos', n: function (b) { return b.name; }, todos: function () { return S.bills; }, campos: ['monto', 'fecha'], fecha: function (b) { return b.due; },
      extra: function (c, t) { var p = perOf(t); if (p) c.per = p; }, masIA: ['per'],
      etiqueta: function (b) { return 'el pago de ' + b.name + ' de ' + dinero(b.amount); },
      aplicar: function (b, c) { if (c.nombre) b.name = c.nombre; if (c.monto) b.amount = c.monto; if (c.fecha) { olvidaAviso('bill:' + b.id); b.due = c.fecha; } if (c.per && PER[c.per]) b.per = c.per; },
      resumen: function (b) { return b.name + ', ' + dinero(b.amount) + ' ' + PER[b.per][0] + ', próximo ' + C.fechaTxt(b.due); }, pregunta: '¿Qué le cambio: el nombre, el monto, la fecha o cada cuánto se paga?'
    },
    tope: {
      re: /\b(topes?|limite)\b/, un: 'el tope', ninguno: 'topes de gasto', n: function (g) { return g.n; }, todos: function () { topes = topes || GCAT.map(function (g) { return { id: g[0], n: g[1] }; }); return topes; }, vivos: function () { return this.todos().filter(function (g) { return S.caps[g.id] != null; }); }, campos: ['monto'],
      etiqueta: function (g) { return 'el tope de ' + g.n; }, foto: function (g) { return { v: S.caps[g.id] }; }, poner: function (g, f) { if (f.v == null) delete S.caps[g.id]; else S.caps[g.id] = f.v; },
      aplicar: function (g, c) { if (!c.monto) return '¿De cuánto es el tope de ' + g.n + '?'; S.caps[g.id] = c.monto; }, borrar: function (g) { delete S.caps[g.id]; },
      resumen: function (g) { return 'tope de ' + g.n + ': ' + dinero(S.caps[g.id] || 0) + ' al mes'; }, pregunta: '¿De cuánto es el tope?'
    },
    gasto: {
      re: /\bgastos?\b/, un: 'el gasto', ninguno: 'gastos anotados', n: function (g) { return g.text; }, todos: function () { return S.expenses; }, vivos: function () { return S.expenses.slice(-60); }, campos: ['monto', 'fecha'], pasado: 1, fecha: function (g) { return ymd(new Date(g.ts)); },
      etiqueta: function (g) { return 'el gasto de ' + g.text + ' de ' + dinero(g.amount) + ' (' + C.fechaTxt(ymd(new Date(g.ts))) + ')'; },
      extra: function (c, t) { var m = /\b(?:categoria|a la categoria|a) (comida|higiene|limpieza|educacion|salud|servicios|transporte)\b/.exec(t); if (m) c.cat = m[1]; }, masIA: ['cat'],
      aplicar: function (g, c) { if (c.nombre) { g.text = c.nombre; } if (c.monto) g.amount = c.monto; if (c.fecha) g.ts = aTs(g.ts, { fecha: c.fecha }); if (c.cat && GNAME[c.cat]) g.cat = c.cat; },
      resumen: function (g) { return g.text + ', ' + dinero(g.amount) + ', en ' + GNAME[g.cat]; }, pregunta: '¿Cuál es el monto correcto?'
    },
    compra_hecha: {
      re: /\bcompra\b/, un: 'la compra', ninguno: 'compras anotadas', n: function (p) { return p.items.join(' ') || 'varios'; }, todos: function () { return S.purchases; }, vivos: function () { return S.purchases.slice(-40); }, campos: ['monto', 'fecha'], pasado: 1, fecha: function (g) { return ymd(new Date(g.ts)); },
      etiqueta: function (p) { return 'la compra de ' + (p.items.join(', ') || 'varios') + (p.amount ? ' de ' + dinero(p.amount) : ''); },
      aplicar: function (p, c) { if (c.nombre) p.items = c.nombre.split(/,| y /).map(function (x) { return x.trim(); }).filter(Boolean); if (c.monto) p.amount = c.monto; if (c.fecha) p.ts = aTs(p.ts, { fecha: c.fecha }); },
      resumen: function (p) { return 'compra de ' + (p.items.join(', ') || 'varios') + (p.amount ? ', ' + dinero(p.amount) : ''); }, pregunta: '¿Cuál es el monto correcto?'
    },
    comprar: {
      re: /\b(lista|compras)\b/, un: 'de la lista', texto: 1, ninguno: 'nada agregado en la lista de compras', verbo: '¿Quito', borre: 'quité', n: function (x) { return x.n; }, todos: function () { return S.extraShop; }, vivos: function () { return S.extraShop.filter(function (x) { return !x.checked; }); }, campos: [],
      etiqueta: function (x) { return '«' + x.n + '» de la lista de compras'; }, aplicar: function (x, c) { if (!c.nombre) return '¿Cómo quieres que diga?'; x.n = c.nombre; }, resumen: function (x) { return x.n + ', en tu lista de compras'; }, pregunta: '¿Cómo quieres que diga?'
    },
    pendiente: {
      re: /\b(pendientes?|tareas?|recordatorios?)\b/, un: 'el pendiente', ninguno: 'pendientes', n: function (t) { return t.text; }, todos: function () { return S.tasks; }, vivos: function () { return S.tasks.filter(function (t) { return !t.done; }); }, campos: ['fecha', 'hora'], fecha: function (t) { return t.due ? ymd(new Date(t.due)) : ''; }, hora: function (t) { return t.due ? hm(new Date(t.due)) : ''; },
      etiqueta: function (t) { return 'el pendiente «' + corto(t.text, 60) + '»'; },
      aplicar: function (t, c) { if (c.nombre) t.text = c.nombre; if (c.fecha || c.hora) { t.due = aTs(t.due, c); if (!c.fecha && t.due < Date.now()) t.due += 864e5; olvidaAviso('tk:' + t.id); } },
      resumen: function (t) { return t.text + (t.due ? ', ' + C.fechaTxt(ymd(new Date(t.due))) + ' ' + C.horaTxt(hm(new Date(t.due))) : ''); }, pregunta: '¿Qué le cambio: el texto, el día o la hora?'
    },
    producto: {
      re: /\bproductos?\b/, un: 'el producto', ninguno: 'productos anotados', n: function (i) { return i.name; }, todos: function () { return S.items; }, campos: ['monto'], masIA: ['dura'],
      extra: function (c, t) { if (/\bdura/.test(t) || (/\b(dias|semanas?|mes|meses)\b/.test(t) && c.monto === undefined)) { var d = durDays(C.dig(t)); if (d) { c.dura = d; delete c.monto; } } },
      etiqueta: function (i) { return 'el producto ' + i.name; }, aplicar: function (i, c) { if (c.nombre) i.name = c.nombre; if (+c.dura > 0) i.days = +c.dura; if (c.monto) i.price = c.monto; olvidaAviso('it:' + i.id); },
      resumen: function (i) { return i.name + ', dura ' + i.days + ' días' + (i.price ? ', ' + dinero(i.price) : ''); }, pregunta: '¿Qué le cambio: el nombre, el precio o cuánto dura?'
    },
    lugar: {
      re: /\blugar(es)?\b/, un: 'el lugar', texto: 1, ninguno: 'lugares guardados', n: function (p) { return p.name; }, todos: function () { return S.places; }, campos: [], etiqueta: function (p) { return 'el lugar «' + corto(p.name, 60) + '»'; },
      aplicar: function (p, c) { if (!c.nombre) return '¿Cómo se llama el lugar?'; p.name = c.nombre; }, resumen: function (p) { return p.name; }, pregunta: '¿Cómo se llama el lugar?'
    },
    precio: {
      re: /\bprecios?\b/, un: 'el precio', ninguno: 'precios anotados', n: function (p) { return p.name + (p.store ? ' ' + p.store : ''); }, todos: function () { return S.priceLog = S.priceLog || []; }, vivos: function () { return (S.priceLog || []).slice(-60); }, campos: ['monto'],
      etiqueta: function (p) { return 'el precio de ' + p.name + (p.store ? ' en ' + p.store : '') + ', ' + dinero(p.price); },
      aplicar: function (p, c) { if (c.nombre) { var x = mkPrice(c.nombre, p.price, p.unit, p.store); p.name = x.name; p.key = x.key; } if (c.monto) { p.price = c.monto; applyPrice(p); } }, resumen: function (p) { return p.name + ', ' + dinero(p.price) + (p.unit && UNITS[p.unit] ? ' el ' + UNITS[p.unit] : '') + (p.store ? ', en ' + p.store : ''); }, pregunta: '¿Cuál es el precio correcto?'
    },
    salud: {
      re: /\b(historial|sintomas?|temperatura|fiebre|registro de salud)\b/, un: 'el registro', ninguno: 'registros de salud', n: function (h) { return h.text; }, todos: function () { return S.health; }, vivos: function () { return S.health.slice(-40); }, campos: ['fecha', 'hora'], pasado: 1, fecha: function (h) { return ymd(new Date(h.ts)); },
      extra: function (c, t, f, o) { var m; if (o && o.type === 'temp' && (m = /\b(3[5-9]|4[0-2])(?:[.,](\d)| (?:punto|coma|con) (\d))?\b/.exec(C.dig(t)))) { c.grados = parseFloat(m[1] + '.' + (m[2] || m[3] || 0)); delete c.hora; delete c.fecha; } }, masIA: ['grados'],
      etiqueta: function (h) { return 'el registro «' + corto(h.text, 50) + '» de ' + C.fechaTxt(ymd(new Date(h.ts))); },
      foto: function () { return S.meds.map(function (m) { return [m.id, m.given.slice()]; }); }, poner: function (h, f) { f.forEach(function (x) { var m = S.meds.filter(function (y) { return y.id === x[0]; })[0]; if (m) m.given = x[1].slice(); }); },
      aplicar: function (h, c) {
        if (c.nombre && h.type === 'dosis') { // era otro remedio: la dosis se quita del equivocado y se marca en el correcto
          var de = S.meds.filter(function (m) { return m.id === h.med; })[0], a = S.meds.filter(function (m) { return medActive(m) && C.parecida(norm(m.name), norm(c.nombre)); })[0];
          if (de) de.given = de.given.filter(function (g) { return g !== h.ts; }); if (a) a.given.push(h.ts); h.med = a ? a.id : undefined;
          h.text = 'Le di ' + c.nombre;
        } else if (c.nombre) h.text = c.nombre; if (+c.grados >= 34 && +c.grados <= 43) { h.type = 'temp'; h.value = +c.grados; h.text = 'Temperatura ' + String(h.value).replace('.', ',') + ' °C'; } if (c.fecha || c.hora) h.ts = Math.min(Date.now(), aTs(h.ts, c));
      },
      resumen: function (h) { return h.text + ', ' + C.fechaTxt(ymd(new Date(h.ts))) + ' ' + C.horaTxt(hm(new Date(h.ts))); }, pregunta: '¿Cómo es lo correcto?'
    },
    nota: {
      re: /\bnotas?\b/, un: 'la nota', texto: 1, ninguno: 'notas guardadas', n: function (n) { return n.text; }, todos: function () { return S.notes; }, campos: [], etiqueta: function (n) { return 'la nota «' + corto(n.text, 60) + '»'; },
      aplicar: function (n, c) { if (!c.nombre) return '¿Cómo quieres que diga la nota?'; n.text = c.nombre; }, resumen: function (n) { return n.text; }, pregunta: '¿Cómo quieres que diga?'
    },
    hijo: {
      re: /\b(mi hij[oa]|nacimiento|fecha en que nacio)\b/, un: 'los datos', fijo: 1, n: function (k) { return k.name; }, todos: function () { return kids(); }, campos: ['fecha'], pasado: 1, etiqueta: function (k) { return 'los datos de ' + (k.name || 'tu peque'); },
      aplicar: function (k, c) { if (c.nombre) k.name = c.nombre; if (c.fecha) k.birth = c.fecha; syncKid(); }, resumen: function (k) { return k.name + (k.birth ? ', nació el ' + fmtDate(fromYmd(k.birth)) + ' de ' + k.birth.slice(0, 4) : ''); }, pregunta: '¿Cuál es el nombre o la fecha de nacimiento correcta? Dime el día, el mes y el año.'
    }
  };
  C.usar({
    tipos: tipos, asistente: /^(lia|lea|leah) /, vacias: /^(anotad[oa]|guardad[oa]|agenda|dia)$/,
    ajeno: /\b(menu|minuta|desayuno|media manana|almuerzo|merienda|cena|receta|contrasena|codigo|plan pro)\b/,
    terminar: { que: 'medicamento', re: /^(?:ya )?(?:ya no (?:le|les) (?:doy|damos|des|toca)|ya no (?:toma|tomo|esta tomando)|deja de (?:darle|avisarme (?:de|del|para|por))|dejar de darle|deje de darle|dejamos de darle|termino|terminamos|terminaron|termine|suspende|suspendimos|suspendio|suspender)(?: (?:el tratamiento|la|el|los|las|con|de|del|dar|darle|tomar))*(?= |$)/ },
    guardar: function () { tsCambio = Date.now(); save(); try { render(); } catch (e) {} }
  });

  // «cambia el almuerzo del lunes», «cambia la cena de hoy por sopa»
  function menu(t) {
    var n = C.norm(t).replace(/^(lia|por favor|quiero que|quiero) /, ''), m = /\b(desayuno|media manana|almuerzo|merienda|cena)\b/.exec(n);
    if (!m || !/^(cambia|cambiar|cambiame|quita|modifica|reemplaza|pon|ponme)\b/.test(n) || !S.menu || !S.menu.days || /\b(todo|menu de|minuta)\b/.test(n)) return null;
    var slot = { desayuno: 'desayuno', 'media manana': 'mm', almuerzo: 'almuerzo', merienda: 'merienda', cena: 'cena' }[m[1]], f = C.fecha(n) || ymd(new Date()), i = Math.round((fromYmd(f) - fromYmd(S.menu.week)) / 864e5), q = / por (?:un |una |el |la )?(.+)$/.exec(n);
    if (i > 6 && i - 7 >= 0 && i - 7 <= 6 && !/proxim/.test(n)) i -= 7;
    if (i < 0 || i > 6) return { decir: 'Ese día no está en el menú de esta semana.' };
    if (q) {
      var k = SLOTS.find(function (s) { return s[0] === slot; })[3], ws = q[1].replace(/ (del?|el|para el) (lunes|martes|miercoles|jueves|viernes|sabado|domingo|hoy)$/, '').split(' ').filter(function (w) { return w.length > 3; }), op = REC.filter(function (r) { return r.k === k && okRec(r) && ws.length && ws.every(function (w) { return C.norm(r.n).split(' ').some(function (x) { return C.parecida(x, w); }); }); })[0];
      if (!op) return { decir: 'No tengo una receta de ' + q[1] + ' para ' + (m[1] === 'media manana' ? 'media mañana' : m[1]) + '. Si quieres, di «cambia el ' + m[1] + '» y te propongo otra.' };
      S.menu.days[i][slot] = op.id; save(); render();
    } else swapMeal(i, slot);
    var r = RECBY[S.menu.days[i][slot]]; return { decir: 'Listo, cambié ' + (/^(desayuno|almuerzo)$/.test(m[1]) ? 'el ' : 'la ') + (m[1] === 'media manana' ? 'media mañana' : m[1]) + ' de ' + C.fechaTxt(ymd(addDays(fromYmd(S.menu.week), i))) + ': ' + (r ? r.n : '') + '.', hecho: true };
  }
  // Lo que dice la mamá → respuesta de Lía, o null si no es una corrección (o si la IA la entiende mejor).
  function oir(t) {
    var ia = aiCode() || pruebaOk(), n = C.norm(t);
    if (/^(lia )?(deshaz|deshacer|deshazlo|deshace|dejalo como estaba|revierte)\b/.test(n)) { var u = S.chat.slice().reverse().find(function (m) { return m.undo; }); if (u && u.ts > tsCambio && Date.now() - u.ts < 30 * 6e4) { undoMsg(u.id); return { decir: 'Listo, deshice lo último que anoté.', hecho: true }; } }
    var r = menu(t); if (r) return r;
    r = C.oir(t); if (!r) return null;
    if (ia && ((r.nada && r.floja) || r.dudaIA)) { C.soltar(); return null; }
    return r;
  }
  function contesta(t, yaEsta) { var r = oir(t); if (!r) return null; if (!yaEsta) S.chat.push({ id: uid(), from: 'me', ts: Date.now(), text: t }); S.chat.push({ id: uid(), from: 'lia', ts: Date.now(), text: r.decir }); save(); return r; }
  var KIND = { meds: 'medicamento', events: 'cita', tasks: 'pendiente', bills: 'pago', expenses: 'gasto', purchases: 'compra_hecha', extraShop: 'comprar', items: 'producto', places: 'lugar', priceLog: 'precio', health: 'salud', notes: 'nota' };
  return { oir: oir, contesta: contesta, guardado: function (kind, o) { if (KIND[kind]) C.tocar(KIND[kind], o); }, tipos: tipos };
})();
