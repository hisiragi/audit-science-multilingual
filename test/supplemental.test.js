import test from 'node:test';
import assert from 'node:assert/strict';
import {renderSupplemental,addFindingSupplemental,addSupplementalLink} from '../pages/supplemental.js';
class Node{constructor(tag){this.tag=tag;this.children=[];this.textContent=''}append(...children){this.children.push(...children)}replaceChildren(...children){this.children=children}}
const dump=x=>JSON.stringify(x);
globalThis.document={createElement:t=>new Node(t)};
test('separate localized summaries, caveats and source links exist for six languages',()=>{
 for(const l of ['ja','en','zh','ko','es','fr']){const node=new Node('main');renderSupplemental(node,l);const out=dump(node);assert.match(out,/8726/);assert.match(out,/https:\/\/aclanthology.org/);assert.match(out,/RULER/);assert.equal(node.children.length,2);assert.equal(node.children[1].children.length,8)}
});
test('only corresponding finding receives linked supplemental report',()=>{
 const n=new Node('main');addFindingSupplemental(n,'ja','9407');assert.equal(n.children.length,0);addFindingSupplemental(n,'ja','8726');assert.match(dump(n),/指摘8726の補足調査/);const a=new Node('aside');addSupplementalLink(a,'ja');assert.match(dump(a),/#\/ja\/research/)
});
