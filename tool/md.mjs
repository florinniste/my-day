/* My Day: unealta sarcinilor programate. Nu conține chei: le ia din fișierul dat (setari/legatura, din baza artifactului).
   node md.mjs <legatura> citeste <cale|colecție> [...]      un rând JSON pe document: {"p","d"}; „calatorii” = toate documentele setari/calatorie-…
   node md.mjs <legatura> scrie <ops.json>                   [{"p":"sarcini/x","op":"set|merge|nou|sterge","d":{...}}]
   node md.mjs <legatura> gata <SUCCES|EROARE> [început ISO] scrie setari/rulare
   node md.mjs <legatura> chat                               începe o conversație: afișează datele, apoi așteaptă mesajul lui Florin
   node md.mjs <legatura> asteapta                           așteaptă mesajul următor (iese cu „GATA” după 2 ore de liniște)
   node md.mjs <legatura> raspunde < raspuns.json            {"t","ops","fa","q","opt","ok"}: scrie, anunță dacă nu l-a văzut, așteaptă mai departe
   node md.mjs <legatura> cumparaturi < cump.json        {"gata","nou","l","tot","e"}: ce a făcut Claude în OurGroceries; apoi așteaptă mai departe
   node md.mjs <legatura> facturi [proba]                  scrie în Chat facturile neobișnuite sau lipsă, o singură dată fiecare
   node md.mjs <legatura> anunta                             notificarea „Ai un mesaj nou în Chat”, cu numărul de pe iconiță */
import fs from 'node:fs';import c from 'node:crypto';import {execFileSync} from 'node:child_process';
const [,,cfgF,cmd,...arg]=process.argv;
const o=JSON.parse(fs.readFileSync(cfgF,'utf8').split('\n').find(l=>l.includes('"key"'))),C=o.data||o;
if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(C.url)&&!process.env.MD_TEST)throw Error('adresa nepermisa');
const curl=(a,input)=>execFileSync('curl',['-sS','-m','90',...a],{input,maxBuffer:5e7}).toString();
const rpc=b=>{let e;for(let i=0;i<3;i++){try{const t=curl(['-L','-H','Content-Type: text/plain','--data-binary','@-',C.url],JSON.stringify({k:C.key,...b}));const r=JSON.parse(t);if(r.err)throw Object.assign(Error(r.err+' '+(r.m||'')),{fin:1});return r}catch(x){e=x;if(x.fin)break}}throw Error('Google nu a raspuns: '+String(e.message).replaceAll(C.key,'***').slice(0,200))};
const all=()=>Object.fromEntries(rpc({a:'sync',din:0}).docs.filter(x=>x[2]!==null).map(x=>[x[0],x[2]]));
/* evidența pornirilor, ca Florin să afle cât consumă aplicația: o cheie pe rulare, fără date personale */
/* preferințele nu se pierd: o scriere în setari/memorie adaugă la ce există; se scoate numai ce e în „uita”, cu textul exact */
const memorie=(ops,D)=>ops.map(o=>{if(o.p!=='setari/memorie')return o;if(o.op==='sterge'||!Array.isArray(o.d?.fapte))throw Error('setari/memorie cere d.fapte (faptele noi) si, optional, d.uita');const u=new Set(o.d.uita||[]),S=new Set();for(const f of[...(D['setari/memorie']?.fapte||[]),...o.d.fapte])if(typeof f==='string'&&f.trim()&&!u.has(f))S.add(f.trim());return{p:o.p,op:'set',d:{fapte:[...S].slice(-60)}}});
/* curățenie, la fiecare verificare: mesajele din Chat mai vechi de 30 de zile și evidența rulărilor mai veche de 60 */
const curat=D=>{const t=n=>new Date(Date.now()-n*864e5).toISOString(),d=Object.entries(D).filter(([k,x])=>k.startsWith('dialog/')&&x.at&&x.at<t(30)).slice(0,200).map(([p])=>({p,op:'sterge'})),c=D['setari/consum']||{},v=Object.fromEntries(Object.entries(c).filter(([,a])=>!(typeof a==='string'&&a<t(60))));return[...d,...(Object.keys(v).length<Object.keys(c).length?[{p:'setari/consum',op:'set',d:v}]:[])]};
/* facturi: una mult peste media ultimelor 12 sau una care nu a venit la timp; fiecare se anunță o singură dată */
const facturi=(D,azi)=>{const K={curent:'curent',gaz:'gaz',apa:'apă',bloc:'întreținere',net:'internet'},zi=(a,b)=>Math.round((Date.parse(a)-Date.parse(b))/864e5),lei=v=>Math.round(v).toLocaleString('ro-RO')+' lei',ziua=d=>new Date(d+'T12:00:00Z').toLocaleDateString('ro-RO',{day:'numeric',month:'long',timeZone:'UTC'}),stiu=new Set(D['setari/facturi-semn']?.k||[]),R=[];
  for(const x of D['setari/utilitati']?.l||[])for(const u of x.u||[]){const B=(u.b||[]).filter(b=>/^\d{4}-\d\d-\d\d$/.test(b[0])).sort((a,b)=>a[0]<b[0]?1:-1),n=B[0],ce=`${K[u.k]||u.k}, ${x.n} (${u.f})`;if(B.length<6)continue;
    const P=B.slice(1,13).map(b=>b[1]).filter(v=>v>0),m=P.reduce((a,v)=>a+v,0)/(P.length||1),an=B.slice(1).find(b=>Math.abs(zi(n[0],b[0])-365)<25);
    if(P.length>4&&zi(azi,n[0])<=10&&n[1]>=1.8*m&&n[1]-m>=100&&n[1]>=1.4*B[1][1]&&!(an&&n[1]<1.3*an[1]))R.push({k:'v|'+n[2],t:`Factura de ${ce} e de ${lei(n[1])}, față de o medie de ${lei(m)}.`});
    const I=B.slice(0,13).slice(0,-1).map((b,i)=>zi(b[0],B[i+1][0])).sort((a,b)=>a-b),med=I[I.length>>1],z=zi(azi,n[0]);
    if(z>med+12&&z>I.at(-1)+3&&z<150)R.push({k:`l|${x.n}|${u.k}|${n[0]}`,t:`Factura de ${ce} nu apare în mail. Ultima e din ${ziua(n[0])}, iar de obicei vine cam la ${med} de zile.`})}
  return R.filter(r=>!stiu.has(r.k))};
const consum=f=>({p:'setari/consum',op:'merge',d:{[`${f}_${process.env.CLAUDE_CODE_REMOTE_SESSION_ID||c.randomUUID()}`]:new Date().toISOString()}});
const anunta=D=>{const v={...C.push,sub:D['setari/abonament']?.sub||C.push.sub},l=new URL(v.sub.endpoint);if(l.origin!=='https://web.push.apple.com')throw Error('adresa nepermisa');
  const b=s=>Buffer.from(s,'base64url'),u=s=>Buffer.from(s).toString('base64url'),z=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Bucharest'}).format(),V=p=>Object.entries(D).filter(([k])=>k.startsWith(p)).map(x=>x[1]);
  const w=D['setari/dialog']?.seen||'',n=V('dialog/').filter(q=>q.r==='c'&&q.at>w).length,t=V('sarcini/').filter(q=>!q.done&&q.date<=z).length,r=(D['setari/numar']?.ev||[]).filter(q=>q.f<=z&&(q.o||q.t>=z&&(!q.m||q.m>Date.now()))).length,m=`chat ${t+r+n} ${n}`;
  if(!n)return 'fara mesaje necitite';
  const a=b(v.sub.keys.p256dh),e=c.createECDH('prime256v1'),k=e.generateKeys(),s=c.randomBytes(16),h=(i,z,t,n)=>Buffer.from(c.hkdfSync('sha256',i,z,t,n)),i=h(e.computeSecret(a),b(v.sub.keys.auth),Buffer.concat([Buffer.from('WebPush: info\0'),a,k]),32),g=c.createCipheriv('aes-128-gcm',h(i,s,'Content-Encoding: aes128gcm\0',16),h(i,s,'Content-Encoding: nonce\0',12)),d=Buffer.concat([s,Buffer.from([0,0,16,0,65]),k,g.update(Buffer.from(m+'\x02')),g.final(),g.getAuthTag()]);
  const p=b(v.publicKey),j=u('{"typ":"JWT","alg":"ES256"}')+'.'+u(JSON.stringify({aud:l.origin,exp:Math.floor(Date.now()/1e3)+3600,sub:v.subject})),y=c.createPrivateKey({format:'jwk',key:{kty:'EC',crv:'P-256',d:v.privateKey,x:u(p.subarray(1,33)),y:u(p.subarray(33))}});
  return m+' '+curl(['-w','%{http_code}','-H','Content-Encoding: aes128gcm','-H','TTL: 86400','-H','Urgency: high','-H',`Authorization: vapid t=${j}.${u(c.sign('sha256',Buffer.from(j),{key:y,dsaEncoding:'ieee-p1363'}))}, k=${v.publicKey}`,'--data-binary','@-',l.href],d)};
/* conversația: sesiunea rămâne pornită și află de mesajul nou în 1–2 secunde; „setari/chatviu” îi spune paginii că ascultă cineva */
async function conversatie(){
  const VF='/tmp/md-chat.json',start=Date.now(),nap=ms=>new Promise(r=>setTimeout(r,ms));let S={};try{S=JSON.parse(fs.readFileSync(VF,'utf8'))}catch{}
  let D={},rev=0,v2=false;const ia=(ops,as)=>{const r=rpc({a:'sync',din:rev,...(ops?{ops}:as&&v2?{as}:{})});v2=r.v>=2;for(const[p,,d]of r.docs){if(d===null)delete D[p];else D[p]=d}rev=r.rev};
  const dlg=()=>Object.entries(D).filter(([k])=>k.startsWith('dialog/')).map(([k,d])=>({id:k.slice(7),...d})).sort((x,y)=>x.at<y.at?-1:1),viu=ms=>{S.bat=Date.now();ia([{p:'setari/chatviu',op:'set',d:{sid:S.sid,at:new Date(Date.now()+ms).toISOString()}}])};
  const azi=()=>new Intl.DateTimeFormat('ro-RO',{timeZone:'Europe/Bucharest',weekday:'long',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}).format(),salvez=()=>fs.writeFileSync(VF,JSON.stringify({...S,D,rev,v2}));
  const sarc=()=>{const lim=new Date(Date.now()-10*864e5).toISOString().slice(0,10);return Object.entries(D).filter(([k,t])=>k.startsWith('sarcini/')&&(!t.done||(t.doneOn||t.date)>=lim)).map(([k,t])=>JSON.stringify({id:k.slice(8),...Object.fromEntries(Object.entries(t).filter(([a,v])=>v!==''&&v!==false&&!['gid','gh','inb','liv'].includes(a)))}))};
  const mesaj=m=>JSON.stringify({id:m.id,r:m.r,at:m.at,t:m.t,...(m.re?{re:m.re}:{}),...(m.q&&!m.ok?{q:true,opt:m.opt}:{}),...(m.fa?{fa:m.fa}:{}),...(m.rsp?{raspuns_mail:{th:m.rsp.th,stare:m.rsp.ok||'asteapta',t:m.rsp.t}}:{}),...(m.an?{an:true}:{})});
  const calendar=()=>{try{const z=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Bucharest'}),i=z.format(),f=z.format(Date.now()+15*864e5);return(C.cal||['primary']).map(id=>'CALENDAR, 15 zile'+(id==='primary'?'':' (partajat)')+'\n'+rpc({a:'mcp',s:'Google Calendar',t:'list_events',i:{calendarId:id,startTime:i+'T00:00:00',endTime:f+'T00:00:00',pageSize:100,orderBy:'startTime'}}).r.events.map(e=>`${(e.start.dateTime||e.start.date).slice(0,16)} - ${(e.end.dateTime||e.end.date).slice(0,16)} ${e.summary||''}${e.location?' @ '+e.location.slice(0,80):''}`).join('\n')).join('\n')}catch{return''}};
  if(cmd!=='chat'&&S.D){({D,rev,v2}=S);delete S.D}else ia();const alt=()=>{const v=D['setari/chatviu'];return v&&v.sid!==S.sid&&Date.parse(v.at)>Date.now()-10000};
  if(cmd==='chat'){S={sid:c.randomUUID(),quiet:Date.now()};if(alt()){console.log('GATA: alta sesiune vorbeste deja cu Florin. Opreste-te aici.');return}viu(3e4);try{ia([consum('chat')])}catch{}
    console.log('ACUM',azi(),'\nNUME',D['setari/profil']?.nume||'',...(D['setari/asistent']?.nume?['\nNUMELE TAU IN CHAT',D['setari/asistent'].nume]:[]),'\nPREFERINTE',JSON.stringify(D['setari/memorie']?.fapte||[]),'\nSARCINI (deschise si bifate recent)\n'+sarc().join('\n'));
    {const z=azi().match(/(\d\d)\.(\d\d)\.(\d{4})/),i=z?z[3]+'-'+z[2]+'-'+z[1]:'9',V=Object.entries(D).filter(([k,x])=>k.startsWith('setari/calatorie-')&&!x.sters);if(V.length)console.log('CALATORII care urmeaza (celelalte '+V.filter(([,x])=>x.pana<i).length+', trecute: citeste calatorii)\n'+V.filter(([,x])=>x.pana>=i).map(([p,x])=>JSON.stringify({p,...x})).join('\n'))}
    S.cal=calendar();S.calAt=Date.now();console.log(S.cal||'CALENDAR: nu a raspuns')
    S.sarc=sarc();S.stiu=dlg().at(-1)?.id;console.log('CHAT, ultimele mesaje\n'+dlg().slice(-24).map(mesaj).join('\n'))}
  if(!S.sid)throw Error('ruleaza intai: chat');
  /* listele din OurGroceries: pagina lasă documente „setari/cump-…”, Claude le duce în OurGroceries, iar aici se scrie copia și se șterg cele făcute */
  const cuL=()=>D['setari/cumparaturi']?.l||[],cuO=()=>Object.entries(D).filter(([k,d])=>k.startsWith('setari/cump-')&&d).map(([k,d])=>({id:k.slice(12),...d})).sort((a,b)=>a.at<b.at?-1:1);
  const cump=x=>{const E=m=>{throw Error('cumparaturi, nu am scris nimic: '+m)},id=v=>typeof v==='string'&&v&&v.length<100,O=cuO(),g=x.gata||[],L=new Map(cuL().map(l=>[l.id,structuredClone(l)]));if(!Array.isArray(g)||g.some(i=>!O.some(o=>o.id===i)))E('id necunoscut in gata');
    for(const l of x.l||[])if(!id(l.id)||!l.n||!Array.isArray(l.i)||l.i.some(i=>!id(i.id)||!i.v))E('lista '+(l.n||l.id)+' are nevoie de id, n si i:[{id,v}]');
    if(x.tot&&!Array.isArray(x.l))E('tot cere l');const F=new Set((x.l||[]).map(l=>l.id));
    for(const o of O.filter(o=>g.includes(o.id)&&o.lista&&!F.has(o.lista))){const l=L.get(o.lista);if(!l)continue;if(o.adauga){if(!id(x.nou?.[o.id]))E('pune in nou id-ul din OurGroceries pentru '+o.id+' sau trimite lista intreaga in l');l.i.push({id:x.nou[o.id],v:o.adauga})}else{const i=l.i.find(i=>i.id===o.bifa);if(i)i.x=!!o.x}}
    if(x.tot)L.clear();for(const l of x.l||[])L.set(l.id,{id:l.id,n:String(l.n),i:l.i.map(i=>({id:i.id,v:String(i.v),...(i.c?{c:String(i.c)}:{}),...(i.t?{t:String(i.t)}:{}),...(i.x?{x:true}:{})}))});
    if(x.e){S.cuNu=true}return[{p:'setari/cumparaturi',op:'set',d:{l:[...L.values()],at:x.tot?Date.now():D['setari/cumparaturi']?.at||0,...(x.e?{e:String(x.e).slice(0,160)}:{})}},...g.map(i=>({p:'setari/cump-'+i,op:'sterge'}))]};
  if(cmd==='cumparaturi'){ia(cump(JSON.parse(fs.readFileSync(0,'utf8'))));S.quiet=Date.now();console.log('scris')}
  if(cmd==='raspunde'){const x=JSON.parse(fs.readFileSync(0,'utf8'));if(typeof x.t!=='string'||!x.t.trim())throw Error('lipseste t');const d=dlg(),l=d.at(-1),ops=memorie(x.ops||[],D),rsp=x.rsp;if(rsp&&(!/^[\w-]{10,40}$/.test(rsp.th||'')||typeof rsp.t!=='string'||!rsp.t.trim()||rsp.t.length>6000))throw Error('rsp cere th (id-ul firului de mail) si t (textul), nu am scris nimic');
    if(l?.r!=='f'&&!x.initiat)console.log('Mesajul are deja raspuns; nu am scris nimic.');
    else{for(const o of x.ops||[])if(!['set','merge','nou','sterge'].includes(o.op)||!/^(sarcini\/[\w-]{1,120}|setari\/memorie|setari\/calatorie-[\w-]{1,100})$/.test(o.p)||(o.op!=='sterge'&&(!o.d||typeof o.d!=='object'))||(o.op==='merge'||o.op==='sterge')&&!D[o.p])throw Error('scriere gresita, nu am scris nimic: '+o.op+' '+o.p);
      const at=new Date(Math.max(Date.now(),Date.parse(l?.at||0)+1)).toISOString(),id='c'+Date.parse(at),ok=(x.ok||[]).filter(i=>D['dialog/'+i]).map(i=>({p:'dialog/'+i,op:'merge',d:{ok:true}}));
      S.vazut=l?.id;S.stiu=id;S.calNou='';ia([...ops,...(x.cump?cump(x.cump):[]),...ok,{p:'dialog/'+id,op:'nou',d:{r:'c',t:x.t.trim(),at,...(rsp?{rsp:{th:rsp.th,t:rsp.t.trim()}}:{}),...(x.fa?.length?{fa:x.fa}:{}),...(x.q?{q:true,...(x.opt?{opt:x.opt}:{})}:{})}},{p:'setari/chatviu',op:'set',d:{sid:S.sid,at:new Date(Date.now()+3e4).toISOString()}}]);S.bat=Date.now();S.quiet=Date.now();S.anunta=at;S.sarc=sarc();console.log('scris')}}
  salvez();
  for(;;){const l=dlg().at(-1),ds=D['setari/dialog']?.seen||'';
    if(l?.r==='f'&&(l.id!==S.vazut)){S.quiet=Date.now();const n=dlg(),u=n.findIndex(m=>m.id===S.stiu),s=sarc(),x=s.filter(q=>!(S.sarc||[]).includes(q));S.sarc=s;S.stiu=l.id;salvez();console.log((S.calNou?'CALENDAR, actualizat\n'+S.calNou+'\n':'')+'MESAJ NOU de la Florin, '+azi()+(cmd!=='chat'&&x.length?'\nSarcini schimbate intre timp:\n'+x.join('\n'):'')+(n.slice(u+1).some(m=>m.r==='c')?'\n(cele cu r:c le-a raspuns aplicatia; tu raspunzi doar la ultimul)':'')+'\n'+n.slice(u+1).map(mesaj).join('\n'));return}
    {const O=S.cuNu?[]:cuO().filter(o=>!(S.cu?.[o.id+o.at]>Date.now()-18e4));if(O.length){S.quiet=Date.now();S.cu=S.cu||{};for(const o of O)S.cu[o.id+o.at]=Date.now();salvez();
      const N=i=>cuL().find(l=>l.id===i)?.n||'';console.log('CUMPARATURI, de facut acum in OurGroceries:\n'+O.map(o=>JSON.stringify(o.lista?{id:o.id,listaId:o.lista,lista:N(o.lista),...(o.adauga?{adauga:o.adauga}:{produsId:o.bifa,produs:o.v,bifat:!!o.x})}:{id:o.id,citeste:'toate listele'})).join('\n'));return}}
    if(S.anunta&&ds>=S.anunta)S.anunta='';
    if(S.anunta&&Date.now()-Date.parse(S.anunta)>9000){S.anunta='';try{console.log('notificare:',anunta(D))}catch(e){console.log('notificarea nu a plecat')}salvez()}
    if(Date.now()-S.quiet>72e5){ia([{p:'setari/chatviu',op:'sterge'}]);salvez();console.log('GATA: Florin nu a mai scris.');return}
    if(Date.now()-start>5e5){salvez();console.log('CONTINUA: ruleaza din nou asteapta.');return}
    if(alt()){console.log('GATA: alta sesiune a preluat.');return}
    if(Date.now()-(S.calAt||0)>9e5&&Date.now()-S.quiet>6e4){S.calAt=Date.now();const x=calendar();if(x&&x!==S.cal)S.cal=S.calNou=x}
    if(Date.now()-(S.bat||0)>25000)viu(3e4);else ia(null,S.anunta?3:12);await nap(v2?50:500)}}
if(cmd==='citeste'){const D=all();for(const a of arg){const K=a==='calatorii'?Object.keys(D).filter(k=>k.startsWith('setari/calatorie-')):a.includes('/')?[a]:Object.keys(D).filter(k=>k.startsWith(a+'/'));for(const k of K)console.log(JSON.stringify({p:k,d:D[k]??null}))}}
else if(cmd==='scrie'){const ops=JSON.parse(fs.readFileSync(arg[0],'utf8'));for(const x of ops)if(!['set','merge','nou','sterge'].includes(x.op)||!/^(sarcini|setari|dialog|mailuri|vreme)\/[\w-]{1,120}$/.test(x.p)||(x.op!=='sterge'&&(!x.d||typeof x.d!=='object')))throw Error('scriere gresita: '+x.p);
  const O=ops.some(o=>o.p==='setari/memorie')?memorie(ops,all()):ops;for(let i=0;i<O.length;i+=40)rpc({a:'sync',din:1e15,ops:O.slice(i,i+40)});console.log('scrise',ops.length)}
else if(cmd==='gata'){rpc({a:'sync',din:1e15,ops:[{p:'setari/rulare',op:'set',d:{fired_at:arg[1]||new Date().toISOString(),finished_at:new Date().toISOString(),status:arg[0]}},consum('mail')]});try{const O=curat(all());for(let i=0;i<O.length;i+=40)rpc({a:'sync',din:1e15,ops:O.slice(i,i+40)})}catch{console.log('curatenia nu a mers')}console.log('gata')}
else if(cmd==='facturi'){const D=all(),F=facturi(D,new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Bucharest'}).format()).slice(0,4);if(!F.length)console.log('nimic neobisnuit');else if(arg[0]==='proba')console.log(F.map(f=>f.t).join('\n'));else{const at=new Date(Math.max(Date.now(),...Object.entries(D).filter(([k])=>k.startsWith('dialog/')).map(([,d])=>Date.parse(d.at)+1||0))).toISOString();
  rpc({a:'sync',din:1e15,ops:[{p:'dialog/c'+Date.parse(at),op:'nou',d:{r:'c',t:(F.length>1?'Am observat la facturi:\n'+F.map(f=>'• '+f.t).join('\n'):F[0].t),at}},{p:'setari/facturi-semn',op:'set',d:{k:[...(D['setari/facturi-semn']?.k||[]),...F.map(f=>f.k)].slice(-200)}}]});console.log('scris in dialog')}}
else if(cmd==='anunta')console.log(anunta(all()));
else if(['chat','asteapta','raspunde','cumparaturi'].includes(cmd))await conversatie();
else throw Error('comanda necunoscuta');
