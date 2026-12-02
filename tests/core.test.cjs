const {test} = require('node:test');
const assert = require('node:assert/strict');
const C = require('../extension/core.js');

test('decimal input and scientific notation are finite with no artificial bound', () => {
  for (const [input, expected] of [['+60',60],['-60',-60],['+1.5',1.5],['−0,5',-.5],['0',0],['-60000',-60000],['60000',60000],['1e2',100],['1e308',1e308]]) assert.equal(C.number(input),expected);
  for (const input of ['', '1x', 'Infinity', 'NaN', '1e309', null, {}]) assert.equal(C.number(input),null);
  for (const input of [0, -1, '.0001']) assert.equal(C.number(input,true),null);
  assert.equal(C.number('.001',true),.001);
  assert.equal(C.number(1000000,true),1000000);
});
test('step arithmetic crosses former limits without drift or numeric overflow', () => {
  assert.equal(C.adjust(20,5,1),25); assert.equal(C.adjust(25,5,-1),20);
  let x=0; for(let i=0;i<100;i++) x=C.adjust(x,.1,1); assert.equal(x,10);
  assert.equal(C.adjust(599.5,5,1),604.5); assert.equal(C.adjust(-600,10,-1),-610);
  assert.equal(C.adjust(1e308,1e308,1),1e308);
});
test('exact domain/path/video validation', () => {
  assert.equal(C.videoId('https://www.youtube.com/watch?v=abcdefghijk&list=abc'),'abcdefghijk');
  for(const url of ['https://youtube.com.evil.test/watch?v=abcdefghijk','https://www.youtube.com/shorts/abcdefghijk','http://youtube.com/watch?v=abcdefghijk','https://youtube.com/watch?v=x']) assert.equal(C.videoId(url),null);
});
const event=(extra={})=>({code:'KeyX',composedPath:()=>[],...extra});
test('shortcuts ignore held events, modifiers, composition and consumed keys',()=>{
  assert.equal(C.hotkey(event()),1); assert.equal(C.hotkey(event({code:'KeyZ'})),-1);
  for(const flag of ['repeat','ctrlKey','altKey','metaKey','shiftKey','isComposing','defaultPrevented']) assert.equal(C.hotkey(event({[flag]:true})),0);
  assert.equal(C.hotkey(event({code:'KeyA'})),0); assert.equal(C.hotkey(event({code:'KeyD'})),0);
});
test('shortcuts ignore nested inputs and shadow/contenteditable/ARIA editors',()=>{
  for(const target of [{tagName:'INPUT'},{tagName:'TEXTAREA'},{tagName:'SELECT'},{isContentEditable:true},{getAttribute:()=> 'textbox'},{getAttribute:()=> 'slider'}]) {
    assert.equal(C.hotkey(event({composedPath:()=>[{},target,{}]})),0);
  }
});
const simple = C.compile({events:[{tStartMs:100000,dDurationMs:2000,segs:[{utf8:'hello'}]}]});
test('positive 60 delays, negative 60 advances, exact boundary excludes end',()=>{
  assert.equal(C.activeText(simple,100,60),''); assert.equal(C.activeText(simple,160,60),'hello');
  assert.equal(C.activeText(simple,40,-60),'hello'); assert.equal(C.activeText(simple,102,0),'');
});
test('seek, pause, speed and mid-video correction use video time only',()=>{
  for(const time of [161,161,160.5]) assert.equal(C.activeText(simple,time,60),'hello');
  assert.equal(C.activeText(simple,50,60),''); assert.equal(C.activeText(simple,101,0),'hello');
  assert.equal(C.activeText(simple,101,60),'');
});
test('JSON3 automatic words and append windows do not duplicate old cues',()=>{
  const cues=C.compile({events:[
    {tStartMs:1000,dDurationMs:4000,wWinId:1,segs:[{utf8:'Hello',tOffsetMs:0},{utf8:' world',tOffsetMs:500}]},
    {tStartMs:2000,dDurationMs:3000,wWinId:1,aAppend:1,segs:[{utf8:'\nagain'}]},
    {tStartMs:3500,wWinId:1}
  ]});
  assert.equal(C.activeText(cues,1.1,0),'Hello'); assert.equal(C.activeText(cues,1.6,0),'Hello world');
  assert.equal(C.activeText(cues,2.2,0),'Hello world\nagain'); assert.equal(C.activeText(cues,3.6,0),'');
});
test('overlapping windows and unsorted source events',()=>{
  const cues=C.compile({events:[{tStartMs:2000,dDurationMs:1000,wWinId:2,segs:[{utf8:'two'}]}, {tStartMs:1000,dDurationMs:3000,wWinId:1,segs:[{utf8:'one'}]}]});
  assert.equal(C.activeText(cues,2.5,0),'one\ntwo');
});
test('malicious captions remain plain text and invalid payloads fail',()=>{
  const text='<img src=x onerror=alert(1)>';
  assert.equal(C.activeText(C.parseBody(JSON.stringify({events:[{tStartMs:0,dDurationMs:1000,segs:[{utf8:text}]}]})),.5,0),text);
  assert.throws(()=>C.compile({events:{}})); assert.throws(()=>C.parseBody('x'.repeat(8*1024*1024+1)));
});
function memoryStorage(seed={}){
  const values={...seed};
  return {values,async get(keys){return keys===null?{...values}:Object.fromEntries(keys.map(k=>[k,values[k]]));},async set(data){await new Promise(r=>setTimeout(r,2));Object.assign(values,data);},async remove(keys){for(const key of Array.isArray(keys)?keys:[keys])delete values[key];}};
}
test('per-video steps and offsets persist independently; zero removes the entire memory entry',async()=>{
  const store=memoryStorage(),s=new C.Settings(store),a='abcdefghijk',b='zyxwvutsrqp';
  await s.saveOffset(a,60,5); await s.saveOffset(b,-15,1);
  assert.deepEqual(await s.load(a),{step:5,offset:60,appearanceSync:false}); assert.deepEqual(await s.load(b),{step:1,offset:-15,appearanceSync:false});
  await s.saveStep(a,.5,60); assert.equal((await s.load(a)).offset,60);
  await s.saveOffset(a,0); assert.deepEqual(await s.load(a),{offset:0,step:.5,appearanceSync:false}); assert.equal(store.values.videoMemory.some(item=>item.id===a),false);
});
test('rapid writes ordered, storage rejection does not poison subsequent saves',async()=>{
  const store=memoryStorage(),s=new C.Settings(store),id='abcdefghijk';
  await Promise.all([s.saveOffset(id,5),s.saveOffset(id,10),s.saveOffset(id,15)]);
  assert.equal((await s.load(id)).offset,15);
  const original=store.set; store.set=async()=>{throw Error('full');}; await assert.rejects(s.saveOffset(id,20));
  store.set=original; await s.saveOffset(id,25); assert.equal((await s.load(id)).offset,25);
});
test('corrupt storage falls back and invalid writes are rejected',async()=>{
  const s=new C.Settings(memoryStorage({videoMemory:[{id:'abcdefghijk',offset:'bad',step:-1}]}));
  assert.deepEqual(await s.load('abcdefghijk'),{step:.5,offset:0,appearanceSync:false});
  await assert.rejects(s.saveStep('abcdefghijk',0)); await assert.rejects(s.saveOffset('invalid',2));
});
test('manifest has conditional injection, exact HTTPS hosts and only required permissions',()=>{
  const m=require('../extension/manifest.json'); assert.equal(m.manifest_version,3);
  assert.deepEqual(m.permissions,['storage','scripting']); assert.deepEqual(m.host_permissions,['https://www.youtube.com/*','https://youtube.com/*']); assert.equal(m.web_accessible_resources,undefined);
  assert.equal(m.content_scripts,undefined); assert.equal(m.background.service_worker,'background.js');
});
test('memory keeps only ten most recently applied/restored nonzero videos',async()=>{
  const store=memoryStorage(),s=new C.Settings(store),id=i=>String(i).padStart(11,'0');
  await s.saveStep(id(50),5,0);assert.deepEqual(store.values.videoMemory,[]);
  for(let i=0;i<10;i++)await s.saveOffset(id(i),-i-1,i+1);
  await s.load(id(0));await s.saveOffset(id(10),30,2);
  assert.equal(store.values.videoMemory.length,10);assert.equal(store.values.videoMemory.some(item=>item.id===id(1)),false);
  assert.equal((await s.load(id(0))).offset,-1);
  await s.saveOffset(id(0),0,5);assert.equal(store.values.videoMemory.length,9);
});
test('legacy offsets migrate once, remove obsolete data and retain at most ten entries',async()=>{
  const data={step:5};for(let i=0;i<13;i++)data[`offset:${String(i).padStart(11,'0')}`]=i;
  const store=memoryStorage(data),s=new C.Settings(store);await s.migrate();
  assert.equal(store.values.videoMemory.length,10);assert.equal(store.values.memoryVersion,2);
  assert.equal(Object.keys(store.values).some(key=>key.startsWith('offset:')||key==='step'),false);
  const saved=JSON.stringify(store.values);await s.migrate();assert.equal(JSON.stringify(store.values),saved);
});
test('appearance preference defaults off and is kept only with a nonzero video entry',async()=>{
  const store=memoryStorage(),s=new C.Settings(store),id='abcdefghijk';
  assert.equal((await s.load(id)).appearanceSync,false);
  await s.saveOffset(id,60,5,true);assert.equal((await s.load(id)).appearanceSync,true);
  await s.saveOffset(id,30,2);assert.equal((await s.load(id)).appearanceSync,true);
  await s.saveOffset(id,0,2,true);assert.equal((await s.load(id)).appearanceSync,false);assert.equal(store.values.videoMemory.length,0);
  await assert.rejects(s.saveOffset(id,30,2,'true'));
});
test('full transcript groups progressive words and append events into readable rows',()=>{
  const cues=C.compile({events:[
    {tStartMs:1000,dDurationMs:4000,wWinId:1,segs:[{utf8:'Hello',tOffsetMs:0},{utf8:' world',tOffsetMs:500}]},
    {tStartMs:2000,dDurationMs:1000,wWinId:1,aAppend:1,segs:[{utf8:' again'}]},
    {tStartMs:4000,dDurationMs:1000,wWinId:1,segs:[{utf8:'Next sentence'}]}
  ]});
  const rows=C.transcript(cues);
  assert.equal(rows.length,2);assert.equal(rows[0].text,'Hello world again');assert.equal(rows[0].start,1);
  assert.equal(rows[0].anchor,2);assert.equal(rows[0].end,3);
  assert.deepEqual(C.activeCues(cues,2.1,0).map(c=>c.rowId),[rows[0].id]);
  for(const row of rows){const offset=C.alignOffset(100,row);assert.equal(C.activeText(cues,100,offset),row.text);}
});
test('aligning transcript supports either sign and offsets beyond ten minutes',()=>{
  const row={anchor:4000,end:4002};const value=C.alignOffset(10,row);
  assert.equal(value,-3990.05);assert.equal(C.alignOffset(5000,row),999.95);
  assert.throws(()=>C.alignOffset(NaN,row));assert.throws(()=>C.alignOffset(10,{anchor:4,end:4}));
});
test('transcript timestamps and empty active state',()=>{
  assert.equal(C.timestamp(5),'0:05');assert.equal(C.timestamp(600),'10:00');assert.equal(C.timestamp(3661),'1:01:01');
  assert.deepEqual(C.transcript([]),[]);assert.deepEqual(C.activeCues([],100,0),[]);
});
