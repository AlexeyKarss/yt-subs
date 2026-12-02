/* Real unpacked MV3, real Chrome APIs/CSP/isolated worlds; controlled YouTube responses. */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=process.env.YSS_NODE_MODULES?require(require.resolve('playwright',{paths:[process.env.YSS_NODE_MODULES]})):require('playwright');
const root=path.join(__dirname,'..'),artifacts=path.join(root,'.local','artifacts','installed');
fs.mkdirSync(artifacts,{recursive:true});
const profiles=path.join(root,'.local','installed-profiles');fs.mkdirSync(profiles,{recursive:true});
const results=[];let context;
async function check(name,fn){await fn();results.push(name);console.log(`PASS ${name}`);}
const deadline=setTimeout(()=>{console.error('Installed extension deadline exceeded');process.exit(1);},120000);deadline.unref();
const lines=[
  'Small changes can make the timing feel natural.',
  'Listen to the speaker and follow the captions.',
  'The video stays at the same playback position.',
  'Use Z or X for a small timing adjustment.',
  'Choose a different step for more precise control.',
  'Find a phrase in the full transcript.',
  'Click once to select a caption fragment.',
  'Click again to show that fragment right now.',
  'Your offset is remembered for this video.',
  'Each open tab keeps its own current settings.',
  'Reset the offset to return to standard captions.',
  'You can switch the extension off at any time.'
];
(async()=>{
  context=await chromium.launchPersistentContext(fs.mkdtempSync(path.join(profiles,'run-')),{channel:'chromium',headless:true,
    ...(process.env.YSS_CHROMIUM?{executablePath:process.env.YSS_CHROMIUM}:{}),viewport:{width:1280,height:800},
    args:[`--disable-extensions-except=${path.join(root,'extension')}`,`--load-extension=${path.join(root,'extension')}`]});
  context.setDefaultTimeout(15000);
  const worker=context.serviceWorkers()[0]||await context.waitForEvent('serviceworker');
  const extensionId=worker.url().split('/')[2],errors=[],requests=[];
  await worker.evaluate(()=>chrome.runtime.onMessage.addListener((request,sender)=>{globalThis.__lastSender={type:request?.type,url:sender.url,origin:sender.origin,tab:sender.tab?.id,frameId:sender.frameId};}));
  context.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
  const generator=await context.newPage();
  const media=Buffer.from(await generator.evaluate(async()=>{
    const canvas=document.createElement('canvas');canvas.width=960;canvas.height=540;
    const ctx=canvas.getContext('2d');
    function draw(){
      const gradient=ctx.createLinearGradient(0,0,0,540);gradient.addColorStop(0,'#1b384a');gradient.addColorStop(1,'#78a7a5');ctx.fillStyle=gradient;ctx.fillRect(0,0,960,540);
      ctx.fillStyle='#e7c994';ctx.beginPath();ctx.arc(722,118,48,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#254b59';ctx.beginPath();ctx.moveTo(0,430);ctx.lineTo(195,167);ctx.lineTo(390,430);ctx.lineTo(580,207);ctx.lineTo(960,470);ctx.lineTo(960,540);ctx.lineTo(0,540);ctx.fill();
      ctx.fillStyle='#163a45';ctx.beginPath();ctx.moveTo(0,485);ctx.quadraticCurveTo(470,360,960,470);ctx.lineTo(960,540);ctx.lineTo(0,540);ctx.fill();
      ctx.fillStyle='#cbe0dc';ctx.font='20px system-ui';ctx.fillText('A quiet place to get the timing right.',36,52);
    }
    draw();const stream=canvas.captureStream(10),chunks=[];
    const recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8'});
    const finished=new Promise(resolve=>{recorder.ondataavailable=e=>chunks.push(e.data);recorder.onstop=resolve;});
    recorder.start();const timer=setInterval(draw,100);await new Promise(r=>setTimeout(r,1600));recorder.stop();await finished;clearInterval(timer);stream.getTracks().forEach(t=>t.stop());
    return Array.from(new Uint8Array(await new Blob(chunks,{type:'video/webm'}).arrayBuffer()));
  }));await generator.close();
  const captions={events:lines.map((utf8,i)=>({tStartMs:20000+i*4000,dDurationMs:4000,segs:[{utf8}]}))};
  await context.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.protocol==='chrome-extension:')return route.continue();
    if(u.hostname==='www.youtube.com'&&u.pathname==='/watch')return route.fulfill({contentType:'text/html',body:fs.readFileSync(path.join(__dirname,'fixtures/publishing-player.html'),'utf8')});
    if(u.hostname==='www.youtube.com'&&u.pathname==='/demo.webm')return route.fulfill({contentType:'video/webm',body:media});
    if(u.hostname==='www.youtube.com'&&u.pathname==='/api/timedtext')return route.fulfill({contentType:'application/json',body:JSON.stringify(captions)});
    requests.push(u.href);return route.abort();
  });
  const video=await context.newPage();await video.goto('https://www.youtube.com/watch?v=abcdefghijk');
  await video.waitForFunction(()=>document.querySelector('video').readyState>=2);
  await video.evaluate(async()=>{const v=document.querySelector('video');await v.play();await new Promise(r=>setTimeout(r,300));v.pause();});
  const popup=await context.newPage();await video.bringToFront();await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await video.bringToFront();await popup.waitForFunction(()=>!document.getElementById('offset').disabled).catch(async error=>{
    console.error(JSON.stringify({sender:await worker.evaluate(()=>globalThis.__lastSender),popup:await popup.locator('body').innerText(),errors,requests,registration:await worker.evaluate(()=>chrome.scripting.getRegisteredContentScripts()),host:await video.locator('.yss-host').count()}));throw error;
  });
  const tabId=await popup.evaluate(async()=> (await chrome.tabs.query({active:true,currentWindow:true}))[0].id);
  await check('real manifest, worker registration, sender checks and popup load',async()=>{
    assert.equal(await popup.locator('html').getAttribute('lang'),'en');
    assert.doesNotMatch(await popup.locator('body').innerText(),/[А-Яа-яЁё]/);
    assert.equal(await popup.evaluate(()=>chrome.runtime.getManifest().version),JSON.parse(fs.readFileSync(path.join(root,'extension/manifest.json'))).version);
    const scripts=await worker.evaluate(()=>chrome.scripting.getRegisteredContentScripts());assert.equal(scripts.length,2);
    assert.ok(scripts.some(s=>s.world==='MAIN')&&scripts.some(s=>s.world==='ISOLATED'));
  });
  await check('local storage is actually denied to the content-script world',async()=>{
    const result=await worker.evaluate(async tabId=>(await chrome.scripting.executeScript({target:{tabId},world:'ISOLATED',func:async()=>{try{await chrome.storage.local.get(null);return false;}catch{return true;}}}))[0].result,tabId);
    assert.equal(result,true);
  });
  await check('extension-page CSP rejects dynamic code',async()=>{
    const cdp=await context.newCDPSession(popup);
    // CDP normally permits debugger evaluation through CSP; explicitly disable that bypass.
    const result=await cdp.send('Runtime.evaluate',{expression:"(()=>{try{new Function('return 1');return false;}catch{return true;}})()",allowUnsafeEvalBlockedByCSP:false,returnByValue:true});
    assert.equal(result.result.value,true);await cdp.detach();
  });
  await popup.locator('#offset').fill('-20');await popup.locator('#offset').blur();
  await video.waitForFunction(()=>document.querySelector('#movie_player').classList.contains('yss-shifted'));
  await popup.waitForFunction(()=>document.querySelectorAll('.cue').length===12);
  await check('actual caption capture, rendering, transcript and per-video persistence',async()=>{
    const memory=await worker.evaluate(()=>chrome.storage.local.get('videoMemory'));assert.equal(memory.videoMemory[0].offset,-20);
    assert.equal(await video.locator('#ytp-caption-window-container').evaluate(el=>getComputedStyle(el).visibility),'hidden');
    assert.equal(await popup.locator('.cue.active').count(),1);
  });
  await check('synthetic keyboard events from the site never change stored settings',async()=>{
    await video.evaluate(()=>{document.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyX',bubbles:true}));document.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyX',bubbles:true}));});
    await video.waitForTimeout(100);
    assert.equal((await worker.evaluate(()=>chrome.storage.local.get('videoMemory'))).videoMemory[0].offset,-20);
  });
  async function capture(name){await popup.locator('body').screenshot({path:path.join(artifacts,`${name}-popup.png`)});await video.locator('#movie_player').screenshot({path:path.join(artifacts,`${name}-player.png`)});}
  await capture('01-sync');
  await popup.locator('#search').fill('timing');await popup.waitForFunction(()=>document.querySelectorAll('.cue').length===2);
  await popup.locator('.cue').last().click();await capture('02-search');
  const before=await video.locator('video').evaluate(v=>v.currentTime);
  await popup.locator('.cue').last().click();
  await popup.waitForFunction(()=>document.getElementById('confirm').textContent.includes('aligned'));
  await popup.locator('#search').fill('');await popup.waitForFunction(()=>document.querySelectorAll('.cue').length===12);
  await popup.locator('#go-current').click();await capture('03-align');
  await check('double click aligns the selected row without seeking media',async()=>assert.equal(await video.locator('video').evaluate(v=>v.currentTime),before));
  await check('power off removes DOM and registrations; reload stays untouched; on restores settings',async()=>{
    await popup.locator('#power').click();await video.waitForFunction(()=>!document.querySelector('.yss-host'));
    assert.equal((await worker.evaluate(()=>chrome.scripting.getRegisteredContentScripts())).length,0);
    await video.reload();await video.waitForTimeout(500);assert.equal(await video.locator('.yss-host').count(),0);
    await popup.locator('#power').click();await video.waitForFunction(()=>!!document.querySelector('.yss-host'));
    assert.equal((await worker.evaluate(()=>chrome.scripting.getRegisteredContentScripts())).length,2);
  });
  await check('no uncaught page errors or unrelated network requests',async()=>{assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);});
  fs.writeFileSync(path.join(artifacts,'results.json'),JSON.stringify({browser:context.browser().version(),extensionVersion:await popup.evaluate(()=>chrome.runtime.getManifest().version),results,fixture:'Synthetic YouTube player and original media; real unpacked extension, Chrome APIs and CSP'},null,2)+'\n');
})().then(async()=>{clearTimeout(deadline);await context?.close();},async error=>{console.error(error);clearTimeout(deadline);await context?.close();process.exitCode=1;});
