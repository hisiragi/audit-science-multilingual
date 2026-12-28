import {langs,tr,label} from './i18n.js';
import {css} from './style.js';
const BASE='https://audit.science';
let rpcTransport;
export function setRpcTransport(fn){rpcTransport=fn;}
const methods=new Set(['stats.overview','filters.options','findings.list','findings.get','papers.get','stats.pipeline','analytics.scorecard']);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pick=(o,keys)=>Object.fromEntries(keys.filter(k=>o?.[k]!==undefined).map(k=>[k,o[k]]));
const recordKeys='id paper_id paper_title paper_doi pmcid title doi journal_canonical field_canonical year citations effective_verdict effective_severity issue_type category_canonical conclusion_impact impact_grade impact_score has_visual_proof is_retracted has_correction has_expression_of_concern is_on_pubpeer cross_model_verified'.split(' ');
function record(o){return pick(o,recordKeys.filter(k=>k!=='title').concat(o?.pmcid?'title':[]))}
const overviewKeys='total_papers total_findings confirmed_findings confirmed_critical confirmed_high confirmed_medium_low grade_s_a_papers'.split(' ');
function project(method,d){
 if(!d||typeof d!=='object')throw Error('Invalid response');
 switch(method){
 case 'stats.overview': return pick(d,overviewKeys);
 case 'filters.options':return Object.fromEntries(['fields','journals','venue_tiers','issue_types'].map(k=>[k,(Array.isArray(d[k])?d[k]:[]).slice(0,400).map(x=>pick(x,['value','count']))]));
 case 'findings.list':return {...pick(d,['total','page','page_size','total_pages']),items:(d.items??[]).slice(0,50).map(record)};
 case 'findings.get':return {finding:record(d.finding),paper:record(d.paper),reviews:(d.reviews??[]).slice(0,30).map(x=>pick(x,['reviewer_model','verdict','final_severity'])),sibling_findings:(d.sibling_findings??[]).slice(0,30).map(record)};
 case 'papers.get':return {paper:record(d.paper),headline_findings:(d.headline_findings??[]).slice(0,40).map(record),author_diagnostics:(d.author_diagnostics??[]).slice(0,40).map(record),inconsequential_findings:(d.inconsequential_findings??[]).slice(0,40).map(record)};
 case 'stats.pipeline':return pick(d,['generated_at','totals']);
 case 'analytics.scorecard':return {generated_at:d.generated_at,summary:pick(d.summary,['total_audited_papers','total_confirmed_papers','total_confirmed_findings','total_journals']),journals:(d.journals??[]).slice(0,1000).map(x=>pick(x,['journal','audited_papers','total_confirmed_papers','total_confirmed_findings','corrected_papers','retracted_papers','open_full_papers']))};
 }
}
async function rpc(method,params,request,ctx){
 if(!methods.has(method))throw Error('Invalid RPC');
 const qs=params?.toString()??'', url=BASE+'/rpc/'+method+(qs?'?'+qs:'');
 // Query-free aggregate requests are cached on the edge; user searches and filters are never cached.
 const cacheable=!qs;const key=new Request(new URL('/__cache/v1/'+method,request.url).href);
 let cache=globalThis.caches?.default;
 if(cacheable&&cache){try{const cached=await cache.match(key);if(cached)return await cached.json()}catch{}}
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 try{
 const res=await (rpcTransport??fetch)(url,{method:'GET',headers:{Accept:'application/json'},redirect:'error',signal:controller.signal});
 if(!res.ok){const err=Error('Upstream '+res.status);err.status=res.status;throw err}
 const len=Number(res.headers.get('content-length'));if(len>2500000)throw Error('Response too large');
 const body=await res.text();if(body.length>2500000)throw Error('Response too large');const d=project(method,JSON.parse(body));
 if(cacheable&&cache){const reply=new Response(JSON.stringify(d),{headers:{'Content-Type':'application/json','Cache-Control':'public, max-age='+ (method==='stats.pipeline'?60:300)}});ctx?.waitUntil?.(cache.put(key,reply).catch(()=>{}))}
 return d
 }finally{clearTimeout(timer)}
}
function fmt(l,n){return Number.isFinite(Number(n))&&n!==null&&n!==undefined?new Intl.NumberFormat(l==='zh'?'zh-CN':l).format(Number(n)):'—'}
const path=(l,p='')=>'/'+l+(p?'/'+p:'/');
const a=(href,txt,cls='')=>'<a '+(cls?'class="'+esc(cls)+'" ':'')+'href="'+esc(href)+'">'+esc(txt)+'</a>';
function external(href,txt,cls=''){return '<a '+(cls?'class="'+esc(cls)+'" ':'')+'href="'+esc(href)+'" target="_blank" rel="noopener noreferrer">'+esc(txt)+' ↗</a>'}
function source(l,id){return external(BASE+'/finding/'+encodeURIComponent(String(id)),tr(l,'readOriginal'),'button')}
function doiUrl(v){return typeof v==='string'&&/^10\.\d{4,9}\/[^\s<>"']{1,200}$/.test(v)?'https://doi.org/'+v.split('/').map(encodeURIComponent).join('/'):null}
function pmcUrl(v){return /^PMC\d+$/.test(String(v))?'https://pmc.ncbi.nlm.nih.gov/articles/'+v+'/':null}
function badge(l,v,kind='neutral'){return '<span class="badge '+(/^(critical|high|medium|low)$/.test(kind)?kind:'neutral')+'">'+esc(label(l,v))+'</span>'}
function card(l,item){
 const id=Number(item.id);if(!Number.isSafeInteger(id)||id<1)return '';
 const title=item.paper_title??tr(l,'paper')+' '+(item.paper_id??'');
 return '<article class="finding"><div class="flags">'+badge(l,item.effective_severity,item.effective_severity)+badge(l,item.issue_type??item.category_canonical)+(item.impact_grade?'<span class="badge grade">'+esc(tr(l,'grade'))+' '+esc(item.impact_grade)+'</span>':'')+'</div><div class="cardmeta">'+esc(item.journal_canonical??'')+' · '+esc(item.year??'—')+' · '+esc(fmt(l,item.citations))+' '+esc(tr(l,'citations'))+'</div><h3>'+a(path(l,'finding/'+id),title)+'</h3><div class="cardfoot"><span>'+esc(label(l,item.conclusion_impact))+' · '+esc(label(l,item.effective_verdict))+'</span>'+a(path(l,'finding/'+id),tr(l,'detail')+' →','smalllink')+'</div></article>'
}
function header(l,page,url){
 const nav=[['', 'home'],['findings','findings'],['scorecard','scorecard'],['pipeline','pipeline'],['methodology','methodology']];
 const rest=url.pathname.replace(/^\/(ja|en|zh|ko|es|fr)(?=\/|$)/,'').replace(/^\//,'');
 const languageLinks=Object.entries(langs).map(([code,name])=>a(path(code,rest)+url.search,name,code===l?'active':'')).join('');
 return '<header><div class="head"><a class="brand" href="'+path(l)+'"><span class="mark">A<span>.</span></span><span>Audit Science<small>GLOBAL VIEWER</small></span></a><nav aria-label="'+esc(tr(l,'home'))+'">'+nav.map(([slug,k])=>a(path(l,slug),tr(l,k),page===k?'active':'')).join('')+'</nav>'+external(BASE,tr(l,'source'),'source')+'</div><div class="langbar"><span>'+esc(tr(l,'language'))+'</span>'+languageLinks+'</div></header>'
}
function html(l,page,url,body,status=200){
 const title='Audit Science · '+tr(l,page);
 const content='<!doctype html><html lang="'+l+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex, follow"><meta name="description" content="'+esc(tr(l,'intro'))+'"><title>'+esc(title)+'</title><style>'+css+'</style></head><body>'+header(l,page,url)+'<main>'+body+'</main><footer><div><strong>Audit Science / Global Viewer</strong><p>'+esc(tr(l,'noAffiliation'))+'</p><p>'+esc(tr(l,'languageNote'))+'</p></div><div>'+external(BASE,tr(l,'source'))+' · '+external('https://github.com/marcusbuffett/science-audit','GitHub')+'<p>'+esc(tr(l,'dataNote'))+'</p></div></footer></body></html>';
 return new Response(content,{status,headers:{'Content-Type':'text/html; charset=utf-8','Content-Language':l,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",'Permissions-Policy':'camera=(), microphone=(), geolocation=()'}})
}
function warn(l){return '<aside class="notice"><strong>ⓘ '+esc(tr(l,'notice'))+'</strong><p>'+esc(tr(l,'disclaimer'))+'</p></aside>'}
function failure(l,url,page){return html(l,page,url,'<section class="empty"><h1>'+esc(tr(l,'unavailable'))+'</h1><p>'+external(BASE,tr(l,'source'))+'</p>'+a(url.pathname+url.search,tr(l,'retry'),'button')+'</section>',502)}
function stats(l,d){return '<div class="stats">'+[['total_papers','papers'],['confirmed_findings','confirmed'],['confirmed_critical','critical'],['confirmed_high','high']].map(([k,t])=>'<div class="metric"><span>'+esc(tr(l,t))+'</span><strong>'+esc(fmt(l,d?.[k]))+'</strong></div>').join('')+'</div>'}
function section(l,heading,description=''){return '<div class="sectionhead"><h1>'+esc(tr(l,heading))+'</h1>'+(description?'<p>'+esc(tr(l,description))+'</p>':'')+'</div>'}
function metadata(l,x,keys){return '<dl class="metadata">'+keys.map(([k,t])=>'<div><dt>'+esc(tr(l,t))+'</dt><dd>'+esc(k==='citations'?fmt(l,x[k]):label(l,x[k]))+'</dd></div>').join('')+'</dl>'}
const validSort=new Set(['impact','relevance','real_world_impact','citations','newest']);
const sorts=[['impact','impact'],['newest','newest'],['citations','citations'],['relevance','relevance'],['real_world_impact','realworld']];
function normalize(u){
 const p=new URLSearchParams(), q=(u.get('q')??'').trim().slice(0,180);if(q)p.set('q',q);
 const num=Number(u.get('page')??1);p.set('page',String(Number.isInteger(num)?Math.max(1,Math.min(10000,num)):1));p.set('page_size','20');
 const sort=u.get('sort')??'impact';p.set('sort',validSort.has(sort)?sort:'impact');
 for(const f of ['fields','journals','issue_types','severities','impact_grades']){const v=(u.get(f)??'').trim().slice(0,120);if(v&&(!['severities','impact_grades'].includes(f)||(f==='severities'?['critical','high','medium','low'].includes(v):/^[SABCD]$/.test(v))))p.set(f,v)}
 for(const f of ['only_with_visuals','only_outcome_changing'])if(u.get(f)==='1')p.set(f,'1');if(u.get('legacy')==='1')p.set('exclude_legacy_cell_lines','0');return p
}
function filter(l,p,opts){
 const option=(name,title,values)=>'<label><span>'+esc(tr(l,title))+'</span><select name="'+name+'"><option value="">'+esc(tr(l,'all'))+'</option>'+values.map(x=>{const v=typeof x==='string'?x:x.value;const c=typeof x==='string'?'':(' ('+fmt(l,x.count)+')');return '<option value="'+esc(v)+'" '+(p.get(name)===v?'selected':'')+'>'+esc(label(l,v)+c)+'</option>'}).join('')+'</select></label>';
 const op=(v,t)=>'<option value="'+esc(v)+'" '+(p.get('sort')===v?'selected':'')+'>'+esc(tr(l,t))+'</option>';
 const check=(name,k,checked)=>'<label class="check"><input type="checkbox" name="'+name+'" value="1" '+(checked?'checked':'')+'>'+esc(tr(l,k))+'</label>';
 return '<form action="'+path(l,'findings')+'" method="get" class="filters"><div class="query"><label><span>'+esc(tr(l,'search'))+'</span><input name="q" type="search" maxlength="180" value="'+esc(p.get('q')??'')+'" placeholder="'+esc(tr(l,'searchPH'))+'"></label><label><span>'+esc(tr(l,'sort'))+'</span><select name="sort">'+sorts.map(([v,t])=>op(v,t)).join('')+'</select></label></div><div class="gridfilters">'+option('fields','field',opts?.fields??[])+option('journals','journal',opts?.journals??[])+option('issue_types','issue',opts?.issue_types??[])+option('severities','severity',['critical','high','medium','low'])+option('impact_grades','grade',['S','A','B','C','D'])+'</div><div class="checkrow">'+check('only_with_visuals','visual',p.has('only_with_visuals'))+check('only_outcome_changing','outcomes',p.has('only_outcome_changing'))+check('legacy','legacy',p.get('exclude_legacy_cell_lines')==='0')+'</div><div class="searchfoot"><small>'+esc(tr(l,'searchNote'))+'</small><div><button>'+esc(tr(l,'apply'))+'</button>'+a(path(l,'findings'),tr(l,'clear'),'secondary')+'</div></div></form>'
}
function pagination(l,p,data){const n=Math.max(1,Number(data.page)||Number(p.get('page'))||1),end=Math.max(1,Number(data.total_pages)||1);
 function link(k,txt){const x=new URLSearchParams(p);x.delete('page_size');if(x.get('exclude_legacy_cell_lines')==='0'){x.set('legacy','1');x.delete('exclude_legacy_cell_lines')}x.set('page',String(k));return a(path(l,'findings')+'?'+x,txt,'secondary')}
 return '<div class="pagination">'+(n>1?link(n-1,'← '+tr(l,'prev')):'<span></span>')+'<strong>'+fmt(l,n)+' / '+fmt(l,end)+'</strong>'+(n<end?link(n+1,tr(l,'next')+' →'):'<span></span>')+'</div>'
}
async function route(request,ctx){
 const url=new URL(request.url);const parts=url.pathname.split('/').filter(Boolean);
 if(url.pathname==='/robots.txt')return new Response('User-agent: *\nDisallow: /\n',{headers:{'Content-Type':'text/plain'}});
 if(url.pathname==='/favicon.ico')return new Response(null,{status:204});
 if(parts.length===0)return Response.redirect(new URL('/ja/'+url.search,url),302);
 const l=parts.shift();if(!Object.hasOwn(langs,l))return html('ja','home',url,'<section class="empty"><h1>'+esc(tr('ja','notFound'))+'</h1>'+a('/ja/',tr('ja','home'),'button')+'</section>',404);
 const mode=parts.shift()??'home';
 if(mode==='home'&&parts.length===0){
 const [data,d]=await Promise.all([rpc('stats.overview',null,request,ctx).catch(()=>null),rpc('findings.list',null,request,ctx).catch(()=>null)]);
 const body='<div class="hero"><div><div class="eyebrow">PUBLIC RESEARCH / OPEN AUDIT</div><h1>'+esc(tr(l,'tagline'))+'</h1><p>'+esc(tr(l,'intro'))+'</p><div class="actions">'+a(path(l,'findings'),tr(l,'findings')+' →','button')+a(path(l,'methodology'),tr(l,'methodology'),'secondary')+'</div></div><div class="heroart" aria-hidden="true"><div class="papericon"><i></i><i></i><i></i><i></i><i></i><b>✓</b></div><div class="stamp">READ<br>VERIFY<br>TRACE</div></div></div>'+warn(l)+stats(l,data)+(!data?'<p class="muted">'+esc(tr(l,'unavailable'))+'</p>':'')+'<div class="sectiontop"><h2>'+esc(tr(l,'findings'))+'</h2>'+a(path(l,'findings'),tr(l,'all')+' →')+'</div><div class="cards">'+(d?.items?.slice(0,6).map(x=>card(l,x)).join('')??'<p>'+esc(tr(l,'unavailable'))+'</p>')+'</div>';
 return html(l,'home',url,body,data||d?200:502)
 }
 if(mode==='findings'&&parts.length===0){const p=normalize(url.searchParams);const defaultList=p.toString()==='page=1&page_size=20&sort=impact';const [d,opts]=await Promise.all([rpc('findings.list',defaultList?null:p,request,ctx),rpc('filters.options',null,request,ctx).catch(()=>null)]);return html(l,'findings',url,section(l,'findings','languageNote')+warn(l)+filter(l,p,opts)+'<div class="sectiontop"><h2>'+fmt(l,d.total)+' '+esc(tr(l,'results'))+'</h2></div><div class="cards">'+(d.items.length?d.items.map(x=>card(l,x)).join(''):'<p class="empty">'+esc(tr(l,'noData'))+'</p>')+'</div>'+pagination(l,p,d));}
 if(mode==='finding'&&parts.length===1&&/^\d{1,10}$/.test(parts[0])){
 const id=parts[0],d=await rpc('findings.get',new URLSearchParams({id}),request,ctx);const x=d.finding,p=d.paper, title=x.paper_title??p.title??('ID '+id);const doi=doiUrl(x.paper_doi??p.doi),pmc=p.pmcid??x.paper_id;
 return html(l,'detail',url,a(path(l,'findings'),'← '+tr(l,'back'))+'<section class="detail"><div class="eyebrow">AUDIT / '+esc(id)+'</div><div class="flags">'+badge(l,x.effective_severity,x.effective_severity)+badge(l,x.issue_type)+badge(l,x.effective_verdict)+'</div><h1>'+esc(title)+'</h1><p class="muted">'+esc(x.journal_canonical??p.journal_canonical??'')+'</p>'+warn(l)+metadata(l,x,[['field_canonical','field'],['year','year'],['citations','citations'],['issue_type','category'],['effective_verdict','verdict'],['conclusion_impact','conclusion'],['impact_grade','grade']])+'<div class="statusrow">'+['is_retracted','has_correction','has_expression_of_concern','is_on_pubpeer','has_visual_proof'].map((k,i)=>x[k]===true?'<span class="badge">'+esc(tr(l,['retracted','correction','concern','pubpeer','visual'][i]))+'</span>':'').join('')+'</div><div class="actions">'+source(l,id)+(doi?external(doi,'DOI','secondary'):'')+(/^PMC\d+$/.test(String(pmc))?a(path(l,'paper/'+pmc),tr(l,'paper'),'secondary'):'')+'</div></section><h2>'+esc(tr(l,'reviews'))+'</h2><div class="reviewlist">'+(d.reviews.length?d.reviews.map(r=>'<p>'+esc(r.reviewer_model??'—')+' · '+esc(label(l,r.verdict))+' · '+esc(label(l,r.final_severity))+'</p>').join(''):'<p>'+esc(tr(l,'noData'))+'</p>')+'</div><h2>'+esc(tr(l,'related'))+'</h2><div class="cards">'+d.sibling_findings.map(x=>card(l,x)).join('')+'</div>')
 }
 if(mode==='paper'&&parts.length===1&&/^PMC\d{1,12}$/.test(parts[0])){
 const pmcid=parts[0],d=await rpc('papers.get',new URLSearchParams({pmcid}),request,ctx),p=d.paper;
 return html(l,'paper',url,'<section class="detail"><div class="eyebrow">'+esc(pmcid)+'</div><h1>'+esc(p.title??pmcid)+'</h1>'+warn(l)+metadata(l,p,[['journal_canonical','journal'],['field_canonical','field'],['year','year'],['citations','citations'],['impact_grade','grade']])+'<div class="actions">'+external(BASE+'/paper/'+pmcid,tr(l,'readOriginal'),'button')+external(pmcUrl(pmcid),'PubMed Central','secondary')+(doiUrl(p.doi)?external(doiUrl(p.doi),'DOI','secondary'):'')+'</div></section><h2>'+esc(tr(l,'findings'))+'</h2><div class="cards">'+d.headline_findings.map(x=>card(l,x)).join('')+'</div>')
 }
 if(mode==='scorecard'&&parts.length===0){const d=await rpc('analytics.scorecard',null,request,ctx);const head=['journal','audited','confirmedPapers','confirmedFindings','corrected','retracted','openData'];return html(l,'scorecard',url,section(l,'scorecard','scorecardIntro')+warn(l)+'<div class="stats">'+[['total_audited_papers','papers'],['total_confirmed_papers','confirmedPapers'],['total_confirmed_findings','confirmedFindings']].map(([k,t])=>'<div class="metric"><span>'+esc(tr(l,t))+'</span><strong>'+fmt(l,d.summary[k])+'</strong></div>').join('')+'</div><p class="muted">'+esc(tr(l,'updated'))+': '+esc(d.generated_at??'—')+'</p><div class="tablewrap"><table><thead><tr>'+head.map(t=>'<th>'+esc(tr(l,t))+'</th>').join('')+'</tr></thead><tbody>'+d.journals.slice(0,150).map(r=>'<tr><td>'+a(path(l,'findings')+'?journals='+encodeURIComponent(r.journal),r.journal)+'</td>'+['audited_papers','total_confirmed_papers','total_confirmed_findings','corrected_papers','retracted_papers','open_full_papers'].map(k=>'<td>'+fmt(l,r[k])+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+external(BASE+'/scorecard',tr(l,'readOriginal'),'button'))}
 if(mode==='pipeline'&&parts.length===0){const d=await rpc('stats.pipeline',null,request,ctx);return html(l,'pipeline',url,section(l,'pipeline','pipelineIntro')+'<p class="muted">'+esc(tr(l,'updated'))+': '+esc(d.generated_at??'—')+'</p><div class="stats">'+[['scanned_total','scanned'],['pending_total','queue'],['claimed_total','processing'],['failed_total','failed']].map(([k,t])=>'<div class="metric"><span>'+esc(tr(l,t))+'</span><strong>'+fmt(l,d.totals?.[k])+'</strong></div>').join('')+'</div>'+external(BASE+'/pipeline',tr(l,'readOriginal'),'button'))}
 if(mode==='methodology'&&parts.length===0)return html(l,'methodology',url,section(l,'methodology','methodologyIntro')+warn(l)+'<div class="detail"><p>'+esc(tr(l,'methodologyBody'))+'</p><p>'+esc(tr(l,'languageNote'))+'</p>'+external(BASE+'/methodology',tr(l,'readOriginal'),'button')+'</div>');
 return html(l,'home',url,'<section class="empty"><h1>'+esc(tr(l,'notFound'))+'</h1>'+a(path(l),tr(l,'home'),'button')+'</section>',404)
}
export default {async fetch(request,env,ctx){
 if(!['GET','HEAD'].includes(request.method))return new Response('Method Not Allowed',{status:405,headers:{Allow:'GET, HEAD'}});
 let response;
 try{response=await route(request,ctx)}catch(err){const url=new URL(request.url),l=url.pathname.split('/')[1];const section=url.pathname.split('/')[2];response=err?.status===404?html(Object.hasOwn(langs,l)?l:'ja','home',url,'<section class="empty">'+esc(tr(Object.hasOwn(langs,l)?l:'ja','notFound'))+'</section>',404):failure(Object.hasOwn(langs,l)?l:'ja',url,['findings','pipeline','scorecard','methodology'].includes(section)?section:'detail')}
 return request.method==='HEAD'?new Response(null,{status:response.status,headers:response.headers}):response;
}};
