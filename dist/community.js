/* Public snapshots are opt-in. Draft maps stay in local browser storage. */
(function(){
 const button=document.createElement('button');button.type='button';button.textContent='community';button.id='communityButton';document.querySelector('.header-actions').prepend(button);
 const dialog=document.createElement('dialog');dialog.className='community-dialog';dialog.id='communityDialog';dialog.setAttribute('aria-label','Published collections');document.body.append(dialog);
 let publications=[],scores=new Map(),browseCollection=activeCollection.id,busy=false,loadToken=0;
 const esc=escapeHTML;
 const apiBase=location.origin==='https://kxchier.github.io'?'https://art-axes-community.katechier.chatgpt.site/api/publications':new URL('./api/publications',location.href).href;
 const isLocalPreview=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
 const snapshotId=new URLSearchParams(location.search).get('snapshot');
 const key=()=>`art-axes-${isLocalPreview?'live-':''}publication-${activeCollection.id}-${session.name.toLocaleLowerCase()}`;
 const ownershipKeys=()=>{const name=session.name.toLocaleLowerCase();return [`art-axes-live-publication-${activeCollection.id}-${name}`,`art-axes-publication-${activeCollection.id}-${name}`];};
 const ownership=()=>{let fallback={};for(const storageKey of ownershipKeys()){try{const saved=JSON.parse(localStorage.getItem(storageKey)||'null');if(saved?.editToken)return saved;if(saved&&storageKey===key())fallback=saved;}catch{/* Ignore a damaged ownership record. */}}return fallback;};
 const tokenKey=id=>`art-axes-publication-token-${id}`;
 const rememberToken=(id,token)=>{if(id&&token)try{localStorage.setItem(tokenKey(id),token);}catch{/* The in-memory publish can still update this visit. */}};
 const tokenFor=id=>{try{return localStorage.getItem(tokenKey(id))||'';}catch{return '';}};
 const publishToken=()=>ownership().editToken||'';
 const snapshot=()=>({collection:activeCollection.id,owner:session.name,title:document.getElementById('publicationTitle')?.value.trim()||`${session.name}’s ${activeCollection.name}`,items:films.map(f=>f.title),labelVectors:Object.fromEntries(session.magnets.map(m=>PersonalSimilarity.normalizeLabel(m.label)).filter(label=>embeddings.has(label)).map(label=>[label,embeddings.get(label)])),labels:session.magnets.map(m=>({label:m.label,ratings:m.ratings.map(Math.round),inferred:m.inferred||[]})),layout:publishedMapLayout()});
 async function api(path,options={}){const response=await fetch(apiBase+path,{...options,headers:{'Content-Type':'application/json',...options.headers}});let data;try{data=await response.json();}catch{throw new Error('Community is temporarily unavailable. Please try again shortly.');}if(!response.ok)throw new Error(data.error||'Request failed.');return data;}
 function status(message){const node=document.getElementById('communityStatus');if(node)node.textContent=message;}
 function viewerDraft(collectionId){
  if(collectionId===activeCollection.id&&session?.magnets?.length)return {name:session.name,items:films.map(film=>film.title),magnets:session.magnets};
  try{
   const saved=JSON.parse(localStorage.getItem(CollectionCatalog.storageKey(collectionId))||'null');
   const current=saved?.sessions?.[saved.active];
   const items=collectionRegistry.find(entry=>entry.id===collectionId)?.items||[];
   if(current?.magnets?.length)return {name:current.name,items:items.map(item=>item.title),magnets:current.magnets};
  }catch{/* A missing local draft just hides similarity. */}
  return null;
 }
 function compareSnapshot(draft,collectionId){
  const labels=draft.magnets.filter(magnet=>typeof magnet.label==='string'&&magnet.label.trim()).slice(0,100).map(magnet=>({label:magnet.label.trim().slice(0,100),ratings:draft.items.map((_,i)=>Number.isFinite(magnet.ratings?.[i])?Math.max(0,Math.min(100,Math.round(magnet.ratings[i]))):0),inferred:(Array.isArray(magnet.inferred)?magnet.inferred:[]).filter(i=>Number.isInteger(i)&&i>=0&&i<draft.items.length)}));
  const labelVectors=Object.fromEntries(labels.map(entry=>PersonalSimilarity.normalizeLabel(entry.label)).filter(label=>embeddings.has(label)).map(label=>[label,embeddings.get(label)]));
  return {collection:collectionId,owner:draft.name,title:`${draft.name}’s map`,items:draft.items,labels,labelVectors};
 }
 function percent(value){return `${Math.max(0,Math.min(100,value)).toFixed(1)}%`;}
 function framePreview(items,magnets){
  const points=[...items,...magnets];
  const minX=Math.min(...points.map(point=>point.x)),maxX=Math.max(...points.map(point=>point.x));
  const minY=Math.min(...points.map(point=>point.y)),maxY=Math.max(...points.map(point=>point.y));
  const spanX=Math.max(.12,maxX-minX),spanY=Math.max(.12,maxY-minY);
  const aspect=1.7,content=spanX/spanY,padX=.16,padY=.2;
  const scale=content>aspect*(1-padY*2)/(1-padX*2)?(1-padX*2)/spanX:(1-padY*2)/spanY;
  const usedX=spanX*scale,usedY=spanY*scale;
  const ox=(1-usedX)/2-minX*scale,oy=(1-usedY)/2-minY*scale;
  const place=point=>({...point,x:ox+point.x*scale,y:oy+point.y*scale});
  return {items:items.map(place),magnets:magnets.map(place)};
 }
 function magnetHue(publication,label,index){
  const own=session&&publication.collection===activeCollection.id&&String(publication.username||'').toLocaleLowerCase()===String(session.name||'').toLocaleLowerCase();
  if(own&&Array.isArray(themeGroups)){
   const name=String(label||'').normalize('NFKC').trim().toLocaleLowerCase().replace(/\s+/gu,' ');
   const theme=themeGroups.find(theme=>theme.id===label||theme.id===name||(theme.labels||[]).includes(name));
   if(theme)return (themeGroups.indexOf(theme)*137.508+12)%360;
  }
  return (index*137.508+12)%360;
 }
 function mini(publication){
  const preview=PublishedSession.previewForPublication(publication);
  const posters=new Map((collectionRegistry.find(entry=>entry.id===publication.collection)?.items||[]).map(item=>[item.title,item.poster]));
  const rawItems=(preview.items||[]).filter(item=>Number.isFinite(item?.x)&&Number.isFinite(item?.y));
  const rawMagnets=(preview.magnets||[]).filter(item=>Number.isFinite(item?.x)&&Number.isFinite(item?.y)).map((item,index)=>({...item,hue:magnetHue(publication,item.label,index)}));
  if(!rawItems.length&&!rawMagnets.length)return '<div class="community-mini"></div>';
  const {items,magnets}=framePreview(rawItems,rawMagnets);
  return `<div class="community-mini" aria-hidden="true">${items.map(item=>{const src=posters.get(item.title);return src?`<img class="community-poster" alt="" src="${esc(src)}" style="left:${percent(item.x*100)};top:${percent(item.y*100)}">`:`<i class="community-dot" style="left:${percent(item.x*100)};top:${percent(item.y*100)}"></i>`;}).join('')}${magnets.map(item=>`<b class="community-magnet-dot" style="left:${percent(item.x*100)};top:${percent(item.y*100)};--magnet-hue:${item.hue}">${esc(item.label)}</b>`).join('')}</div>`;
 }
 function similarityText(publication,draft){
  if(!draft)return 'sign in and add labels to see similarity';
  if(String(draft.name||'').toLocaleLowerCase()===String(publication.username||'').toLocaleLowerCase())return 'your published map';
  if(!scores.has(publication.id))return 'comparing…';
  const comparison=scores.get(publication.id);
  if(!comparison.sharedPerspectives&&comparison.semanticReady===false)return 'label meanings unavailable · reopen when loaded';
  return comparison.score===null?'no shared perspectives yet':`${comparison.sharedPerspectives} shared ${comparison.sharedPerspectives===1?'perspective':'perspectives'} · ${comparison.score}% agreement${comparison.semanticReady===false?' · partial label matching':''}`;
 }
 function pageUrl(publication){const url=new URL('./',location.href);url.searchParams.set('collection',publication.collection);url.searchParams.set('snapshot',publication.id);return url.href;}
 function render(){
  const draft=viewerDraft(browseCollection);
  const canUnpublish=publication=>!!session&&String(publication.username||'').toLocaleLowerCase()===session.name.toLocaleLowerCase()&&!!(tokenFor(publication.id)||publishToken());
  const cards=publications.length?publications.map(publication=>`<article class="community-card"><a href="${esc(pageUrl(publication))}" target="_blank" rel="noopener">${mini(publication)}<h3>${esc(publication.title)}</h3><p>@${esc(publication.username)} · ${publication.labels.length} labels</p><p class="community-score" data-score="${esc(publication.id)}">${esc(similarityText(publication,draft))}</p></a><div data-perspectives="${esc(publication.id)}"></div>${canUnpublish(publication)?`<button type="button" class="quiet" data-unpublish="${esc(publication.id)}">unpublish</button>`:''}</article>`).join(''):'<p>No published maps for this collection yet.</p>';
  dialog.innerHTML=`<div class="panel-heading"><h2>community</h2><button type="button" id="closeCommunity" class="quiet" aria-label="Close community">×</button></div><p>Snapshots of published maps for one collection. Each one opens as its own page.</p><p class="small-note">Shared perspectives are matching label meanings. Agreement compares your ratings only within those matched perspectives; extra labels do not lower it. Expand “shared perspectives” to see the label pairs and agreement for each. AI-filled ratings and joint zeros are excluded.</p><label class="community-collection">collection<select id="communityCollection">${collectionRegistry.map(entry=>`<option value="${esc(entry.id)}" ${entry.id===browseCollection?'selected':''}>${esc(entry.name)}</option>`).join('')}</select></label><p id="communityStatus" role="status"></p><div class="community-grid">${cards}</div>
  ${session?`<section class="publish-section"><h3>publish your ${esc(activeCollection.name)} map</h3><p>Publishing saves label strengths, influence sliders, magnet positions, and anything you moved. Later edits stay private until you publish again.</p><form id="publishForm">${publishToken()?`<label>snapshot to update<select id="publicationTarget">${publications.filter(p=>p.collection===activeCollection.id&&String(p.username).toLocaleLowerCase()===session.name.toLocaleLowerCase()).map(p=>`<option value="${esc(p.id)}" ${p.id===ownership().id?'selected':''}>${esc(p.title)} · ${esc(new Date(p.updated).toLocaleString())}</option>`).join('')}</select></label>`:''}<label>collection title<input id="publicationTitle" required maxlength="100" value="${esc(ownership().title||`${session.name}’s ${activeCollection.name}`)}"></label>${ownership().editToken?'<button type="submit" class="primary">update published snapshot</button><button type="button" id="unpublishProfile">unpublish</button>':ownership().restored?'<p class="small-note">Unpublish from the browser that published this map. This browser does not have that publish key, so the public map stays up.</p>':'<button type="submit" class="primary">publish collection</button>'}</form></section>`:'<p>Enter your name and create a label to publish your own map.</p>'}`;
  document.getElementById('closeCommunity').onclick=()=>dialog.close();
  async function removePublished(id){const token=tokenFor(id)||publishToken();await api('/'+id,{method:'DELETE',headers:{Authorization:'Bearer '+token}});try{localStorage.removeItem(tokenKey(id));}catch{/* The public map is already gone. */}if(ownership().id===id)for(const storageKey of ownershipKeys())localStorage.removeItem(storageKey);await load();status('Unpublished. Your map in this browser is still saved.');}
  for(const button of dialog.querySelectorAll('#unpublishProfile,[data-unpublish]'))button.onclick=async event=>{event.preventDefault();event.stopPropagation();const id=button.dataset.unpublish||ownership().id;if(!id)return;if(button.dataset.confirm!=='1'){button.dataset.confirm='1';button.textContent='unpublish this map?';return;}try{await removePublished(id);}catch(error){status(error.message);}};
  document.getElementById('communityCollection').onchange=event=>{browseCollection=event.target.value;scores=new Map();load();};
  if(!session)return;
  document.getElementById('publishForm').onsubmit=async event=>{event.preventDefault();if(busy)return;if(!session.magnets.length){status('Add a personal label before publishing.');return;}if(ownership().restored&&!ownership().editToken){status('These labels are already public. Update them from the browser that published this collection.');return;}busy=true;status('Publishing…');try{const saved={...ownership()},username=session.name;const target=document.getElementById('publicationTarget')?.value;if(target&&saved.editToken)saved.id=target;const result=await api(saved.id?'/'+saved.id:'',{method:saved.id?'PUT':'POST',headers:saved.editToken?{Authorization:'Bearer '+saved.editToken}:{},body:JSON.stringify({...snapshot(),username})});const editToken=result.editToken||saved.editToken;rememberToken(result.id,editToken);localStorage.setItem(key(),JSON.stringify({id:result.id,editToken,username:result.username,title:result.title}));if(!result.layout)throw new Error('The server did not save the map layout. Your local arrangement is still open; retry after the server is updated.');browseCollection=activeCollection.id;await load();status('Published. Open it from the snapshots above.');}catch(error){status(error.message);}finally{busy=false;}};
 }
 async function loadScores(token,draft){
  if(!draft)return;
  try{
   const current=compareSnapshot(draft,browseCollection);
   if(token!==loadToken)return;
   scores=new Map(publications.map(publication=>{
    const vectors=new Map(Object.entries({...publication.labelVectors,...current.labelVectors}));
    return [publication.id,ProfileSimilarity.compare(current,publication,vectors)];
   }));
   for(const publication of publications){
    const node=dialog.querySelector(`[data-score="${CSS.escape(publication.id)}"]`);if(node)node.textContent=similarityText(publication,draft);
    const breakdown=dialog.querySelector(`[data-perspectives="${CSS.escape(publication.id)}"]`),comparison=scores.get(publication.id);
    if(breakdown)breakdown.innerHTML=comparison.matches.length?`<details class="community-perspectives"><summary>shared perspectives</summary>${comparison.matches.map(match=>`<p><b>${esc(match.leftLabel)}</b> ↔ <b>${esc(match.rightLabel)}</b><br>${match.score}% agreement · ${match.comparedItems} ${match.comparedItems===1?'object':'objects'}</p>`).join('')}</details>`:'';
   }
  }catch(error){if(token===loadToken)status(error.message);}
 }
 async function load(){
  const token=++loadToken;render();status('Loading published maps…');
  try{
   const result=await api('?collection='+encodeURIComponent(browseCollection));
   if(token!==loadToken)return;
   publications=result.publications||[];scores=new Map();render();
   await loadScores(token,viewerDraft(browseCollection));
  }catch(error){if(token===loadToken)status(error.message);}
 }
 let restoringPublication=false;
 async function restorePublishedLabels(){
  if(!session||session.magnets.length||restoringPublication||snapshotId)return;
  const name=session.name;restoringPublication=true;
  try{
   const result=await api('?collection='+encodeURIComponent(activeCollection.id)+'&user='+encodeURIComponent(name));
   if(!session||session.name!==name||session.magnets.length)return;
   const mine=(result.publications||[]).find(entry=>entry&&entry.collection===activeCollection.id&&String(entry.username||'').toLocaleLowerCase()===name.toLocaleLowerCase()&&Array.isArray(entry.labels)&&entry.labels.length);
   if(mine&&adoptPublishedSnapshot(mine)&&!ownership().editToken)localStorage.setItem(key(),JSON.stringify({id:mine.id,username:mine.username,title:mine.title,restored:true}));
  }catch{/* A missing public snapshot leaves the empty local draft unchanged. */}
  finally{restoringPublication=false;}
 }
 const beginParticipant=openParticipant;
 openParticipant=name=>{beginParticipant(name);restorePublishedLabels();};
 function restoreKateArrangement(){
  if(snapshotId||activeCollection.id!=='berkeley'||!session||session.name.toLocaleLowerCase()!=='kate'||!session.magnets.length)return;
  const flag='art-axes-kate-berkeley-live-layout';
  try{if(localStorage.getItem(flag)==='1')return;}catch{return;}
  PublishedSession.applyLayout(session,PublishedSession.arrangementFor({collection:'berkeley',username:'kate'}),films.map(film=>film.title));
  mapPositions=null;magnetSignature='';
  try{localStorage.setItem(flag,'1');}catch{/* The arrangement still applies for this visit. */}
  save();render();
 }
 if(session&&!snapshotId){restorePublishedLabels();restoreKateArrangement();}
 document.addEventListener('label-embeddings-ready',()=>{if(dialog.open)loadScores(loadToken,viewerDraft(browseCollection));});
 document.addEventListener('ai-strengths-ready',()=>{if(dialog.open)loadScores(loadToken,viewerDraft(browseCollection));});
 button.onclick=()=>{publications=[];scores=new Map();render();dialog.showModal();load();};
 if(snapshotId){
  $('welcome').hidden=true;$('phase').textContent='published snapshot';$('progressText').textContent='opening published map…';
  api('/'+encodeURIComponent(snapshotId)).then(publication=>{if(!presentPublishedSnapshot(publication))$('progressText').textContent='This published map could not be opened.';}).catch(error=>{$('progressText').textContent=error.message;});
 }else if(new URLSearchParams(location.search).get('user'))button.click();
})();
