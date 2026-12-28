import {readFile,writeFile,mkdir,rename,copyFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const SOURCE='https://audit.science';
const PREVIOUS='https://auditsciencemirror.hisiragi.site/pages/data.json';
const MAX_RECORDS=7500, PAGE_SIZE=20, MAX_BYTES=15_000_000;
const recordKeys='id paper_id paper_title paper_doi journal_canonical venue_tier field_canonical year citations effective_verdict effective_severity issue_type category_canonical conclusion_impact impact_grade impact_score has_visual_proof is_retracted has_correction has_expression_of_concern is_on_pubpeer created_at'.split(' ');
const overviewKeys='total_papers total_findings confirmed_findings confirmed_critical confirmed_high confirmed_medium_low grade_s_a_papers'.split(' ');
const scoreKeys='journal audited_papers total_confirmed_papers total_confirmed_findings corrected_papers retracted_papers open_full_papers'.split(' ');
const scoreSummary='total_audited_papers total_confirmed_papers total_confirmed_findings total_journals'.split(' ');
const pipelineKeys='total_candidates scanned_total pending_total claimed_total failed_total scanned_last_1h scanned_last_24h'.split(' ');
const pick=(obj,keys)=>Object.fromEntries(keys.filter(k=>obj?.[k]!==undefined&&['string','number','boolean'].includes(typeof obj[k])).map(k=>[k,typeof obj[k]==='string'?obj[k].slice(0,2500):obj[k]]));
const date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))?v:null;
const validId=x=>Number.isSafeInteger(Number(x?.id))&&Number(x.id)>0;
export function cleanRecord(x,stamp){const r=pick(x,recordKeys);r.id=Number(r.id);r.retrieved_at=date(stamp);return r}
export function validSnapshot(x){
 if(!x||x.source!==SOURCE+'/'||!date(x.updated_at)||!Array.isArray(x.findings)||x.findings.length>MAX_RECORDS||!x.findings.every(validId))throw Error('Invalid previous snapshot');
 return x
}
const n=(x,fallback=0)=>Number.isFinite(Number(x))?Number(x):fallback;
async function jsonFetch(url,fetcher=fetch){
 const response=await fetcher(url,{headers:{Accept:'application/json','User-Agent':'AuditScienceGlobalViewer/1.0 (public metadata; contact: https://github.com/hisiragi/audit-science-multilingual)'},redirect:'error',signal:AbortSignal.timeout(22000)});
 if(!response.ok)throw Error('HTTP '+response.status+' '+new URL(url).pathname);
 const length=Number(response.headers?.get('content-length'));if(length>MAX_BYTES)throw Error('Response too large');
 const text=await response.text();if(text.length>MAX_BYTES)throw Error('Response too large');return JSON.parse(text)
}
function rpc(method,qs,fetcher){return jsonFetch(SOURCE+'/rpc/'+method+(qs?'?'+new URLSearchParams(qs):''),fetcher)}
function checkList(d){if(!d||!Array.isArray(d.items)||d.items.length===0||d.items.length>100||!d.items.every(validId)||!Number.isInteger(n(d.total_pages))||n(d.total_pages)<1)throw Error('Unexpected findings response');return d;}
function sanitizeScore(d){
 if(!d||!Array.isArray(d.journals)||!d.summary)throw Error('Invalid scorecard');
 return {generated_at:date(d.generated_at),summary:pick(d.summary,scoreSummary),journals:d.journals.slice(0,250).map(x=>pick(x,scoreKeys))}
}
export async function refresh(previous,{fetcher=fetch,now=new Date(),log=console.log}={}){
 validSnapshot(previous);const stamp=now.toISOString();
 // Three bounded reading requests per run (at most one extra scorecard request every six hours).
 // Latest page ensures timely additions; a rolling crawl converges on all publicly listed metadata without
 // downloading the entire data set every 10 minutes.
 const [overviewResult,latestResult]=await Promise.allSettled([
  rpc('stats.overview',null,fetcher),rpc('findings.list',null,fetcher)
 ]);
 let latest,homeOverview=null;
 if(latestResult.status==='fulfilled')latest=checkList(latestResult.value);
 else {
  // The ordinary upstream homepage embeds the same default public metadata for its own first screen.
  // A single public page request is a low-load fallback for a temporarily unavailable RPC, not a bulk crawl.
  try{
   const response=await fetcher(SOURCE+'/',{headers:{Accept:'text/html','User-Agent':'AuditScienceGlobalViewer/1.0'},redirect:'error',signal:AbortSignal.timeout(18000)});
   if(!response.ok)throw Error('Homepage HTTP '+response.status);
   const text=await response.text();if(text.length>2_500_000)throw Error('Homepage too large');
   const match=text.match(/<script id="__INITIAL_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
   if(!match)throw Error('No metadata embedded in homepage');
   const data=JSON.parse(match[1]);latest=checkList(data['findings.list:default']);homeOverview=data['stats.overview'];
   log('Using public homepage metadata; full list RPC unavailable');
  }catch(e){
   if(overviewResult.status==='fulfilled'&&Number.isFinite(overviewResult.value?.total_papers)) {
    log('Findings retained; overview updated only.');
    return {...previous,overview:pick(overviewResult.value,overviewKeys),mirror:{...previous.mirror,overview_updated_at:stamp,latest_checked_at:stamp}};
   }
   throw Error('Latest findings and overview unavailable; keep previous deployed site: '+e.message)
  }
 }
 const totalPages=Math.min(400,Math.max(1,n(latest.total_pages,1))), total=n(latest.total);
 const priorCursor=Math.floor(n(previous.mirror?.next_page,2));
 // page 1 is already refreshed every run; then scan one further page.
 const cursor=totalPages===1?1:Math.max(2,Math.min(totalPages,priorCursor));
 let scanned=latest, rollingOkay=true;
 if(cursor>1){try{scanned=checkList(await rpc('findings.list',{page:String(cursor)},fetcher))}catch(e){rollingOkay=false;log('Rolling page retained: '+e.message)}}
 const cycleId=date(previous.mirror?.cycle_started_at)??stamp;
 const old=previous.findings.map(x=>cleanRecord(x,date(x.retrieved_at)??previous.updated_at));
 const records=new Map(old.map(r=>[r.id,r]));
 for(const x of [...latest.items,...(rollingOkay?scanned.items:[])])records.set(Number(x.id),cleanRecord(x,stamp));
 const completed=rollingOkay&&(cursor>=totalPages);
 // Remove records not seen in this completed pass only after a full sweep. Keep latest so changes at the
 // start of the list are not discarded. The stale time is explicit on each record.
 let findings=[...records.values()];
 if(completed) findings=findings.filter(r=>Date.parse(r.retrieved_at??0)>=Date.parse(cycleId));
 findings.sort((a,b)=>n(b.impact_score)-n(a.impact_score)||n(b.citations)-n(a.citations)||b.id-a.id);
 findings=findings.slice(0,MAX_RECORDS);
 let pipeline=previous.pipeline?{generated_at:date(previous.pipeline.generated_at),totals:pick(previous.pipeline.totals,pipelineKeys)}:null;
 let pipelineChecked=date(previous.mirror?.pipeline_checked_at);
 if(!pipelineChecked||now-Date.parse(pipelineChecked)>=6*3600_000){
  pipelineChecked=stamp;try{const data=await rpc('stats.pipeline',null,fetcher);if(!data?.totals)throw Error('Invalid pipeline');pipeline={generated_at:date(data.generated_at),totals:pick(data.totals,pipelineKeys)}}catch(e){log('Pipeline retained: '+e.message)}
 }
 let scorecard=previous.scorecard?sanitizeScore(previous.scorecard):null;
 let scorecardUpdated=date(previous.mirror?.scorecard_updated_at)??date(scorecard?.generated_at);
 let scorecardChecked=date(previous.mirror?.scorecard_checked_at)??scorecardUpdated;
 if(!scorecardChecked||now-Date.parse(scorecardChecked)>=6*3600_000){scorecardChecked=stamp;
  try{scorecard=sanitizeScore(await rpc('analytics.scorecard',null,fetcher));scorecardUpdated=stamp}catch(e){log('Scorecard retained: '+e.message)}
 }
 let overview=pick(previous.overview,overviewKeys),overviewUpdated=date(previous.mirror?.overview_updated_at)??previous.updated_at;
 if(overviewResult.status==='fulfilled'&&Number.isFinite(overviewResult.value?.total_papers)){overview=pick(overviewResult.value,overviewKeys);overviewUpdated=stamp}
 else if(Number.isFinite(homeOverview?.total_papers)){overview=pick(homeOverview,overviewKeys);overviewUpdated=stamp}
 else log('Overview retained; original unavailable');
 const result={source:SOURCE+'/',updated_at:stamp,overview,findings,scorecard,pipeline,mirror:{next_page:rollingOkay?(completed?2:cursor+1):cursor,cycle_started_at:completed?stamp:cycleId,total_pages:totalPages,source_total:total,overview_updated_at:overviewUpdated,scorecard_updated_at:scorecardUpdated,scorecard_checked_at:scorecardChecked,pipeline_checked_at:pipelineChecked,completed_cycles:n(previous.mirror?.completed_cycles)+(completed?1:0),latest_checked_at:stamp}};
 log('Saved '+result.findings.length+' / '+total+' public metadata records; next page '+result.mirror.next_page);
 return result;
}
export async function buildPages(snapshot,out='site-build'){
 validSnapshot(snapshot);await mkdir(out+'/pages',{recursive:true});await mkdir(out+'/src',{recursive:true});
 for(const f of ['index.html','robots.txt','.nojekyll','pages/app.js','pages/static-data.js','src/worker.js','src/i18n.js','src/style.js'])await copyFile(f,out+'/'+f);
 // GitHub Actions custom domains are controlled by settings; preserve CNAME when available.
 try{await copyFile('CNAME',out+'/CNAME')}catch{}
 await writeFile(out+'/pages/data.json',JSON.stringify(snapshot)+'\n');
}
async function main(){
 let seed=validSnapshot(JSON.parse(await readFile('pages/data.json','utf8'))), previous=seed;
 try{
  const remote=validSnapshot(await jsonFetch(PREVIOUS+'?t='+Date.now()));
  if(Date.parse(remote.updated_at)>=Date.parse(seed.updated_at))previous=remote;
 }catch(e){throw Error('Previous deployed snapshot unavailable; refusing to reset archive. '+e.message)}
 // If latest data cannot be obtained, exit nonzero so deploy never replaces a working site with stale seed.
 const updated=await refresh(previous);
 await buildPages(updated);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await main();
