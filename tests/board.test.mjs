import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const logic=html.match(/<script id="logic">([\s\S]*?)<\/script>/)[1];
const {readBoard,fromLink,toLink,isOld,writeReply,COLOURS,EXAMPLE,INSTRUCTION,SAY}=
  new Function(logic+'\nreturn {readBoard,fromLink,toLink,isOld,writeReply,COLOURS,EXAMPLE,INSTRUCTION,SAY};')();
const one=text=>{const dots=readBoard(text);assert.equal(dots.length,1);return dots[0];};

test('three marks sort lines into needs, doing and done',()=>{
  const dot=one('Bee, yellow, 2026-12-25 14:30\n? Send the letter? [Send / Not yet]\n? Sign in to the bank\n~ Comparing flats\n. Moved the standup');
  assert.equal(dot.name,'Bee');
  assert.equal(dot.colour,'yellow');
  assert.equal(dot.time,new Date(2026,11,25,14,30).getTime());
  assert.deepEqual(dot.needs,[{text:'Send the letter?',answers:['Send','Not yet']},{text:'Sign in to the bank',answers:[]}]);
  assert.deepEqual([dot.doing,dot.done],[['Comparing flats'],['Moved the standup']]);
});

test('a board survives what chat apps do to text',()=>{
  const clean=one('Bee, yellow\n? Send it?\n~ Reading\n. Done it');
  for(const text of [
    'Here is your board:\n\n```\nBee, yellow\n? Send it?\n~ Reading\n. Done it\n```\nLet me know!',
    '# Bee, yellow\n- ? Send it?\n- ~ Reading\n- . Done it',
    '**Bee, yellow:**\r\n1. ? Send it?\r\n2. ~ Reading\r\n3. . Done it',
    'Bee, yellow\n\n?Send it?\n\n~Reading\n\n.Done it'
  ])assert.deepEqual(one(text),clean,text);
});

test('a wrapped line continues the one above, chat around the board does not',()=>{
  const dot=one('Bee, yellow\n? Pick a seat for the long\nflight home [Aisle / Window]\n\nTell me if you want more detail.');
  assert.deepEqual(dot.needs,[{text:'Pick a seat for the long flight home',answers:['Aisle','Window']}]);
});

test('several dots: the ones that need you come first, the rest keep their order',()=>{
  const dots=readBoard('Iggy, pink\n~ Drafting\nTodd, green\n? Which flight?\nFelipe, blue\n. Sorted the photos');
  assert.deepEqual(dots.map(dot=>[dot.name,dot.colour]),[['Todd','green'],['Iggy','pink'],['Felipe','blue']]);
});

test('works in Russian, including colour names in any form',()=>{
  const dot=one('Пчёлка, жёлтая\n? Отправить письмо? [Да / Нет]\n~ Сравниваю квартиры');
  assert.deepEqual([dot.name,dot.colour,dot.needs[0].answers],['Пчёлка','yellow',['Да','Нет']]);
  for(const [word,colour] of [['желтый','yellow'],['голубой','blue'],['зелёная','green'],['фиолетовый','purple'],['розовая','pink']])
    assert.equal(one(`Точка, ${word}\n~ x`).colour,colour);
});

test('a dot without a colour always gets the same one, and a board without a name still opens',()=>{
  assert.equal(one('Alfred\n~ x').colour,one('Alfred\n~ y').colour);
  assert.ok(COLOURS[one('Alfred\n~ x').colour]);
  assert.equal(one('? Approve?').name,'');
  assert.equal(one('Here is everything you asked for:\n? Approve?').name,'');
});

test('ordinary text is not a board',()=>{
  for(const text of ['','start','Hello, how are you?','Bee, yellow','?\n~\n.','```\n```'])assert.deepEqual(readBoard(text),[],text);
});

test('an impossible or missing time is ignored, an old board is recognised',()=>{
  for(const time of ['2026-02-31 10:00','2026-13-01 10:00','2026-12-25 25:00','yesterday'])assert.equal(one(`Bee, ${time}\n~ x`).time,null,time);
  const dot=one('Bee, 2026-12-25 14:30\n~ x'),hour=3600e3;
  assert.equal(isOld(dot,dot.time+24*hour),false);
  assert.equal(isOld(dot,dot.time+24*hour+1),true);
  assert.equal(isOld(one('Bee\n~ x'),Date.now()),false);
});

test('a link carries the board unchanged and tolerates hand-made or doubly encoded ones',()=>{
  const text='Пчёлка, жёлтая, 2026-12-25 14:30\n? 100% + tax? [Yes / No]\n. Read "a & b" #1',page='https://example.test/';
  const link=toLink(page,text);
  assert.match(link,/^https:\/\/example\.test\/#[\w%+.~!*'()-]+$/);
  assert.equal(fromLink(new URL(link).hash),text);
  assert.equal(fromLink('#'+encodeURIComponent(encodeURIComponent(text))),text);
  assert.deepEqual(one(fromLink('#Bee,+yellow%0A?+Send+it?+[Send+/+Not+yet]%0A.+Read+50%+of+it')).needs[0].answers,['Send','Not yet']);
});

test('huge input is cut, not followed',()=>{
  const dots=readBoard(Array.from({length:40},(_,i)=>`Dot${i}\n? ${'x'.repeat(50)} [a/b/c/d/e/f]`).join('\n'));
  assert.ok(dots.length<=12);
  assert.equal(dots[0].needs[0].answers.length,4);
  assert.ok(readBoard('Bee\n'+'~ y\n'.repeat(50000))[0].doing.length<=60);
});

test('the reply repeats each question, so the dot knows what was answered',()=>{
  const dot=one('Bee\n? Send it?\n? Which seat?');
  assert.equal(writeReply(dot,new Map([[dot.needs[0],'Send'],[dot.needs[1],'Aisle']]),SAY.en),'Send it?\nMy answer: Send\n\nWhich seat?\nMy answer: Aisle');
});

test('both languages say the same things, and their examples and instructions contain valid boards',()=>{
  assert.deepEqual(Object.keys(SAY.ru).sort(),Object.keys(SAY.en).sort());
  for(const language of ['en','ru']){
    const example=one(EXAMPLE[language]);
    assert.deepEqual([example.needs.length,example.doing.length,example.done.length,example.colour],[2,2,2,'yellow']);
    const instruction=INSTRUCTION[language]('https://example.test/');
    assert.match(instruction,/https:\/\/example\.test\/#/);
    const sample=one(instruction.split('\n\n').find(part=>readBoard(part).some(dot=>dot.time)));
    assert.deepEqual([sample.needs.length,sample.doing.length,sample.done.length],[1,1,1]);
    assert.equal(sample.needs[0].answers.length,2);
  }
});
