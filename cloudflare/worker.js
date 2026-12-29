import { findGuideTopic } from './guide-knowledge.js';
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
       return json({
  ok: true,
  backend: 'cloudflare',
  version: 2
});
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
     if (path === '/api/guide') {
  if (request.method !== 'POST') {
    return json({ error: 'Method not allowed' }, 405);
  }

  const token = request.headers.get('Authorization');

  if (!token?.startsWith('Bearer ')) {
    return json({ error: 'Please sign in' }, 401);
  }

  if (!env.FIREBASE_WEB_API_KEY) {
    return json({ error: 'Authentication unavailable' }, 503);
  }

  const auth = await fetch(
    'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' +
    encodeURIComponent(env.FIREBASE_WEB_API_KEY),
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        idToken: token.slice(7)
      }),
      signal: AbortSignal.timeout(8000)
    }
  );

  if (!auth.ok) {
    return json({ error: 'Authentication failed' }, 401);
  }

  const account = await auth.json();

  if (!account.users?.some(user => !user.disabled)) {
    return json({ error: 'Invalid account' }, 401);
  }

  const body = await request.json();
  const question = String(body.question || '').trim();
       
  let sources = [];

       const knowledge = findGuideTopic(
  question,
  body.research === true
);

if (
  knowledge &&
  !body.hasAttachments &&
  body.action !== 'transcribe'
) {
  return json({
    choices: [
      {
        message: {
          content: knowledge.answer
        }
      }
    ],
    sources: knowledge.sources
  });
}
  let answer = 'Reference search is available. Try Quran 2:255, Quran patience, or Hadith 5907.';

  const getData = async url => {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(10000)
    });

    if (response.status === 404) return null;
    if (!response.ok) throw new Error('Source unavailable');

    return response.json();
  };

  if (body.hasAttachments || body.action === 'transcribe') {
    answer = 'Attachments and voice transcription are not supported in reference mode.';
  } else {
    const verse = question.match(/^quran\s+(\d{1,3}):(\d{1,3})$/i);
    const hadith = question.match(/^hadith\s+(\d{1,8})$/i);
    const keyword = question.match(/^quran\s+([a-zA-Z -]{1,60})$/i);

    if (verse) {
      const data = await getData(
        `https://api.alquran.cloud/v1/ayah/${verse[1]}:${verse[2]}/en.sahih`
      );

      if (data?.data) {
        answer = `**Quran ${verse[1]}:${verse[2]}**\n\nRead the referenced verse below.`;

        sources.push({
          title: `Quran ${verse[1]}:${verse[2]}`,
          url: `https://quran.com/${verse[1]}/${verse[2]}`,
          sourceType: 'Quran'
        });
      } else {
        answer = 'Verse not found.';
      }
    } else if (hadith) {
      const data = await getData(
        `https://hadeethenc.com/api/v1/hadeeths/one/?language=en&id=${hadith[1]}`
      );

      if (data?.id) {
        answer = `**Hadith reference ${data.id}**\n\nOpen the source for the narration and its grading.`;

        sources.push({
          title: `Hadith ${data.id}`,
          url: `https://hadeethenc.com/en/browse/hadith/${data.id}`,
          sourceType: 'Hadith'
        });
      } else {
        answer = 'Hadith reference not found.';
      }
    } else if (keyword) {
      const data = await getData(
        `https://api.alquran.cloud/v1/search/${encodeURIComponent(keyword[1])}/all/en.sahih`
      );

      sources = (data?.data?.matches || [])
        .slice(0, 6)
        .map(item => ({
          title: `Quran ${item.surah.number}:${item.numberInSurah}`,
          url: `https://quran.com/${item.surah.number}/${item.numberInSurah}`,
          sourceType: 'Quran'
        }));

      answer = sources.length
        ? '**Related Quran references**'
        : 'No matching verses found.';
    }
  }

  if (sources.length) {
    answer += '\n\n' + sources.map(
      source => `${source.title}\n${source.url}`
    ).join('\n\n');
  }

  return json({
    choices: [
      { message: { content: answer } }
    ],
    sources
  });
}

if (['/api/search', '/api/web-search'].includes(path)) {
  return json({ error: 'AI search unavailable' }, 503);
}
      return json({error:'API route not found'},404);
    } catch(e){
      // Log a generic status only; never log credentials, user data or tokens.
      console.error('Backend request failed:', path, e?.name||'Error');
      return json({error:'Service temporarily unavailable'},503);
    }
  }
};
