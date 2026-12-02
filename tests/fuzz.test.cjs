const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const fs=require('node:fs');
test('seeded parser/state fuzzing in a process with heap and wall-clock limits',{timeout:130000},()=>{
  const count=Number(process.env.YSS_FUZZ_CASES || 10000);
  const results=[];
  for(const seed of [0x59a17,0xdeadbeef,0x12345678]){
    const result=spawnSync(process.execPath,['--max-old-space-size=256',path.join(__dirname,'fuzz-worker.cjs')],{
      encoding:'utf8',timeout:40000,maxBuffer:1024*1024,env:{...process.env,YSS_FUZZ_SEED:String(seed),YSS_FUZZ_CASES:String(count)}
    });
    assert.equal(result.status,0,`seed=${seed}\n${result.stdout}\n${result.stderr}\n${result.error||''}`);
    console.log(result.stdout.trim());
    results.push(JSON.parse(result.stdout.trim()));
  }
  const artifacts=path.join(__dirname,'../.local/artifacts');fs.mkdirSync(artifacts,{recursive:true});
  fs.writeFileSync(path.join(artifacts,'fuzz-results.json'),JSON.stringify({node:process.version,results},null,2)+'\n');
});
