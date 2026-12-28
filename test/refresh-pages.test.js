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
