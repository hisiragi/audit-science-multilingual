import {readFile,writeFile,mkdir,copyFile,appendFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {mergeDetails,refreshArchive,refreshLiveDetails} from './archive-details.mjs';
const SOURCE='https://audit.science';
const COLLEAGUE='https://jimoto-llm.org/mirror-audit.science';
const PREVIOUS='https://auditsciencemirror.hisiragi.site/pages/data.json';
const MAX_RECORDS=7500, PAGE_SIZE=20, MAX_BYTES=35_000_000;
const recordKeys='id paper_id paper_title paper_doi journal_canonical venue_tier field_canonical year citations effective_verdict effective_severity issue_type category_canonical conclusion_impact impact_grade impact_score has_visual_proof is_retracted has_correction has_expression_of_concern is_on_pubpeer created_at cross_model_verified vlm_visual_verified'.split(' ');
const overviewKeys='total_papers total_findings confirmed_findings confirmed_critical confirmed_high confirmed_medium_low grade_s_a_papers'.split(' ');
const scoreKeys='journal audited_papers total_confirmed_papers total_confirmed_findings corrected_papers retracted_papers open_full_papers'.split(' ');
const scoreSummary='total_audited_papers total_confirmed_papers total_confirmed_findings total_journals'.split(' ');
const pipelineKeys='total_candidates scanned_total pending_total claimed_total failed_total scanned_last_1h scanned_last_24h'.split(' ');
const pick=(obj,keys)=>Object.fromEntries(keys.filter(k=>obj?.[k]!==undefined&&['string','number','boolean'].includes(typeof obj[k])).map(k=>[k,typeof obj[k]==='string'?obj[k].slice(0,2500):obj[k]]));
const date=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))?v:null;
const validId=x=>Number.isSafeInteger(Number(x?.id))&&Number(x.id)>0;
export function cleanRecord(x,stamp,origin=x?.data_origin??'original'){const r=pick(x,recordKeys);r.id=Number(r.id);r.retrieved_at=date(stamp);r.data_origin=['original','jimoto','archive','provided'].includes(origin)?origin:'original';if(r.data_origin==='archive'&&/^https:\/\/web\.archive\.org\/web\/\d{14}\/https:\/\/audit\.science\/$/.test(x.source_capture??''))r.source_capture=x.source_capture;if(r.data_origin==='provided')r.received_at=date(x.received_at);return r}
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
function checkList(d){
 if(!d||!Array.isArray(d.items))throw Error('Unexpected findings response (missing items array)');
 const items=d.items.filter(validId).slice(0,100);
 if(!items.length)throw Error('Unexpected findings response (no valid records)');
 const total=n(d.total,0),size=n(d.page_size,items.length);
 let totalPages=n(d.total_pages,0);if(!Number.isInteger(totalPages)||totalPages<1)totalPages=total>0&&size>0?Math.ceil(total/size):0;
 return {...d,items,total,total_pages:totalPages};
}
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
 let latest=null,homeOverview=null,homePartial=false;
 if(latestResult.status==='fulfilled'){try{latest=checkList(latestResult.value)}catch(e){log('RPC list: '+e.message)}}
 if(!latest) {
  try{
   const response=await fetcher(SOURCE+'/',{headers:{Accept:'text/html','User-Agent':'AuditScienceGlobalViewer/1.0'},redirect:'error',signal:AbortSignal.timeout(18000)});
   if(!response.ok)throw Error('Homepage HTTP '+response.status);
   const text=await response.text();if(text.length>2_500_000)throw Error('Homepage too large');
   const match=text.match(/<script id="__INITIAL_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
   if(!match)throw Error('No metadata embedded in homepage');
   const data=JSON.parse(match[1]);homeOverview=data['stats.overview'];
   log('Homepage metadata keys: '+Object.keys(data).join(', '));
   try{latest=checkList(data['findings.list:default']);log('Using public homepage list metadata');}
   catch(e){
    log('Homepage list: '+e.message);
    if(Array.isArray(homeOverview?.featured_findings)&&homeOverview.featured_findings.some(validId)){
      latest=checkList({items:homeOverview.featured_findings,total:0,total_pages:0});homePartial=true;log('Using homepage featured metadata only.');
    }
   }
  }catch(e){log('Homepage unavailable: '+e.message)}
 }
 if(!latest){
   const ov=overviewResult.status==='fulfilled'?overviewResult.value:homeOverview;
   if(Number.isFinite(ov?.total_papers)){
    log('Findings retained; overview updated only.');
    return {...previous,overview:pick(ov,overviewKeys),mirror:{...previous.mirror,overview_updated_at:stamp,latest_checked_at:stamp}};
   }
   throw Error('Latest findings and overview unavailable; keep previous deployed site')
 }
 const totalPages=Math.min(400,Math.max(1,n(latest.total_pages,1))), total=n(latest.total)||n(previous.mirror?.source_total,0);
 const completeList=latest.total_pages>0&&!homePartial;
 const priorCursor=Math.floor(n(previous.mirror?.next_page,2));
 // page 1 is already refreshed every run; then scan one further page.
 const cursor=totalPages===1?1:Math.max(2,Math.min(totalPages,priorCursor));
 let scanned=latest, rollingOkay=completeList;
 if(cursor>1&&completeList){try{scanned=checkList(await rpc('findings.list',{page:String(cursor)},fetcher))}catch(e){rollingOkay=false;log('Rolling page retained: '+e.message)}}
 const cycleId=date(previous.mirror?.cycle_started_at)??stamp;
 const old=previous.findings.map(x=>cleanRecord(x,date(x.retrieved_at)??(x.data_origin==='provided'?null:previous.updated_at)));
 const records=new Map(old.map(r=>[r.id,r]));
 for(const x of [...latest.items,...(rollingOkay?scanned.items:[])])records.set(Number(x.id),cleanRecord(x,stamp,'original'));
 const completed=completeList&&rollingOkay&&(cursor>=totalPages);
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
 const result={source:SOURCE+'/',updated_at:stamp,overview,findings,scorecard,pipeline,mirror:{next_page:rollingOkay?(completed?2:cursor+1):priorCursor,cycle_started_at:completed?stamp:cycleId,total_pages:totalPages,source_total:total,overview_updated_at:overviewUpdated,scorecard_updated_at:scorecardUpdated,scorecard_checked_at:scorecardChecked,pipeline_checked_at:pipelineChecked,completed_cycles:n(previous.mirror?.completed_cycles)+(completed?1:0),latest_checked_at:stamp}};
 log('Saved '+result.findings.length+' / '+total+' public metadata records; next page '+result.mirror.next_page);
 return result;
}
// The collaborator publishes a partial mirror with explicit freshness metadata. Read a small number
// of pages in parallel per scheduled run, resuming missing pages, and never label archived data as live.
export async function refreshColleague(previous,{fetcher=fetch,log=console.log}={}){
 const snap=await jsonFetch(COLLEAGUE+'/snapshot',fetcher);
 const stamp=date(snap.sections?.home?.timestamp)??date(snap.timestamp);
 if(!stamp||!snap.data||!snap.data['stats.overview'])throw Error('Collaborator snapshot unavailable');
 const state=snap.sections?.home?.state??snap.state??'unknown';
 const oldStamp=date(previous.mirror?.colleague_snapshot_at);
 const same=oldStamp===stamp;
 // A collaborator capture may change between every scheduled run. Coverage spans captures;
 // resetting on each timestamp prevents us from ever reaching older pages.
 const pageCount=v=>Math.max(1,Math.min(150,Math.floor(n(v,1))));
 const declaredTotal=n(snap.data['findings.list:default']?.total,0);
 let totalPages=pageCount(declaredTotal>0?Math.ceil(declaredTotal/100):previous.mirror?.colleague_total_pages??42);
 const done=new Set(Array.isArray(previous.mirror?.colleague_pages)?previous.mirror.colleague_pages.filter(p=>Number.isInteger(p)&&p>=1&&p<=totalPages):[]);
 let oldCursor=(Math.max(1,Math.floor(n(previous.mirror?.colleague_next_page,1)))-1)%totalPages+1;
 // Wait for a fresh capture after completing a pass; a failed page remains eligible on wrap.
 if(done.size===totalPages){
  if(same){log('Collaborator snapshot unchanged; all known pages checked');return null}
  done.clear();oldCursor=1;
 }
 const todo=[];
 for(let i=0;i<totalPages&&todo.length<3;i++){const page=(oldCursor-1+i)%totalPages+1;if(!done.has(page))todo.push(page)}
 const out=await Promise.allSettled(todo.map(page=>jsonFetch(COLLEAGUE+'/rpc/findings.list?'+new URLSearchParams({page:String(page),page_size:'100'}),fetcher)));
 const records=new Map(previous.findings.map(r=>[r.id,r]));
 const originalRecordCount=records.size;
 const touched=new Set();
 function add(item){
  if(!validId(item))return;
  const rec=cleanRecord(item,stamp,'jimoto');const old=records.get(rec.id);
  const olddate=Date.parse(old?.retrieved_at??'')||0;
  // Owner CSV only has an index; supplement it but don't replace newer, more authoritative source records.
  if(!old||old.data_origin==='provided'||Date.parse(stamp)>olddate||(!old.paper_title&&rec.paper_title)){
   if(old&&olddate>Date.parse(stamp)&&old.data_origin!=='provided')records.set(rec.id,{...rec,...old,paper_title:old.paper_title??rec.paper_title});
   else records.set(rec.id,{...old,...rec});touched.add(rec.id);
  }
 }
 for(const item of snap.data['findings.list:default']?.items??[])add(item);
 for(let i=0;i<todo.length;i++)if(out[i].status==='fulfilled'){
  try{const d=checkList(out[i].value);const page=todo[i];if(Number(d.page)!==page||Number(d.page_size)!==100)throw Error('Unexpected page/size');totalPages=pageCount(d.total_pages||totalPages);for(const item of d.items)add(item);done.add(page);}
  catch(e){log('Collaborator page '+todo[i]+': '+e.message)}
 }else log('Collaborator page '+todo[i]+' unavailable: '+out[i].reason.message);
 for(const page of done)if(page>totalPages)done.delete(page);
 const cursor=todo[todo.length-1]%totalPages+1;
 const overview=snap.data['stats.overview'];
 const priorOverview=date(previous.mirror?.overview_updated_at)??previous.updated_at;
 const sourceTotal=n(snap.data['findings.list:default']?.total,n(previous.mirror?.source_total));
 const isNewer=Date.parse(stamp)>=Date.parse(priorOverview)&&Number.isFinite(overview.total_papers);
 const added=records.size-originalRecordCount;
 log('Collaborator rolling coverage '+done.size+'/'+totalPages+'; '+added+' new IDs, '+(touched.size-added)+' existing IDs supplemented; capture '+stamp+' ('+state+')');
 return {...previous,updated_at:Date.parse(stamp)>Date.parse(previous.updated_at)?stamp:previous.updated_at,overview:isNewer?pick(overview,overviewKeys):previous.overview,findings:[...records.values()].slice(0,MAX_RECORDS),mirror:{...previous.mirror,source_total:sourceTotal,colleague_snapshot_at:stamp,colleague_state:state,colleague_next_page:cursor,colleague_total_pages:totalPages,colleague_pages:[...done].sort((a,b)=>a-b),overview_updated_at:isNewer?stamp:priorOverview}};
}
export function mergeSnapshots(original,collaborator){
 if(!original)return collaborator;
 if(!collaborator)return original;
 const records=new Map(original.findings.map(x=>[Number(x.id),x]));
 for(const c of collaborator.findings){const old=records.get(Number(c.id));const a=Date.parse(old?.retrieved_at??'')||0,b=Date.parse(c.retrieved_at??'')||0;
  if(!old||b>a||old.data_origin==='provided'&&c.data_origin!=='provided')records.set(Number(c.id),{...old,...c});
 }
 const o=Date.parse(original.mirror?.overview_updated_at??original.updated_at),c=Date.parse(collaborator.mirror?.overview_updated_at??collaborator.updated_at);
 const newer=c>o?collaborator:original;
 const findings=[...records.values()].sort((a,b)=>n(b.impact_score)-n(a.impact_score)||n(b.citations)-n(a.citations)||b.id-a.id).slice(0,MAX_RECORDS);
 return {...original,updated_at:Date.parse(collaborator.updated_at)>Date.parse(original.updated_at)?collaborator.updated_at:original.updated_at,overview:newer.overview,findings,mirror:{...collaborator.mirror,...original.mirror,colleague_snapshot_at:collaborator.mirror?.colleague_snapshot_at,colleague_state:collaborator.mirror?.colleague_state,colleague_next_page:collaborator.mirror?.colleague_next_page,colleague_total_pages:collaborator.mirror?.colleague_total_pages,colleague_pages:collaborator.mirror?.colleague_pages,source_total:newer.mirror?.source_total,overview_updated_at:newer.mirror?.overview_updated_at}};
}
export async function buildPages(snapshot,out='site-build'){
 validSnapshot(snapshot);await mkdir(out+'/pages',{recursive:true});await mkdir(out+'/src',{recursive:true});
 for(const f of ['index.html','robots.txt','.nojekyll','pages/app.js','pages/static-data.js','pages/supplemental.js','src/worker.js','src/i18n.js','src/style.js'])await copyFile(f,out+'/'+f);
 // GitHub Actions custom domains are controlled by settings; preserve CNAME when available.
 try{await copyFile('CNAME',out+'/CNAME')}catch{}
 await writeFile(out+'/pages/data.json',JSON.stringify(snapshot)+'\n');
}
async function main(){
 const seed=validSnapshot(JSON.parse(await readFile('pages/data.json','utf8')));
 const pool=JSON.parse(await readFile('pages/pool.json','utf8'));
 let remote;
 try{remote=validSnapshot(await jsonFetch(PREVIOUS+'?t='+Date.now()))}catch(e){throw Error('Previous deployed snapshot unavailable; refusing to reset archive. '+e.message)}
 const previous=Date.parse(seed.updated_at)>Date.parse(remote.updated_at)?{...remote,...seed,mirror:{...remote.mirror,...seed.mirror}}:{...remote,mirror:{...seed.mirror,...remote.mirror}};
 const records=new Map(remote.findings.map(r=>[Number(r.id),r]));
 let seedChanged=false;
 for(const r of seed.findings){
  const old=records.get(Number(r.id));if(!old||Date.parse(r.retrieved_at??seed.updated_at)>Date.parse(old.retrieved_at??remote.updated_at)){records.set(Number(r.id),r);seedChanged=true}
 }
 for(const [id,paper_id,eff,issue,outcome,visual] of pool.records){
  if(!Number.isSafeInteger(id)||id<1||!['critical','high','medium','low'].includes(eff)||records.has(id))continue;
  records.set(id,{id,paper_id,effective_severity:eff,issue_type:issue,conclusion_impact:outcome?'changes_or_invalidates_outcome':'unknown',has_visual_proof:visual,data_origin:'provided',received_at:pool.received_at});seedChanged=true;
 }
 previous.findings=[...records.values()].sort((a,b)=>(Number(b.impact_score)||0)-(Number(a.impact_score)||0)||(Number(b.citations)||0)-(Number(a.citations)||0)||b.id-a.id).slice(0,MAX_RECORDS);
 console.log('Merged known metadata: '+previous.findings.length+' records; new seed/pool: '+seedChanged);
 const archiveQueue=JSON.parse(await readFile('pages/archive-queue.json','utf8'));
 const [original,colleague,live]=await Promise.allSettled([refresh(previous),refreshColleague(previous),refreshLiveDetails(previous,{limit:10})]);
 const liveData=live.status==='fulfilled'?live.value:{details:[],next:previous.mirror?.live_detail_next??0};
 const remaining=10-liveData.details.length;
 let archiveData={details:[],next:previous.mirror?.archive_next??0};
 if(remaining>0){
  const archiveSeed=JSON.parse(await readFile('pages/detail-seed.json','utf8')).filter(d=>!previous.details?.[d.id]).slice(0,remaining);
  try{archiveData=archiveSeed.length?{details:archiveSeed,next:0}:await refreshArchive(mergeDetails(previous,liveData.details),archiveQueue,{limit:remaining})}catch(e){console.log('Wayback retained: '+e.message)}
 }
 if(original.status==='rejected')console.log('Original '+original.reason.message);
 if(colleague.status==='rejected')console.log('Collaborator '+colleague.reason.message);
 let updated=mergeSnapshots(original.status==='fulfilled'?original.value:null,colleague.status==='fulfilled'?colleague.value:null);
 if(!updated){
  if(!seedChanged&&!archiveData.details.length&&!liveData.details.length)throw Error('Both sources unavailable or unchanged; keep previous deployed site');
  console.log('Deploying merged owner-provided and historical metadata without a live refresh.');updated=previous;
 }
 // Preserve explicitly supplied index entries when the detailed source doesn't include them in a given sweep.
 const after=new Map(updated.findings.map(r=>[r.id,r]));
 for(const r of previous.findings)if(!after.has(r.id))after.set(r.id,r);
 updated.findings=[...after.values()].slice(0,MAX_RECORDS);
 updated=mergeDetails({...updated,details:previous.details??{}},[...liveData.details,...archiveData.details]);
 updated.mirror={...updated.mirror,archive_next:archiveData.next,archive_available:archiveQueue.length,archive_details:Object.values(updated.details).filter(d=>d.source_origin!=='original'||d.archive_capture).length,live_detail_next:liveData.next,live_details:Object.values(updated.details).filter(d=>d.source_origin==='original').length};
 if(archiveData.details.length||liveData.details.length)updated.updated_at=new Date().toISOString();
 console.log('Details deployed: '+Object.keys(updated.details).length+'; live: '+updated.mirror.live_details+'; Wayback: '+updated.mirror.archive_details+'; newly fetched: '+(liveData.details.length+archiveData.details.length));
 await buildPages(updated);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  await main();
  if(process.env.GITHUB_OUTPUT)await appendFile(process.env.GITHUB_OUTPUT,'publish=true\n');
 }catch(e){
  const reason=String(e.message??e);
  if(process.env.GITHUB_OUTPUT&&/keep previous deployed site|refusing to reset archive/.test(reason)){
   console.log('No update: '+reason);
   await appendFile(process.env.GITHUB_OUTPUT,'publish=false\n');
   if(process.env.GITHUB_STEP_SUMMARY)await appendFile(process.env.GITHUB_STEP_SUMMARY,'### No update — previous published snapshot preserved\nThe upstream or previous snapshot was unavailable. The next 10-minute scheduled run will check again.\n');
  }else throw e;
 }
}
