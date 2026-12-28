const S='https://audit.science';
const validTimestamp=t=>typeof t==='string'&&/^\d{14}$/.test(t);
const validId=i=>Number.isSafeInteger(i)&&i>0;
const date=t=>t.slice(0,4)+'-'+t.slice(4,6)+'-'+t.slice(6,8)+'T'+t.slice(8,10)+':'+t.slice(10,12)+':'+t.slice(12)+'Z';
const keys='id paper_id paper_title paper_doi journal_canonical venue_tier field_canonical year citations effective_verdict effective_severity issue_type category_canonical conclusion_impact impact_grade impact_score has_visual_proof is_retracted has_correction has_expression_of_concern is_on_pubpeer created_at cross_model_verified vlm_visual_verified'.split(' ');
const pick=(obj,fields)=>Object.fromEntries(fields.filter(k=>['string','number','boolean'].includes(typeof obj?.[k])).map(k=>[k,typeof obj[k]==='string'?obj[k].slice(0,1000):obj[k]]));
export function parseArchiveDetail(html,entry){
 const {id,timestamp}=entry;
 if(!validId(id)||!validTimestamp(timestamp))throw Error('Invalid capture');
 const m=html.match(/<script id="__INITIAL_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
 if(!m)throw Error('No embedded detail metadata');
 const d=JSON.parse(m[1])['findings.get:'+id];
 return sanitizeDetail(d,id,date(timestamp),'archive','https://web.archive.org/web/'+timestamp+'/'+S+'/finding/'+id);
}
export function sanitizeDetail(d,id,stamp,origin,source){
 if(!validId(id)||Number(d?.finding?.id)!==id||!d.paper||!Array.isArray(d.reviews))throw Error('Wrong or incomplete detail');
 return {id,captured_at:stamp,source_origin:origin,source_capture:source,
  finding:pick(d.finding,keys),paper:pick(d.paper,['pmcid','doi','title','journal_canonical','field_canonical','year','citations','is_retracted','has_correction','has_expression_of_concern']),
  reviews:d.reviews.slice(0,30).map(r=>pick(r,['reviewer_model','verdict','final_severity'])),linked_papers:(d.linked_papers??[]).slice(0,30).map(p=>pick(p,['pmcid','doi','title','role']))};
}
export function mergeDetails(snapshot,details){
 const out={...snapshot,details:{...snapshot.details}};
 const records=new Map(snapshot.findings.map(r=>[r.id,r]));
 for(const d of details){
  if(!validId(d?.id)||d.finding?.id!==d.id)continue;
  const live=d.source_origin==='original'&&d.source_capture===S+'/finding/'+d.id;
  const archive=/^https:\/\/web\.archive\.org\/web\/\d{14}\/https:\/\/audit\.science\/finding\/\d+$/.test(d.source_capture??'');
  if(!live&&!archive)continue;
  const old=out.details[d.id];
  if(archive&&old?.source_origin==='original'){if(!old.archive_capture)out.details[d.id]={...old,archive_capture:d.source_capture};continue;}
  if(old&&Date.parse(old.captured_at)>=Date.parse(d.captured_at))continue;
  out.details[d.id]={...d,...(live&&old?(old.archive_capture?{archive_capture:old.archive_capture}:old.source_origin!=='original'?{archive_capture:old.source_capture}:{}):{})};
  const prior=records.get(d.id);
  const archived={...d.finding,id:d.id,data_origin:live?'original':'archive',retrieved_at:d.captured_at,source_capture:d.source_capture};
  records.set(d.id,!live&&prior&&prior.data_origin!=='provided'?{...archived,...prior}:{...prior,...archived});
 }
 out.findings=[...records.values()];return out;
}
export async function refreshArchive(snapshot,queue,{fetcher=fetch,log=console.log,limit=10}={}){
 const pending=queue.filter(e=>validId(e.id)&&validTimestamp(e.timestamp)&&(!snapshot.details?.[e.id]||snapshot.details[e.id].source_origin==='original'&&!snapshot.details[e.id].archive_capture));
 if(!pending.length)return {details:[],checked:0,pending:0,next:0};
 const start=(snapshot.mirror?.archive_next??0)%pending.length;
 const batch=Array.from({length:Math.min(limit,pending.length)},(_,i)=>pending[(start+i)%pending.length]);
 const results=[];
 for(let i=0;i<batch.length;i+=3){
  const group=batch.slice(i,i+3);
  await Promise.all(group.map(async e=>{
   try{
    const resp=await fetcher('https://web.archive.org/web/'+e.timestamp+'id_/'+S+'/finding/'+e.id,{signal:AbortSignal.timeout(20000),redirect:'error',headers:{'User-Agent':'AuditScienceGlobalViewer/1.0 (public metadata)'}});
    if(!resp.ok)throw Error('HTTP '+resp.status);
    const html=await resp.text();if(html.length>5_000_000)throw Error('Capture too large');
    results.push(parseArchiveDetail(html,e));
   }catch(err){log('Wayback '+e.id+': '+err.message)}
  }));
 }
 const missing=batch.length-results.length;
 log('Wayback: '+results.length+'/'+batch.length+' archived details read');
 // After successful records are removed from pending, move past failed batch entries.
 return {details:results,checked:batch.length,pending:pending.length-results.length,next:missing?start+missing:start};
}

export async function refreshLiveDetails(snapshot,{fetcher=fetch,log=console.log,limit=10,now=new Date()}={}){
 const pending=snapshot.findings.filter(e=>validId(e.id)&&snapshot.details?.[e.id]?.source_origin!=='original');
 if(!pending.length)return {details:[],checked:0,next:0};
 // Prioritize unknown publication names, then other records. Rotate past unavailable IDs.
 const start=(snapshot.mirror?.live_detail_next??0)%pending.length;
 const batch=Array.from({length:Math.min(limit,pending.length)},(_,i)=>pending[(start+i)%pending.length]);
 const results=[];
 for(let i=0;i<batch.length;i+=3){
  await Promise.all(batch.slice(i,i+3).map(async e=>{
   try{
    const response=await fetcher(S+'/rpc/findings.get?id='+e.id,{headers:{Accept:'application/json','User-Agent':'AuditScienceGlobalViewer/1.0 (public metadata)'},redirect:'error',signal:AbortSignal.timeout(12000)});
    if(!response.ok)throw Error('HTTP '+response.status);
    const body=await response.text();if(body.length>5_000_000)throw Error('Detail too large');
    results.push(sanitizeDetail(JSON.parse(body),e.id,now.toISOString(),'original',S+'/finding/'+e.id));
   }catch(err){log('Original detail '+e.id+': '+err.message)}
  }));
 }
 log('Original details: '+results.length+'/'+batch.length);
 return {details:results,checked:batch.length,next:start+batch.length-results.length};
}
