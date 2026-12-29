import test from 'node:test';
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { createHash } from 'node:crypto';
import worker from './worker.js';
import { makeCron } from './cron.js';
import { makeWidget } from './widget.js';
import { makeDb } from './firebase-rest.js';
import { encryptPayload,makePush } from './push.js';
import { computePrayerTimesFor } from '../lib/prayer-times.js';
import { readFile,readdir } from 'node:fs/promises';

test('Cloudflare route policy: health, unauthenticated APIs, unknown routes and assets',async()=>{
  const env={CRON_SECRET:'test-only',ASSETS:{fetch:()=>new Response('app')}};
  const call=p=>worker.fetch(new Request('https://test.example'+p),env);
  assert.equal((await (await call('/api/health')).json()).backend,'cloudflare');
  assert.equal((await call('/api/news-cron')).status,401);
  assert.equal((await call('/api/widget-data')).status,401);
  assert.equal((await call('/api/test-push')).status,410);
  assert.equal((await call('/api/guide')).status,503);
  assert.equal((await call('/api/unknown')).status,404);
  assert.equal(await (await call('/')).text(),'app');
});

test('Only allowlisted web assets; no backend or secrets in output',async()=>{
  const files=(await readdir(new URL('../dist/',import.meta.url))).sort();
  assert.deepEqual(files,['Deensphere_app_icon.png','Deensphere_og_banner.jpg','fonts','index.html','manifest.json','news-fallback.png','public-config.js','push-service-worker.js','service-worker.js','widget-sync.js'].sort());
  assert.deepEqual(await readFile(new URL('../dist/index.html',import.meta.url)),await readFile(new URL('../index.html',import.meta.url)));
});

function responseCapture(){const r={code:200,status(n){r.code=n;return r;},setHeader(){},json(data){r.data=data;return r;},send(data){r.data=data;return r;}};return r;}
test('Widget requires valid hash and uses actual audio position',async()=>{
  const token='a'.repeat(64);
  const records={'widget-access':{enabled:true,expiresAt:Date.now()+60000,hash:createHash('sha256').update(token).digest('hex')},
    'widget-export':{value:{routine:{pct:85}}},'audio-position':{value:{surahNum:3,verse:112,seconds:5},updatedAt:123}};
  const db={collection:()=>({doc:()=>({collection:()=>({doc:k=>({get:async()=>({data:()=>records[k]})})})})})};
  const handle=makeWidget(db);
  let res=responseCapture();
  await handle({method:'GET',headers:{authorization:'Bearer test.'+'b'.repeat(64)}},res);
  assert.equal(res.code,401);
  res=responseCapture();
  await handle({method:'GET',headers:{authorization:'Bearer test.'+token}},res);
  assert.equal(res.code,200);assert.equal(res.data.quran.verse,112);assert.equal(res.data.routine.pct,85);
});
test('All five scheduled prayers and 30-minute log reminders; dedupe each',async()=>{
  const realDate=globalThis.Date;
  const date=new realDate(2026,11,29,12);
  const times=computePrayerTimesFor(date,13.08,80.27,5.5,'MWL','standard');
  const claims=new Set(),messages=[];
  const row={data:()=>({subscription:{endpoint:'https://fcm.googleapis.com/fcm/send/test'},notif:{fajr:true,dhuhr:true,asr:true,maghrib:true,isha:true}}),ref:{delete:async()=>{}}};
  const db={
    collectionGroup:()=>({where:()=>({get:async()=>({docs:[{ref:{path:'users/u/data/settings',parent:{parent:{id:'u'}}},data:()=>({value:{setupDone:true,location:{lat:13.08,lng:80.27,timezone:'Asia/Kolkata'},notif:{news:false}}})}]})})}),
    collection:n=>n==='users'?{doc:()=>({collection:()=>({get:async()=>({docs:[row]})})})}:{doc:id=>({create:async()=>{if(claims.has(id))throw Object.assign(Error(),{code:'already-exists'});claims.add(id);},delete:async()=>claims.delete(id),get:async()=>({data:()=>undefined}),set:async()=>{}})}
  };
  const handle=makeCron({db,webpush:{sendNotification:async(s,p)=>messages.push(JSON.parse(p))},env:{CRON_SECRET:'test'},getNews:async()=>Response.json({items:[]})});
  try{
    for(const prayer of ['fajr','dhuhr','asr','maghrib','isha']){
      for(const [kind,offset] of [['time',0],['check',30]]){
        const now=times[prayer].getTime()+offset*60000;
        globalThis.Date=class extends realDate{constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}};
        const req={headers:{authorization:'Bearer test'}};
        const before=messages.filter(x=>x.prayer===prayer&&x.kind===kind).length;
        await handle(req,responseCapture());await handle(req,responseCapture());
        assert.equal(messages.filter(x=>x.prayer===prayer&&x.kind===kind).length,before+1,prayer+' '+kind);
      }
    }
  }finally{globalThis.Date=realDate;}
});
test('Web Push encryption decrypts with recipient private key',async()=>{
  const pair=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  const recipient=new Uint8Array(await crypto.subtle.exportKey('raw',pair.publicKey));
  const auth=crypto.getRandomValues(new Uint8Array(16));
  const sub={keys:{p256dh:Buffer.from(recipient).toString('base64url'),auth:Buffer.from(auth).toString('base64url')}};
  const encrypted=await encryptPayload(sub,'test notification');
  const salt=encrypted.slice(0,16),keyLen=encrypted[20],sender=encrypted.slice(21,21+keyLen);
  const senderKey=await crypto.subtle.importKey('raw',sender,{name:'ECDH',namedCurve:'P-256'},false,[]);
  const shared=await crypto.subtle.deriveBits({name:'ECDH',public:senderKey},pair.privateKey,256);
  const derive=async(ikm,salt,info,n)=>{
    const key=await crypto.subtle.importKey('raw',ikm,'HKDF',false,['deriveBits']);
    return crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},key,n*8);
  };
  const ikm=await derive(shared,auth,Buffer.concat([Buffer.from('WebPush: info\0'),recipient,sender]),32);
  const key=await derive(ikm,salt,Buffer.from('Content-Encoding: aes128gcm\0'),16);
  const nonce=await derive(ikm,salt,Buffer.from('Content-Encoding: nonce\0'),12);
  const aes=await crypto.subtle.importKey('raw',key,'AES-GCM',false,['decrypt']);
  const plain=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:nonce},aes,encrypted.slice(21+keyLen)));
  assert.equal(plain.at(-1),2);
  assert.equal(new TextDecoder().decode(plain.slice(0,-1)),'test notification');
  const signPair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
  const j=await crypto.subtle.exportKey('jwk',signPair.privateKey);
  const pub=await crypto.subtle.exportKey('raw',signPair.publicKey);
  const senderPush=makePush({VAPID_PUBLIC_KEY:Buffer.from(pub).toString('base64url'),VAPID_PRIVATE_KEY:j.d});
  const original=globalThis.fetch;
  try {
    globalThis.fetch=async (url,opts)=>{
      assert.equal(url,'https://fcm.googleapis.com/fcm/send/test');
      assert.equal(opts.redirect,'error');
      const jwt=opts.headers.Authorization.match(/^vapid t=([^,]+), k=/)[1];
      const [head,payload,sig]=jwt.split('.');
      assert.equal(JSON.parse(Buffer.from(payload,'base64url')).aud,'https://fcm.googleapis.com');
      assert.equal(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},signPair.publicKey,Buffer.from(sig,'base64url'),Buffer.from(head+'.'+payload)),true);
      return new Response(null,{status:201});
    };
    assert.equal((await senderPush.sendNotification({...sub,endpoint:'https://fcm.googleapis.com/fcm/send/test'},'test')).statusCode,201);
    await assert.rejects(()=>senderPush.sendNotification({...sub,endpoint:'https://evil.example/path'},'test'));
  }finally{globalThis.fetch=original;}
});
test('Firestore REST authentication, nested values and atomic create conflict (mock only)',async()=>{
  const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
  const pem='-----BEGIN PRIVATE KEY-----\n'+Buffer.from(await crypto.subtle.exportKey('pkcs8',pair.privateKey)).toString('base64')+'\n-----END PRIVATE KEY-----';
  const db=makeDb({FIREBASE_SERVICE_ACCOUNT:JSON.stringify({project_id:'fake-project',client_email:'fake@example.invalid',private_key:pem})});
  const original=globalThis.fetch;
  let oauth=0;
  try{
    globalThis.fetch=async(url,opts)=>{
      if(url==='https://oauth2.googleapis.com/token'){
        oauth++;const jwt=opts.body.get('assertion'),[head,payload,sig]=jwt.split('.');
        assert.equal(await crypto.subtle.verify('RSASSA-PKCS1-v1_5',pair.publicKey,Buffer.from(sig,'base64url'),Buffer.from(head+'.'+payload)),true);
        return Response.json({access_token:'dummy',expires_in:3600});
      }
      assert.equal(opts.headers.authorization,'Bearer dummy');
      if(url.endsWith(':runQuery'))return Response.json([{document:{name:'projects/fake-project/databases/(default)/documents/users/u/data/settings',fields:{key:{stringValue:'settings'},value:{mapValue:{fields:{enabled:{booleanValue:true},num:{integerValue:'12'}}}}}}}]);
      if(opts.method==='POST')return Response.json({error:{status:'ALREADY_EXISTS'}},{status:409});
      if(opts.method==='GET')return Response.json({error:{status:'NOT_FOUND'}},{status:404});
      return Response.json({});
    };
    const docs=(await db.collectionGroup('data').where('key','==','settings').get()).docs;
    assert.equal(docs[0].ref.parent.parent.id,'u');
    assert.deepEqual(docs[0].data().value,{enabled:true,num:12});
    await assert.rejects(()=>db.collection('notification_state').doc('hash').create({key:'a'}),e=>e.code==='already-exists');
    assert.equal((await db.collection('users').doc('missing').get()).data(),undefined);
    assert.equal(oauth,1);
  }finally{globalThis.fetch=original;}
});
