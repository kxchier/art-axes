(function(){
  const items=collectionRegistry.find(c=>c.id==='berkeley').items,esc=escapeHTML;
  const button=document.createElement('button');button.type='button';button.textContent='collective map';
  document.querySelector('.header-actions').prepend(button);
  const page=document.createElement('main');page.className='collective-page';page.hidden=true;page.setAttribute('aria-label','Collective restaurant map');document.body.append(page);
  page.innerHTML=`<header class="collective-heading"><div><span class="small-note">EXPERIMENT / BERKELEY RESTAURANTS</span><h2>Everyone’s labels</h2></div><button type="button" data-back>← back to my map</button><p class="collective-intro">Explore the ways people see Berkeley. Related labels form broad themes, and similar themes sit near each other. Restaurants float near the labels people rated them strongly on; select either to compare perspectives.</p></header><div class="collective-toolbar"><label><input id="collectiveRestaurants" type="checkbox" checked> restaurants</label><button type="button" data-refresh>refresh publications</button><button type="button" data-zoom="in" aria-label="Zoom in">+</button><button type="button" data-zoom="out" aria-label="Zoom out">−</button><button type="button" data-readable>readable view</button><button type="button" data-reset>overview</button><span id="collectiveCount" role="status"></span></div><div class="collective-body"><div class="collective-stage"><svg id="collectiveCanvas" viewBox="0 0 1800 1100" aria-label="Restaurants and collective label magnets"></svg><p class="collective-legend">drag to explore labels · scroll to zoom · overview to see everything</p></div><aside id="collectiveDetails" aria-live="polite"></aside></div><details class="collective-about"><summary>about this map</summary><p class="collective-method">Latest published snapshot per person. Themes group closely related wording, with a minimum similarity for every label pair. The overview shows up to 16 of the most shared themes. Theme positions blend label meaning (70%) and restaurant-rating patterns (30%) when at least three restaurants have usable ratings; otherwise they use meaning. Restaurant positions reflect ratings. Original wording stays visible. Each person contributes once per label group and restaurant; people without that label are excluded from its average. AI-filled ratings are excluded. Published zeros count as zero; older snapshots do not distinguish unassigned zeros. Distances are exploratory, not agreement scores. Your personal map stays saved separately.</p></details>`;
  const svg=page.querySelector('svg'),details=page.querySelector('aside'),status=page.querySelector('#collectiveCount');
  let publications=[],vectors={},data,graph,selected=null,box={x:0,y:0,w:1800,h:1100},drag=null,loading=false;
  const applyBox=()=>svg.setAttribute('viewBox',`${box.x} ${box.y} ${box.w} ${box.h}`);
  function zoom(factor){const w=Math.max(120,Math.min(6000,box.w*factor)),h=w*box.h/box.w;box={x:box.x+(box.w-w)/2,y:box.y+(box.h-h)/2,w,h};applyBox();}
  function reset(){
    if(!graph?.nodes.length){box={x:0,y:0,w:1800,h:1100};applyBox();return;}
    const visible=graph.nodes.filter(n=>page.querySelector('#collectiveRestaurants').checked||n.kind==='label');const xs=visible.map(n=>n.x),ys=visible.map(n=>n.y);
    const x=Math.min(...xs)-140,y=Math.min(...ys)-90,w=Math.max(...xs)-x+140,h=Math.max(...ys)-y+100;
    box={x,y,w,h};applyBox();
  }
  function readableView(){
    if(!graph?.nodes.length)return;
    const nodes=graph.nodes.filter(n=>n.kind==='label'),rect=svg.getBoundingClientRect();
    if(!nodes.length){reset();return;}
    reset();
    const center={x:box.x+box.w/2,y:box.y+box.h/2};
    const aspect=rect.width/Math.max(1,rect.height);
    const overviewWidth=Math.max(box.w,box.h*aspect);
    // Stay near the overview so most themes remain visible at the default zoom.
    const w=Math.min(overviewWidth,Math.max(overviewWidth*.88,720,rect.width/.75)),h=w/aspect;
    box={x:center.x-w/2,y:center.y-h/2,w,h};applyBox();
  }
  function rows(label,index){
    const values=label.ratings[index];
    return values.length?`<div class="collective-opinions"><div class="opinion-track" aria-label="Individual ratings from zero to 100">${values.map((r,j)=>`<i style="left:${r.value}%;top:${4+(j%3)*5}px" title="@${esc(r.owner)}: ${Math.round(r.value)}"></i>`).join('')}</div><div class="opinion-scale"><span>0</span><span>100</span></div>${values.map(r=>`<details class="opinion-person"><summary>@${esc(r.owner)} <b>${Math.round(r.value)}</b></summary>${(r.originals||[r]).map(original=>`<p>${esc(original.label||label.label)} · ${Math.round(original.value)}</p>`).join('')}</details>`).join('')}</div>`:'<p class="small-note">No human ratings for this restaurant.</p>';
  }
  function showSelection(){
    page.classList.toggle('has-selection',!!selected);
    if(!selected){details.innerHTML='<span class="small-note">START WITH A LABEL</span><p>The overview shows the most shared themes. Choose a label card to compare people’s ratings across restaurants. Related original labels and their authors stay visible.</p><h3>One place, many perspectives</h3><p>Choose a floating restaurant to explore all the ways people described it. Turn restaurants off for a labels-only view.</p>';return;}
    const {kind,index}=selected;
    if(kind==='item'){
      details.innerHTML=`<img class="collective-detail-logo" src="${esc(items[index].poster)}" alt=""><h2>${esc(items[index].title)}</h2><p>One object, many perspectives · mean / 100</p>${data.labels.map((label,l)=>({label,l,mean:label.means[index]})).filter(r=>r.mean!==null).sort((a,b)=>b.mean-a.mean).map(({label,l,mean})=>`<section><button type="button" data-label="${l}">${esc(label.label)} <b>${Math.round(mean)}</b></button><meter min="0" max="100" value="${mean}"></meter>${rows(label,index)}</section>`).join('')||'<p>No human label ratings yet.</p>'}`;
    }else{
      const label=data.labels[index];
      details.innerHTML=`<h2>${esc(label.label)}</h2><p class="collective-originals">${label.members.map(m=>esc(m.label)).join(" · ")}</p><p>Each dot is a person. Expand a name for their original label and rating.</p>${items.map((item,i)=>({item,i,mean:label.means[i]})).filter(r=>r.mean!==null).sort((a,b)=>b.mean-a.mean).map(({item,i,mean})=>`<section><button type="button" data-item="${i}">${esc(item.title)} <b>${Math.round(mean)}</b></button><meter min="0" max="100" value="${mean}"></meter>${rows(label,i)}</section>`).join('')||'<p>No human ratings for this label yet.</p>'}`;
    }
  }
  function paint(){
    const showItems=page.querySelector('#collectiveRestaurants').checked;
    svg.innerHTML=(selected&&showItems?graph.edges.filter(edge=>selected.kind==='item'?edge.item===selected.index:edge.label===selected.index).map(edge=>{
      const a=graph.nodes[edge.a],b=graph.nodes[edge.b];
      return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#b497c2" stroke-opacity="${.15+edge.value/180}" stroke-width="${1+edge.value/70}"/>`;
    }).join(''):'')+graph.nodes.filter(node=>showItems||node.kind==='label').map(node=>{
      const active=selected?.kind===node.kind&&selected.index===node.index;
      let content;
      if(node.kind==='item')content=`<rect x="-40" y="-36" width="80" height="72" rx="12" fill="white"/><image href="${esc(items[node.index].poster)}" x="-30" y="-30" width="60" height="60"/><text y="52" text-anchor="middle" class="floating-title">${esc(node.label.length>23?node.label.slice(0,22)+'…':node.label)}</text>`;
      else {
        const label=data.labels[node.index],owners=new Set(label.ratings.flat().map(r=>r.owner));
        const words=node.label.split(' '),lines=[''];for(const word of words){if((lines[lines.length-1]+' '+word).trim().length>21&&lines[lines.length-1])lines.push('');lines[lines.length-1]=(lines[lines.length-1]+' '+word).trim();}
        const title=lines.slice(0,2).map((line,i)=>`<tspan x="-111" y="${-29+i*20}">${esc(line.slice(0,22))}${i===1&&lines.length>2?'…':''}</tspan>`).join('');
        const examples=label.members.filter(m=>m.key!==label.key).slice(0,2);
        const preview=examples.map((m,i)=>`<text x="-111" y="${13+i*15}" class="label-card-example">${esc(m.label.length>32?m.label.slice(0,31)+'…':m.label)}</text>`).join('');
        content=`<rect x="-130" y="-61" width="260" height="122" rx="15" fill="hsl(${(node.index*47+260)%360} 55% 95%)"/><text class="label-card-title">${title}</text>${preview}<text x="-111" y="49" class="label-card-meta">${label.members.length} ${label.members.length===1?'label':'labels'} · ${owners.size} ${owners.size===1?'person':'people'}</text>`;
      }
      return `<g role="button" tabindex="0" aria-label="${esc(node.label)}" data-kind="${node.kind}" data-index="${node.index}" transform="translate(${node.x},${node.y})" class="collective-node ${node.kind==='label'?'label-card':'floating-restaurant'} ${active?'selected':''}">${content}</g>`;
    }).join('');
  }
  function rebuild(){
    for(const [label,vector] of embeddings)if(!vectors[label])vectors[label]=vector;
    data=CollectiveMap.condense(CollectiveMap.aggregate(publications,items),vectors,ProfileSimilarity.MATCH_THRESHOLD,16);
    data.totalThemes=data.labels.length;
    data.labels=data.labels.slice().sort((a,b)=>new Set(b.ratings.flat().map(r=>r.owner)).size-new Set(a.ratings.flat().map(r=>r.owner)).size||b.members.length-a.members.length).slice(0,16);
    graph=CollectiveMap.layout(data);readableView();selected=null;
    status.textContent=`${data.people.length} ${data.people.length===1?'person':'people'} · ${data.originalCount} labels → ${data.labels.length} broad themes · ${items.length} restaurants`;
    paint();showSelection();
    if(!data.people.length)details.innerHTML='<h3>No published maps yet</h3><p>Publish a Berkeley restaurant map from Community, then refresh publications here.</p>';
  }
  async function load(){
    if(loading)return;loading=true;status.textContent='Loading published restaurant maps…';
    try{const base=location.origin==='https://kxchier.github.io'?'https://art-axes-community.katechier.chatgpt.site/api/publications':new URL('./api/publications',location.href).href;const response=await fetch(base+'?collection=berkeley');if(!response.ok)throw new Error('Could not load published maps. Try refreshing publications.');const result=await response.json();publications=result.publications||[];vectors={};for(const p of publications)for(const [label,vector] of Object.entries(p.labelVectors||{})){if(Array.isArray(vector)&&vector.every(Number.isFinite))vectors[PersonalSimilarity.normalizeLabel(label)]=vector;}reset();rebuild();}catch(error){status.textContent=error.message;details.innerHTML='<h3>Unable to load the collective map</h3><p>Use “refresh publications” to try again.</p>';}finally{loading=false;}
  }
  function choose(kind,index){selected={kind,index};paint();showSelection();details.insertAdjacentHTML('afterbegin','<button type="button" data-clear-selection class="text-button">← back to labels</button>');}
  svg.onclick=event=>{if(drag?.moved)return;const node=event.target.closest('[data-kind]');if(node)choose(node.dataset.kind,Number(node.dataset.index));};
  svg.onkeydown=event=>{if(!['Enter',' '].includes(event.key))return;const node=event.target.closest('[data-kind]');if(node){event.preventDefault();choose(node.dataset.kind,Number(node.dataset.index));svg.querySelector(`[data-kind="${node.dataset.kind}"][data-index="${node.dataset.index}"]`)?.focus();}};
  details.onclick=event=>{if(event.target.closest('[data-clear-selection]')){selected=null;paint();showSelection();return;}const label=event.target.closest('[data-label]'),item=event.target.closest('[data-item]');if(label)choose('label',Number(label.dataset.label));if(item)choose('item',Number(item.dataset.item));};
  svg.onwheel=event=>{event.preventDefault();zoom(event.deltaY>0?1.12:1/1.12);};
  svg.onpointerdown=event=>{if(event.target.closest('[data-kind]'))return;drag={x:event.clientX,y:event.clientY,box:{...box},moved:false};svg.setPointerCapture(event.pointerId);};
  svg.onpointermove=event=>{if(!drag)return;const rect=svg.getBoundingClientRect(),scale=Math.max(box.w/rect.width,box.h/rect.height);drag.moved=Math.hypot(event.clientX-drag.x,event.clientY-drag.y)>3;box={...box,x:drag.box.x-(event.clientX-drag.x)*scale,y:drag.box.y-(event.clientY-drag.y)*scale};applyBox();};
  svg.onpointerup=svg.onpointercancel=()=>{drag=null;};
  page.querySelector('#collectiveRestaurants').onchange=()=>{paint();reset();};
  page.querySelector('[data-back]').onclick=()=>{const url=new URL(location.href);url.searchParams.delete('view');history.pushState({},'',url);syncPage();};page.querySelector('[data-refresh]').onclick=load;page.querySelector('[data-reset]').onclick=reset;page.querySelector('[data-readable]').onclick=readableView;
  page.querySelectorAll('[data-zoom]').forEach(b=>b.onclick=()=>zoom(b.dataset.zoom==='in'?1/1.25:1.25));
  const app=document.querySelector('.app-shell');
  function syncPage(){
    const active=new URLSearchParams(location.search).get('view')==='collective';
    page.hidden=!active;app.hidden=active;
    document.body.classList.toggle('viewing-collective',active);
    document.title=active?'Everyone’s labels · Berkeley':'pairwise media graphs';
    if(active){page.querySelector('[data-back]').focus();if(!graph)load();}
    else button.focus();
  }
  button.onclick=()=>{const url=new URL(location.href);url.searchParams.set('view','collective');history.pushState({},'',url);syncPage();};
  window.addEventListener('popstate',syncPage);
  document.addEventListener('label-embeddings-ready',()=>{if(!page.hidden&&publications.length)rebuild();});
  syncPage();
})();
