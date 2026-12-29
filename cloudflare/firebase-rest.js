import { Buffer } from 'node:buffer';
const encode = x => Buffer.from(x).toString('base64url');
const json64 = x => encode(JSON.stringify(x));
const enc = new TextEncoder();
let cache;
function value(v) {
  if(v === null) return {nullValue:null};
  if(typeof v === 'boolean') return {booleanValue:v};
  if(typeof v === 'string') return {stringValue:v};
  if(typeof v === 'number' && Number.isFinite(v)) return Number.isSafeInteger(v)?{integerValue:String(v)}:{doubleValue:v};
  if(Array.isArray(v)) return {arrayValue:{values:v.map(value)}};
  if(v && typeof v === 'object') return {mapValue:{fields:fields(v)}};
  throw new Error('Unsupported Firestore value');
}
function fields(o){return Object.fromEntries(Object.entries(o).map(([k,v])=>[k,value(v)]));}
function decode(v){
  if('nullValue' in v) return null;
  if('integerValue' in v) return Number(v.integerValue);
  if('doubleValue' in v) return v.doubleValue;
  if('booleanValue' in v) return v.booleanValue;
  if('stringValue' in v) return v.stringValue;
  if('timestampValue' in v) return v.timestampValue;
  if('arrayValue' in v) return (v.arrayValue.values||[]).map(decode);
  if('mapValue' in v) return decodeFields(v.mapValue.fields);
  if('referenceValue' in v) return v.referenceValue;
  if('geoPointValue' in v) return v.geoPointValue;
  if('bytesValue' in v) return v.bytesValue;
  throw new Error('Unsupported Firestore field');
}
function decodeFields(f){return Object.fromEntries(Object.entries(f||{}).map(([k,v])=>[k,decode(v)]));}
async function token(sa, raw){
  if(cache?.raw===raw && cache.expires>Date.now()+60000) return cache.promise;
  const promise=(async()=>{
    const now=Math.floor(Date.now()/1000);
    const unsigned=json64({alg:'RS256',typ:'JWT'})+'.'+json64({
      iss:sa.client_email,scope:'https://www.googleapis.com/auth/datastore',
      aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600
    });
    const der=Buffer.from(sa.private_key.replace(/-----[^-]+-----|\s/g,''),'base64');
    const key=await crypto.subtle.importKey('pkcs8',der,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
    const signature=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,enc.encode(unsigned));
    const res=await fetch('https://oauth2.googleapis.com/token',{
      method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},
      body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:unsigned+'.'+encode(signature)})
    });
    if(!res.ok) throw new Error('Firebase OAuth failed ('+res.status+')');
    const data=await res.json();
    if(!data.access_token) throw new Error('Firebase OAuth token missing');
    if(cache?.promise===promise) cache.expires=Date.now()+Number(data.expires_in||3600)*1000;
    return data.access_token;
  })();
  cache={raw,promise,expires:Date.now()+300000};
  try{return await promise;}catch(e){if(cache?.promise===promise)cache=undefined;throw e;}
}
export function makeDb(env){
  const raw=env.FIREBASE_SERVICE_ACCOUNT;
  if(!raw) throw new Error('Firebase server credential missing');
  const sa=JSON.parse(raw);
  if(!/^[a-z0-9-]+$/.test(sa.project_id)||!sa.client_email||!sa.private_key) throw new Error('Invalid Firebase server credential');
  const base='https://firestore.googleapis.com/v1/projects/'+sa.project_id+'/databases/(default)/documents';
  const pathOf=p=>p.split('/').map(encodeURIComponent).join('/');
  async function call(path,method='GET',body,missing=false){
    const res=await fetch(base+path,{
      method,headers:{authorization:'Bearer '+await token(sa,raw),'content-type':'application/json'},
      ...(body!==undefined?{body:JSON.stringify(body)}:{})
    });
    if(missing&&res.status===404)return null;
    if(!res.ok){const data=await res.json().catch(()=>({}));const err=new Error('Firestore request failed ('+res.status+')');err.code=data.error?.status==='ALREADY_EXISTS'?'already-exists':data.error?.status;throw err;}
    const bodyText=await res.text();return bodyText?JSON.parse(bodyText):{};
  }
  function snapshot(d,p){
    const docPath=d?.name?.split('/documents/')[1]||p;
    return {exists:!!d,data:()=>d?decodeFields(d.fields):undefined,ref:ref(docPath)};
  }
  function ref(p){
    return {
      id:p.split('/').at(-1),path:p,
      parent:{parent:{id:p.split('/').at(-3)}},
      collection:name=>collection(p+'/'+name),
      get:async()=>snapshot(await call('/'+pathOf(p),'GET',undefined,true),p),
      create:async data=>call('/'+pathOf(p.split('/').slice(0,-1).join('/'))+'?documentId='+encodeURIComponent(p.split('/').at(-1)),'POST',{fields:fields(data)}),
      set:async data=>call('/'+pathOf(p),'PATCH',{fields:fields(data)}),
      delete:async()=>call('/'+pathOf(p),'DELETE',undefined,true)
    };
  }
  function collection(p){return {
    doc:id=>ref(p+'/'+id),
    get:async()=>{
      let next='',docs=[];
      do{
        const q=new URLSearchParams({pageSize:'100'});
        if(next)q.set('pageToken',next);
        const d=await call('/'+pathOf(p)+'?'+q);
        docs.push(...(d.documents||[]).map(x=>snapshot(x)));
        next=d.nextPageToken||'';
      }while(next);
      return {docs};
    }
  };}
  return {
    collection,
    collectionGroup: name=>({where:(field,op,v)=>({get:async()=>{
      if(op!=='==')throw new Error('Unsupported query');
      const rows=await call(':runQuery','POST',{structuredQuery:{
        from:[{collectionId:name,allDescendants:true}],
        where:{fieldFilter:{field:{fieldPath:field},op:'EQUAL',value:value(v)}}
      }});
      return {docs:rows.filter(r=>r.document).map(r=>snapshot(r.document))};
    }})})
  };
}
