import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {policy} from '../tools/seal.mjs';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const html=read('index.html');

test('the page may run only its own code and talk only to its own address',()=>{
  const csp=html.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/)[1];
  assert.equal(csp,policy(html),'index.html changed: run node tools/seal.mjs');
  assert.doesNotMatch(csp,/unsafe|\*|https?:/);
});

test('the page loads nothing and never builds HTML from text',()=>{
  assert.doesNotMatch(html,/<(?:script|img|iframe|link)[^>]+(?:src|href)="(?!data:)/);
  assert.doesNotMatch(html,/@import|url\(/);
  assert.doesNotMatch(html,/innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\b|new Function/);
  assert.doesNotMatch(html,/localStorage|sessionStorage|document\.cookie|sendBeacon|XMLHttpRequest/);
});

test('the read me files show the same instruction as the page',()=>{
  const {INSTRUCTION}=new Function(html.match(/<script id="logic">([\s\S]*?)<\/script>/)[1]+'\nreturn {INSTRUCTION};')();
  const page='https://shubindenis.github.io/dotboard/';
  assert.ok(read('README.md').includes(INSTRUCTION.en(page)));
  assert.ok(read('README.ru.md').includes(INSTRUCTION.ru(page)));
});
