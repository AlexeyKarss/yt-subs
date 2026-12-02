/* Deterministic, structure-aware mutation fuzzing. Run only through fuzz.test.cjs. */
const assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
const C=require('../extension/core.js');
let state=Number(process.env.YSS_FUZZ_SEED || 0x59a17)>>>0;
const seed=state, iterations=Number(process.env.YSS_FUZZ_CASES || 10000);
if(!Number.isInteger(iterations)||iterations<1||iterations>1000000)throw Error('Invalid fuzz count');
const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
const pick=values=>values[Math.floor(random()*values.length)];
const corpus=require('./security-corpus.json');
const odd=[null,true,false,{},[],0,-1,1e308,'1e309','__proto__',...corpus.text];
const started=performance.now();let accepted=0,rejected=0;
for(let i=0;i<iterations;i++){
  try {
    const valid=i%3!==0;
    const events=Array.from({length:1+Math.floor(random()*30)},(_,j)=>({
      tStartMs:valid||random()<0.85?Math.floor(random()*100000):pick(odd),
      dDurationMs:random()<0.8?Math.floor(random()*10000):pick(odd),
      wWinId:valid||random()<0.95?Math.floor(random()*5):pick(odd),aAppend:random()<0.3,
      segs:valid||random()<0.9?Array.from({length:Math.floor(random()*10)},(_,k)=>({utf8:valid?pick(corpus.text):pick(odd),tOffsetMs:valid?k*100:pick([0,1,100,1000,-1,1e308,null])})):pick(odd)
    }));
    let body=JSON.stringify({events,...(i%17===0?JSON.parse('{"__proto__":{"polluted":true}}'):{})});
    if(i%7===0)body=body.slice(0,Math.floor(random()*body.length));
    let cues;
    try {cues=C.parseBody(body);}catch(e){
      // Non-JSON mutations can reach the XML path; this Node worker has no DOMParser.
      if(!body.trim().startsWith('{')){rejected++;continue;}
      assert.ok(e instanceof SyntaxError || (e.constructor===Error && /caption|transcript/i.test(e.message)),`Unexpected ${e.stack}`);
      rejected++;continue;
    }
    accepted++;
    assert.ok(cues.length<=C.limits.segments);
    assert.ok(cues.reduce((n,c)=>n+c.text.length,0)<=C.limits.text);
    let previous=-Infinity;
    for(const c of cues){assert.ok(Number.isFinite(c.start)&&Number.isFinite(c.end)&&c.start<c.end);assert.ok(c.start>=previous);previous=c.start;}
    const rows=C.transcript(cues);assert.ok(rows.length<=C.limits.rows);
    assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);
    for(const time of [0,Math.floor(random()*110),1e308]){
      const active=C.activeCues(cues,time,0),scan=C.activeCues(Array.from(cues),time,0);
      assert.deepEqual(active,scan);
      assert.ok(active.length<=8);
      for(const c of active)assert.ok(c.start<=time&&c.end>time);
    }
    for(const row of rows.slice(0,2))assert.ok(Number.isFinite(C.alignOffset(100,row)));
    const settings=new C.Settings({}),clean=settings.clean([pick(odd),{id:'abcdefghijk',offset:pick(odd),step:pick(odd)}]);
    assert.ok(clean.length<=10);for(const item of clean){assert.ok(Number.isFinite(item.offset)&&item.offset!==0);assert.ok(item.step>=0.001);}
    assert.equal({}.polluted,undefined);
  }catch(error){console.error(JSON.stringify({seed,iteration:i,state}));throw error;}
}
console.log(JSON.stringify({seed,iterations,accepted,rejected,elapsedMs:Math.round(performance.now()-started)}));
