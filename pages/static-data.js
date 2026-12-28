const n=v=>Number.isFinite(Number(v))?Number(v):0;
const arr=v=>Array.isArray(v)?v:[];
const s=v=>String(v??'');
export function makeSnapshotTransport(snapshot) {
 const records=arr(snapshot.findings), scorecard=snapshot.scorecard;
 return async function(url) {
 const u=new URL(url);if(u.origin!=='https://audit.science'||!u.pathname.startsWith('/rpc/'))return new Response(null,{status:403});
 const p=u.searchParams,method=u.pathname.slice(5);
 switch(method){
 case 'stats.overview':return snapshot.overview?Response.json(snapshot.overview):new Response(null,{status:503});
 case 'filters.options':{
  const facets=k=>{const map=new Map();for(const r of records){if(r[k])map.set(r[k],(map.get(r[k])??0)+1)}return [...map].map(([value,count])=>({value,count})).sort((a,b)=>b.count-a.count||a.value.localeCompare(b.value))};
  return Response.json({fields:facets('field_canonical'),journals:facets('journal_canonical'),venue_tiers:facets('venue_tier'),issue_types:facets('issue_type')});
 }
 case 'findings.list':{
  let items=records.filter(r=>{
   const q=s(p.get('q')).trim().toLowerCase();if(q&&![r.paper_title,r.paper_id,r.paper_doi,r.journal_canonical,r.issue_type].some(v=>s(v).toLowerCase().includes(q)))return false;
   for(const [param,field] of [['fields','field_canonical'],['journals','journal_canonical'],['issue_types','issue_type'],['severities','effective_severity'],['impact_grades','impact_grade']]){const v=p.getAll(param);if(v.length&&!v.includes(r[field]))return false}
   if(p.get('only_with_visuals')==='1'&&!r.has_visual_proof)return false;
   if(p.get('only_outcome_changing')==='1'&&r.conclusion_impact!=='changes_or_invalidates_outcome')return false;
   if(p.get('exclude_legacy_cell_lines')!=='0'&&r.issue_type==='legacy_cell_line')return false;
   return true
  });
  const sort=p.get('sort');if(sort==='citations')items.sort((a,b)=>n(b.citations)-n(a.citations));else if(sort==='newest')items.sort((a,b)=>s(b.created_at).localeCompare(s(a.created_at))||n(b.id)-n(a.id));else if(sort==='real_world_impact')items.sort((a,b)=>n(b.impact_score)-n(a.impact_score));
  const pageSize=Math.max(1,Math.min(20,n(p.get('page_size'))||20)),pages=Math.max(1,Math.ceil(items.length/pageSize)),page=Math.max(1,Math.min(pages,n(p.get('page'))||1));
  return Response.json({items:items.slice((page-1)*pageSize,page*pageSize),total:items.length,page,page_size:pageSize,total_pages:pages})
 }
 case 'findings.get':{
  const f=records.find(x=>s(x.id)===p.get('id'));if(!f)return new Response(null,{status:404});
  const d=snapshot.details?.[f.id];
  return Response.json({finding:{...d?.finding,...f},paper:{...f,pmcid:f.paper_id,title:f.paper_title,doi:f.paper_doi,...d?.paper},reviews:arr(d?.reviews),linked_papers:arr(d?.linked_papers),sibling_findings:records.filter(r=>r.paper_id===f.paper_id&&r.id!==f.id)})
 }
 case 'papers.get':{
  const list=records.filter(x=>x.paper_id===p.get('pmcid'));if(!list.length)return new Response(null,{status:404});const f=list[0];
  return Response.json({paper:{...f,pmcid:f.paper_id,title:f.paper_title,doi:f.paper_doi},headline_findings:list})
 }
 case 'analytics.scorecard':return scorecard?Response.json(scorecard):new Response(null,{status:503});
 case 'stats.pipeline':return snapshot.pipeline?Response.json(snapshot.pipeline):new Response(null,{status:503});
 default:return new Response(null,{status:404});
 }
 }
}
