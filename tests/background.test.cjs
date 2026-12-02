const {test}=require('node:test');
const assert=require('node:assert/strict');
const {background}=require('./fake-background.cjs');
test('off startup registers nothing; enable/disable persists state and cleans all YouTube tabs',async()=>{
  const messages=[],worker=background({enabled:false},{tabs:()=>[{id:1},{id:2}],message:(id,request)=>messages.push([id,request.type])});
  assert.equal((await worker.send({type:'power:get'})).enabled,false);assert.equal(worker.registry.size,0);assert.equal(worker.executions.length,0);
  assert.equal((await worker.send({type:'power:set',enabled:true})).ok,true);assert.equal(worker.registry.size,2);
  assert.equal(worker.executions.length,4);
  worker.registry.get('yss-content').js=['core.js','content.js'];
  await worker.send({type:'power:set',enabled:true});assert.ok(worker.registry.get('yss-content').js.includes('appearance.js'));
  for(const item of worker.registry.values())assert.deepEqual(item.matches,['https://www.youtube.com/*','https://youtube.com/*']);
  await worker.send({type:'power:set',enabled:false});assert.equal(worker.registry.size,0);assert.equal(worker.values.enabled,false);
  assert.deepEqual(messages,[[1,'shutdown'],[2,'shutdown']]);
  const count=worker.executions.length;await worker.send({type:'power:set',enabled:false});assert.equal(worker.executions.length,count);
  const restarted=background(worker.values);await restarted.send({type:'power:get'});assert.equal(restarted.registry.size,0);
});
test('central memory serializes concurrent updates from tabs and caps at ten',async()=>{
  const worker=background();await worker.send({type:'power:get'});
  await Promise.all(Array.from({length:20},(_,i)=>worker.send({type:'settings:save',videoId:String(i).padStart(11,'0'),offset:i+1,step:i+1})));
  assert.equal(worker.values.videoMemory.length,10);assert.equal(worker.values.videoMemory[0].id,'00000000019');
  assert.equal((await worker.send({type:'settings:load',videoId:'00000000019'})).settings.step,20);
  await worker.send({type:'settings:save',videoId:'00000000019',offset:0,step:20});assert.equal(worker.values.videoMemory.length,9);
});
