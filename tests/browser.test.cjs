/* Real headless Chrome + controlled YouTube fixture, not a live youtube.com test.
   No extension is installed in the user's Chrome profile. Chrome APIs are mocked. */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {background}=require('./fake-background.cjs');
const {chromium} = process.env.YSS_NODE_MODULES
  ? require(require.resolve('playwright', {paths: [process.env.YSS_NODE_MODULES]}))
  : require('playwright');
const root = path.resolve(__dirname, '..');
const artifacts = path.join(root, '.local', 'artifacts');
fs.mkdirSync(artifacts, {recursive:true});
const read = name => fs.readFileSync(path.join(root, 'extension', name), 'utf8');
const A = 'abcdefghijk', B = 'zyxwvutsrqp';
const results = [];
let browser;
async function check(name, fn) {
  try { await fn(); results.push({name, passed:true}); console.log(`PASS ${name}`); }
  catch (e) { results.push({name, passed:false, error:e.stack}); throw e; }
}
(async()=>{
  browser = await chromium.launch({channel:'chromium',headless:true,...(process.env.YSS_CHROME ? {executablePath:process.env.YSS_CHROME} : {})});
  const context = await browser.newContext({viewport:{width:1100,height:800}});
  context.setDefaultTimeout(10000);
  const failures=[];
  context.on('page',p=>p.on('pageerror',e=>failures.push(e.message)));
  const linkedPages=new Map();let nextPageId=1;
  const worker=background({}, {
    tabs:()=>[...linkedPages].filter(([,p])=>/^https:\/\/(www\.)?youtube\.com\//.test(p.url())&&!p.isClosed()).map(([id])=>({id})),
    message:async(id,request)=>{
      const response=await linkedPages.get(id).evaluate(request=>window.__send?.(request),request);
      if(!response?.ok)throw Error('No receiver');return response;
    },
    execute:async args=>{
      const target=linkedPages.get(args.target.tabId);
      if(args.files)for(const file of args.files)await target.addScriptTag({content:read(file)});
      else if(args.func)await target.evaluate(`(${args.func.toString()})()`);
      return [];
    },
    changed:changes=>{for(const p of linkedPages.values())if(!p.isClosed())void p.evaluate(changes=>window.__changeStorage?.(changes),changes).catch(()=>{});}
  });
  async function link(p) {
    const id=nextPageId++;linkedPages.set(id,p);
    await p.exposeBinding('fixtureRuntime',async(_,data)=>({response:await worker.send(data.request,data.flags),storage:worker.values}));
    return id;
  }
  const page = await context.newPage();await link(page);
  let extraRows=0,timedtextRequests=0,sameVideoTab,otherVideoTab,offTab;
  const caption = lang => ({events:[
    {tStartMs:0,dDurationMs:2000,segs:[{utf8:lang==='ru'?'Начало':'Start'}]},
    {tStartMs:100000,dDurationMs:2000,segs:[{utf8:lang==='ru'?'Привет, мир':'Hello, world'}]},
    {tStartMs:200000,dDurationMs:2000,segs:[{utf8:'<img src=x onerror="window.pwned=true">'}]},
    ...Array.from({length:extraRows},(_,i)=>({tStartMs:300000+i*3000,dDurationMs:2000,segs:[{utf8:`Transcript row ${i}`}]}))
  ]});
  const fixture = `<!doctype html><html><head><meta charset="utf-8"><style>
    body{margin:0;background:#101117;color:white;font:16px Arial}h1{font-size:20px;margin:25px}
    #movie_player{position:relative;margin:25px;width:1000px;height:560px;background:linear-gradient(135deg,#1f344b,#10161f)}
    #movie_player:fullscreen{width:100vw;height:100vh;margin:0}video{width:100%;height:100%}
    #ytp-caption-window-container{position:absolute;inset:0;text-align:center;color:white}
    .caption-window{position:absolute;bottom:2%;left:50%;transform:translateX(-50%);width:max-content;max-width:96%;text-align:center;background:transparent;line-height:normal}
    .captions-text{background:transparent}.ytp-caption-segment{font:24px/normal Arial,sans-serif;color:white;background:rgba(8,8,8,.75);padding:0 6px;text-shadow:none}
    #movie_player:fullscreen .ytp-caption-segment{font-size:36px}
    .controls{position:absolute;bottom:16px;left:20px}button{padding:8px}input{margin:0 25px;padding:8px}
    </style></head><body><h1>YouTube Subtitle Sync · integration fixture</h1>
    <div id="movie_player" class="html5-video-player"><video></video><div id="ytp-caption-window-container"><div class="caption-window" style="bottom:2%;left:50%"><div class="captions-text"><span class="ytp-caption-segment">Native caption</span></div></div></div>
    <div class="controls"><button class="ytp-subtitles-button" aria-pressed="true">CC</button><button id="full">Fullscreen</button></div></div>
    <input id="search" placeholder="Search"><div id="editor" contenteditable="true">Comment</div>
    <script>
    window.fixtureId=new URL(location.href).searchParams.get('v');window.clock=100;window.lang='en';window.translation='';window.isLive=false;window.asr=false;
    const trackName=()=>({'en':'English','ru':'Русский','en-GB':'British English'}[window.lang]||window.lang);
    const trackId=()=>(window.asr?'a.':'.')+window.lang;
    const p=document.getElementById('movie_player');
    p.getVideoData=()=>({video_id:window.fixtureId});
    p.getOption=()=>({languageCode:window.lang,vssId:trackId(),kind:window.asr?'asr':'',translationLanguage:window.translation?{languageCode:window.translation,languageName:window.translation==='ru'?'Русский':window.translation}:undefined});
    p.getPlayerResponse=()=>({videoDetails:{isLiveContent:window.isLive},captions:{playerCaptionsTracklistRenderer:{captionTracks:[{languageCode:window.lang,vssId:trackId(),name:{simpleText:trackName()},baseUrl:location.origin+'/api/timedtext?v='+window.fixtureId+'&lang='+window.lang+(window.asr?'&kind=asr':'')}]}}});
    Object.defineProperty(document.querySelector('video'),'currentTime',{get:()=>window.clock,set:n=>{window.clock=n},configurable:true});
    document.getElementById('full').onclick=()=>p.requestFullscreen();
    document.querySelector('.ytp-subtitles-button').onclick=e=>e.target.setAttribute('aria-pressed',e.target.getAttribute('aria-pressed')==='true'?'false':'true');
    window.navigateFixture=id=>{window.fixtureId=id;history.pushState({},'','/watch?v='+id);document.dispatchEvent(new Event('yt-navigate-finish'));};
    </script></body></html>`;
  await context.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.hostname==='www.youtube.com' && u.pathname==='/watch') return route.fulfill({contentType:'text/html',body:fixture});
    if(u.hostname==='www.youtube.com' && u.pathname==='/api/timedtext') {
      timedtextRequests++;
      if(u.searchParams.get('lang')==='bad') return route.fulfill({status:403,body:''});
      return route.fulfill({contentType:'application/json',body:JSON.stringify(caption(u.searchParams.get('tlang') || u.searchParams.get('lang')))});
    }
    if(u.hostname==='fixture.local') {
      const file=u.pathname.slice(1)||'popup.html';
      if(['popup.html','popup.css','popup.js','core.js'].includes(file)) return route.fulfill({contentType:file.endsWith('.html')?'text/html':file.endsWith('.css')?'text/css':'application/javascript',body:read(file)});
    }
    return route.abort();
  });
  const pageApi=()=>{
    const storage={},storageListeners=[],messageListeners=[];
    const api={
      runtime:{id:'fixture-extension',async sendMessage(request){const result=await window.fixtureRuntime({request,flags:{failStorage:window.failStorage,storageDelay:window.storageDelay,readDelay:window.readDelay}});Object.assign(storage,result.storage);return result.response;},onMessage:{addListener:f=>messageListeners.push(f),removeListener:f=>{const i=messageListeners.indexOf(f);if(i>=0)messageListeners.splice(i,1);}}},
      storage:{local:{
        async get(){throw new Error('Direct local storage access denied to content scripts');}
      },onChanged:{addListener:f=>storageListeners.push(f),removeListener:f=>{const i=storageListeners.indexOf(f);if(i>=0)storageListeners.splice(i,1);}}}
    };
    window.chrome=api;window.__storage=storage;
    window.__send=request=>new Promise(resolve=>{let handled=false,answered=false;for(const f of messageListeners){const result=f(request,{id:api.runtime.id,origin:`chrome-extension://${api.runtime.id}`,url:`chrome-extension://${api.runtime.id}/popup.html`},value=>{answered=true;resolve(value);});if(result===true||answered)handled=true;}if(!handled)resolve({ok:false,ready:false});});
    window.__changeStorage=changes=>{for(const [key,change]of Object.entries(changes))storage[key]=change.newValue;storageListeners.forEach(f=>f(changes,'local'));};
    window.__originalFetch=window.fetch;window.__originalOpen=XMLHttpRequest.prototype.open;
    const original=Element.prototype.attachShadow;
    Element.prototype.attachShadow=function(options){const result=original.call(this,options);window.__shadow=result;return result;};
  };
  const injectedBundle='(async()=>{const power=await chrome.runtime.sendMessage({type:"power:get"});if(power.enabled){'+read('page-bridge.js')+'\n'+read('core.js')+'\n'+read('appearance.js')+'\n'+read('content.js')+'}})();';
  await page.addInitScript(pageApi);await page.addInitScript({content:injectedBundle});
  await page.goto(`https://www.youtube.com/watch?v=${A}`);
  const status=()=>page.evaluate(()=>window.__send({type:'status'}));
  const setOffset=value=>page.evaluate(({value,A})=>window.__send({type:'offset',videoId:A,value}),{value,A});
  async function untilOn(p,predicate,arg) {
    const deadline=Date.now()+10000;
    while(Date.now()<deadline){if(await p.evaluate(predicate,arg))return;await p.waitForTimeout(40);}
    throw Error('Timed out waiting for asynchronous player state');
  }
  const until=(predicate,arg)=>untilOn(page,predicate,arg);
  async function newVideoPage(id,waitReady=true) {
    const p=await context.newPage();await link(p);await p.addInitScript(pageApi);await p.addInitScript({content:injectedBundle});
    await p.goto(`https://www.youtube.com/watch?v=${id}`);
    if(waitReady)await untilOn(p,async()=> (await window.__send({type:'status'})).ready);
    return p;
  }
  const text=()=>page.evaluate(()=>window.__shadow?.querySelector('.text')?.textContent);
  const waitText=expected=>page.waitForFunction(expected=>window.__shadow?.querySelector('.text')?.textContent===expected,expected);
  await until(async()=> (await window.__send({type:'status'})).ready);
  await check('+60 delays captions using media time',async()=>{
    assert.equal((await setOffset(60)).ok,true);
    await page.waitForFunction(()=>document.getElementById('movie_player').classList.contains('yss-shifted'));
    assert.equal(await text(),''); await page.evaluate(()=>window.clock=160); await waitText('Hello, world');
    assert.equal(await page.locator('#ytp-caption-window-container').evaluate(el=>getComputedStyle(el).visibility),'hidden');
  });
  await check('-60 advances captions; seeking and speed changes',async()=>{
    await setOffset(-60);await page.evaluate(()=>window.clock=40);await waitText('Hello, world');
    await page.evaluate(()=>{window.clock=90;document.querySelector('video').playbackRate=2;});await waitText('');
    await page.evaluate(()=>window.clock=40.5);await waitText('Hello, world');
  });
  await check('Z/X step 5; long hold ignored; OSD updates in place',async()=>{
    await page.evaluate(()=>window.__send({type:'step',videoId:window.fixtureId,value:5})); await setOffset(20);
    await page.locator('#movie_player').click({position:{x:100,y:100}});
    await page.keyboard.down('x');await page.keyboard.down('x');await page.keyboard.up('x');
    assert.equal((await status()).offset,25);
    for(let i=0;i<3;i++)await page.keyboard.press('x');
    assert.equal((await status()).offset,40);await page.keyboard.press('z');assert.equal((await status()).offset,35);
    assert.equal(await page.evaluate(()=>window.__shadow.querySelectorAll('.osd').length),1);
    assert.equal(await page.evaluate(()=>window.__shadow.querySelector('.osd').textContent),'Subtitle offset: +35s');
    await page.waitForFunction(()=>!window.__shadow.querySelector('.osd').classList.contains('visible'),null,{timeout:2500});
  });
  await check('fractional step and rapid writes retain final offset',async()=>{
    await page.evaluate(()=>window.__send({type:'step',videoId:window.fixtureId,value:.5}));await setOffset(0);
    await page.evaluate(()=>window.storageDelay=20);
    for(let i=0;i<10;i++)await page.keyboard.press('x');
    assert.equal((await status()).offset,5);
    await page.waitForFunction(()=>window.__storage.videoMemory?.find(item=>item.id==='abcdefghijk')?.offset===5);await page.evaluate(()=>window.storageDelay=0);
  });
  await check('search, comments, modifiers and A/D do not change offset',async()=>{
    const before=(await status()).offset;
    await page.locator('#search').fill('text');await page.keyboard.press('x');
    await page.locator('#editor').focus();await page.keyboard.press('z');
    await page.locator('#movie_player').click({position:{x:100,y:100}});
    for(const key of ['Control+x','Alt+z','Shift+x','a','d'])await page.keyboard.press(key);
    assert.equal((await status()).offset,before);
  });
  await check('fullscreen contains subtitle layer and OSD',async()=>{
    await page.locator('#full').click();await page.waitForFunction(()=>Boolean(document.fullscreenElement));
    await page.keyboard.press('x');
    assert.equal(await page.evaluate(()=>document.fullscreenElement.contains(document.querySelector('.yss-host'))),true);
    assert.equal(await page.evaluate(()=>window.__shadow.querySelector('.osd').classList.contains('visible')),true);
    await page.screenshot({path:path.join(artifacts,'fixture-fullscreen.png')});
    await page.evaluate(()=>document.exitFullscreen());
  });
  await check('CC off restores native state, CC on resumes shift',async()=>{
    await setOffset(60);await page.evaluate(()=>window.clock=160);await waitText('Hello, world');
    await page.locator('.ytp-subtitles-button').click();await waitText('');
    assert.equal(await page.locator('#movie_player').evaluate(el=>el.classList.contains('yss-shifted')),false);
    await page.locator('.ytp-subtitles-button').click();await waitText('Hello, world');
  });
  await check('language and auto-translation invalidate the old track',async()=>{
    await page.evaluate(()=>window.lang='ru');await waitText('Привет, мир');
    await page.evaluate(()=>{window.lang='en';window.translation='ru';});await waitText('Привет, мир');
    await page.evaluate(()=>{window.lang='en';window.translation='';});await waitText('Hello, world');
  });
  await check('caption markup is displayed as text, never as HTML',async()=>{
    await page.evaluate(()=>window.clock=260);await waitText('<img src=x onerror="window.pwned=true">');
    assert.equal(await page.evaluate(()=>window.__shadow.querySelectorAll('img').length),0);
    assert.equal(await page.evaluate(()=>Boolean(window.pwned)),false);
  });
  await check('legacy XML caption formats parse with safe text and exact timing',async()=>{
    const result=await page.evaluate(()=>{
      const first=YSS.parseBody('<transcript><text start="1.5" dur="2">Hello &amp; goodbye</text></transcript>');
      const second=YSS.parseBody('<timedtext><body><p t="1000" d="2000"><s>one</s><s> two</s></p></body></timedtext>');
      return [YSS.activeText(first,1.5,0),YSS.activeText(first,3.5,0),YSS.activeText(second,1,0)];
    });
    assert.deepEqual(result,['Hello & goodbye','','one two']);
  });
  await check('SPA navigation preserves individual video settings',async()=>{
    await setOffset(60);await page.evaluate(B=>window.navigateFixture(B),B);
    await until(async B=>{const s=await window.__send({type:'status'});return s.ready&&s.videoId===B&&s.offset===0;},B);
    await page.evaluate(B=>window.__send({type:'offset',videoId:B,value:-15}),B);
    await page.evaluate(A=>window.navigateFixture(A),A);
    await until(async()=> (await window.__send({type:'status'})).offset===60);
    assert.equal((await status()).step,.5);
    assert.equal((await page.evaluate(B=>window.__send({type:'offset',videoId:B,value:1}),B)).ok,false);
  });
  await check('failed caption request and live video leave native captions visible',async()=>{
    await page.evaluate(()=>window.lang='bad');
    await page.waitForFunction(()=>!document.getElementById('movie_player').classList.contains('yss-shifted'));
    await page.evaluate(()=>{window.lang='en';window.isLive=true;});
    await until(async()=> (await window.__send({type:'status'})).message.includes('Live streams'));
    assert.equal(await page.locator('#movie_player').evaluate(el=>el.classList.contains('yss-shifted')),false);
    await page.evaluate(()=>window.isLive=false);
  });
  await check('rapid navigation cannot restore stale reads or lose pending writes',async()=>{
    await page.evaluate(()=>{window.storageDelay=200;window.readDelay=150;});
    const pending=setOffset(125);
    await until(async()=> (await window.__send({type:'status'})).offset===125);
    await page.evaluate(({A,B})=>{window.navigateFixture(B);window.navigateFixture(A);},{A,B});
    await until(async()=>{const s=await window.__send({type:'status'});return s.ready&&s.offset===125;});
    await pending;await page.waitForTimeout(250);assert.equal((await status()).offset,125);
    await page.evaluate(()=>{window.storageDelay=0;window.readDelay=0;});
  });
  await check('reload restores saved offset and step',async()=>{
    await setOffset(60);await page.reload();
    await until(async()=>{const s=await window.__send({type:'status'});return s.ready&&s.offset===60&&s.step===.5;});
  });
  await check('storage write failure is visible without breaking playback',async()=>{
    await page.evaluate(()=>window.failStorage=true);assert.equal((await setOffset(25)).ok,false);
    assert.match((await status()).message,/not saved/);await page.evaluate(()=>window.failStorage=false);await setOffset(60);
  });
  await check('steps and offsets affect only this tab; reopening and SPA restore shared video memory',async()=>{
    await setOffset(-30);await page.evaluate(()=>window.__send({type:'step',videoId:window.fixtureId,value:5}));
    sameVideoTab=await newVideoPage(A);otherVideoTab=await newVideoPage(B);
    assert.equal((await sameVideoTab.evaluate(()=>window.__send({type:'status'}))).offset,-30);
    await setOffset(-45);await page.evaluate(()=>window.__send({type:'step',videoId:window.fixtureId,value:2}));
    const same=await sameVideoTab.evaluate(()=>window.__send({type:'status'}));assert.equal(same.offset,-30);assert.equal(same.step,5);
    const other=await otherVideoTab.evaluate(()=>window.__send({type:'status'}));assert.equal(other.offset,-15);assert.equal(other.step,.5);
    await otherVideoTab.evaluate(()=>window.__send({type:'offset',videoId:window.fixtureId,value:-7}));
    await otherVideoTab.evaluate(()=>window.__send({type:'step',videoId:window.fixtureId,value:1}));
    assert.equal((await status()).offset,-45);assert.equal((await status()).step,2);
    const reopened=await newVideoPage(A);const saved=await reopened.evaluate(()=>window.__send({type:'status'}));
    assert.equal(saved.offset,-45);assert.equal(saved.step,2);await reopened.close();
    await page.evaluate(B=>window.navigateFixture(B),B);
    await until(async B=>{const s=await window.__send({type:'status'});return s.ready&&s.videoId===B&&s.offset===-7&&s.step===1;},B);
    await page.evaluate(A=>window.navigateFixture(A),A);
    await until(async()=>{const s=await window.__send({type:'status'});return s.ready&&s.offset===-45&&s.step===2;});
  });
  await check('popup applies exact values, step, reset and empty-tab state',async()=>{
    const popup=await context.newPage();await link(popup);
    let empty=false;
    await popup.exposeBinding('fixtureMessage',async(_,request)=>empty?Promise.reject(Error('No receiver')):page.evaluate(request=>window.__send(request),request));
    await popup.addInitScript(()=>{window.chrome={runtime:{sendMessage:async request=>(await window.fixtureRuntime({request,flags:{}})).response},tabs:{query:async()=>[{id:1}],sendMessage:(_,request)=>window.fixtureMessage(request)}};});
    await popup.goto('https://fixture.local/popup.html');await popup.locator('#offset').waitFor({state:'visible'});
    await popup.waitForFunction(()=>!document.getElementById('offset').disabled);
    await popup.locator('#offset').fill('-60');await until(async()=> (await window.__send({type:'status'})).offset===-60);
    await popup.locator('#step').fill('5');await until(async()=> (await window.__send({type:'status'})).step===5);
    assert.equal((await status()).offset,-60);
    await popup.locator('#offset').fill('+1.5');await popup.locator('#step').click();
    await until(async()=> (await window.__send({type:'status'})).offset===1.5);
    await popup.locator('body').screenshot({path:path.join(artifacts,'popup-preview.png')});
    await popup.locator('#reset').click();await until(async()=> (await window.__send({type:'status'})).offset===0);
    await check('offset inputs and hotkeys have no 600-second ceiling',async()=>{
      await popup.locator('#offset').fill('70000');await until(async()=> (await window.__send({type:'status'})).offset===70000);
      await popup.locator('#offset').fill('-70000');await until(async()=> (await window.__send({type:'status'})).offset===-70000);
      await popup.locator('#reset').click();await until(async()=> (await window.__send({type:'status'})).offset===0);
    });
    await check('full transcript loads at zero offset and scrolls without hiding native captions',async()=>{
      extraRows=300;await page.reload();
      await popup.waitForFunction(()=>document.querySelectorAll('.cue').length===303);
      assert.equal((await status()).offset,0);
      assert.equal(await page.locator('#movie_player').evaluate(el=>el.classList.contains('yss-shifted')),false);
      assert.equal(await popup.locator('#transcript-list').evaluate(el=>el.scrollHeight>el.clientHeight),true);
      await popup.locator('#transcript-list').evaluate(el=>el.scrollTop=el.scrollHeight);
      const scrolled=await popup.locator('#transcript-list').evaluate(el=>el.scrollTop);assert.ok(scrolled>0);
      await popup.waitForTimeout(650);assert.equal(await popup.locator('#transcript-list').evaluate(el=>el.scrollTop),scrolled);
      await popup.locator('#go-current').click();
      assert.equal(await popup.locator('.cue.active').getAttribute('data-row-id'),'2');
    });
    await check('transcript search filters and safely highlights text including markup',async()=>{
      await popup.locator('#search').fill('HELLO');await popup.waitForFunction(()=>document.querySelectorAll('.cue').length===1);
      assert.equal(await popup.locator('.cue mark').textContent(),'Hello');
      await popup.locator('#search').fill('<img');await popup.waitForFunction(()=>document.querySelector('.cue mark')?.textContent==='<img');
      assert.equal(await popup.locator('#transcript-list img').count(),0);
      await popup.locator('#search').fill('zzzz-no-match');await popup.waitForFunction(()=>document.querySelectorAll('.cue').length===0);
      await popup.locator('#search').fill('');await popup.waitForFunction(()=>document.querySelectorAll('.cue').length===303);
    });
    await check('first transcript click only arms; second aligns using current media time without seeking',async()=>{
      const before=(await status()).offset;
      await popup.locator('.cue[data-row-id="1"]').click();
      assert.equal((await status()).offset,before);assert.equal(await popup.locator('.cue.selected').count(),1);
      assert.match(await popup.locator('#confirm').textContent(),/again/);
      await popup.waitForTimeout(650);assert.equal(await popup.locator('.cue.selected').count(),1);
      await page.evaluate(()=>window.clock=101);
      await popup.locator('.cue[data-row-id="1"]').click();
      await until(async()=> (await window.__send({type:'status'})).offset===100.95);
      assert.equal(await page.evaluate(()=>window.clock),101);await waitText('Start');
      await popup.waitForFunction(()=>document.querySelector('.cue.active')?.dataset.rowId==='1');
    });
    await check('choosing a distant transcript row aligns beyond former negative bound',async()=>{
      await popup.locator('#search').fill('Transcript row 299');
      await popup.waitForFunction(()=>document.querySelectorAll('.cue').length===1);
      await popup.locator('.cue').click();assert.equal((await status()).offset,100.95);
      await popup.locator('.cue').click();
      await until(async()=> (await window.__send({type:'status'})).offset===-1096.05);
      await waitText('Transcript row 299');assert.equal(await page.evaluate(()=>window.clock),101);
      await popup.locator('body').screenshot({path:path.join(artifacts,'transcript-search-preview.png')});
    });
    await check('track changes disarm selection and reject obsolete transcript commands',async()=>{
      await popup.locator('#search').fill('');await popup.locator('.cue[data-row-id="1"]').click();
      const previous=await status();await page.evaluate(()=>window.lang='ru');
      await popup.waitForFunction(()=>document.querySelector('.cue[data-row-id="2"]')?.textContent.includes('Привет'));
      assert.equal(await popup.locator('.cue.selected').count(),0);
      const response=await page.evaluate(({A,revision})=>window.__send({type:'align',videoId:A,transcriptRevision:revision,rowId:1}),{A,revision:previous.transcriptRevision});
      assert.equal(response.ok,false);assert.equal((await status()).offset,previous.offset);
      await popup.locator('#reset').click();await until(async()=> (await window.__send({type:'status'})).offset===0);
      await page.evaluate(()=>window.clock=100.5);await popup.locator('#go-current').click();
      await popup.locator('body').screenshot({path:path.join(artifacts,'transcript-preview.png')});
    });
    await check('transcript alignment during ads is rejected without altering offset',async()=>{
      const current=await status();
      await page.locator('#movie_player').evaluate(el=>el.classList.add('ad-showing'));
      const response=await page.evaluate(({A,revision})=>window.__send({type:'align',videoId:A,transcriptRevision:revision,rowId:1}),{A,revision:current.transcriptRevision});
      assert.equal(response.ok,false);assert.match(response.error,/ad to finish/);assert.equal((await status()).offset,current.offset);
      await page.locator('#movie_player').evaluate(el=>el.classList.remove('ad-showing'));
    });
    await check('popup track label follows ordinary, automatic and translated tracks',async()=>{
      await page.evaluate(()=>window.lang='en-GB');
      await popup.waitForFunction(()=>document.getElementById('track-label').textContent==='Track: British English');
      await page.evaluate(()=>{window.lang='en';window.asr=true;});
      await popup.waitForFunction(()=>document.getElementById('track-label').textContent==='Track: English · auto-generated');
      await page.evaluate(()=>window.translation='ru');
      await popup.waitForFunction(()=>document.getElementById('track-label').textContent==='Track: English · auto-generated → Русский (auto-translated)');
      await popup.locator('body').screenshot({path:path.join(artifacts,'track-label-preview.png')});
    });
    await check('appearance is opt-in and copies native text and window styling',async()=>{
      await setOffset(60);await page.evaluate(()=>window.clock=160);
      assert.equal((await status()).appearanceSync,false);
      await page.evaluate(()=>{const el=document.querySelector('.caption-window'),original=el.getBoundingClientRect;window.sampleReads=0;el.getBoundingClientRect=function(){window.sampleReads++;return original.call(this);};});
      await page.waitForTimeout(350);assert.equal(await page.evaluate(()=>window.sampleReads),0);
      await popup.locator('#appearance').click();await until(async()=>{const s=await window.__send({type:'status'});return s.appearanceSync&&s.appearanceState==='synced';});
      await page.evaluate(()=>{
        Object.assign(document.querySelector('.ytp-caption-segment').style,{fontSize:'34px',fontFamily:'Georgia, serif',color:'rgb(255, 220, 0)',backgroundColor:'rgba(20, 80, 140, 0.45)',opacity:'0.6',textShadow:'2px 2px 3px rgb(1, 2, 3)',letterSpacing:'1.2px',borderRadius:'3px',padding:'2px 9px'});
        Object.assign(document.querySelector('.caption-window').style,{backgroundColor:'rgba(80, 20, 30, 0.3)',padding:'6px',borderRadius:'5px',opacity:'0.8'});
        document.querySelector('.captions-text').style.opacity='0.7';
      });
      await page.waitForFunction(()=>getComputedStyle(window.__shadow.querySelector('.text')).fontSize==='34px');
      const compared=await page.evaluate(()=>{
        const original=getComputedStyle(document.querySelector('.ytp-caption-segment')),copy=getComputedStyle(window.__shadow.querySelector('.text'));
        const fields=['fontFamily','fontSize','color','backgroundColor','opacity','textShadow','letterSpacing','padding','borderRadius'];
        return {original:Object.fromEntries(fields.map(k=>[k,original[k]])),copy:Object.fromEntries(fields.map(k=>[k,copy[k]])),window:getComputedStyle(window.__shadow.querySelector('.subtitle')).backgroundColor,opacity:Number(getComputedStyle(window.__shadow.querySelector('.subtitle')).opacity)};
      });
      assert.deepEqual(compared.copy,compared.original);assert.equal(compared.window,'rgba(80, 20, 30, 0.3)');assert.ok(Math.abs(compared.opacity-.56)<.0001);
      assert.equal((await status()).offset,60);
    });
    await check('appearance follows native position, font-size changes and fullscreen geometry',async()=>{
      await page.evaluate(()=>Object.assign(document.querySelector('.caption-window').style,{left:'30%',bottom:'15%',textAlign:'left'}));
      await page.waitForFunction(()=>{
        const source=document.querySelector('.caption-window').getBoundingClientRect(),copy=window.__shadow.querySelector('.subtitle').getBoundingClientRect();
        return Math.abs(source.left-copy.left)<1&&Math.abs(source.bottom-copy.bottom)<1;
      });
      await page.evaluate(()=>{document.querySelector('.ytp-caption-segment').style.fontSize='';Object.assign(document.querySelector('.caption-window').style,{left:'50%',bottom:'2%',textAlign:'center'});});
      await page.bringToFront();await page.locator('#full').click();await page.waitForFunction(()=>Boolean(document.fullscreenElement));
      await page.waitForFunction(()=>getComputedStyle(window.__shadow.querySelector('.text')).fontSize==='36px');
      assert.ok(await page.evaluate(()=>Math.abs(document.querySelector('.caption-window').getBoundingClientRect().bottom-window.__shadow.querySelector('.subtitle').getBoundingClientRect().bottom))<1);
      await page.screenshot({path:path.join(artifacts,'appearance-sync-fullscreen.png')});
      await page.evaluate(()=>document.exitFullscreen());await page.waitForFunction(()=>getComputedStyle(window.__shadow.querySelector('.text')).fontSize==='24px');
    });
    await check('native gaps reuse the last sample and sampling errors fall back without losing subtitles',async()=>{
      await page.evaluate(()=>{window.savedNative=document.querySelector('.caption-window');window.savedNative.remove();});
      await page.waitForTimeout(250);assert.equal(await page.evaluate(()=>getComputedStyle(window.__shadow.querySelector('.text')).fontSize),'24px');
      await page.evaluate(()=>{document.querySelector('#ytp-caption-window-container').append(window.savedNative);window.savedNative.getBoundingClientRect=()=>{throw Error('fixture style failure');};});
      await until(async()=> (await window.__send({type:'status'})).appearanceState==='fallback');
      assert.equal(await page.evaluate(()=>window.__shadow.querySelector('.text').style.cssText),'');
      assert.equal((await status()).offset,60);assert.equal(await text(),'Привет, мир');
      await page.evaluate(()=>delete window.savedNative.getBoundingClientRect);
      await until(async()=> (await window.__send({type:'status'})).appearanceState==='synced');
    });
    await check('appearance preference is per video, restores from memory, and off returns the original renderer',async()=>{
      assert.equal((await sameVideoTab.evaluate(()=>window.__send({type:'status'}))).appearanceSync,false);
      const restored=await newVideoPage(A);assert.equal((await restored.evaluate(()=>window.__send({type:'status'}))).appearanceSync,true);await restored.close();
      await popup.locator('body').screenshot({path:path.join(artifacts,'appearance-popup-preview.png')});
      await popup.locator('#appearance').click();await until(async()=> !(await window.__send({type:'status'})).appearanceSync);
      assert.equal(await page.evaluate(()=>window.__shadow.querySelector('.text').style.cssText),'');
      assert.equal(await page.evaluate(()=>window.__shadow.querySelector('.subtitle').style.cssText),'');
      await page.evaluate(()=>{const el=document.querySelector('.caption-window'),original=el.getBoundingClientRect;window.sampleReads=0;el.getBoundingClientRect=function(){window.sampleReads++;return original.call(this);};document.querySelector('.ytp-caption-segment').style.fontSize='40px';});
      await page.waitForTimeout(350);assert.equal(await page.evaluate(()=>window.sampleReads),0);
    });
    await check('power off removes DOM, CSS, hooks and registrations; reloaded/new pages receive no scripts',async()=>{
      await setOffset(-30);await popup.locator('#power').click();
      await popup.waitForFunction(()=>document.getElementById('power').getAttribute('aria-checked')==='false');
      assert.equal(worker.registry.size,0);
      for(const p of [page,sameVideoTab,otherVideoTab])assert.deepEqual(await p.evaluate(()=>({host:!!document.querySelector('.yss-host'),style:!!document.querySelector('[data-yss-style]'),fetch:window.fetch===window.__originalFetch,xhr:XMLHttpRequest.prototype.open===window.__originalOpen,marker:!!window.__YSSPage||!!window.__YSSContent,core:!!window.YSS||!!window.YSSAppearance})),{host:false,style:false,fetch:true,xhr:true,marker:false,core:false});
      const count=timedtextRequests;
      await page.locator('#movie_player').press('x');await page.waitForTimeout(700);assert.equal(timedtextRequests,count);
      await page.reload();offTab=await newVideoPage('00000000099',false);await page.waitForTimeout(150);
      for(const p of [page,offTab])assert.equal(await p.evaluate(()=>!!window.__YSSPage||!!window.__YSSContent||!!window.YSS||!!document.querySelector('.yss-host')),false);
      await popup.locator('body').screenshot({path:path.join(artifacts,'power-off-preview.png')});
    });
    await check('power on restores remembered video settings and never duplicates handlers',async()=>{
      await popup.locator('#power').click();await popup.waitForFunction(()=>document.getElementById('power').getAttribute('aria-checked')==='true');
      await until(async()=>{const s=await window.__send({type:'status'});return s.ready&&s.offset===-30;});
      assert.equal(worker.registry.size,2);
      await page.addScriptTag({content:read('page-bridge.js')});await page.addScriptTag({content:read('core.js')+'\n'+read('content.js')});
      const previous=await status();await page.locator('#movie_player').press('x');
      assert.equal((await status()).offset,Math.round((previous.offset+previous.step)*1000)/1000);
      assert.equal(await page.locator('.yss-host').count(),1);assert.equal(await page.locator('[data-yss-style]').count(),1);
      await popup.locator('body').screenshot({path:path.join(artifacts,'compact-popup-preview.png')});
      await setOffset(0);await sameVideoTab.close();await otherVideoTab.close();await offTab.close();
    });
    empty=true;await popup.waitForFunction(()=>document.getElementById('offset').disabled);
    assert.equal(await popup.locator('#offset').inputValue(),'');assert.equal(await popup.locator('#step').isDisabled(),true);
    assert.equal(await popup.locator('#track-label').textContent(),'No track selected');
    await popup.close();
  });
  await check('reset restores native captions; disabling context cleans up',async()=>{
    assert.equal((await status()).offset,0);assert.equal(await page.locator('#movie_player').evaluate(el=>el.classList.contains('yss-shifted')),false);
    await setOffset(60);await page.evaluate(()=>window.chrome.runtime.id=undefined);
    await page.waitForFunction(()=>!document.querySelector('.yss-host'));
    assert.equal(await page.locator('#ytp-caption-window-container').evaluate(el=>getComputedStyle(el).visibility),'visible');
  });
  await check('no uncaught errors in browser contexts',async()=>assert.deepEqual(failures,[]));
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(async()=>{
  fs.mkdirSync(artifacts,{recursive:true});
  fs.writeFileSync(path.join(artifacts,'browser-results.json'),JSON.stringify({date:new Date().toISOString(),environment:'Headless Chromium/Chrome; synthetic player/media clock; real background.js in VM with Chrome API adapter; shared memory across tabs; all network routed locally',results},null,2)+'\n');
  await browser?.close();
});
