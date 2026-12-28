import worker,{setRpcTransport} from '../src/worker.js';
import {tr,langs} from '../src/i18n.js';
import {makeSnapshotTransport} from './static-data.js';
import {addSupplementalLink,renderSupplemental,addFindingSupplemental} from './supplemental.js';
const nativeFetch=globalThis.fetch.bind(globalThis);
const base=new URL('../',import.meta.url);
const messages={
ja:['GitHub Pages版：公開メタデータの保存時点表示','現在の保存済み指摘','件（全件検索・詳しい証拠は原サイトへ）','検索語はブラウザ内だけで処理されます。保存済みの指摘一覧が検索対象です。','保存日時','原サイトで全文検索'],
en:['GitHub Pages: public metadata snapshot','Saved findings','records (see source for full search and evidence)','Search is local to your browser and covers the saved records.','Snapshot updated','Search the original'],
zh:['GitHub Pages：公开元数据快照','已保存发现','条记录（完整搜索和证据见原网站）','搜索在浏览器本地进行，仅包含已保存的记录。','快照时间','搜索原网站'],
ko:['GitHub Pages: 공개 메타데이터 스냅샷','저장된 결과','건 (전체 검색과 증거는 원본 사이트)','검색은 브라우저 내에서만 실행되며 저장된 결과를 대상으로 합니다.','스냅샷 업데이트','원본에서 검색'],
es:['GitHub Pages: instantánea de metadatos públicos','Hallazgos guardados','registros (consulta la fuente para la búsqueda completa y las pruebas)','La búsqueda local solo abarca los registros guardados.','Instantánea actualizada','Buscar en el sitio original'],
fr:['GitHub Pages : instantané de métadonnées publiques','Résultats enregistrés','résultats (recherche complète et preuves à la source)','La recherche locale porte seulement sur les résultats enregistrés.','Instantané mis à jour','Rechercher à la source']
};
let snapshot;
let version=0;
const internal=h=>typeof h==='string'&&/^\/(?:ja|en|zh|ko|es|fr)(?:\/|\?|$)/.test(h);
function banner(l){
 const [title,shown,count,search,updated,source]=messages[l]??messages.ja;
 const aside=document.createElement('aside');aside.className='notice';
 const strong=document.createElement('strong');strong.textContent=title;aside.append(strong);
 const p=document.createElement('p');p.textContent=shown+' '+snapshot.findings.length+(snapshot.mirror?.source_total?' / '+snapshot.mirror.source_total:'')+' '+count+' · '+updated+': '+(snapshot.updated_at??'—');aside.append(p);
 const details=document.createElement('p');details.textContent='Wayback Machine: '+(snapshot.mirror?.archive_details??0)+' / '+(snapshot.mirror?.archive_available??0)+' · '+updated+': '+(snapshot.mirror?.live_details??0)+' / '+snapshot.findings.length;aside.append(details);
 const a=document.createElement('a');a.href='https://audit.science/#findings';a.textContent=source+' ↗';a.target='_blank';a.rel='noopener noreferrer';aside.append(a);
 return aside
}
function currentRoute(){const hash=location.hash.slice(1);return internal(hash)?hash:'/ja/'}
async function render() {
 const rev=++version,route=currentRoute(),l=route.split('/')[1].split('?')[0],lang=Object.hasOwn(langs,l)?l:'ja';
 const isResearch=/^\/(?:ja|en|zh|ko|es|fr)\/research\/?$/.test(route);
 const r=await worker.fetch(new Request('https://static-viewer.example'+(isResearch?'/'+lang+'/methodology':route)),{},{});const html=await r.text();if(rev!==version)return;
 const doc=new DOMParser().parseFromString(html,'text/html');
 document.documentElement.lang=lang;document.title=doc.title;
 document.head.querySelectorAll('style').forEach(x=>x.remove());for(const style of doc.head.querySelectorAll('style'))document.head.append(style.cloneNode(true));
 document.body.replaceChildren(...doc.body.childNodes);
 const main=document.querySelector('main');if(isResearch&&main)renderSupplemental(main,lang);const status=banner(lang);addSupplementalLink(status,lang);main?.prepend(status);
 const provenance={ja:{jimoto:'仲間のミラー（保存時点）',archive:'Wayback Machineの過去記録',provided:'提供CSV（元取得日時不明）',original:'原サイト'},en:{jimoto:'Community mirror (snapshot)',archive:'Wayback historical record',provided:'Provided CSV (capture date unknown)',original:'Original site'},zh:{jimoto:'社区镜像（快照）',archive:'Wayback 历史记录',provided:'提供的 CSV（抓取日期未知）',original:'原网站'},ko:{jimoto:'커뮤니티 미러 (스냅샷)',archive:'Wayback 과거 기록',provided:'제공 CSV (수집일 미상)',original:'원본'},es:{jimoto:'Espejo comunitario (instantánea)',archive:'Registro histórico de Wayback',provided:'CSV proporcionado (fecha desconocida)',original:'Fuente original'},fr:{jimoto:'Miroir communautaire (instantané)',archive:'Archive Wayback',provided:'CSV fourni (date inconnue)',original:'Source originale'}}[lang];
 for(const card of document.querySelectorAll('.finding')){const href=card.querySelector('h3 a')?.getAttribute('href');const rec=snapshot.findings.find(x=>String(x.id)===href?.split('/').pop());if(!rec)continue;const b=document.createElement('span');b.className='badge';b.textContent=provenance[rec.data_origin]??provenance.original;card.querySelector('.flags')?.append(b)}
 const rid=route.match(/\/finding\/(\d+)/)?.[1],rec=snapshot.findings.find(x=>String(x.id)===rid);
 if(rec?.data_origin){const a=document.createElement('p');a.className='notice';a.textContent=provenance[rec.data_origin]??provenance.original;const link=document.createElement('a');if(rec.data_origin==='jimoto')link.href='https://jimoto-llm.org/mirror-audit.science/finding/'+encodeURIComponent(rec.id);else if(rec.data_origin==='archive'&&/^https:\/\/web\.archive\.org\/web\/\d{14}\/https:\/\/audit\.science\/$/.test(rec.source_capture??''))link.href=rec.source_capture;if(link.href){link.textContent=' ↗';link.target='_blank';link.rel='noopener noreferrer';a.append(link)}document.querySelector('.detail')?.prepend(a)}

 const detail=snapshot.details?.[rid];if(detail?.source_origin==='original'&&detail.source_capture==='https://audit.science/finding/'+rid){const p=document.createElement('p');p.className='notice';const a=document.createElement('a');a.href=detail.source_capture;a.textContent=provenance.original+' — '+detail.captured_at+' ↗';a.target='_blank';a.rel='noopener noreferrer';p.append(a);document.querySelector('.detail')?.prepend(p)}
 const archive=detail?.archive_capture?{source_capture:detail.archive_capture,captured_at:detail.archive_capture.match(/web\/(\d{14})\//)?.[1]}:detail;if(archive&&/^https:\/\/web\.archive\.org\/web\/\d{14}\/https:\/\/audit\.science\/finding\/\d+$/.test(archive.source_capture)){const p=document.createElement('p');p.className='notice';const a=document.createElement('a');a.href=archive.source_capture;a.textContent='Wayback Machine — '+archive.captured_at+' ↗';a.target='_blank';a.rel='noopener noreferrer';p.append(a);document.querySelector('.detail')?.prepend(p)}
 const id=route.match(/\/finding\/(\d+)/)?.[1];if(id){addFindingSupplemental(main,lang,id);const row=snapshot.findings.find(r=>String(r.id)===id);if(row?.retrieved_at){const stamp=document.createElement('p');stamp.className='muted';stamp.textContent=messages[lang][4]+': '+row.retrieved_at;document.querySelector('.detail')?.prepend(stamp)}}
 // Correct the inherited live API labels: static mode never claims live queries.
 for(const el of document.querySelectorAll('footer p')){if(el.textContent===tr(lang,'dataNote'))el.textContent=messages[lang][4]+': '+(snapshot.mirror?.overview_updated_at??snapshot.updated_at)}
 for(const el of document.querySelectorAll('.searchfoot small'))el.textContent=messages[lang][3];
 for(const a of document.querySelectorAll('a[href]')){const href=a.getAttribute('href');if(isResearch&&/^\/(?:ja|en|zh|ko|es|fr)\/methodology$/.test(href))a.setAttribute('href','#'+href.replace('methodology','research'));else if(internal(href))a.setAttribute('href','#'+href)}
 for(const form of document.querySelectorAll('form'))form.addEventListener('submit',e=>{e.preventDefault();const target=form.getAttribute('action');const q=new URLSearchParams(new FormData(form));for(const [k,v] of [...q])if(!v)q.delete(k);location.hash=target+(q.size?'?'+q:'');});
 scrollTo(0,0);
}
try {
 const response=await nativeFetch(new URL('pages/data.json',base),{cache:'no-cache'});if(!response.ok)throw Error('Data unavailable');
 snapshot=await response.json();if(!Array.isArray(snapshot.findings))throw Error('Invalid data');
 setRpcTransport(makeSnapshotTransport(snapshot));await render();window.addEventListener('hashchange',()=>render().catch(console.error))
}catch(e){document.querySelector('#status p').textContent='保存データの読み込みに失敗しました。原サイトをご確認ください。'}
