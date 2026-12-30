import test from 'node:test';
import assert from 'node:assert/strict';
import {refresh,cleanRecord} from '../scripts/refresh-pages.mjs';
const stamp='2026-12-28T13:00:00.000Z', now=new Date('2026-12-28T13:10:00Z');
const r=id=>({id,paper_id:'PMC'+id,paper_title:'Paper '+id,summary:'Do not store report prose',visual_proofs:[{url:'https://example.com/image.jpg'}],effective_severity:'critical'});
const seed={source:'https://audit.science/',updated_at:stamp,overview:{total_papers:100},findings:[cleanRecord(r(1),stamp)],scorecard:null,pipeline:null};
function fixture({failLatest=false,failRolling=false,totalPages=3}={}){
 const requests=[];const f=async url=>{const u=new URL(url);assert.equal(u.origin,'https://audit.science');requests.push(u);switch(u.pathname){
 case '/rpc/stats.overview':return Response.json({total_papers:101,confirmed_findings:90,featured_findings:[r(2)]});
 case '/rpc/findings.list':{const page=Number(u.searchParams.get('page')??1);if((page===1&&failLatest)||(page>1&&failRolling))return new Response(null,{status:503});return Response.json({items:page===1?[r(3),r(4)]:[r(page*10)],total:100,total_pages:totalPages})}
 case '/rpc/stats.pipeline':return new Response(null,{status:503});
 case '/rpc/analytics.scorecard':return Response.json({generated_at:stamp,summary:{total_audited_papers:101},journals:[{journal:'Test',audited_papers:5,private_report:'omit'}]});
 default:throw Error('Unknown request');}};
 return {f,requests};
}
test('refresh latest and rolling metadata with strict allowlist',async()=>{const {f,requests}=fixture();const next=await refresh(seed,{fetcher:f,now,log:()=>{}});assert.equal(next.mirror.next_page,3);assert.equal(next.findings.length,4);assert.equal(next.mirror.source_total,100);assert.equal(next.overview.total_papers,101);assert(!JSON.stringify(next).includes('Do not store'));assert(!JSON.stringify(next).includes('image.jpg'));assert(!JSON.stringify(next).includes('private_report'));assert.equal(requests.filter(x=>x.pathname==='/rpc/findings.list').length,2);});
test('failed latest fetch preserves findings but updates verified overview',async()=>{const {f}=fixture({failLatest:true});const d=await refresh(seed,{fetcher:f,now,log:()=>{}});assert.deepEqual(d.findings,seed.findings);assert.equal(d.updated_at,seed.updated_at);assert.equal(d.overview.total_papers,101);assert.equal(d.mirror.overview_updated_at,now.toISOString());});
test('all source routes unavailable keeps old deployment',async()=>{await assert.rejects(refresh(seed,{fetcher:async()=>new Response(null,{status:503}),now,log:()=>{}}),/keep previous/);});
test('rolling error leaves cursor unchanged',async()=>{const {f}=fixture({failRolling:true});const next=await refresh(seed,{fetcher:f,now,log:()=>{}});assert.equal(next.mirror.next_page,2);assert(next.findings.some(x=>x.id===1));});
test('completed sweep removes records not seen; next cycle begins at 2',async()=>{const {f}=fixture({totalPages:2});const next=await refresh(seed,{fetcher:f,now,log:()=>{}});assert.equal(next.mirror.completed_cycles,1);assert.equal(next.mirror.next_page,2);assert(!next.findings.some(x=>x.id===1));});
test('scorecard and pipeline are not fetched each ten minutes',async()=>{const a=fixture();const next=await refresh(seed,{fetcher:a.f,now,log:()=>{}});const b=fixture();await refresh(next,{fetcher:b.f,now:new Date(now.getTime()+600000),log:()=>{}});assert(!b.requests.some(x=>x.pathname.includes('scorecard')||x.pathname.includes('pipeline')));});
import {refreshColleague,mergeSnapshots} from '../scripts/refresh-pages.mjs';
test('collaborator mirror progress uses capture date, parallel distinct pages, excludes report prose', async()=>{
 const stamp='2026-12-28T13:05:00Z';const seen=[];
 const f=async url=>{const u=new URL(url);assert.equal(u.origin,'https://jimoto-llm.org');if(u.pathname.endsWith('/snapshot'))return Response.json({timestamp:stamp,state:'stale',data:{'stats.overview':{total_papers:102},'findings.list:default':{items:[r(1)],total:400}}});const page=Number(u.searchParams.get('page'));seen.push(page);return Response.json({page,page_size:100,total_pages:4,items:[r(20+page)],total:400});};
 const x=await refreshColleague(seed,{fetcher:f,log:()=>{}});
 assert.equal(x.updated_at,stamp);assert.equal(x.mirror.colleague_state,'stale');assert.equal(x.mirror.colleague_pages.length,3);assert.deepEqual(seen,[1,2,3]);assert(x.findings.some(r=>r.data_origin==='jimoto'));assert(!JSON.stringify(x).includes('Do not store'));
});
test('merge older collaborator records without overwriting updated original records',()=>{
 const original={...seed,updated_at:'2026-12-28T13:20:00Z',findings:[{...r(1),paper_title:'fresh',retrieved_at:'2026-12-28T13:20:00Z',data_origin:'original'}],mirror:{overview_updated_at:'2026-12-28T13:20:00Z',source_total:100}};
 const colleague={...seed,findings:[{...r(1),paper_title:'old',retrieved_at:stamp,data_origin:'jimoto'},{...r(2),retrieved_at:stamp,data_origin:'jimoto'}],mirror:{colleague_snapshot_at:stamp,colleague_pages:[1],overview_updated_at:stamp,source_total:90}};
 const d=mergeSnapshots(original,colleague);assert.equal(d.findings.find(x=>x.id===1).paper_title,'fresh');assert.equal(d.findings.length,2);assert.equal(d.mirror.source_total,100);assert.deepEqual(d.mirror.colleague_pages,[1]);
});

function colleagueFixture(stamp, {pages=47, fail=[]}={}) {
 const seen=[];
 const f=async url=>{
  const u=new URL(url);assert.equal(u.origin,'https://jimoto-llm.org');
  if(u.pathname.endsWith('/snapshot'))return Response.json({timestamp:stamp,state:'ok',data:{'stats.overview':{total_papers:102},'findings.list:default':{items:[r(1000)],total:pages*100}}});
  const page=Number(u.searchParams.get('page'));seen.push(page);
  assert.equal(u.searchParams.get('page_size'),'100');
  if(fail.includes(page))return new Response(null,{status:503});
  return Response.json({page,page_size:100,total_pages:pages,items:[r(2000+page)],total:pages*100});
 };return {f,seen};
}
test('rolling collaborator sweep advances despite new capture on every run',async()=>{
 let previous=seed;
 for(let i=0;i<3;i++){
  const capture='2026-12-28T13:'+String(20+i).padStart(2,'0')+':00Z';
  const {f,seen}=colleagueFixture(capture);
  const next=await refreshColleague(previous,{fetcher:f,log:()=>{}});
  assert.deepEqual(seen,[3*i+1,3*i+2,3*i+3]);
  assert.equal(next.mirror.colleague_next_page,3*i+4);
  assert.equal(next.mirror.colleague_pages.length,3*i+3);
  assert.equal(next.findings.find(x=>x.id===2000+3*i+1).retrieved_at,capture);
  assert(next.findings.some(x=>x.id===1));
  // Simulate merge with official source independently advancing its own cursor.
  previous=mergeSnapshots({...previous,mirror:{...previous.mirror,next_page:50+i}},next);
  assert.equal(previous.mirror.next_page,50+i);
 }
 assert(previous.findings.some(x=>x.id===2009));
});
test('failed page is retried after later pages; completed sweep starts again on newer capture',async()=>{
 let previous=seed;
 for(const [i,expected,fail] of [[0,[1,2,3],[2]],[1,[4,5,2],[]],[2,[1,2,3],[]]]){
  const {f,seen}=colleagueFixture('2026-12-28T14:0'+i+':00Z',{pages:5,fail});
  previous=await refreshColleague(previous,{fetcher:f,log:()=>{}});
  assert.deepEqual(seen,expected);
  if(i===0)assert.deepEqual(previous.mirror.colleague_pages,[1,3]);
  if(i===1)assert.deepEqual(previous.mirror.colleague_pages,[1,2,3,4,5]);
 }
});
test('page-count shrink wraps old cursor, clips coverage and still reads at most three pages',async()=>{
 const prior={...seed,mirror:{colleague_snapshot_at:stamp,colleague_next_page:46,colleague_total_pages:47,colleague_pages:[1,2,45]}};
 const {f,seen}=colleagueFixture('2026-12-28T14:00:00Z',{pages:4});
 const next=await refreshColleague(prior,{fetcher:f,log:()=>{}});
 assert.deepEqual(seen,[3,4]);assert.deepEqual(next.mirror.colleague_pages,[1,2,3,4]);assert(next.mirror.colleague_next_page<=4);
});
