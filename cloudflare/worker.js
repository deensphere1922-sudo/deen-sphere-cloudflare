import { timingSafeEqual } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { makeDb } from './firebase-rest.js';
import { makePush } from './push.js';
import { makeCron } from './cron.js';
import { makeWidget } from './widget.js';
import news from '../api/news.js';

const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store'}});
function authorized(request, secret){
  if(!secret)return false;
  const a=Buffer.from(request.headers.get('authorization')||'');
  const b=Buffer.from('Bearer '+secret);
  return a.length===b.length&&timingSafeEqual(a,b);
}
async function invoke(handler,req){
  const headers=new Headers({'cache-control':'no-store'});
  let status=200,response;
  const res={
    status(n){status=n;return this;},
    setHeader(name,value){headers.set(name,String(value));return this;},
    json(data){headers.set('content-type','application/json; charset=utf-8');response=new Response(JSON.stringify(data),{status,headers});return response;},
    send(data){headers.set('content-type','text/plain; charset=utf-8');response=new Response(String(data),{status,headers});return response;},
    end(){response=new Response(null,{status,headers});return response;}
  };
  await handler(req,res);
  return response||json({error:'Empty backend response'},500);
}
function reqShape(req,body){return {method:req.method,headers:Object.fromEntries(req.headers),body};}
async function nativeReset(req,env){
  if(req.method!=='POST')return json({error:'Method not allowed'},405);
  if(!env.FIREBASE_WEB_API_KEY)return json({error:'Email reset is not configured'},503);
  const raw=await req.text();
  if(raw.length>4096)return json({error:'Request too large'},413);
  let body;try{body=JSON.parse(raw);}catch{return json({error:'Invalid request'},400);}
  const email=String(body.email||'').trim();
  if(!email.includes('@')||email.length>320)return json({error:'Invalid email address'},400);
  const r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key='+encodeURIComponent(env.FIREBASE_WEB_API_KEY),{
    method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({requestType:'PASSWORD_RESET',email}),signal:AbortSignal.timeout(10000)
  });
  if(r.ok)return json({success:true});
  const d=await r.json().catch(()=>({}));
  const code=d.error?.message;
  if(code==='EMAIL_NOT_FOUND'||code==='USER_DISABLED')return json({success:true});
  if(code==='TOO_MANY_ATTEMPTS_TRY_LATER'||r.status===429)return json({error:'Too many requests. Try again later.'},429);
  return json({error:'Unable to request reset email'},503);
}
export default {
  async fetch(request,env){
    const url=new URL(request.url);
    const path=url.pathname;
    if(path!=='/api'&&!path.startsWith('/api/'))return env.ASSETS.fetch(request);
    try {
      if(path==='/api/health'){
        if(request.method!=='GET')return json({error:'Method not allowed'},405);
        // A liveness check only. Do not disclose configuration or secret values.
        return json({ok:true,backend:'cloudflare',version:1});
      }
      if(path==='/api/news')return invoke(news,reqShape(request));
      if(path==='/api/news-cron'){
        if(request.method!=='GET')return json({error:'Method not allowed'},405);
        if(!authorized(request,env.CRON_SECRET))return json({error:'Unauthorized'},401);
        const db=makeDb(env),webpush=makePush(env);
        const handler=makeCron({db,webpush,env,getNews:()=>invoke(news,{method:'GET',headers:{}})});
        return invoke(handler,reqShape(request));
      }
      if(path==='/api/widget-data'){
        if(request.method!=='GET')return json({error:'Method not allowed'},405);
        if(!/^Bearer [A-Za-z0-9_-]{1,128}\.[a-f0-9]{64}$/i.test(request.headers.get('authorization')||''))return json({error:'Widget not connected'},401);
        return invoke(makeWidget(makeDb(env)),reqShape(request));
      }
      if(path==='/api/reset-password')return nativeReset(request,env);
      if(path==='/api/confirm-reset-password')return json({error:'Custom password reset is not available on this deployment. Request a fresh link from the Firebase-hosted reset page.'},503);
      if(path==='/api/test-push')return json({error:'Test push is unavailable on this deployment. Use a scheduled prayer reminder.'},410);
      if(['/api/guide','/api/search','/api/web-search'].includes(path))return json({error:'Deen Guide AI is not available on this deployment.'},503);
      return json({error:'API route not found'},404);
    } catch(e){
      // Log a generic status only; never log credentials, user data or tokens.
      console.error('Backend request failed:', path, e?.name||'Error');
      return json({error:'Service temporarily unavailable'},503);
    }
  }
};
