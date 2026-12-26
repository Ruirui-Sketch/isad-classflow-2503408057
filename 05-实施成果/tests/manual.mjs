// 在隔离的内存存储中验证手动记录工具，未填写任何个人验收数据。
import assert from 'node:assert/strict';
import {parseHTML} from './linkedom.mjs';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync('../ClassFlow-3.3-手动测试.html','utf8');
const mem=new Map();
let saved;
function open(){
 const {document}=parseHTML(source);
 const get=id=>document.getElementById(id);
 // LinkeDOM 不实现 select.value 写入，用独立标量作为模拟。
 Object.defineProperty(get('status'),'value',{writable:true,value:'0'});
 const ctx=vm.createContext({document,Blob,confirm:()=>true,setTimeout:()=>{},URL:{createObjectURL:b=>{saved=b;return 'blob:demo';}},
   localStorage:{getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)}});
 vm.runInContext(document.querySelector('script').textContent,ctx);
 return get;
}
let g=open();
assert.equal(g('nav').children.length,13);
g('save').click();assert.equal((await saved.text()).match(/未执行/g).length,13);
g('status').value='1';g('status').onchange();assert.match(g('count').textContent,/0 \/ 13/);
g('result').value='模拟 | 复核';g('proof').value='test.png';g('result').oninput();assert.match(g('count').textContent,/1 \/ 13/);
g('next').click();assert.equal(g('result').value,'');assert.match(g('lesson').textContent,/学号边界/);
g('prev').click();assert.equal(g('proof').value,'test.png');g=open();assert.equal(g('proof').value,'test.png');
g('save').click();assert.match(await saved.text(),/模拟 &#124; 复核 \| 通过 \| test.png/);
g('reset').click();assert.equal(g('proof').value,'');assert.equal(mem.size,0);
console.log('PASS V32-04 13 项默认未执行，缺证据不计入完整记录，切换、暂存、导出、清空通过。测试用内存草稿。');
