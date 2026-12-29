// RFC 8291 / RFC 8188 Web Push with RFC 8292 VAPID, using native Web Crypto.
import { Buffer } from 'node:buffer';
const bytes=s=>new Uint8Array(Buffer.from(s,'base64url'));
const enc=new TextEncoder();
const b64=x=>Buffer.from(x).toString('base64url');
const join=(...a)=>{const r=new Uint8Array(a.reduce((n,b)=>n+b.length,0));let o=0;for(const b of a){r.set(b,o);o+=b.length;}return r;};
async function hkdf(ikm,salt,info,len){
  const k=await crypto.subtle.importKey('raw',ikm,'HKDF',false,['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},k,len*8));
}
export async function encryptPayload(sub,payload){
  const recipient=bytes(sub.keys.p256dh),auth=bytes(sub.keys.auth);
  if(recipient.length!==65||recipient[0]!==4||auth.length!==16)throw new Error('Invalid subscription keys');
  const receiver=await crypto.subtle.importKey('raw',recipient,{name:'ECDH',namedCurve:'P-256'},false,[]);
  const pair=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  const sender=new Uint8Array(await crypto.subtle.exportKey('raw',pair.publicKey));
  const shared=new Uint8Array(await crypto.subtle.deriveBits({name:'ECDH',public:receiver},pair.privateKey,256));
  const ikm=await hkdf(shared,auth,join(enc.encode('WebPush: info\0'),recipient,sender),32);
  const salt=crypto.getRandomValues(new Uint8Array(16));
  const key=await hkdf(ikm,salt,enc.encode('Content-Encoding: aes128gcm\0'),16);
  const nonce=await hkdf(ikm,salt,enc.encode('Content-Encoding: nonce\0'),12);
  const plaintext=join(enc.encode(payload),new Uint8Array([2]));
  if(plaintext.length>4079)throw new Error('Push payload too large');
  const aes=await crypto.subtle.importKey('raw',key,'AES-GCM',false,['encrypt']);
  const cipher=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv:nonce,tagLength:128},aes,plaintext));
  const rs=new Uint8Array(4);new DataView(rs.buffer).setUint32(0,4096);
  return join(salt,rs,new Uint8Array([sender.length]),sender,cipher);
}
export function makePush(env){
  const publicKey=env.VAPID_PUBLIC_KEY, privateKey=env.VAPID_PRIVATE_KEY;
  if(!publicKey||!privateKey)throw Error('VAPID keys missing');
  const pub=bytes(publicKey),priv=bytes(privateKey);
  if(pub.length!==65||pub[0]!==4||priv.length!==32)throw Error('Invalid VAPID key lengths');
  let signingKey;
  return {sendNotification:async(sub,payload,opts={})=>{
    const endpoint=new URL(sub.endpoint);
    const h=endpoint.hostname;
    if(endpoint.protocol!=='https:'||endpoint.port||endpoint.username||endpoint.password||
      !(['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com','android.googleapis.com'].includes(h)||h.endsWith('.notify.windows.com')||h.endsWith('.push.apple.com')))throw Error('Unapproved push endpoint');
    signingKey||=crypto.subtle.importKey('jwk',{kty:'EC',crv:'P-256',x:b64(pub.slice(1,33)),y:b64(pub.slice(33)),d:b64(priv)}, {name:'ECDSA',namedCurve:'P-256'},false,['sign']);
    const key=await signingKey;
    const jwt=b64(enc.encode(JSON.stringify({typ:'JWT',alg:'ES256'})))+'.'+b64(enc.encode(JSON.stringify({aud:endpoint.origin,exp:Math.floor(Date.now()/1000)+43200,sub:'mailto:deensphere1922@gmail.com'})));
    const sig=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,enc.encode(jwt));
    const body=await encryptPayload(sub,payload);
    const r=await fetch(endpoint.href,{method:'POST',redirect:'error',headers:{
      Authorization:'vapid t='+jwt+'.'+b64(new Uint8Array(sig))+', k='+publicKey,
      'Content-Encoding':'aes128gcm','Content-Type':'application/octet-stream',TTL:String(opts.TTL??3600),Urgency:opts.urgency||'normal'
    },body});
    if(!r.ok){const e=new Error('Push provider HTTP '+r.status);e.statusCode=r.status;throw e;}
    return {statusCode:r.status};
  }};
}
