import test from 'node:test';
import assert from 'node:assert/strict';
import {parseArchiveDetail,mergeDetails,refreshArchive} from '../scripts/archive-details.mjs';
import {makeSnapshotTransport} from '../pages/static-data.js';
const e=id=>({id,timestamp:'20261220044604'});
const html=id=>'<script id="__INITIAL_DATA__" type="application/json">'+JSON.stringify({['findings.get:'+id]:{finding:{id,paper_id:'PMC1',paper_title:'A paper',summary:'Should omit',cross_model_verified:true},paper:{pmcid:'PMC1',title:'A paper'},reviews:[{reviewer_model:'model',verdict:'confirmed',final_severity:'high',rationale:'Should omit'}]}})+'</script>';
test('capture is matched to requested ID and only structured metadata retained',()=>{
 const d=parseArchiveDetail(html(1),e(1));assert.equal(d.reviews[0].reviewer_model,'model');assert(!JSON.stringify(d).includes('Should omit'));assert.equal(d.captured_at,'2026-12-20T04:46:04Z');assert.throws(()=>parseArchiveDetail(html(2),e(1)));
});
test('details augment existing records and are shown in static API',async()=>{
 const p={findings:[{id:1,paper_title:'Updated title',data_origin:'original'}]};
 const d=mergeDetails(p,[parseArchiveDetail(html(1),e(1))]);assert.equal(d.findings[0].paper_title,'Updated title');assert.equal(d.details[1].reviews.length,1);
 const res=await makeSnapshotTransport(d)('https://audit.science/rpc/findings.get?id=1');
 const obj=await res.json();assert.equal(obj.reviews[0].verdict,'confirmed');assert.equal(obj.finding.cross_model_verified,true);
});
test('single refresh only requests ten details and next run skips captured IDs',async()=>{
 const queue=Array.from({length:21},(_,i)=>e(i+1));const f=async url=>new Response(html(Number(url.split('/').pop())));const s={findings:[]};
 const a=await refreshArchive(s,queue,{fetcher:f,log:()=>{}});assert.equal(a.details.length,10);const next=mergeDetails(s,a.details);const b=await refreshArchive(next,queue,{fetcher:f,log:()=>{}});assert.equal(b.details.length,10);assert(!b.details.some(d=>next.details[d.id]));
});
import {refreshLiveDetails,sanitizeDetail} from '../scripts/archive-details.mjs';
test('live detail batches are bounded, remove prose and preserve historical archive link',async()=>{
 const prior=mergeDetails({findings:Array.from({length:12},(_,i)=>({id:i+1}))},[parseArchiveDetail(html(1),e(1))]);
 const fetcher=async url=>{const id=Number(new URL(url).searchParams.get('id'));return Response.json({finding:{id,paper_title:'Current title',summary:'private prose'},paper:{pmcid:'PMC1'},reviews:[{reviewer_model:'model',verdict:'confirmed',rationale:'omit'}]})};
 const a=await refreshLiveDetails(prior,{fetcher,log:()=>{},now:new Date('2026-12-28T14:00:00Z')});
 assert.equal(a.details.length,10); assert(!JSON.stringify(a).includes('private prose'));
 const next=mergeDetails(prior,a.details);assert.equal(next.details[1].source_origin,'original');assert.match(next.details[1].archive_capture,/web\.archive\.org/);assert.equal(next.findings.find(r=>r.id===1).paper_title,'Current title');
 const b=await refreshLiveDetails(next,{fetcher,log:()=>{}});assert.equal(b.details.length,2);
});
