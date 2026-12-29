// 30 personas distintas hablando con Lía (simulación, sin IA). Uso: node pruebas/voz-30-perfiles.js
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'..');
http.createServer((q,s)=>{let p=path.join(R,decodeURIComponent(q.url.split('?')[0]));if(p.endsWith('/'))p+='index.html';if(q.url.startsWith('/api')||!fs.existsSync(p)){s.writeHead(404);return s.end()}s.setHeader('content-type',p.endsWith('.js')?'text/javascript':'text/html');s.end(fs.readFileSync(p))}).listen(8817);
const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const dia=w=>{const d=new Date();d.setDate(d.getDate()+((w-d.getDay()+7)%7||7));return ymd(d)};
const mas=n=>{const d=new Date();d.setDate(d.getDate()+n);return ymd(d)};
const now=new Date().setHours(9,0,0,0);
const base=()=>({events:[{id:'e1',title:'Control con la pediatra',cat:'salud',who:'kid',date:dia(5),time:'10:00',end:null,recur:null,remind:60,created:mas(-5)},{id:'e2',title:'Ballet',cat:'clase',who:'kid',date:null,time:'15:00',end:'16:00',recur:[2,4],remind:30,created:mas(-5)}],
 meds:[{id:'m1',name:'Paracetamol',dose:'5 ml',every:8,start:now-4*36e5,days:5,given:[now-4*36e5],created:now},{id:'m2',name:'Amoxicilina',dose:'',every:12,start:now-36e5,days:7,given:[],created:now}],
 tasks:[{id:'t1',text:'Llamar a la costurera',due:null,done:false,created:now}],bills:[{id:'b1',name:'Internet',amount:150,per:'mes',cat:'servicios',who:'Familia',due:mas(9)}],
 expenses:[{id:'x1',ts:now-1e6,amount:80,cat:'salud',who:'Familia',text:'Farmacia'},{id:'x2',ts:now-5e5,amount:30,cat:'transporte',who:'Familia',text:'Taxi'}],purchases:[{id:'p1',ts:now-1e6,items:['pollo','leche'],amount:120}],
 extraShop:[{id:'s1',n:'Pañales',checked:false},{id:'s2',n:'Servilletas',checked:false}],items:[{id:'i1',name:'Crema de Sofi',days:60,price:330,cat:'higiene',who:'Sofi',last:mas(-3)}],places:[{id:'l1',name:'Parque Urbano',type:'parque',city:'',note:'',ts:now}],
 notes:[{id:'n1',ts:now,text:'La talla de zapato es 24'}],health:[{id:'h1',ts:now-2e6,type:'temp',text:'Temperatura 38,5 °C',value:38.5}],priceLog:[{id:'r1',ts:now,key:'tomate',name:'Tomate',price:8,unit:'kg',store:'Mercado'}],caps:{comida:1200}});
const hh=x=>x.due?String(new Date(x.due).getHours()).padStart(2,'0')+':'+String(new Date(x.due).getMinutes()).padStart(2,'0'):'';
const tk=(s,re,h)=>s.tasks.some(x=>re.test(x.text)&&x.text.split(' ').length<=9&&(!h||hh(x)===h)),ev=(s,re,d,h)=>s.events.some(x=>re.test(x.title)&&x.title.split(' ').length<=9&&(!d||x.date===d)&&(!h||x.time===h)),md=(s,re,c,d)=>s.meds.some(x=>re.test(x.name)&&(!c||x.every===c)&&(!d||x.days===d));
// Cada línea es una persona distinta que cuida a sus hijos: edad, oficio y forma de hablar. Sin IA: es lo mínimo que Lía debe resolver sola.
const C=[
['Ana, 28, primeriza, insegura',['eh hola lía este el doctor me dijo que le dé ambroxol cada ocho horas por cinco días'],s=>md(s,/ambroxol/i,8,5)],
['Doña Rosa, 64, abuela cuidadora',['hijita recuérdame hijita darle su leche a mi nieta a las 4'],s=>tk(s,/leche/i,'16:00')],
['Marisol, con déficit de atención',['necesito que me registres eh loratadina una vez al día y también tengo que darle novadol a las 12 y 20'],s=>md(s,/loratadina/i,24)&&tk(s,/novadol/i,'12:20')],
['Carlos, papá, 35, muy directo',['pediatra jueves 10'],s=>s.events.some(x=>/pediatra/i.test(x.title)&&x.date===dia(4))],
['Wara, 22, mercado',['compré verduras y pollo 85 bolivianos'],s=>s.purchases.some(x=>x.amount===85)],
['Lic. Paz, 41, formal',['quisiera que me agendes la reunión de padres de familia el viernes a las dieciocho treinta'],s=>ev(s,/reunión de padres/i,dia(5),'18:30')],
['Joana, 19, mamá adolescente',['porfa anota natación los martes y jueves a las 4'],s=>s.events.some(x=>/nataci/i.test(x.title)&&x.recur&&x.recur.join()==='2,4'&&x.time==='16:00')],
['Teresa, 50, tía, da rodeos',['mira es que mi hermana trabaja y entonces quiero que me recuerdes recoger a la niña del kínder el lunes a las 12 porque ella no puede'],s=>s.tasks.concat(s.events.map(x=>({text:x.title}))).some(x=>/recoger a la niña/i.test(x.text)&&x.text.split(' ').length<=9)],
['Yola, 38, se corrige',['cita con el dentista mañana a las 8 no a las 9'],s=>ev(s,/dentista/i,mas(1),'09:00')],
['Mónica, 33, dos remedios',['me recetaron cefalexina cada 8 horas por una semana y ibuprofeno cada 6 horas'],s=>md(s,/cefalexina/i,8,7)&&md(s,/ibuprofeno/i,6)],
['Beatriz, 45, enfermera',['cetirizina 5 ml cada 24 horas por 10 días'],s=>md(s,/cetirizina/i,24,10)&&s.meds.some(x=>/5 ml/.test(x.dose))],
['Pamela, 30, gasto suelto',['gasté 80 bolivianos en farmacia'],s=>s.expenses.some(x=>x.amount===80&&x.id!=='x1')],
['Nelly, 27, compras',['se acabó la avena y las toallitas'],s=>s.extraShop.some(x=>/avena|toallita/i.test(x.n))||s.shopChecked],
['Gladys, 49, costurera',['recuérdame entregar el vestido el viernes a las 3'],s=>tk(s,/vestido/i,'15:00')],
['Silvia, 36, borra',['borra la cita de la pediatra','sí'],s=>!s.events.some(x=>x.id==='e1')],
['Freddy, papá, se equivoca',['le di paracetamol','no, era ibuprofeno'],s=>s.health.some(x=>/ibuprofeno/i.test(x.text))&&!s.health.some(x=>/paracetamol/i.test(x.text))],
['Martha, 35, da la dosis de un remedio anotado',['ya le di la amoxicilina'],s=>s.meds.find(x=>x.id==='m2').given.length===1&&s.meds.find(x=>x.id==='m1').given.length===1],
['Elena, 44, remedio que no está anotado',['le di ibuprofeno'],s=>!s.meds.find(x=>x.id==='m2').given.length&&s.health.some(x=>/ibuprofeno/i.test(x.text))],
['Norma, 60, quechua hablante',['wawita quiero que me avises darle su vitamina mañana a las 8'],s=>tk(s,/vitamina/i,'08:00')||md(s,/vitamina/i)],
['Karen, 25, fiebre',['la bebé está con fiebre de 38 y medio'],s=>s.health.some(x=>x.type==='temp'&&x.id!=='h1')],
['Liz, 31, precio',['el tomate está a 8 el kilo en el mercado central'],s=>s.priceLog.length>1],
['Prof. Inés, 54',['no me quiero olvidar de llevar los cuadernos el lunes a las 7 y media de la mañana'],s=>tk(s,/cuadernos/i,'07:30')],
['Rocío, 40, pago fijo',['el kínder cuesta 800 bolivianos cada mes el día 5'],s=>s.bills.some(x=>x.amount===800)],
['Daniela, 23, solo saluda',['hola lía'],s=>/escucho/i.test(s.dijo)],
['Jimena, 29, pide tiempo',['espera un momento'],s=>/te espero/i.test(s.dijo)&&s.tasks.length===1],
['Patty, 34, frase cortada',['tengo que darle'],s=>s.dijo&&/\?$/.test(s.dijo)&&s.tasks.length===1],
['Cinthia, 26, cumpleaños',['el cumpleaños de Mateo es el sábado a las 4'],s=>ev(s,/cumplea/i,dia(6),'16:00')],
['Fabiola, 37, hora hablada',['cita con el oculista mañana un cuarto para las cuatro de la tarde'],s=>ev(s,/oculista/i,mas(1),'15:45')],
['Ruth, 42, tres veces al día',['le toca salbutamol tres veces al día'],s=>md(s,/salbutamol/i,8)],
['Verónica, 39, termina remedio',['ya terminó la amoxicilina','sí'],s=>s.meds.find(x=>x.id==='m2').stopped],
['Lucía, 32, cambia de idea',['recuérdame llamar a la profe mañana a las 6 de la tarde','no, mejor a las 7'],s=>tk(s,/profe/i,'19:00')],
['Abuelo Juan, 71, cortito',['pastilla omeprazol','cada mañana'],s=>md(s,/omeprazol/i,24)],
];
(async()=>{const br=await chromium.launch();let ok=0,k=0;const una=async()=>{while(k<C.length){const [nom,fr,chk,ia]=C[k++];const c=await br.newContext({serviceWorkers:'block'}),p=await c.newPage(),errs=[];p.on('pageerror',x=>errs.push(x.message));
await p.route(/googleapis|gstatic/,r=>r.abort());await p.route('**/api/lia',r=>{const q=JSON.parse(r.request().postData()||'{}');if(q.modo||!ia)return r.fulfill({status:q.modo==='probar'?200:500,contentType:'application/json',body:q.modo==='probar'?'{"ok":true,"tipo":"pro","ia":true}':'{}'});return r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(ia)})});
await p.clock.setFixedTime(new Date(new Date().setHours(9,0,0,0)));await p.addInitScript(([d,ia])=>{delete window.SpeechRecognition;delete window.webkitSpeechRecognition;if(localStorage.getItem('mamaaldia-v1'))return;localStorage.setItem('mamaaldia-v1',JSON.stringify(Object.assign({v:1,wake:false,defs1:1,tourV:99,profile:{mom:'Ana',kid:'Sofi',birth:'2023-03-10',allergies:[],dislikes:[],budget:150,adults:2,city:'Santa Cruz',mbudget:3000},chat:[],menu:null,shopChecked:{},prices:{},notified:{},kids:null,tab:'hoy'},d)))},[base(),!!ia]);
await p.goto('http://localhost:8817/');await p.waitForTimeout(400);const log=[];
await p.evaluate(ia=>{if(!S.menu)try{makeMenu()}catch(e){}tourSnap=null;window.aiCode0=1;if(ia)setCode('MD-PRUEBA');else window.pruebaOk=()=>false;window.speak=(t,x,f)=>{if(f)setTimeout(f,5)}},!!ia);
for(const f of fr){const r=await p.evaluate(async f=>{if(!vz.abierto)vozAbrir();vozEscribir();document.querySelector('#vzTxt').value=f;vozEnviar();await new Promise(z=>setTimeout(z,450));return document.querySelector('#vzResp').textContent},f);log.push('   » '+f+'\n     '+r)}
const s=await p.evaluate(()=>Object.assign(JSON.parse(JSON.stringify(S)),{dijo:document.querySelector('#vzResp').textContent}));
let bien=false;try{bien=!!chk(s)&&!errs.length}catch(x){log.push(x.message)}if(bien)ok++;else console.log('FALLA '+nom+'\n'+log.join('\n')+'\n   '+errs.join(' | '));await c.close()}};
await Promise.all([1,2,3,4].map(una));console.log('OK',ok,'/',C.length);process.exit(ok===C.length?0:1)})();
