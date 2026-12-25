import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromePath,launch,serve} from '../tools/chrome.mjs';

if(!chromePath&&process.env.CI)throw Error('Chrome is required in CI');
const skip=!chromePath&&'Chrome was not found; set CHROME to its path';
const logic=readFileSync(new URL('../index.html',import.meta.url),'utf8').match(/<script id="logic">([\s\S]*?)<\/script>/)[1];
const {toLink,EXAMPLE}=new Function(logic+'\nreturn {toLink,EXAMPLE};')();
const when=hoursAgo=>{const d=new Date(Date.now()-hoursAgo*3600e3-new Date().getTimezoneOffset()*60e3);return d.toISOString().slice(0,16).replace('T',' ');};
const press=text=>`[...document.querySelectorAll('button')].find(b=>b.textContent===${JSON.stringify(text)}).click();`;
const state=`return {title:document.querySelector('.says').textContent,mood:document.querySelector('.dot').className.split(' ')[1],
  ball:Math.round(document.querySelector('.ball').getBoundingClientRect().width),buttons:[...document.querySelectorAll('.choice')].map(b=>b.textContent),
  focus:document.activeElement.textContent,news:document.getElementById('news').textContent,start:!document.getElementById('start').hidden}`;

test.describe('the page in Chrome',{skip},()=>{
  let chrome,site;
  test.before(async()=>{site=await serve();chrome=await launch();});
  test.after(async()=>{await chrome?.close();site?.close();});
  async function visit(t,address,options){
    const page=await chrome.open(address,options);
    t.after(async()=>{await page.close();assert.deepEqual(page.problems,[]);});
    return page;
  }

  test('every answer makes the dot smaller, and the taps become one reply',async t=>{
    const page=await visit(t,site.url);
    const first=await page.run(state);
    assert.deepEqual([first.title,first.mood,first.start],['Bee needs you','asks',true]);
    assert.deepEqual(first.buttons,['Send','Not yet','Something else','Done','Not now','Something else']);
    await page.run(press('Send'));
    const second=await page.run(state);
    assert.ok(second.ball<first.ball);
    assert.deepEqual([second.focus,second.news],['Done','1 question left']);
    await page.run(press('Something else')+`const input=document.querySelector('.choices input');input.value='After lunch';input.form.requestSubmit();`);
    const third=await page.run(state);
    assert.ok(third.ball<second.ball/3);
    assert.deepEqual([third.title,third.mood,third.focus,third.news],['Bee can go on','calm','Copy answers','All answered']);
    await page.run(press('Copy answers'));
    await page.wait(200);
    assert.equal(await page.run('return navigator.clipboard.readText()'),
      'The refund letter to the airline is ready. Send it?\nMy answer: Send\n\nSign in to the bank so I can read the March statement\nMy answer: After lunch');
    assert.equal(await page.run(`return document.querySelector('.reply .hint').textContent`),'Copied. Paste it in your chat with Bee.');
    await page.run(press('Change'));
    assert.equal((await page.run(state)).ball,first.ball);
  });

  test('the tab shows the same thing: a big dot needs you, a small one does not',async t=>{
    const page=await visit(t,toLink(site.url,'Todd, green\n? Which flight? [Morning / Evening]'));
    const icon=()=>page.run(`return document.title+' '+decodeURIComponent(document.querySelector('link[rel=icon]').href).match(/ r="(\\d+)"/)[1]`);
    assert.equal(await icon(),'Todd needs you 16');
    await page.run(press('Evening'));
    assert.equal(await icon(),'Todd can go on 9');
    assert.equal((await page.run(state)).start,false);
  });

  test('a board is only ever text',async t=>{
    const attack='<img src=x onerror="window.hacked=1"><script>window.hacked=1</script>';
    const page=await visit(t,toLink(site.url,`${attack.slice(0,30)}, yellow\n? ${attack} https://evil.test [${attack.replaceAll('/','')} / No]\n~ ${attack}\n. ${attack}`));
    assert.deepEqual(await page.run(`return [window.hacked===undefined,document.querySelectorAll('#board img,#board script,#board a').length,document.querySelector('.ask').textContent.includes('<img src=x')]`),[true,0,true]);
  });

  test('nothing is requested or stored while a board is used',async t=>{
    const quiet=await serve();
    t.after(()=>quiet.close());
    const page=await visit(t,toLink(quiet.url,EXAMPLE.en));
    await page.run(press('Send')+press('Done')+press('Copy answers'));
    await page.wait(200);
    assert.deepEqual(quiet.requests,['/']);
    assert.deepEqual(await page.run('return [localStorage.length,sessionStorage.length,document.cookie]'),[0,0,'']);
  });

  test('pasted text opens a board, other text explains itself',async t=>{
    const page=await visit(t,site.url);
    const paste=text=>page.run(`document.getElementById('text').value=${JSON.stringify(text)};document.getElementById('paste').requestSubmit();`);
    await paste('Good morning!');
    assert.match(await page.run(`const wrong=document.getElementById('wrong');return wrong.hidden?'':wrong.textContent`),/no board in this text/);
    await paste('Пчёлка, жёлтая\n? Отправить письмо?');
    await page.wait(200);
    const shown=await page.run(state);
    assert.deepEqual([shown.title,shown.buttons,shown.start],['Пчёлка ждёт вас',['Да','Нет','Другое'],false]);
    assert.equal(await page.run('return document.documentElement.lang'),'ru');
  });

  test('the file works straight from a disk, and the logo leads back to the start',async t=>{
    const page=await visit(t,toLink(new URL('../index.html',import.meta.url).href,'Todd, green\n? Which flight? [Morning / Evening]'));
    assert.deepEqual([(await page.run(state)).title,(await page.run(state)).start],['Todd needs you',false]);
    await page.run(`document.querySelector('.word a').click()`);
    await page.wait(200);
    assert.deepEqual([(await page.run(state)).title,(await page.run(state)).start],['Bee needs you',true]);
  });

  test('an old board sleeps and offers no buttons',async t=>{
    const page=await visit(t,toLink(site.url,`Bee, yellow, ${when(50)}\n? Send it? [Send / Not yet]`));
    const shown=await page.run(state);
    assert.deepEqual([shown.title,shown.mood,shown.buttons],['This board is 2 days old','asleep',[]]);
    assert.match(await page.run(`return document.querySelector('.rest').textContent`),/Was waiting for you.*Send it\?/);
  });

  test('a private copy follows its file and keeps the answers already tapped',async t=>{
    const copy=await serve({'/board.txt':'Bee, yellow\n? Send it?\n? Which seat? [Aisle / Window]'},html=>html.replace('<body>','<body data-board="board.txt">'));
    t.after(()=>copy.close());
    const page=await visit(t,copy.url,{before:'window.setInterval=(tick,every)=>{window.tick=tick;window.every=every}'});
    assert.deepEqual([(await page.run(state)).title,(await page.run(state)).start,await page.run('return every')],['Bee needs you',false,60000]);
    await page.run(press('Yes')+`document.querySelector('.choice').focus();window.node=document.querySelector('.choice');`);
    await page.run('tick()');
    await page.wait(200);
    assert.equal(await page.run('return document.activeElement===window.node'),true,'an unchanged file must not disturb the page');
    copy.files['/board.txt']='Bee, yellow\n? Send it?\n? Which seat? [Aisle / Window]\n. Found the tickets';
    await page.run('tick()');
    await page.wait(400);
    assert.match(await page.run(`return document.querySelector('.given').textContent+document.querySelector('.finished').textContent`),/Send it\? Yes.*Found the tickets/);
    assert.deepEqual((await page.run(state)).buttons,['Aisle','Window','Something else']);
    copy.files['/board.txt']='';
    await page.run('tick()');
    await page.wait(200);
    assert.equal((await page.run(state)).title,'Bee needs you','an empty file must not erase the last board');
  });

  test('on every screen the dot holds all its questions and nothing sticks out',async t=>{
    const long='Bee, yellow\n'+['Pick a seat','Donaudampfschifffahrtselektrizitätenhauptbetriebswerkbauunterbeamtengesellschaft','Approve?'].map(q=>`? ${q} [Yes, please go ahead with it / No / Ask me tomorrow]`).join('\n')+'\n~ x\n. y';
    const page=await visit(t,toLink(site.url,long));
    for(const [width,height] of [[320,640],[390,844],[768,1024],[1024,768],[1280,800],[1920,1080]]){
      await page.cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});
      await page.wait(120);
      const seen=await page.run(`
        const ball=document.querySelector('.ball').getBoundingClientRect(),r=ball.width/2,x=ball.left+r,y=ball.top+r;
        const outside=[...document.querySelectorAll('.says,.ask,.choice,.eye')].filter(node=>{const b=node.getBoundingClientRect();return [[b.left,b.top],[b.right,b.top],[b.left,b.bottom],[b.right,b.bottom]].some(([px,py])=>Math.hypot(px-x,py-y)>r+1)}).map(node=>node.textContent);
        const wide=[...document.querySelectorAll('.says,.ask,.choice,.trail li')].filter(node=>node.getBoundingClientRect().right>innerWidth||node.scrollWidth>node.clientWidth+1).map(node=>node.textContent);
        dispatchEvent(new Event('resize'));dispatchEvent(new Event('resize'));
        return {outside,wide,overflow:document.documentElement.scrollWidth-innerWidth,grew:Math.round(document.querySelector('.ball').getBoundingClientRect().width-ball.width)}`);
      assert.deepEqual(seen,{outside:[],wide:[],overflow:0,grew:0},width+' px');
    }
  });

  test('buttons are large enough to tap and text is readable on every colour',async t=>{
    const page=await visit(t,toLink(site.url,['yellow','pink','blue','green','purple','orange','red'].map(c=>`${c} dot, ${c}\n? Ready?`).join('\n')));
    const seen=await page.run(`
      const light=c=>{const [r,g,b]=c.match(/\\d+/g).map(v=>v/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*r+.7152*g+.0722*b};
      return [...document.querySelectorAll('.dot')].map(dot=>[Math.round((light(getComputedStyle(dot.querySelector('.ball')).backgroundColor)+.05)/.05),Math.min(...[...dot.querySelectorAll('.choice')].map(b=>b.getBoundingClientRect().height))])`);
    assert.equal(seen.length,7);
    for(const [contrast,height] of seen){assert.ok(contrast>=7,'contrast '+contrast);assert.ok(height>=44,'height '+height);}
  });

  test('the dot swells on arrival, and stays still for people who ask for less motion',async t=>{
    const watch=`new MutationObserver(()=>{const b=document.querySelector('.ball');if(b&&!window.start)window.start=parseFloat(b.style.width)}).observe(document,{subtree:true,childList:true,attributes:true})`;
    const moving=await visit(t,site.url,{motion:true,before:watch});
    await moving.wait(700);
    assert.ok(await moving.run('return parseFloat(document.querySelector(".ball").style.width)>400'));
    assert.notEqual(await moving.run('return getComputedStyle(document.querySelector(".ball")).transitionDuration'),'0s');
    const still=await visit(t,site.url);
    assert.equal(await still.run('return getComputedStyle(document.querySelector(".ball")).transitionDuration'),'0s');
    assert.equal(await still.run('return getComputedStyle(document.querySelector(".eye")).animationName'),'none');
  });
});
