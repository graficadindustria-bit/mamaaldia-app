// Prueba de escucha: micrófono simulado, con pausas largas, cortes del celular y frases enredadas. Uso: node pruebas/voz-pausas.js
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'..');
http.createServer((q,s)=>{let p=path.join(R,decodeURIComponent(q.url.split('?')[0]));if(p.endsWith('/'))p+='index.html';if(q.url.startsWith('/api')||!fs.existsSync(p)){s.writeHead(404);return s.end()}s.setHeader('content-type',p.endsWith('.js')?'text/javascript':p.endsWith('.css')?'text/css':'text/html');s.end(fs.readFileSync(p))}).listen(8815);
// Pasos: texto = lo que dice · número = segundos de silencio · 'CORTA' = el celular cierra el micrófono · 'OCUPADO:n' = los próximos n start() fallan
const C=[
['pausa antes del segundo remedio',['ORBE','necesito que registres',3,'azitromicina una vez al día',2.4,'y tengo que darle',5,'eh novadol',2,'a las 12:20',6],s=>/Azitromicina\|24/.test(s.m)&&/Dar Novadol\|12:20/.test(s.t)],
['frase cortada: pregunta y une',['ORBE','necesito azitromicina una vez al día y tengo que tomar',14,'novadol a las 12:20',6],s=>/Azitromicina\|24/.test(s.m)&&/Dar Novadol\|12:20/.test(s.t)],
['hola lía sin perder lo que sigue',['hola lía',0.4,'recuérdame pagar la luz mañana a las 9',7],s=>/luz\|09:00/i.test(s.t)],
['hola lea: contesta',['hola lea',4],s=>/te escucho/i.test(s.r)&&s.abierto],
['micrófono ocupado y hola lía',['OCUPADO:3','CORTA',14,'hola lía',4,'recuérdame pagar el agua mañana a las 8',7],s=>/agua\|08:00/i.test(s.t)],
['micrófono ocupado al abrir',['OCUPADO:3','ORBE',4,'recuérdame pagar el agua mañana a las 8',7],s=>/agua\|08:00/i.test(s.t)],
['el celular corta a media frase',['ORBE','recuérdame',1,'CORTA',2,'llamar a mi hermana',1,'CORTA',2,'mañana a las 5',7],s=>/hermana\|17:00/i.test(s.t)],
['mamá pensando 12 segundos después de abrir',['ORBE',12,'recuérdame comprar el gas mañana a las 10',7],s=>/gas\|10:00/i.test(s.t)],
['déjame pensar',['ORBE','recuérdame a ver déjame pensar',9,'comprar el gas mañana a las 10',7],s=>/gas\|10:00/i.test(s.t)],
['Android repite lo dicho',['ORBE','REP:tengo|tengo que|tengo que darle novadol|tengo que darle novadol a las 12:20',6],s=>s.t==='Dar Novadol|12:20'],
['remedio con hora, todos los días',['ORBE','tengo que darle novadol a las doce y veinte',8,'sí',6],s=>/Novadol\|24/.test(s.m)&&s.t===''],
['remedio sin hora: pregunta',['ORBE','tengo que darle paracetamol',8,'cada 8 horas por 3 días',6],s=>/Paracetamol\|8\|3/.test(s.m)&&s.t===''],
['dos remedios',['ORBE','me recetaron amoxicilina cada 8 horas por una semana y paracetamol cada 6 horas',7],s=>/Amoxicilina\|8\|7/.test(s.m)&&/Paracetamol\|6/.test(s.m)],
['silencio largo: se cierra y vuelve a responder',['ORBE',50,'hola lía',3,'recuérdame pagar el agua mañana a las 8',7],s=>/agua\|08:00/i.test(s.t)],
['cita con corrección al vuelo',['ORBE','cita con el pediatra mañana a las 8 no',2,'a las 9',7],s=>/pediatra[^,]*\|09:00/i.test(s.e)],
['cambiar lo recién dicho',['ORBE','cita con el pediatra mañana a las 9',7,'no era a las 10',7],s=>/pediatra[^,]*\|10:00/i.test(s.e)&&!/,/.test(s.e)],
['órdenes cortas siguen rápidas',['ORBE','muéstrame la agenda',1.2],s=>/agenda/i.test(s.r)],
['gracias cierra',['ORBE','gracias',3],s=>!s.abierto],
];
(async()=>{const b=await chromium.launch();let ok=0,k=0;const una=async()=>{while(k<C.length){const [nom,pasos,chk]=C[k++];const c=await b.newContext({serviceWorkers:'block'}),p=await c.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));await p.route(/googleapis|gstatic|open-meteo/,r=>r.abort());
await p.clock.install({time:new Date(2026,11,29,9,0)});
await p.addInitScript(()=>{delete window.speechSynthesis;
const M=window.MIC={act:null,ocupado:0,choques:0};
class SR{constructor(){this.res=[]}start(){if(M.ocupado>0){M.ocupado--;throw new Error('InvalidStateError')}if(M.act){M.choques++;throw new Error('InvalidStateError')}M.act=this;setTimeout(()=>this.onstart&&this.onstart({}),50)}
stop(){this.fin()}abort(){this.fin()}fin(){if(M.act!==this)return;setTimeout(()=>{if(M.act===this)M.act=null;this.onend&&this.onend({})},150)}}
window.SpeechRecognition=window.webkitSpeechRecognition=SR;
M.di=t=>{const r=M.act;if(!r)return false;const i=r.res.length,o=[{transcript:t}];o.isFinal=true;r.res.push(o);r.onresult&&r.onresult({results:r.res,resultIndex:i});return true};
M.corta=()=>{M.act&&M.act.fin()};
sessionStorage.setItem('md-calma','1');localStorage.setItem('md-tour2','1');localStorage.setItem('md-nov','2026-12-09');localStorage.setItem('md-enc','hecha');localStorage.setItem('mamaaldia-p40','usada');localStorage.setItem('mamaaldia-plan',JSON.stringify({agotada:'x'}));localStorage.setItem('mamaaldia-v1',JSON.stringify({v:1,wake:true,voice:true,defs1:1,tourV:99,profile:{mom:'Ana',kid:'Sofi',birth:'2023-03-10',allergies:[],dislikes:[],budget:150,adults:2,city:'Santa Cruz',mbudget:3000},events:[],tasks:[],meds:[],health:[],chat:[],menu:null,shopChecked:{},extraShop:[],purchases:[],prices:{},notified:{},notes:[],bills:[],expenses:[],places:[],caps:{},items:[],priceLog:[],kids:null,tab:'hoy'}))});
await p.goto('http://localhost:8815/');await p.evaluate(()=>{window.pruebaOk=()=>false;window.speak=(t,x,f)=>{document.body.classList.remove('lia-talk');if(f)setTimeout(f,900)}});await p.clock.runFor(3000);let log=[];
for(const x of pasos){if(typeof x==='number'){for(let t=0;t<x*1000;t+=200)await p.clock.runFor(200)}else if(x==='ORBE'){await p.evaluate(()=>vozAbrir());await p.clock.runFor(1200)}else if(x==='CORTA')await p.evaluate(()=>MIC.corta());else if(x.startsWith('OCUPADO:'))await p.evaluate(n=>{MIC.ocupado=n},+x.slice(8));else if(x.startsWith('REP:')){await p.evaluate(l=>l.forEach(t=>MIC.di(t)),x.slice(4).split('|'))}
else{let o=await p.evaluate(t=>MIC.di(t),x);for(let i=0;!o&&i<10;i++){await p.clock.runFor(200);o=await p.evaluate(t=>MIC.di(t),x)}log.push('  » '+x+(o?'':'   (NO HABÍA MICRÓFONO)'))}
const r=await p.evaluate(()=>(document.querySelector('#vzResp')||{}).textContent||'');if(log[log.length-1]!=='     '+r&&r)log.push('     '+r)}
const s=await p.evaluate(()=>({abierto:vz.abierto,r:(document.querySelector('#vzResp')||{}).textContent||'',m:S.meds.map(m=>[m.name,m.every,m.days||0].join('|')).join(),t:S.tasks.map(t=>t.text+'|'+(t.due?hm(new Date(t.due)):'')).join(),e:S.events.map(e=>e.title+'|'+e.time).join(),n:S.notes.map(n=>n.text).join()}));
let bien=false;try{bien=!!chk(s)&&!errs.length}catch(e){}if(bien)ok++;else console.log('FALLA '+nom+'\n'+log.join('\n')+'\n   '+JSON.stringify(s)+errs.join());await c.close()}};
await Promise.all([1,2,3,4].map(una));console.log('OK',ok,'/',C.length);process.exit(ok===C.length?0:1)})();
