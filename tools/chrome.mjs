// A small driver for headless Chrome over its debugging protocol, so the tests need no packages.
import {spawn} from 'node:child_process';
import {existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import http from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const root=new URL('../',import.meta.url);
export const chromePath=[process.env.CHROME,'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium','/usr/bin/chromium-browser'].find(path=>path&&existsSync(path));

// Serves index.html as is, plus whatever extra files or page changes a test asks for.
export async function serve(files={},change=html=>html){
  const requests=[];
  const server=http.createServer((request,response)=>{
    const path=request.url.split('?')[0];
    requests.push(request.url);
    if(path==='/')response.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(change(readFileSync(new URL('index.html',root),'utf8')));
    else if(files[path]!==undefined)response.writeHead(200,{'Content-Type':'text/plain; charset=utf-8'}).end(files[path]);
    else response.writeHead(404).end();
  });
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  return {url:`http://127.0.0.1:${server.address().port}/`,files,requests,close:()=>{server.close();server.closeAllConnections();}};
}

export async function launch(){
  const profile=mkdtempSync(join(tmpdir(),'dotboard-chrome-'));
  const child=spawn(chromePath,['--headless=new','--remote-debugging-port=0',`--user-data-dir=${profile}`,'--no-first-run','--no-default-browser-check',
    '--disable-extensions','--disable-background-networking','--disable-component-update','--disable-sync','--hide-scrollbars',
    '--use-mock-keychain','--password-store=basic','--window-size=2000,3200','--disable-gpu',...(process.env.CI?['--no-sandbox']:[]),'about:blank'],{stdio:['ignore','ignore','pipe']});
  const address=await new Promise((done,fail)=>{
    let text='';
    child.stderr.on('data',part=>{text+=part;const found=/DevTools listening on (ws:\S+)/.exec(text);if(found)done(found[1]);});
    child.on('error',fail);
    child.on('exit',()=>fail(Error('Chrome closed before it was ready: '+text.slice(-300))));
  });
  const socket=new WebSocket(address),waiting=new Map(),listeners=new Set();
  await new Promise((done,fail)=>{socket.onopen=done;socket.onerror=fail;});
  let last=0;
  socket.onmessage=({data})=>{
    const message=JSON.parse(data);
    if(!message.id){for(const listener of listeners)listener(message);return;}
    const {done,fail}=waiting.get(message.id);
    waiting.delete(message.id);
    if(message.error)fail(Error(message.error.message));else done(message.result);
  };
  const send=(method,params={},sessionId)=>new Promise((done,fail)=>{waiting.set(++last,{done,fail});socket.send(JSON.stringify({id:last,method,params,sessionId}));});

  async function open(url,{width=390,height=844,scale=1,dark=false,motion=false,language='en-US',before=''}={}){
    const {targetId}=await send('Target.createTarget',{url:'about:blank'});
    const {sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
    const cdp=(method,params)=>send(method,params,sessionId),problems=[];
    listeners.add(message=>{
      if(message.sessionId!==sessionId)return;
      if(message.method==='Runtime.exceptionThrown')problems.push(message.params.exceptionDetails.exception?.description||message.params.exceptionDetails.text);
      if(message.method==='Log.entryAdded'&&message.params.entry.level==='error')problems.push(message.params.entry.text);
    });
    for(const domain of ['Page','Runtime','Log'])await cdp(domain+'.enable');
    const {userAgent}=await send('Browser.getVersion');
    await cdp('Emulation.setUserAgentOverride',{userAgent,acceptLanguage:language});
    await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:scale,mobile:width<600});
    await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:dark?'dark':'light'},{name:'prefers-reduced-motion',value:motion?'no-preference':'reduce'}]});
    await cdp('Emulation.setFocusEmulationEnabled',{enabled:true});
    if(before)await cdp('Page.addScriptToEvaluateOnNewDocument',{source:before});
    await send('Browser.grantPermissions',{permissions:['clipboardReadWrite','clipboardSanitizedWrite'],origin:new URL(url).origin}).catch(()=>{});
    const page={
      problems,cdp,
      async run(code){
        const {result,exceptionDetails}=await cdp('Runtime.evaluate',{expression:`(async()=>{${code}})()`,awaitPromise:true,returnByValue:true,userGesture:true});
        if(exceptionDetails)throw Error(exceptionDetails.exception?.description||exceptionDetails.text);
        return result.value;
      },
      wait:(ms=450)=>new Promise(done=>setTimeout(done,ms)),
      async go(address){
        const loaded=new Promise(done=>{const listener=message=>{if(message.sessionId===sessionId&&message.method==='Page.loadEventFired'){listeners.delete(listener);done();}};listeners.add(listener);});
        await cdp('Page.navigate',{url:address});
        await loaded;
        await page.wait();
      },
      async shot(file,{full=false}={}){
        // A tall window instead of captureBeyondViewport, which repeats tiles when several pages are shot at once.
        const size=tall=>cdp('Emulation.setDeviceMetricsOverride',{width,height:tall,deviceScaleFactor:scale,mobile:width<600});
        if(full){await size(await page.run('return document.documentElement.scrollHeight'));await page.wait(150);}
        const {data}=await cdp('Page.captureScreenshot',{format:'png'});
        if(full)await size(height);
        writeFileSync(file,Buffer.from(data,'base64'));
      },
      close:()=>send('Target.closeTarget',{targetId})
    };
    await page.go(url);
    return page;
  }
  async function close(){
    const gone=new Promise(done=>child.on('exit',done));
    await send('Browser.close').catch(()=>{});
    await gone;
    rmSync(profile,{recursive:true,force:true,maxRetries:5,retryDelay:100});
  }
  return {open,close};
}
