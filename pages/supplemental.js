// Summary of the owner-supplied Japanese document 調査報告2.md (2026-12-28).
// Separate from upstream Audit Science records; not an independent reanalysis.
const labels={
ja:['提供された補足調査','論文の引用先と原図をたどる','提供資料「調査報告2.md」（2026年12月28日）に基づく概要。ミラー側が独立に再検証した結果ではありません。原資料や計算過程の一部は添付されていないため、未確認です。故意・不正・撤回の要否を判断するものではありません。','原典・照合先','指摘8726の補足調査'],
en:['Supplementary research','Tracing citations and original figures','Summary of the supplied report (28 Dec 2026), not an independent replication by this mirror. Some referenced files and calculations were not supplied. No conclusion about intent, misconduct or retraction follows.','Sources','Supplement for finding 8726'],
zh:['补充调查','追溯引文与原图','根据提供的报告（2026年12月28日）整理，不代表本站独立复核。部分引用文件和计算过程未提供，不可据此判断故意、不端或撤稿必要性。','来源','指摘8726的补充调查'],
ko:['보충 조사','인용 문헌과 원본 그림 확인','제공된 보고서(2026년 12월 28일)의 요약이며 이 미러의 독립적 재검증 결과가 아닙니다. 일부 참조 자료와 계산 과정은 제공되지 않았습니다. 고의, 부정행위, 철회 여부는 판단하지 않습니다.','출처','지적 8726 보충 조사'],
es:['Investigación complementaria','Rastrear citas y figuras originales','Resumen del informe facilitado (28 dic 2026), no una reproducción independiente por este espejo. Algunos archivos y cálculos no se facilitaron. No determina intención, fraude ni necesidad de retractación.','Fuentes','Complemento del hallazgo 8726'],
fr:['Recherche complémentaire','Retracer les citations et figures originales','Résumé du rapport fourni (28 déc. 2026), sans réplication indépendante par ce miroir. Certains fichiers et calculs cités ne sont pas disponibles. Aucune conclusion sur une intention, une fraude ou une rétractation.','Sources','Complément pour le constat 8726']};
const notes=[
 {id:8726,title:'Finding 8726 / Figure 8h',links:[['Audit Science','https://audit.science/finding/8726'],['Community mirror','https://jimoto-llm.org/mirror-audit.science/finding/8726'],['Original figure','https://pmc-oa-opendata.s3.amazonaws.com/PMC6275156.1/nihms-1503455-f0014.jpg']],body:{
 ja:'提供報告では2枚の切り抜きが著者稿の拡張データ図8hと画素単位で一致し、温度表示の異なる2曲線に平均0.72画素の差を報告しています。掲載理由や後続研究の測定への影響は未確定です。',
 en:'The supplied report describes two crops matching Extended Data Fig. 8h pixel-for-pixel and a mean difference of 0.72 pixels between curves with different temperature labels. The reason and effect on subsequent measurements remain undetermined.',
 zh:'报告称两张裁剪图与扩展数据图8h逐像素一致，不同温度标签的曲线平均差0.72像素。原因及对后续测量的影响尚未确定。',
 ko:'제공 보고서는 두 이미지가 확장 데이터 그림 8h와 픽셀 단위로 일치하며 서로 다른 온도 표기의 곡선 간 평균 차이가 0.72픽셀이라고 설명합니다. 원인과 후속 측정 영향은 미확정입니다.',
 es:'El informe describe dos recortes idénticos píxel a píxel a la figura 8h y una diferencia media de 0,72 píxeles entre curvas con temperaturas diferentes. Se desconocen la causa y el impacto posterior.',
 fr:'Le rapport décrit deux extraits identiques pixel par pixel à la figure 8h et une différence moyenne de 0,72 pixel entre des courbes aux températures distinctes. La cause et les effets ultérieurs restent indéterminés.'}},
 {title:'IntentKV / Tables 1, 4; Figure 5',links:[['Table 1','https://aclanthology.org/2026.acl-long.1250.pdf#page=6'],['Figure 5','https://aclanthology.org/2026.acl-long.1250.pdf#page=8'],['Table 4','https://aclanthology.org/2026.acl-long.1250.pdf#page=9']],body:{
 ja:'SnapKVの6得点は一致する一方、16Kと8Kの判定が異なると報告されています。図5の1Kと2Kの表示は85.5で、表4の1K平均を80.5と再計算した場合、改善幅は5.0ポイントです。',
 en:'The report identifies identical six SnapKV scores but differing 16K/8K labels. Figure 5 shows 85.5 at both 1K and 2K; the report recomputes the 1K table average as 80.5, implying a 5-point gain.',
 zh:'报告指出SnapKV的六项分数相同，但16K/8K判定不同；图5的1K和2K均为85.5，表4的1K均值重算为80.5，差5个百分点。',
 ko:'SnapKV 6개 점수는 같지만 16K/8K 판정이 다르며, 그림 5의 1K와 2K는 85.5로 표시됩니다. 보고서의 표 4 재계산 결과 1K 평균 80.5, 차이 5점입니다.',
 es:'El informe encuentra seis puntuaciones SnapKV iguales con etiquetas 16K/8K distintas; la figura 5 muestra 85,5 en 1K y 2K, frente al promedio 80,5 recalculado en la tabla 4.',
 fr:'Le rapport signale six scores SnapKV identiques, mais des seuils 16K/8K différents. La figure 5 affiche 85,5 pour 1K et 2K ; la moyenne 1K recalculée est de 80,5.'}},
 {title:'RULER / Long-context thresholds',links:[['RULER table 12','https://arxiv.org/pdf/2404.06654v3#page=25'],['External trial','https://github.com/NVIDIA/RULER/issues/36']],body:{
 ja:'掲載基準85.6%に対し、同じ13課題の平均と仮定すると87.2231%という試算です。判定線だけを変更する仮定では一部モデルの実効長が変わりますが、どの基準が正しいかは確定していません。',
 en:'The report estimates 87.2231% under an equal-weight mean of 13 tasks versus the published 85.6%. Changing only the threshold changes some effective-length labels; the correct threshold remains unresolved.',
 zh:'报告在13项任务等权平均的假设下得到87.2231%，与公布的85.6%不同。仅修改阈值会改变部分有效长度判定，哪一基准正确尚未确定。',
 ko:'13개 과제의 동일 가중 평균은 87.2231%로 공개 기준 85.6%와 다르다고 보고합니다. 임계값만 바꾸면 일부 유효 길이 판정이 변경되지만 올바른 기준은 미확정입니다.',
 es:'El informe estima 87,2231% al promediar 13 tareas con igual peso, frente al 85,6% publicado. Cambiar solo el umbral altera algunas longitudes efectivas; el umbral correcto no está confirmado.',
 fr:'Le rapport estime 87,2231 % pour une moyenne équipondérée de 13 tâches, contre 85,6 % publié. Modifier uniquement le seuil change certaines longueurs effectives ; le seuil correct reste incertain.'}},
 {title:'COLING 2025 / Model name comparison',links:[['COLING table 7','https://aclanthology.org/2025.coling-main.326.pdf#page=8'],['RULER table 12','https://arxiv.org/pdf/2404.06654v3#page=25']],body:{
 ja:'COLING表7の「Mixtral 7B」の6得点がRULER表12の「Mistral 7B」と一致すると報告されています。意図された比較モデルは不明です。',
 en:'The report notes that six scores labelled Mixtral 7B in COLING Table 7 match Mistral 7B in RULER Table 12. The intended comparison model is not established.',
 zh:'报告称COLING表7中Mixtral 7B的六项分数与RULER表12中Mistral 7B相同，实际比较模型未确定。',
 ko:'COLING 표 7의 Mixtral 7B 점수 6개가 RULER 표 12의 Mistral 7B와 일치한다고 보고합니다. 의도한 비교 모델은 미확정입니다.',
 es:'El informe indica que seis puntuaciones etiquetadas Mixtral 7B en COLING coinciden con Mistral 7B en RULER. No se ha establecido el modelo previsto.',
 fr:'Selon le rapport, six scores étiquetés Mixtral 7B dans COLING correspondent à Mistral 7B dans RULER. Le modèle de comparaison voulu reste incertain.'}},
 {title:'Wang et al. / Figure versions',links:[['Version 1 Fig. 7','https://arxiv.org/pdf/2402.01908v1#page=16'],['Version 3 Fig. 6','https://arxiv.org/pdf/2402.01908v3#page=9'],['Version 3 Fig. 4','https://arxiv.org/pdf/2402.01908v3#page=7']],body:{
 ja:'異なる版で色は変わるが白以外の画素位置が一致する例を報告。距離と類似度の再計算とは区別され、人間よりモデル回答の幅が小さいという公開集計の傾向は残るとしています。',
 en:'The report describes changed colors but matching non-white pixel positions across versions. It distinguishes this from distance/similarity recalculations and says the aggregate trend of narrower model responses remains.',
 zh:'报告称不同版本颜色变化而非白像素位置一致；这与距离和相似度重算不同，模型回答范围较窄的汇总趋势仍保留。',
 ko:'버전별 색 변화에도 비백색 픽셀 위치가 같다고 보고합니다. 거리·유사도 재계산과는 별개이며 모델 응답의 폭이 좁은 공개 집계의 경향은 남습니다.',
 es:'Se describen cambios de color con posiciones de píxeles no blancos coincidentes entre versiones. Se distingue del recálculo de distancias y similitudes; permanece la tendencia agregada de menor diversidad del modelo.',
 fr:'Le rapport décrit des couleurs modifiées mais des positions de pixels non blancs identiques entre versions, distinctes du recalcul des distances et similarités. La tendance agrégée à une moindre diversité des modèles subsiste.'}},
 {title:'HealthBench / Cited Tanno work',links:[['HealthBench p. 19','https://arxiv.org/pdf/2505.08775#page=19']],body:{
 ja:'提供報告はTannoの349が報告件数であり、349人の独立した患者を意味しない点を区別しています。個別記録を確認できないため統計的な確かさは保留されています。',
 en:'The supplied report distinguishes 349 reports from 349 independent patients. Individual records were not available to establish statistical certainty.',
 zh:'报告区分349份报告与349名独立患者；缺少个体记录，统计确定性仍待确认。',
 ko:'349건의 보고와 독립된 환자 349명을 구분합니다. 개별 기록이 없어 통계적 확실성은 보류합니다.',
 es:'El informe distingue 349 informes de 349 pacientes independientes. Sin registros individuales, la certeza estadística queda pendiente.',
 fr:'Le rapport distingue 349 signalements de 349 patients indépendants. Sans dossiers individuels, la certitude statistique reste en suspens.'}},
 {title:'Reported verification scope',links:[['Audit Science methodology','https://audit.science/methodology'],['Community mirror','https://jimoto-llm.org/mirror-audit.science/']],body:{
 ja:'提供報告では重点6件の引用経路、公開PDFの計310ページ、共同ミラーの7件、学会資料304ファイルを照合したとしています。ただし関連CSV、画像照合結果、再現手順はこのファイルに含まれていません。',
 en:'The supplied report describes checking six citation paths, 310 PDF pages, seven community-mirror findings and 304 conference files. The supporting CSVs, image comparisons and reproduction procedure were not supplied.',
 zh:'报告称检查了6条引用路径、310页PDF、7条社区镜像记录及304份会议文件。支持CSV、图像比对和复现步骤未提供。',
 ko:'인용 경로 6건, PDF 310쪽, 커뮤니티 미러 7건, 학회 자료 304개를 비교했다고 보고합니다. 근거 CSV, 이미지 비교, 재현 절차는 제공되지 않았습니다.',
 es:'El informe describe seis rutas de citas, 310 páginas PDF, siete registros del espejo comunitario y 304 archivos de congresos. No se facilitaron CSV, comparaciones de imágenes ni procedimiento de reproducción.',
 fr:'Le rapport décrit six chemins de citation, 310 pages PDF, sept constats du miroir communautaire et 304 fichiers de conférences. Les CSV, comparaisons d’images et procédures de réplication ne sont pas fournis.'}},
 {title:'Other reported recalculations / unresolved',links:[],body:{
 ja:'Ewingの順位表の首位が掲載66行から式の再計算63行へ変わるという報告や、交差エントロピーの分母、層正規化、Differential Transformerの実装差に関する検討があります。原計算ファイルと論文への直接リンクが添付されていないため、独立検証待ちです。',
 en:'The report describes a ranking change (row 66 to 63) and examines cross-entropy denominators, layer normalization and Differential Transformer implementations. Direct paper links and calculation files are unavailable here, so these remain unverified.',
 zh:'报告称排名首位从第66行变为第63行，并讨论交叉熵分母、层归一化及Differential Transformer实现差异。缺少直接论文链接和计算文件，尚未独立验证。',
 ko:'순위 1위가 66행에서 63행으로 변경되는 사례와 교차 엔트로피 분모, 층 정규화, Differential Transformer 구현 차이를 다룹니다. 논문 직접 링크와 계산 파일이 없어 독립 검증 전입니다.',
 es:'El informe describe un cambio de la primera posición (fila 66 a 63) y analiza denominadores de entropía cruzada, normalización de capas e implementaciones de Differential Transformer. Sin enlaces directos ni cálculos, quedan sin verificar.',
 fr:'Le rapport décrit un changement de première place (ligne 66 à 63) et examine les dénominateurs de l’entropie croisée, la normalisation de couche et Differential Transformer. Sans liens directs ni fichiers de calcul, ces éléments restent non vérifiés.'}}

];
const mk=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e};
function card(note,l){const a=mk('article',null,'finding'),head=mk('h3',note.title);a.append(head,mk('p',note.body[l]??note.body.en));const links=mk('div',null,'actions');for(const [name,url] of note.links){const link=mk('a',name+' ↗','secondary');link.href=url;link.target='_blank';link.rel='noopener noreferrer';links.append(link)}a.append(links);return a}
export function addSupplementalLink(container,l){const a=mk('a',labels[l][0]+' →');a.href='#/'+l+'/research';const p=mk('p');p.append(a);container?.append(p)}
export function renderSupplemental(main,l){const t=labels[l],section=mk('section',null,'detail');section.append(mk('h1',t[1]),mk('p',t[2],'notice'));const list=mk('div',null,'cards');for(const note of notes)list.append(card(note,l));main.replaceChildren(section,list)}
export function addFindingSupplemental(main,l,id){const note=notes.find(n=>String(n.id)===id);if(!note)return;const a=mk('section',null,'detail');a.append(mk('h2',labels[l][4]),mk('p',labels[l][2],'notice'),card(note,l));main?.append(a)}
