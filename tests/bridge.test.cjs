const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const code=fs.readFileSync(require('node:path').join(__dirname,'../extension/page-bridge.js'),'utf8');
function harness(options={}){
  const id='abcdefghijk', sent=[], calls=[], intervals=[], listeners=new Map();
  const fixture={lang:'en',translation:'',id,ready:true,cc:false,reloads:[],...options};
  class XHR{open(...args){this.openArgs=args;}send(...args){this.sendArgs=args;}addEventListener(type,fn){this.load=fn;}}
  const fetch=function(...args){calls.push(args);return Promise.resolve(fixture.response || {ok:false,headers:{get:()=>null},clone:()=>({text:async()=>''})});};
  const vssId=()=>`${fixture.kind==='asr'?'a.':'.'}${fixture.lang}`;
  const player={getVideoData:()=>({video_id:fixture.id}),getOption:()=>fixture.ready?({vssId:vssId(),languageCode:fixture.lang,kind:fixture.kind,translationLanguage:fixture.translation?{languageCode:fixture.translation}:undefined}):null,getPlayerResponse:()=>({captions:{playerCaptionsTracklistRenderer:{captionTracks:[{vssId:vssId(),languageCode:fixture.lang,name:fixture.name,baseUrl:`https://www.youtube.com/api/timedtext?v=${fixture.id}&lang=${fixture.lang}`}],translationLanguages:[{languageCode:fixture.translation,languageName:fixture.translatedName}]}}}),setOption:(...args)=>fixture.reloads.push(args)};
  const world={URL,AbortController,TextDecoder,XMLHttpRequest:XHR,fetch,location:{href:`https://www.youtube.com/watch?v=${id}`,origin:'https://www.youtube.com',pathname:'/watch'},document:{getElementById:()=>player,querySelector:()=>({getAttribute:()=>fixture.cc?'true':'false'})},setInterval:fn=>(intervals.push(fn),1),clearInterval:()=>{},setTimeout:()=>1,clearTimeout:()=>{},postMessage:message=>sent.push(message),addEventListener:(type,fn)=>listeners.set(type,fn),removeEventListener:(type,fn)=>{if(listeners.get(type)===fn)listeners.delete(type);}};
  world.window=world;
  const timeouts=new Set();
  world.setTimeout=(fn,ms)=>{const entry={fn,ms};timeouts.add(entry);return entry;};
  world.clearTimeout=entry=>timeouts.delete(entry);
  const originalOpen=XHR.prototype.open,originalSend=XHR.prototype.send;
  const context=vm.createContext(world);
  vm.runInContext(code,context);
  world.deliver=event=>listeners.get('message')?.(event);
  const control=data=>{
    world.controlData={channel:'yss:control:v1',...data};
    vm.runInContext('deliver({isTrusted:true,source:window,origin:location.origin,data:controlData})',context);
  };
  return {world,calls,sent,fixture,intervals,control,fetch,originalOpen,originalSend,timeouts};
}
test('bridge ignores non-caption responses and returns original fetch promise',async()=>{
  const h=harness();await h.world.fetch('https://other.example/api/timedtext');
  assert.equal(h.calls.length,1);assert.equal(h.sent.filter(x=>x.type==='data').length,0);
  await h.world.fetch('/api/other');assert.equal(h.calls.length,2);
});
test('early native response survives delayed selected-track metadata',()=>{
  const h=harness({ready:false}),xhr=new h.world.XMLHttpRequest();
  xhr.open('GET','/api/timedtext?v=abcdefghijk&lang=en&pot=native-token');xhr.send();
  xhr.status=200;xhr.responseType='text';xhr.responseText='{"events":[]}';xhr.load();
  assert.equal(h.sent.filter(x=>x.type==='data').length,0);
  h.fixture.ready=true;h.intervals[0]();
  assert.equal(h.sent.findLast(x=>x.type==='data').body,xhr.responseText);
  assert.equal(h.sent.findLast(x=>x.type==='state').diagnostic.captured,true);
});
test('native binary XHR captions are decoded without changing response',()=>{
  const h=harness(),xhr=new h.world.XMLHttpRequest(),body='{"events":[{"segs":[{"utf8":"Привет"}]}]}';
  xhr.open('GET','/api/timedtext?v=abcdefghijk&lang=en');xhr.send();
  xhr.status=200;xhr.responseType='arraybuffer';xhr.response=new TextEncoder().encode(body).buffer;
  const original=xhr.response;xhr.load();
  assert.equal(h.sent.findLast(x=>x.type==='data').body,body);assert.equal(xhr.response,original);
});
test('one native reload obtains authenticated captions without CC or playback changes',()=>{
  const h=harness({cc:true});h.control({type:'enable',enabled:true});h.intervals[0]();h.intervals[0]();
  assert.deepEqual(h.fixture.reloads,[['captions','reload',true]]);assert.equal(h.calls.length,0);
  const xhr=new h.world.XMLHttpRequest();xhr.open('GET','/api/timedtext?v=abcdefghijk&lang=en&pot=native-token');xhr.send();
  xhr.status=200;xhr.responseType='text';xhr.responseText='{"events":[]}';xhr.load();h.intervals[0]();
  assert.equal(h.sent.findLast(x=>x.type==='data').body,xhr.responseText);assert.equal(h.calls.length,0);
});
test('late native response is discarded after navigation',()=>{
  const h=harness(),xhr=new h.world.XMLHttpRequest();xhr.open('GET','/api/timedtext?v=abcdefghijk&lang=en');xhr.send();
  h.fixture.id='zyxwvutsrqp';h.world.location.href='https://www.youtube.com/watch?v=zyxwvutsrqp';h.intervals[0]();
  xhr.status=200;xhr.responseType='text';xhr.responseText='{"events":[]}';xhr.load();
  assert.equal(h.sent.filter(x=>x.type==='data').length,0);
});
test('failed player fetch is never retried or duplicated by observer',async()=>{
  const h=harness();await h.world.fetch('/api/timedtext?lang=en&v=abcdefghijk');
  await Promise.resolve();assert.equal(h.calls.length,1);
});
test('control payload cannot select arbitrary fetch destinations',async()=>{
  const h=harness();h.control({type:'enable',enabled:true,url:'https://evil.example/steal'});
  await Promise.resolve();assert.equal(h.calls.length,1);
  assert.match(h.calls[0][0],/^https:\/\/www\.youtube\.com\/api\/timedtext\?/);
});
test('XHR wrapper preserves arguments and cleanup restores original functions',()=>{
  const h=harness(),xhr=new h.world.XMLHttpRequest();
  xhr.open('POST','/api/other',true,'user','pass');xhr.send('body');
  assert.deepEqual(xhr.openArgs,['POST','/api/other',true,'user','pass']);assert.deepEqual(xhr.sendArgs,['body']);
  h.control({type:'dispose'});
  assert.equal(h.world.fetch,h.fetch);assert.equal(h.world.XMLHttpRequest.prototype.open,h.originalOpen);assert.equal(h.world.XMLHttpRequest.prototype.send,h.originalSend);
  const n=h.sent.length;h.control({type:'enable',enabled:true});h.intervals[0]();assert.equal(h.sent.length,n);
});
test('track label uses YouTube names, flags ASR/translation, falls back and clears missing track',()=>{
  for(const [options,expected]of [
    [{name:{simpleText:'British English'}},'British English'],
    [{name:{runs:[{text:'English'}]},kind:'asr'},'English · auto-generated'],
    [{name:{simpleText:'English'},translation:'ru',translatedName:{simpleText:'Русский'}},'English → Русский (auto-translated)'],
    [{},'en'],[{ready:false},'']
  ]) assert.equal(harness(options).sent.findLast(x=>x.type==='state').trackLabel,expected);
});
const flush=()=>new Promise(resolve=>setImmediate(resolve));
test('unknown-length UTF-8 response is streamed without consuming the native response',async()=>{
  const body='{"events":[{"utf8":"Привет 🌍"}]}', bytes=new TextEncoder().encode(body);
  let at=0;
  const response=new Response(new ReadableStream({pull(c){if(at===bytes.length)c.close();else c.enqueue(bytes.slice(at,++at));}}));
  const h=harness({response});
  const returned=await h.world.fetch('/api/timedtext?v=abcdefghijk&lang=en');
  assert.equal(returned,response);assert.equal(await returned.text(),body);
  for(let i=0;i<20&&!h.sent.some(x=>x.type==='data');i++)await flush();
  assert.equal(h.sent.findLast(x=>x.type==='data')?.body,body);
});
test('oversized stream without Content-Length is cancelled before further extension reads',async()=>{
  let reads=0,cancelled=false;
  const reader={async read(){reads++;return {done:false,value:new Uint8Array(1024*1024)};},cancel(){cancelled=true;return Promise.resolve();},releaseLock(){}};
  const h=harness({response:{ok:true,url:'https://www.youtube.com/api/timedtext',headers:{get:()=>null},clone:()=>({headers:{get:()=>null},body:{getReader:()=>reader}})}});
  await h.world.fetch('/api/timedtext?v=abcdefghijk&lang=en');await flush();
  assert.equal(reads,9);assert.equal(cancelled,true);assert.equal(h.sent.filter(x=>x.type==='data').length,0);
});
test('parallel observer reads are capped and dispose cancels in-flight clones',async()=>{
  let clones=0,cancels=0;const pending=[];
  const h=harness({response:{ok:true,headers:{get:()=>null},clone(){clones++;return {headers:{get:()=>null},body:{getReader:()=>({read:()=>new Promise(r=>pending.push(r)),cancel(){cancels++;for(const r of pending.splice(0))r({done:true});return Promise.resolve();},releaseLock(){}})}};}}});
  await Promise.all(Array.from({length:10},()=>h.world.fetch('/api/timedtext?v=abcdefghijk&lang=en')));
  assert.equal(clones,2);h.control({type:'dispose'});await flush();
  assert.ok(cancels>=2);assert.equal(h.sent.filter(x=>x.type==='data').length,0);
});
test('observer skips redirected cross-origin responses and fallback forbids redirects',async()=>{
  let cloned=false;
  const h=harness({response:{ok:true,url:'https://evil.example/api/timedtext',headers:{get:()=>null},clone(){cloned=true;}}});
  await h.world.fetch('/api/timedtext?v=abcdefghijk&lang=en');await flush();assert.equal(cloned,false);
  h.control({type:'enable',enabled:true});assert.equal(h.calls.at(-1)[1].redirect,'error');
});
test('a timed-out stream never accepts a complete-looking partial JSON response',async()=>{
  let resolveRead,first=true,cancelled=false;
  const reader={read(){if(first){first=false;return Promise.resolve({done:false,value:new TextEncoder().encode('{"events":[]}')});}return new Promise(r=>resolveRead=r);},cancel(){cancelled=true;resolveRead?.({done:true});return Promise.resolve();},releaseLock(){}};
  const h=harness({response:{ok:true,headers:{get:()=>null},clone:()=>({headers:{get:()=>null},body:{getReader:()=>reader}})}});
  await h.world.fetch('/api/timedtext?v=abcdefghijk&lang=en');await flush();
  assert.equal(h.timeouts.size,1);[...h.timeouts][0].fn();await flush();
  assert.equal(cancelled,true);assert.equal(h.sent.filter(x=>x.type==='data').length,0);assert.equal(h.timeouts.size,0);
});
