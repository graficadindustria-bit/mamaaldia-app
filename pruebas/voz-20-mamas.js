// Uso: desde la carpeta de la app, "python3 -m http.server 8765" y luego "node pruebas/voz-20-mamas.js". Prueba el chat de voz con 20 mamás simuladas.
// 20 mamás de prueba: cada una conversa con Lía por voz (micrófono y voz simulados) y se revisa que la app haga lo pedido.
const {chromium}=require('playwright');
const hoy=new Date();const iso=d=>d.toISOString().slice(0,10);const ago=(y,m=0)=>{const d=new Date(hoy);d.setFullYear(d.getFullYear()-y);d.setMonth(d.getMonth()-m);return iso(d)};
const add=n=>{const d=new Date(hoy);d.setDate(d.getDate()+n);return iso(d)};
const sab=(()=>{const d=new Date(hoy);d.setDate(d.getDate()+((6-d.getDay()+7)%7));return d})();
const MAMAS0=[
 ['Jhonnan',[['Alia',ago(3)]],'android'],['Carla',[['Leo',ago(0,4)]],'android'],['Ana',[['Sofi',ago(2)],['Mateo',ago(6)]],'iphone'],
 ['Rosa',[['Vale',ago(14)]],'android'],['Lucía',[['Bebé',ago(0,0)]],'android'],['Mery',[['Thiago',ago(0,8)]],'iphone'],
 ['Paola',[['Luna',ago(5)],['Sol',ago(5)]],'android'],['Gaby',[['Dylan',ago(1)]],'android'],['Fernanda',[['Isa',ago(9)],['Nico',ago(4)],['Emi',ago(0,10)]],'android'],
 ['Kathia',[['Santi',ago(7)]],'iphone'],['Dayana',[['Mía',ago(2,6)]],'android'],['Silvia',[['Joaquín',ago(11)]],'android'],
 ['Wara',[['Inti',ago(3,3)]],'android'],['Noemí',[['Gael',ago(0,2)]],'iphone'],['Mariela',[['Renata',ago(6)]],'android'],
 ['Cinthia',[['Benja',ago(1,6)]],'android'],['Patty',[['Abril',ago(8)]],'android'],['Jimena',[['Lía',ago(4)]],'iphone'],
 ['Roxana',[['Kevin',ago(16)]],'android'],['Tatiana',[['Ale',ago(2)],['Fer',ago(0,5)]],'android'],
];
const MAMAS=process.env.N?MAMAS0.slice(0,+process.env.N):MAMAS0;
// Cada frase: lo que dice la mamá, lo que respondería la IA (null = Lía lo resuelve sola en el celular) y qué debe quedar en la app.
const F=k=>[
 // --- ir a pantallas (sin IA)
 {g:'Ir a pantallas',t:'Lía, vamos a la agenda',c:s=>s.tab==='agenda'},
 {g:'Ir a pantallas',t:'muéstrame salud',c:s=>s.tab==='salud'},
 {g:'Ir a pantallas',t:'abre el menú',c:s=>s.tab==='comidas'&&s.seg==='menu'},
 {g:'Ir a pantallas',t:'quiero ver el menú del mes',c:s=>s.seg==='mes'},
 {g:'Ir a pantallas',t:'llévame a la lista de compras',c:s=>s.seg==='compras'},
 {g:'Ir a pantallas',t:'podemos ir a precios',c:s=>s.seg==='precios'},
 {g:'Ir a pantallas',t:'vamos a gastos',c:s=>s.seg==='gastos'},
 {g:'Ir a pantallas',t:'quiero ir al menú Lugares',c:s=>s.seg==='lugares'},
 {g:'Ir a pantallas',t:'vamos al inicio',c:s=>s.tab==='hoy'},
 {g:'Ir a pantallas',t:'abre configuración',c:s=>s.dlg},
 {g:'Ir a pantallas',t:'No está yendo a gastos. ¿Podemos ir a precios?',c:s=>s.seg==='precios'},
 {g:'Ir a pantallas',t:'vamos a la luna',ai:{respuesta:'No tengo una pantalla con ese nombre. Puedo llevarte a Inicio, Agenda, Salud, Menú, Compras, Precios, Gastos, Lugares o Ajustes.'},c:s=>/Puedo llevarte/.test(s.dijo)},
 // --- palabras mal escuchadas por el micrófono (las resuelve la IA)
 {g:'Palabras mal escuchadas',t:'vamos a aprecio',c:s=>s.seg==='precios'},
 {g:'Palabras mal escuchadas',t:'vamos a sal U',ai:{respuesta:'Aquí está la salud.',ir:{pantalla:'salud'}},c:s=>s.tab==='salud'},
 // --- días de la agenda
 {g:'Días de la agenda',t:'Muéstrame el día sábado '+sab.getDate(),c:s=>s.tab==='agenda'&&s.day===iso(sab)},
 {g:'Días de la agenda',t:'qué tengo mañana',c:s=>s.tab==='agenda'&&s.day===add(1)},
 {g:'Días de la agenda',t:'abre la agenda del 24 de diciembre',c:s=>s.tab==='agenda'&&s.day.endsWith('-12-24')},
 // --- guardar cosas (la IA ordena, la app guarda)
 {g:'Agenda: citas y clases',t:'Anota cita con la pediatra el viernes a las 10',ai:{respuesta:'Listo, anoté la cita.',eventos:[{titulo:'Cita con la pediatra',tipo:'salud',fecha:add(2),hora:'10:00',para:'peque'}]},c:s=>s.ev.some(e=>/pediatra/i.test(e.title)&&e.time==='10:00')},
 {g:'Agenda: citas y clases',t:k+' tiene natación lunes y miércoles de 4 a 5',ai:{respuesta:'Anotado.',eventos:[{titulo:'Natación de '+k,tipo:'clase',dias:['lunes','miercoles'],hora:'16:00',hora_fin:'17:00',para:'peque'}]},c:s=>s.ev.some(e=>/nataci/i.test(e.title)&&e.recur&&e.recur.length===2)},
 {g:'Pendientes',t:'recuérdame pagar la luz mañana a las 9',ai:{respuesta:'Te lo recuerdo.',pendientes:[{texto:'Pagar la luz',fecha:add(1),hora:'09:00'}]},c:s=>s.tk.some(t=>/luz/i.test(t.text)&&t.due)},
 {g:'Salud: remedios',t:'el pediatra le dio paracetamol 5 ml cada 8 horas por 3 días',ai:{respuesta:'Listo, te aviso en cada dosis.',frases:['Paracetamol 5 ml cada 8 horas por 3 días']},c:s=>s.md.some(m=>/paracetamol/i.test(m.name)&&m.every===8)},
 {g:'Salud: síntomas',t:k+' tiene fiebre de 38 y medio',ai:{respuesta:'Anoté la fiebre.',frases:['Fiebre 38,5 grados']},c:s=>s.hl.some(h=>/38/.test(h.text||''))},
 {g:'Gastos',t:'gasté 50 bolivianos en pañales',ai:{respuesta:'Anotado.',frases:['Gasté Bs 50 en pañales']},c:s=>s.gx>0},
 {g:'Compras',t:'hay que comprar leche y pan',ai:{respuesta:'Lo puse en tu lista.',frases:['Hay que comprar leche y pan']},c:s=>s.lista>0},
 {g:'Precios',t:'el tomate está 8 bolivianos el kilo en La Ramada',ai:{respuesta:'Guardé el precio.',precios:[{producto:'tomate',precio:8,unidad:'kilo',lugar:'La Ramada'}]},c:s=>s.pl>0},
 {g:'Pagos fijos',t:'el kínder cuesta 800 cada mes el día 5',ai:{respuesta:'Listo, te aviso antes.',frases:['Kínder Bs 800 cada mes el día 5']},c:s=>s.bills>0},
 {g:'Lugares',t:'guarda el parque Urbano, tiene juegos para niños',ai:{respuesta:'Guardado.',frases:['Guarda lugar: parque Urbano con juegos para niños']},c:s=>s.places>0},
 {g:'Menú con IA',t:'ármame un menú de 7 días para '+k,ai:{respuesta:'Listo, te armé el menú de 7 días.',menu:{para:k,desde:iso(hoy),dias:Array.from({length:7},()=>['Avena con fruta','Fruta','Sopa de quinua','Yogur','Arroz con pollo'])}},c:s=>s.menuMsg&&s.tab==='comidas'},
 {g:'Datos de los hijos',t:k+' ya tiene 5 años, corrige eso',ai:{respuesta:'Listo, corregí la edad de '+k+'.',hijos_cambios:[{actual:k,nacimiento:ago(5)}]},c:s=>s.kids.some(x=>x.birth===ago(5))},
 // --- marcar hecho (sin IA)
 {g:'Marcar como hecho',pre:'dosis',t:'ya le di el medicamento',c:s=>s.hecho},
 {g:'Marcar como hecho',pre:'tarea',t:'ya pagué el agua',c:s=>s.tk.some(t=>/agua/i.test(t.text)&&t.done)},
 // --- preguntas y consejos (la IA responde)
 {g:'Preguntas y consejos',t:'qué le doy de cenar hoy',ai:{respuesta:'Una sopa de verduras con quinua y un pedacito de pollo. Para tomar, agua o un mate tibio.'},c:s=>/sopa/.test(s.dijo)},
 {g:'Resumen',t:'cómo voy esta semana',ai:{respuesta:'',frases:['¿Cómo voy esta semana?']},c:s=>/resumen/i.test(s.dijo)},
 {g:'Marcar como hecho',pre:'dosis',t:'Ya le di el medicamento a '+k+' de recién',c:s=>s.hecho},
 {g:'Marcar como hecho',pre:'dosis',t:'acabo de darle su remedio',c:s=>s.hecho},
 {g:'Nombres mal escuchados',pre:'edad',t:k+'s ya tiene 5 años',t2:k+' ya tiene 5 años',ai:{respuesta:'Listo.',hijos_cambios:[{actual:k,nacimiento:ago(5)}]},c:s=>s.kids.some(x=>x.birth===ago(5))&&/Listo/.test(s.dijo)},
 // --- control de la conversación
 {g:'Control de la voz',t:'Lía, gracias',c:s=>!s.abierto},
];
(async()=>{const b=await chromium.launch();const R=[];
const una=async([mom,ks,os])=>{
 const p=await b.newPage({viewport:{width:390,height:844},userAgent:os==='iphone'?'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1':undefined});const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.route('**/api/**',r=>r.fulfill({status:500,body:'{}'}));
 let resp={};await p.route('**/api/lia',async r=>{let body={};try{body=JSON.parse(r.request().postData()||'{}')}catch(e){}
  if(body.modo==='voz')return r.fulfill({status:500,body:'{}'});const a=resp[body.texto];
  await new Promise(z=>setTimeout(z,150));r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(Object.assign({eventos:[],pendientes:[],precios:[],frases:[],menu:null,restantes:50,plan:'pro'},a||{respuesta:'(la IA respondería)'}))})});
 await p.addInitScript(()=>{class FakeSR{constructor(){window.__cur=this}start(){}stop(){setTimeout(()=>this.onend&&this.onend(),10)}abort(){}}
  window.SpeechRecognition=FakeSR;window.webkitSpeechRecognition=FakeSR;window.__dijo=[];
  Object.defineProperty(window,'speechSynthesis',{value:{speaking:false,cancel(){},speak(u){window.__dijo.push(u.text);setTimeout(()=>{u.onstart&&u.onstart();setTimeout(()=>u.onend&&u.onend(),60)},20)},getVoices(){return[]},addEventListener(){}}})});
 await p.goto('http://localhost:8765/');
 await p.evaluate(([mom,ks])=>{localStorage.clear();sessionStorage.setItem('md-calma','1');localStorage.setItem('md-tour2','1');localStorage.setItem('md-nov','2026-12-09');localStorage.setItem('md-enc','hecha');
  localStorage.setItem('mamaaldia-codigo','MD-PRUEBA');localStorage.setItem('mamaaldia-plan',JSON.stringify({tipo:'pro',vence:'2027-12-31'}));
  const st={v:1,wake:true,voice:true,defs1:1,profile:{mom,kid:ks[0][0],birth:ks[0][1],allergies:[],dislikes:[],budget:300,adults:1,city:'Santa Cruz',mbudget:0},events:[],tasks:[],meds:[],health:[],chat:[],menu:null,shopChecked:{},extraShop:[],purchases:[],prices:{},notified:{},notes:[],bills:[],expenses:[],places:[],caps:{},items:[],priceLog:[],kids:ks.map((k,i)=>({id:'k'+i,name:k[0],birth:k[1],cond:''})),tab:'hoy'};st.profile.kidId='k0';localStorage.setItem('mamaaldia-v1',JSON.stringify(st))},[mom,ks]);
 await p.reload();await p.waitForTimeout(500);
 for(const f of F(ks[0][0])){
  resp={};if(f.ai){resp[f.t]=f.ai;if(f.t2)resp[f.t2]=f.ai}
  await p.evaluate(pre=>{if(typeof closeDlg==='function'&&$('#dlg').open)closeDlg();S.tab='hoy';foodSeg='menu';selDay=ymd(new Date());window.__dijo=[];
   if(pre==='dosis'){const d=new Date();d.setMinutes(d.getMinutes()-15);S.events.push({id:'ev-dosis',title:'Dar medicamento',cat:'salud',who:'kid',kid:'k0',date:ymd(d),time:hm(d),remind:30})}
   if(pre==='edad')S.kids[0].birth='2020-01-01';if(pre==='tarea')S.tasks.push({id:'tk-agua',text:'Pagar el agua',due:Date.now()-3600e3,done:false,created:Date.now()});save();render()},f.pre||'');
  if(!await p.evaluate(()=>vz.abierto)){await p.click('.tabs .lia');await p.waitForTimeout(80)}
  const t0=Date.now();
  await p.evaluate(t=>{const r=window.__cur;const res=[[{transcript:t}]];res[0].isFinal=true;r.onresult({results:res,resultIndex:0});vozOrb()},f.t);
  await p.waitForTimeout(300);await p.waitForFunction(()=>!busy&&!document.body.classList.contains('lia-piensa'),null,{timeout:8000}).catch(()=>{});await p.waitForTimeout(250);
  const s=await p.evaluate(()=>({tab:S.tab,seg:foodSeg,day:selDay,dlg:$('#dlg').open,abierto:vz.abierto,dijo:window.__dijo.join(' '),ev:S.events,tk:S.tasks,md:S.meds,hl:S.health,gx:S.expenses.length+S.purchases.length,lista:S.extraShop.length+Object.values(S.shopChecked).filter(v=>v===false).length,pl:(S.priceLog||[]).length,bills:S.bills.length,places:S.places.length,kids:S.kids,menuMsg:S.chat.some(m=>m.menu),hecho:S.events.some(e=>e.id==='ev-dosis'&&e.hecho),escucha:!!vz.rec,said:($('#vzSaid')||{}).textContent}));
  let ok=false;try{ok=!!f.c(s)}catch(e){}
  R.push({mom,os,g:f.g,t:f.t,ok,ms:Date.now()-t0,dijo:s.dijo.slice(0,140),sigue:s.abierto?(s.escucha?'escuchando':'abierto'):'cerrado'});
  if(!s.abierto)await p.evaluate(()=>{});
 }
 if(errs.length)R.push({mom,os,g:'Errores',t:errs.join(' / ').slice(0,200),ok:false});
 await p.close();console.log('lista',mom);
};
for(let i=0;i<MAMAS.length;i+=5)await Promise.all(MAMAS.slice(i,i+5).map(una));
require('fs').writeFileSync(__dirname+'/resultados-voz.json',JSON.stringify(R,null,1));
const by={};for(const r of R){by[r.g]=by[r.g]||[0,0];by[r.g][0]+=r.ok?1:0;by[r.g][1]++}
console.log('TOTAL',R.filter(r=>r.ok).length,'/',R.length);for(const g in by)console.log(g.padEnd(26),by[g][0]+'/'+by[g][1]);
const fal={};for(const r of R.filter(r=>!r.ok)){const k=r.g+' | '+r.t.replace(/Alia|Leo|Sofi|Vale|Bebé|Thiago|Luna|Dylan|Isa|Santi|Mía|Joaquín|Inti|Gael|Renata|Benja|Abril|Lía|Kevin|Ale/g,'X');fal[k]=fal[k]||[];fal[k].push(r.mom+'('+r.os+'): '+r.dijo.slice(0,90))}
for(const k in fal)console.log('FALLA',k,'x'+fal[k].length,'\n   ',fal[k].slice(0,2).join('\n    '));
await b.close()})();
