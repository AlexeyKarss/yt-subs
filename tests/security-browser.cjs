/* Actual Chromium DOM/XML + CDP isolated world. Chrome APIs remain an explicit adapter. */
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
const {chromium}=process.env.YSS_NODE_MODULES?require(require.resolve('playwright',{paths:[process.env.YSS_NODE_MODULES]})):require('playwright');
const root=path.join(__dirname,'..'),corpus=require('./security-corpus.json');
const read=name=>fs.readFileSync(path.join(root,'extension',name),'utf8');
const results=[];let browser;
const deadline=setTimeout(()=>{console.error('Security browser deadline exceeded');process.exit(1);},90000);deadline.unref();
async function check(name,fn){const start=performance.now();await fn();results.push({name,ms:Math.round(performance.now()-start)});console.log(`PASS ${name}`);}
(async()=>{
  browser=await chromium.launch({channel:'chromium',headless:true,...(process.env.YSS_CHROME?{executablePath:process.env.YSS_CHROME}:{})});
  const context=await browser.newContext(),errors=[],requests=[];
  context.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
  await context.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.hostname==='popup.fixture'&&['/popup.html','/popup.js','/popup.css','/core.js'].includes(u.pathname))return route.fulfill({contentType:u.pathname.endsWith('html')?'text/html':u.pathname.endsWith('css')?'text/css':'application/javascript',body:read(u.pathname.slice(1))});
    if(u.href==='https://www.youtube.com/watch?v=abcdefghijk')return route.fulfill({contentType:'text/html',body:'<!doctype html><div id="movie_player"><video></video><button class="ytp-subtitles-button" aria-pressed="true"></button><div id="ytp-caption-window-container"><div class="caption-window"><span class="ytp-caption-segment">native</span></div></div></div>'});
    requests.push(u.href);return route.abort();
  });
  const page=await context.newPage();await page.goto('https://www.youtube.com/watch?v=abcdefghijk');
  await page.addScriptTag({content:read('core.js')});
  await check('XML corpus: DTD/XXE rejected, text remains inert, no external fetch',async()=>{
    const result=await page.evaluate(corpus=>corpus.map(body=>{try{return {ok:true,text:YSS.parseBody(body).map(c=>c.text).join('')};}catch(e){return {ok:false,error:e.message};}}),corpus.xml);
    for(let i=0;i<3;i++)assert.equal(result[i].ok,false);
    assert.equal(result[3].text,'safe');assert.equal(result[4].text,'safe');
    assert.equal(result[5].text,'<svg onload=alert(1)>');assert.equal(result[6].text,'<img src=x onerror=alert(1)>');
    assert.equal(result[8].ok,false);assert.equal(result[9].ok,false);
    assert.deepEqual(requests,[]);
  });
  await check('XML complexity limits and 3000 seeded XML mutations finish without requests',async()=>{
    const stats=await page.evaluate(()=>{
      let state=0x59917,accepted=0,rejected=0;
      const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state;};
      for(let i=0;i<3000;i++){
        const n=rand()%100,text=['safe','&lt;img src=x onerror=alert(1)&gt;','<![CDATA[<svg onload=alert(1)>]]>','&bogus;'][rand()%4];
        let body='<transcript>'+`<text start="${n}" dur="2">${text}</text>`.repeat(rand()%25+1)+'</transcript>';
        if(i%5===0)body=body.slice(0,rand()%body.length);
        try{const cues=YSS.parseBody(body);if(cues.some(c=>!Number.isFinite(c.start)||!Number.isFinite(c.end)))throw Error('Invariant failed');accepted++;}
        catch(e){if(e.message==='Invariant failed')throw e;rejected++;}
      }
      const deep='<transcript><text start="0">'+'<s>'.repeat(100)+'x'+'</s>'.repeat(100)+'</text></transcript>';
      let rejectedDepth=false;try{YSS.parseBody(deep);}catch(e){rejectedDepth=/complex/.test(e.message);}
      let rejectedNested=false;try{YSS.parseBody('<transcript><text start="0"><text start="0">nested</text></text></transcript>');}catch(e){rejectedNested=/structure/.test(e.message);}
      return {accepted,rejected,rejectedDepth,rejectedNested};
    });
    assert.equal(stats.accepted+stats.rejected,3000);assert.ok(stats.accepted>0&&stats.rejected>0);assert.equal(stats.rejectedDepth,true);assert.equal(stats.rejectedNested,true);assert.deepEqual(requests,[]);
  });
  const cdp=await context.newCDPSession(page),tree=await cdp.send('Page.getFrameTree');
  const {executionContextId}=await cdp.send('Page.createIsolatedWorld',{frameId:tree.frameTree.frame.id,worldName:'YSS security fixture'});
  const isolated=async expression=>{const r=await cdp.send('Runtime.evaluate',{contextId:executionContextId,expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
  await isolated(`(()=>{
    globalThis.__writes=[];globalThis.__listeners=[];globalThis.__parseCalls=0;
    globalThis.chrome={runtime:{id:'fixture-extension',sendMessage:async r=>{
      if(r.type==='power:get')return {ok:true,enabled:true};
      if(r.type==='settings:load')return {ok:true,settings:{offset:1,step:0.5,appearanceSync:false}};
      __writes.push(r);return {ok:true,settings:{offset:r.offset,step:r.step}};
    },onMessage:{addListener:f=>__listeners.push(f),removeListener:f=>{__listeners=__listeners.filter(x=>x!==f);}}},storage:{local:{},onChanged:{addListener(){},removeListener(){}}}};
    const shadow=Element.prototype.attachShadow;Element.prototype.attachShadow=function(options){return globalThis.__shadow=shadow.call(this,options);};
    Object.defineProperty(document.querySelector('video'),'currentTime',{get:()=>2});
  })()`);
  await isolated(read('core.js'));
  await isolated('globalThis.__originalParse=YSS.parseBody;globalThis.YSS={...YSS,parseBody(body){__parseCalls++;return __originalParse(body);}}');
  await isolated(read('appearance.js'));await isolated(read('content.js'));
  await page.waitForTimeout(80);
  const send=async data=>{await page.evaluate(data=>window.postMessage({channel:'yss:page:v1',videoId:'abcdefghijk',key:'security',...data},location.origin),data);await page.waitForTimeout(30);};
  await check('page cannot access isolated globals or Chrome adapter',async()=>{
    assert.equal(await page.evaluate(()=>typeof __YSSContent),'undefined');
    assert.equal(await page.evaluate(()=>typeof __writes),'undefined');
    assert.equal(await isolated('Boolean(__YSSContent)'),true);
  });
  await send({type:'state',selected:true,live:false,trackLabel:corpus.text[0]});
  await check('all malicious subtitle payloads render literally in closed shadow DOM',async()=>{
    const text=corpus.text.join(' | ');
    await send({type:'data',body:JSON.stringify({events:[{tStartMs:0,dDurationMs:10000,segs:[{utf8:text}]}]})});
    const actual=await isolated('({text:__shadow.querySelector(".text").textContent,active:__shadow.querySelectorAll("img,script,svg,iframe,a,form,math").length})');
    assert.equal(actual.active,0);assert.equal(actual.text,text);
    assert.equal(await page.evaluate(()=>globalThis.pwned),undefined);assert.deepEqual(requests,[]);
  });
  await check('forged origins/sources/keys and privileged-looking page commands are ignored',async()=>{
    const before=await isolated('__parseCalls');
    await page.evaluate(()=>{
      const data={channel:'yss:page:v1',videoId:'abcdefghijk',key:'security',type:'data',body:'{"events":[]}'};
      window.dispatchEvent(new MessageEvent('message',{source:window,origin:'https://evil.invalid',data}));
      window.dispatchEvent(new MessageEvent('message',{source:null,origin:location.origin,data}));
      window.dispatchEvent(new MessageEvent('message',{source:window,origin:location.origin,data:{get channel(){throw Error('Untrusted message getter executed');}}}));
      window.postMessage({...data,key:'wrong'},location.origin);
      window.postMessage({...data,type:'settings:save',offset:123},location.origin);
      window.postMessage({...data,type:'power:set',enabled:false},location.origin);
      document.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyX',bubbles:true}));
      document.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyX',bubbles:true}));
    });
    await page.waitForTimeout(50);assert.equal(await isolated('__parseCalls'),before);assert.deepEqual(await isolated('__writes'),[]);
    assert.equal(await isolated(`(()=>{let response=false;for(const f of __listeners)f({type:'offset',videoId:'abcdefghijk',value:42},{id:'evil'},()=>response=true);return response;})()`),false);
    assert.equal(await isolated(`(()=>{let response=false;for(const f of __listeners)f({type:'offset',videoId:'abcdefghijk',value:42},{id:'fixture-extension',tab:{id:1},url:location.href},()=>response=true);return response;})()`),false);
  });
  await check('cyclic diagnostics and BigInt never reach JSON serialization',async()=>{
    await page.evaluate(()=>{const diagnostic={n:1n};diagnostic.self=diagnostic;window.postMessage({channel:'yss:page:v1',videoId:'abcdefghijk',key:'security',type:'state',selected:true,diagnostic},location.origin);});
    await page.waitForTimeout(30);assert.equal(errors.length,0);assert.ok((await isolated('document.querySelector(".yss-host").dataset.yssStatus')).length<2048);
  });
  await check('message flood coalesces parsing and never writes settings',async()=>{
    await page.waitForTimeout(1100);const before=await isolated('__parseCalls');
    await page.evaluate(()=>{for(let i=0;i<200;i++)window.postMessage({channel:'yss:page:v1',videoId:'abcdefghijk',key:'security',type:'data',body:JSON.stringify({events:[{tStartMs:0,segs:[{utf8:`flood ${i}`}]}]})},location.origin);});
    await page.waitForTimeout(650);const delta=await isolated('__parseCalls')-before;
    assert.ok(delta>=1&&delta<=2,`parse calls=${delta}`);assert.deepEqual(await isolated('__writes'),[]);
  });
  await check('oversized page payload is ignored and shutdown defeats late messages',async()=>{
    const before=await isolated('__parseCalls');await send({type:'data',body:' '.repeat(8*1024*1024+1)});assert.equal(await isolated('__parseCalls'),before);
    await isolated('__YSSContent.dispose()');
    await send({type:'state',selected:true});await send({type:'data',body:'{"events":[]}'});
    assert.equal(await isolated('document.querySelector(".yss-host")'),null);assert.equal(await isolated('__parseCalls'),before);
  });
  const popup=await context.newPage();
  await popup.addInitScript(rows=>{
    const state={ok:true,enabled:true,ready:true,videoId:'abcdefghijk',offset:1,step:0.5,message:'safe',trackLabel:'<img src=x onerror=globalThis.pwned=true>',transcriptRevision:'security',transcriptCount:rows.length,activeRowIds:[]};
    globalThis.chrome={runtime:{sendMessage:async()=>({ok:true,enabled:true})},tabs:{query:async()=>[{id:1}],sendMessage:async(_,request)=>({...state,...(request.type==='transcript'?{rows}:{})})}};
  },[...corpus.text.map((text,i)=>({id:i+1,start:i,end:i+1,text})),{id:100,start:100,end:101,text:'a'.repeat(20000)}]);
  await popup.goto('https://popup.fixture/popup.html');
  await check('popup transcript, labels and search never create active HTML or requests',async()=>{
    await popup.waitForSelector('button.cue');
    assert.equal(await popup.locator('#transcript-list img, #transcript-list svg, #transcript-list script, #transcript-list iframe, #track-label img').count(),0);
    await popup.locator('#search').fill('<img');await popup.waitForTimeout(160);
    assert.ok(await popup.locator('#transcript-list mark').count()>0);assert.equal(await popup.locator('#transcript-list img').count(),0);
    await popup.locator('#search').fill('a');await popup.waitForTimeout(160);
    assert.ok(await popup.locator('#transcript-list mark').count()<=5000);
    assert.equal(await popup.evaluate(()=>globalThis.pwned),undefined);assert.deepEqual(requests,[]);
  });
  await check('no uncaught browser errors throughout the security suite',async()=>assert.deepEqual(errors,[]));
  fs.mkdirSync(path.join(root,'.local','artifacts'),{recursive:true});
  fs.writeFileSync(path.join(root,'.local','artifacts','security-browser-results.json'),JSON.stringify({chromium:browser.version(),xmlMutations:3000,results},null,2)+'\n');
})().then(async()=>{clearTimeout(deadline);await browser?.close();},async error=>{console.error(error);clearTimeout(deadline);await browser?.close();process.exitCode=1;});
