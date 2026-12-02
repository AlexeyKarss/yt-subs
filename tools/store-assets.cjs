/* Native SVG/HTML artwork and unmodified screenshots of the real installed popup. */
const fs=require('node:fs'),path=require('node:path');
const {chromium}=process.env.YSS_NODE_MODULES?require(require.resolve('playwright',{paths:[process.env.YSS_NODE_MODULES]})):require('playwright');
const root=path.join(__dirname,'..'),out=path.join(root,'store','assets'),icons=path.join(root,'extension','icons');
const data=file=>'data:image/png;base64,'+fs.readFileSync(file).toString('base64');
(async()=>{
  fs.mkdirSync(icons,{recursive:true});fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:'chromium',headless:true,...(process.env.YSS_CHROMIUM?{executablePath:process.env.YSS_CHROMIUM}:process.env.YSS_CHROME?{executablePath:process.env.YSS_CHROME}:{})});
  try{
    const page=await browser.newPage({deviceScaleFactor:1});
    for(const size of [16,32,48,128]){
      await page.setViewportSize({width:size,height:size});
      await page.setContent('<style>body{margin:0}svg{display:block;width:100%;height:100%}</style>'+fs.readFileSync(path.join(root,'assets/icon.svg'),'utf8'));
      await page.screenshot({path:path.join(icons,`icon-${size}.png`),omitBackground:true});
    }
    fs.copyFileSync(path.join(icons,'icon-128.png'),path.join(out,'store-icon-128.png'));
    if(process.argv.includes('--icons-only'))return;
    const icon=data(path.join(icons,'icon-128.png'));
    const captures=path.join(root,'.local/artifacts/installed');
    const shots=[
      ['01-sync','Субтитры —<br>в нужный момент.','Сдвигайте дорожку, не перематывая видео.','Z / X · Точное смещение · Память 10 роликов'],
      ['02-search','Найдите<br>нужные слова.','Поиск по дорожке и подтверждение<br>перед изменением смещения.','Весь текст · Поиск · Текущая реплика'],
      ['03-align','Одна реплика.<br>Два нажатия.','Выберите фрагмент и покажите его сейчас.<br>Видео останется на месте.','Первое — выделить · Второе — совместить']
    ];
    for(const [name,title,copy,features]of shots){
      await page.setViewportSize({width:1280,height:800});
      await page.setContent(`<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;background:#11171d;color:#eef3f6;font-family:Arial,sans-serif}.brand{position:absolute;left:54px;top:34px;display:flex;align-items:center;gap:12px;font-size:19px;font-weight:700}.brand img{width:54px;height:54px}.brand small{font-size:13px;font-weight:400;color:#a6bcc4;margin-left:12px}h1{position:absolute;left:64px;top:104px;font-size:52px;line-height:1.04;letter-spacing:-1.6px;margin:0}p{position:absolute;left:64px;top:242px;font-size:21px;line-height:1.35;color:#b9ccd4;margin:0}.features{position:absolute;left:64px;top:315px;color:#84d3bd;font-size:15px}.player{position:absolute;left:64px;top:366px;width:640px;height:360px;object-fit:contain;border-radius:12px;border:1px solid #33515b}.popup{position:absolute;left:776px;top:96px;width:440px;height:600px;box-shadow:0 12px 36px #0006;outline:1px solid #46515b;border-radius:5px}.foot{position:absolute;left:64px;bottom:25px;font-size:12px;color:#8da4ad}</style><div class="brand"><img src="${icon}">YouTube Subtitle Sync<small>Chrome · локально</small></div><h1>${title}</h1><p>${copy}</p><div class="features">${features}</div><img class="player" src="${data(path.join(captures,name+'-player.png'))}"><img class="popup" src="${data(path.join(captures,name+'-popup.png'))}"><div class="foot">Демонстрационная дорожка и собственное видео · настоящий интерфейс установленного расширения</div>`);
      await page.screenshot({path:path.join(out,`${name}-1280x800.png`)});
    }
    for(const [width,height,file]of [[440,280,'promo-440x280.png'],[1400,560,'marquee-1400x560.png']]){
      const small=width===440;
      await page.setViewportSize({width,height});
      await page.setContent(`<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#11171d;color:#f1f5f7;font-family:Arial,sans-serif}img{position:absolute;left:${small?19:56}px;top:${small?14:38}px;width:${small?62:104}px}.brand{position:absolute;left:${small?83:170}px;top:${small?36:78}px;font-size:${small?15:24}px;font-weight:bold}h1{position:absolute;left:${small?32:75}px;top:${small?83:176}px;margin:0;font-size:${small?43:83}px;line-height:1.05;letter-spacing:-1px}p{position:absolute;left:${small?32:80}px;bottom:${small?22:47}px;margin:0;font-size:${small?14:24}px;color:#9bd9c7}.time{position:absolute;right:${small?25:90}px;top:${small?110:215}px;font-size:${small?27:80}px;color:#f78083;font-weight:bold}.line{position:absolute;right:${small?25:90}px;top:${small?162:335}px;width:${small?85:360}px;height:4px;background:#416269}.dot{position:absolute;left:28%;top:-5px;width:14px;height:14px;border-radius:50%;background:#83d6be}</style><img src="${icon}"><div class="brand">YouTube Subtitle Sync</div><h1>Субтитры<br>вовремя.</h1><div class="time">−20 с</div><div class="line"><div class="dot"></div></div><p>Точное смещение. Без перемотки.</p>`);
      await page.screenshot({path:path.join(out,file)});
    }
    console.log(`Store images generated in ${out}`);
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
