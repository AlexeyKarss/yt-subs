/* Targeted regressions for the trust boundaries; no live network or user profile. */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const C=require('../extension/core.js');
const {background}=require('./fake-background.cjs');
const event=(segs,extra={})=>({tStartMs:0,dDurationMs:100000,segs,...extra});
test('prefix amplification below input limit is rejected by aggregate text budget',()=>{
  const payload={events:[event(Array.from({length:2000},(_,i)=>({utf8:'a'.repeat(100),tOffsetMs:i})))]};
  assert.ok(JSON.stringify(payload).length<C.limits.body);
  assert.throws(()=>C.compile(payload),/text budget/);
});
test('segment work, unique windows, row count and window coercion are bounded',()=>{
  assert.throws(()=>C.compile({events:Array.from({length:16},(_,i)=>event(Array(10000).fill({}),{tStartMs:i,aAppend:true}))}),/segments/);
  assert.throws(()=>C.compile({events:Array.from({length:33},(_,i)=>event([{utf8:'x'}],{wWinId:i}))}),/windows/);
  assert.throws(()=>C.compile({events:Array.from({length:20001},(_,i)=>event([{utf8:'x'}],{tStartMs:i}))}),/rows/);
  for(const wWinId of [{},[],true,'a'.repeat(129)])assert.throws(()=>C.compile({events:[event([{utf8:'x'}],{wWinId})]}),/window/);
});
test('DTD and entity declarations are rejected before DOMParser',()=>{
  for(const xml of ['<!DOCTYPE transcript SYSTEM "file:///etc/passwd"><transcript/>','<!DOCTYPE x [<!ENTITY a "aaa">]><x>&a;</x>','<!ENTITY a SYSTEM "https://evil.example/">'])assert.throws(()=>C.parseBody(xml),/declarations forbidden/);
});
test('JSON prototype keys remain data and are never merged into live objects',()=>{
  const payload='{"__proto__":{"polluted":true},"events":[{"tStartMs":0,"segs":[{"utf8":"<svg onload=alert(1)>","__proto__":{"polluted":true}}]}]}';
  const cues=C.parseBody(payload);assert.equal(cues[0].text,'<svg onload=alert(1)>');assert.equal({}.polluted,undefined);
  assert.equal(C.activeText(cues,1,0),cues[0].text);
});
test('indexed active lookup matches scan and avoids scanning obsolete overlaps',()=>{
  const payload={events:[event([{utf8:'long'}],{wWinId:1,dDurationMs:86400000}),...Array.from({length:19000},(_,i)=>event([{utf8:'short'}],{tStartMs:i*1000,dDurationMs:100,wWinId:2}))]};
  const cues=C.compile(payload),scan=Array.from(cues);
  for(const time of [0,0.05,1,20,18999,30000])assert.deepEqual(C.activeCues(cues,time,0),C.activeCues(scan,time,0));
  assert.equal(cues.byWindow.size,2);assert.equal(C.activeText(cues,Infinity,0),'');
});
test('non-monotonic segment offsets cannot create overlapping prefix fragments',()=>{
  assert.throws(()=>C.compile({events:[event([{utf8:'a',tOffsetMs:0},{utf8:'b',tOffsetMs:1e308},{utf8:'c',tOffsetMs:1}])]}),/segment order/);
});
test('malformed persisted settings cannot pollute prototypes or exceed memory cap',()=>{
  const settings=new C.Settings({});
  const data=JSON.parse('[null,{}, {"id":"abcdefghijk","offset":-30,"step":{},"__proto__":{"polluted":true}}, {"id":"__proto__","offset":1}]');
  assert.deepEqual(settings.clean(data),[{id:'abcdefghijk',offset:-30,step:0.5,appearanceSync:false}]);assert.equal({}.polluted,undefined);
  assert.equal(settings.clean(Array(100000).fill({id:'abcdefghijk',offset:1})).length,1);
});
test('worker rejects external, unknown, iframe and content-script global control',async()=>{
  const worker=background();await worker.send({type:'power:get'});
  assert.equal(worker.storage.accessLevel,'TRUSTED_CONTEXTS');
  const senders=[{id:'evil',url:'chrome-extension://fixture-extension/popup.html'},
    {id:'fixture-extension'}, {id:'fixture-extension',url:'https://evil.example',frameId:0,tab:{id:1}},
    {id:'fixture-extension',url:'https://www.youtube.com/watch?v=abcdefghijk',frameId:1,tab:{id:1}}];
  for(const sender of senders)await assert.rejects(worker.send({type:'power:set',enabled:false},{sender}),/No background receiver/);
  const sender={id:'fixture-extension',url:'https://www.youtube.com/watch?v=abcdefghijk',frameId:0,tab:{id:1}};
  await assert.rejects(worker.send({type:'power:set',enabled:false},{sender}),/No background receiver/);
  await assert.rejects(worker.send({type:'settings:save',videoId:'zyxwvutsrqp',offset:1},{sender}),/No background receiver/);
  assert.equal((await worker.send({type:'settings:save',videoId:'abcdefghijk',offset:-30},{sender})).ok,true);
  assert.equal((await worker.send({type:'power:get'})).enabled,true);
});
test('manifest and source disallow executable caption sinks and excessive privileges',()=>{
  const dir=path.join(__dirname,'../extension'),manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
  assert.deepEqual(manifest.permissions.slice().sort(),['scripting','storage']);
  assert.deepEqual(manifest.host_permissions.slice().sort(),['https://www.youtube.com/*','https://youtube.com/*']);
  for(const key of ['externally_connectable','web_accessible_resources','oauth2','content_scripts','update_url'])assert.equal(manifest[key],undefined);
  assert.equal(manifest.content_security_policy.extension_pages,"script-src 'self'; object-src 'none'");
  for(const file of fs.readdirSync(dir).filter(f=>f.endsWith('.js'))){
    const code=fs.readFileSync(path.join(dir,file),'utf8');
    assert.doesNotMatch(code,/\.(?:innerHTML|outerHTML)\s*=|insertAdjacentHTML\s*\(|\beval\s*\(|\bnew\s+Function\s*\(|document\.write\s*\(/,file);
    assert.doesNotMatch(code,/onMessageExternal|sendBeacon\s*\(|import\s*\(/,file);
  }
});
test('trusted popup works as a tab; forged origin and other extension pages are rejected',async()=>{
  const worker=background();await worker.send({type:'power:get'});
  const sender={id:'fixture-extension',origin:'chrome-extension://fixture-extension',url:'chrome-extension://fixture-extension/popup.html',tab:{id:5},frameId:0};
  assert.equal((await worker.send({type:'power:get'},{sender})).enabled,true);
  for(const invalid of [{...sender,origin:'https://www.youtube.com'},{...sender,url:'chrome-extension://fixture-extension/other.html'},{...sender,origin:undefined}])await assert.rejects(worker.send({type:'power:set',enabled:false},{sender:invalid}),/No background receiver/);
});
test('public Git candidates contain no common credential patterns or forbidden local paths',()=>{
  const root=path.join(__dirname,'..');
  const files=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z'],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean);
  assert.ok(files.length>0);
  for(const file of files){
    assert.doesNotMatch(file,/^(?:\.local|dist|node_modules|\.codex|\.aws)\/|(?:^|\/)\.env(?:\.|$)|\.(?:pem|key|crx)$/i,file);
    const full=path.join(root,file);assert.equal(fs.lstatSync(full).isSymbolicLink(),false,file);
    if(!fs.statSync(full).isFile())continue;
    const text=fs.readFileSync(full,'utf8');
    assert.doesNotMatch(text,/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{50,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}/,file);
  }
});
