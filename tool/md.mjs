/* My Day: unealta sarcinilor programate. Nu conține chei: le ia din fișierul dat (setari/legatura, din baza artifactului).
   node md.mjs <legatura> citeste <cale|colecție> [...]      un rând JSON pe document: {"p","d"}
   node md.mjs <legatura> scrie <ops.json>                   [{"p":"sarcini/x","op":"set|merge|nou|sterge","d":{...}}]
   node md.mjs <legatura> gata <SUCCES|EROARE> [început ISO] scrie setari/rulare
   node md.mjs <legatura> anunta                             notificarea „Ai un mesaj nou în Chat”, cu numărul de pe iconiță */
import fs from 'node:fs';import c from 'node:crypto';import {execFileSync} from 'node:child_process';
const [,,cfgF,cmd,...arg]=process.argv;
const o=JSON.parse(fs.readFileSync(cfgF,'utf8').split('\n').find(l=>l.includes('"key"'))),C=o.data||o;
if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(C.url)&&!process.env.MD_TEST)throw Error('adresa nepermisa');
const curl=(a,input)=>execFileSync('curl',['-sS','-m','90',...a],{input,maxBuffer:5e7}).toString();
const rpc=b=>{let e;for(let i=0;i<3;i++){try{const t=curl(['-L','-H','Content-Type: text/plain','--data-binary','@-',C.url],JSON.stringify({k:C.key,...b}));const r=JSON.parse(t);if(r.err)throw Object.assign(Error(r.err+' '+(r.m||'')),{fin:1});return r}catch(x){e=x;if(x.fin)break}}throw Error('Google nu a raspuns: '+String(e.message).replaceAll(C.key,'***').slice(0,200))};
const all=()=>Object.fromEntries(rpc({a:'sync',din:0}).docs.filter(x=>x[2]!==null).map(x=>[x[0],x[2]]));
if(cmd==='citeste'){const D=all();for(const a of arg){const K=a.includes('/')?[a]:Object.keys(D).filter(k=>k.startsWith(a+'/'));for(const k of K)console.log(JSON.stringify({p:k,d:D[k]??null}))}}
else if(cmd==='scrie'){const ops=JSON.parse(fs.readFileSync(arg[0],'utf8'));for(const x of ops)if(!['set','merge','nou','sterge'].includes(x.op)||!/^(sarcini|setari|dialog|mailuri|vreme)\/[\w-]{1,120}$/.test(x.p)||(x.op!=='sterge'&&(!x.d||typeof x.d!=='object')))throw Error('scriere gresita: '+x.p);
  for(let i=0;i<ops.length;i+=40)rpc({a:'sync',din:1e15,ops:ops.slice(i,i+40)});console.log('scrise',ops.length)}
else if(cmd==='gata'){rpc({a:'sync',din:1e15,ops:[{p:'setari/rulare',op:'set',d:{fired_at:arg[1]||new Date().toISOString(),finished_at:new Date().toISOString(),status:arg[0]}}]});console.log('gata')}
else if(cmd==='anunta'){const D=all(),v=C.push,l=new URL(v.sub.endpoint);if(l.origin!=='https://web.push.apple.com')throw Error('adresa nepermisa');
  const b=s=>Buffer.from(s,'base64url'),u=s=>Buffer.from(s).toString('base64url'),z=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Bucharest'}).format(),V=p=>Object.entries(D).filter(([k])=>k.startsWith(p)).map(x=>x[1]);
  const w=D['setari/dialog']?.seen||'',n=V('dialog/').filter(q=>q.r==='c'&&q.at>w).length,t=V('sarcini/').filter(q=>!q.done&&q.date<=z).length,r=(D['setari/numar']?.ev||[]).filter(q=>q.f<=z&&(q.o||q.t>=z&&(!q.m||q.m>Date.now()))).length,m=`chat ${t+r+n} ${n}`;
  if(!n){console.log('fara mesaje necitite');process.exit()}
  const a=b(v.sub.keys.p256dh),e=c.createECDH('prime256v1'),k=e.generateKeys(),s=c.randomBytes(16),h=(i,z,t,n)=>Buffer.from(c.hkdfSync('sha256',i,z,t,n)),i=h(e.computeSecret(a),b(v.sub.keys.auth),Buffer.concat([Buffer.from('WebPush: info\0'),a,k]),32),g=c.createCipheriv('aes-128-gcm',h(i,s,'Content-Encoding: aes128gcm\0',16),h(i,s,'Content-Encoding: nonce\0',12)),d=Buffer.concat([s,Buffer.from([0,0,16,0,65]),k,g.update(Buffer.from(m+'\x02')),g.final(),g.getAuthTag()]);
  const p=b(v.publicKey),j=u('{"typ":"JWT","alg":"ES256"}')+'.'+u(JSON.stringify({aud:l.origin,exp:Math.floor(Date.now()/1e3)+3600,sub:v.subject})),y=c.createPrivateKey({format:'jwk',key:{kty:'EC',crv:'P-256',d:v.privateKey,x:u(p.subarray(1,33)),y:u(p.subarray(33))}});
  console.log(m,curl(['-w','%{http_code}','-H','Content-Encoding: aes128gcm','-H','TTL: 86400','-H','Urgency: high','-H',`Authorization: vapid t=${j}.${u(c.sign('sha256',Buffer.from(j),{key:y,dsaEncoding:'ieee-p1363'}))}, k=${v.publicKey}`,'--data-binary','@-',l.href],d))}
else throw Error('comanda necunoscuta');
