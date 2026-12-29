// Pruebas de voz: modificar, corregir, borrar y deshacer cada cosa que guarda la app, sin IA y con respuestas de IA simuladas.
// Uso: node pruebas/voz-corregir.js (necesita Playwright; levanta su propio servidor).
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'..');
http.createServer((q,s)=>{let p=path.join(R,decodeURIComponent(q.url.split('?')[0]));if(p.endsWith('/'))p+='index.html';if(q.url.startsWith('/api')||!fs.existsSync(p)){s.writeHead(404);return s.end()}s.setHeader('content-type',p.endsWith('.js')?'text/javascript':'text/html');s.end(fs.readFileSync(p))}).listen(8814);
const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const dia=w=>{const d=new Date();d.setDate(d.getDate()+((w-d.getDay()+7)%7||7));return ymd(d)};
const mas=n=>{const d=new Date();d.setDate(d.getDate()+n);return ymd(d)};
const now=Date.now();
const base=()=>({events:[{id:'e1',title:'Control con la pediatra',cat:'salud',who:'kid',date:dia(5),time:'10:00',end:null,recur:null,remind:60,created:mas(-5)},{id:'e2',title:'Ballet',cat:'clase',who:'kid',date:null,time:'15:00',end:'16:00',recur:[2,4],remind:30,created:mas(-5)}],
 meds:[{id:'m1',name:'Paracetamol',dose:'5 ml',every:8,start:now-4*36e5,days:5,given:[now-4*36e5],created:now},{id:'m2',name:'Amoxicilina',dose:'',every:12,start:now-36e5,days:7,given:[],created:now}],
 tasks:[{id:'t1',text:'Llamar a la costurera',due:null,done:false,created:now}],bills:[{id:'b1',name:'Internet',amount:150,per:'mes',cat:'servicios',who:'Familia',due:mas(9)}],
 expenses:[{id:'x1',ts:now-1e6,amount:80,cat:'salud',who:'Familia',text:'Farmacia'},{id:'x2',ts:now-5e5,amount:30,cat:'transporte',who:'Familia',text:'Taxi'}],purchases:[{id:'p1',ts:now-1e6,items:['pollo','leche'],amount:120}],
 extraShop:[{id:'s1',n:'Pañales',checked:false},{id:'s2',n:'Servilletas',checked:false}],items:[{id:'i1',name:'Crema de Sofi',days:60,price:330,cat:'higiene',who:'Sofi',last:mas(-3)}],places:[{id:'l1',name:'Parque Urbano',type:'parque',city:'',note:'',ts:now}],
 notes:[{id:'n1',ts:now,text:'La talla de zapato es 24'}],health:[{id:'h1',ts:now-2e6,type:'temp',text:'Temperatura 38,5 °C',value:38.5}],priceLog:[{id:'r1',ts:now,key:'tomate',name:'Tomate',price:8,unit:'kg',store:'Mercado'}],caps:{comida:1200}});
const e=s=>s.events.find(x=>x.id==='e1'),b=s=>s.events.find(x=>x.id==='e2'),m=s=>s.meds.find(x=>x.id==='m1'),a=s=>s.meds.find(x=>x.id==='m2');
const C=[
[['cambia el paracetamol a cada 6 horas'],s=>m(s).every===6&&s.meds.length===2&&a(s).every===12],[['cambia la dosis del paracetamol a 7 ml'],s=>m(s).dose==='7 ml'&&m(s).every===8],
[['cambia el parasetamol a cada 12 horas por 3 días'],s=>m(s).every===12&&m(s).days===3],[['modifica el medicamento','el paracetamol','cada 6 horas'],s=>m(s).every===6],
[['cambia el paracetamol por ibuprofeno'],s=>m(s).name==='Ibuprofeno'&&s.meds.length===2],[['no es paracetamol, es ibuprofeno'],s=>m(s).name==='Paracetamol'],
[['ya no le doy paracetamol','sí'],s=>m(s).stopped&&!a(s).stopped],[['terminó el ibuprofeno'],s=>!m(s).stopped&&!a(s).stopped],[['borra la amoxicilina','sí','deshaz eso'],s=>!a(s).stopped],
[['Paracetamol 5 ml cada 6 horas'],s=>s.meds.length===2&&m(s).every===6],[['cambia la próxima dosis del paracetamol a las 9 de la noche'],s=>{const d=new Date(m(s).prox);return d.getHours()===21}],
[['cambia la cita con la pediatra al lunes a las 4'],s=>s.events.length===2&&e(s).date===dia(1)&&e(s).time==='16:00'],[['mueve el control de la pediatra a las 11'],s=>e(s).time==='11:00'&&e(s).date===dia(5)],
[['cancela la cita con la pediatra','sí'],s=>!e(s)&&b(s)],[['cancela la cita con la pediatra','no'],s=>!!e(s)],[['borra la clase de ballet','sí','deshaz eso'],s=>s.events.length===2],
[['cambia ballet del martes al miércoles'],s=>b(s).recur.join()==='3,4'],[['cambia ballet a los lunes y viernes a las 5'],s=>b(s).recur.join()==='1,5'&&b(s).time==='17:00'&&b(s).end==='18:00'],
[['cambia la cita de la pediatra al lunes','no, mejor al martes'],s=>e(s).date===dia(2)],[['avísame de la cita de la pediatra'],s=>s.events.length>=2],
[['cita con el dentista el jueves a las 9','no, era a las 11'],s=>s.events.length===3&&s.events[2].time==='11:00'],[['cita con el dentista el jueves a las 9','deshaz eso'],s=>s.events.length===2],
[['cambia el gasto de la farmacia a 95'],s=>s.expenses[0].amount===95],[['gasté Bs 50 en farmacia','no, fueron 60'],s=>s.expenses.length===3&&s.expenses[2].amount===60],[['borra el gasto del taxi','sí'],s=>s.expenses.length===1],
[['cambia el pago del internet a 180'],s=>s.bills[0].amount===180],[['cambia el pago del internet al 15'],s=>/-15$/.test(s.bills[0].due)&&s.bills[0].amount===150],[['elimina el pago del internet','sí'],s=>!s.bills.length],
[['cambia el tope de comida a 1500'],s=>s.caps.comida===1500],[['quita el tope de comida','sí'],s=>s.caps.comida===undefined],[['cambia mi presupuesto a 4000'],s=>s.profile.mbudget===4000],
[['cambia mi nombre a Mariana'],s=>s.profile.mom==='Mariana'],[['cambia mi ciudad a La Paz'],s=>s.profile.city==='La Paz'],
[['quita los pañales de la lista','sí'],s=>s.extraShop.length===1&&s.extraShop[0].id==='s2'],[['cambia servilletas por papel toalla'],s=>s.extraShop[1].n==='Papel toalla'],
[['cambia la compra del pollo a 140'],s=>s.purchases[0].amount===140],[['cambia el pendiente de la costurera para mañana a las 3'],s=>{const d=new Date(s.tasks[0].due);return ymd(d)===mas(1)&&d.getHours()===15}],[['borra el pendiente de llamar a la costurera','sí'],s=>!s.tasks.length],
[['cambia la nota','la talla de zapato es 25'],s=>/25/.test(s.notes[0].text)],[['borra la nota','sí'],s=>!s.notes.length],[['cambia el lugar Parque Urbano por Parque Los Mangales'],s=>s.places[0].name==='Parque Los Mangales'],[['borra el lugar','sí'],s=>!s.places.length],
[['cambia el precio del tomate a 9'],s=>s.priceLog[0].price===9],[['cambia la crema de Sofi que dura 45 días'],s=>s.items[0].days===45],[['corrige la temperatura a 38,2'],s=>s.health[0].value===38.2],
[['cambia el almuerzo de hoy'],s=>/cambié el almuerzo/.test(s.dijo)],
// no debe confundirse
[['cancela'],s=>s.events.length===2&&s.meds.length===2],[['tiene fiebre 38,5'],s=>s.health.length===2],[['hay que comprar arroz integral y galletas'],s=>s.extraShop.length>=3],[['borra la cita del oculista'],s=>s.events.length===2&&/No lo encontr/.test(s.dijo)],
// con la IA (respuesta simulada)
[['lo del remedio de la fiebre que sea cada seis'],s=>m(s).every===6&&s.meds.length===2&&/Quedó así/.test(s.dijo),{respuesta:'Listo',cambios:[{accion:'modificar',que:'medicamento',cual:'Paracetamol',poner:{cada:6}}]}],
[['ya no vamos a ir donde la pediatra','sí'],s=>!e(s),{respuesta:'Ok',cambios:[{accion:'borrar',que:'cita',cual:'Control con la pediatra'}]}],
[['quiero que me modifiques esa cosa rara'],s=>/no toqué nada/.test(s.dijo),{respuesta:'Listo, ya lo cambié.',cambios:[]}],
[['mi hija va a la pediatra pero el lunes'],s=>e(s).date===dia(1)&&s.events.length===2,{respuesta:'x',cambios:[{accion:'modificar',que:'cita',cual:'pediatra',poner:{fecha:dia(1)}}]}],
];
(async()=>{const br=await chromium.launch();let ok=0,k=0;const una=async()=>{while(k<C.length){const [fr,chk,ia]=C[k++];const c=await br.newContext({serviceWorkers:'block'}),p=await c.newPage(),errs=[];p.on('pageerror',x=>errs.push(x.message));
await p.route(/googleapis|gstatic/,r=>r.abort());await p.route('**/api/lia',r=>{const q=JSON.parse(r.request().postData()||'{}');if(q.modo||!ia)return r.fulfill({status:q.modo==='probar'?200:500,contentType:'application/json',body:q.modo==='probar'?'{"ok":true,"tipo":"pro","ia":true}':'{}'});return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(ia)})});
await p.addInitScript(([d,ia])=>{delete window.SpeechRecognition;delete window.webkitSpeechRecognition;if(localStorage.getItem('mamaaldia-v1'))return;localStorage.setItem('mamaaldia-v1',JSON.stringify(Object.assign({v:1,wake:false,defs1:1,tourV:99,profile:{mom:'Ana',kid:'Sofi',birth:'2023-03-10',allergies:[],dislikes:[],budget:150,adults:2,city:'Santa Cruz',mbudget:3000},chat:[],menu:null,shopChecked:{},prices:{},notified:{},kids:null,tab:'hoy'},d)))},[base(),!!ia]);
await p.goto('http://localhost:8814/');await p.waitForTimeout(400);const log=[];
await p.evaluate(ia=>{if(!S.menu)try{makeMenu()}catch(e){}tourSnap=null;window.aiCode0=1;if(ia)setCode('MD-PRUEBA');else window.pruebaOk=()=>false;window.speak=(t,x,f)=>{if(f)setTimeout(f,5)}},!!ia);
for(const f of fr){const r=await p.evaluate(async f=>{if(!vz.abierto)vozAbrir();vozEscribir();document.querySelector('#vzTxt').value=f;vozEnviar();await new Promise(z=>setTimeout(z,450));return document.querySelector('#vzResp').textContent},f);log.push('   » '+f+'\n     '+r)}
const s=await p.evaluate(()=>Object.assign(JSON.parse(JSON.stringify(S)),{dijo:document.querySelector('#vzResp').textContent}));
let bien=false;try{bien=!!chk(s)&&!errs.length}catch(x){log.push(x.message)}if(bien)ok++;else console.log('FALLA\n'+log.join('\n')+'\n   '+errs.join(' | '));await c.close()}};
await Promise.all([1,2,3,4].map(una));console.log('OK',ok,'/',C.length);process.exit(ok===C.length?0:1)})();
