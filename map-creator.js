/* O mestre cria um mapa a partir de uma cena e pode pintar detalhes por cima. */
const MAP_THEMES={
  forest:{name:'Floresta 🌳',image:'assets/maps/floresta-das-brumas.jpg',decoration:'tree'},
  cave:{name:'Caverna 🪨',image:'assets/maps/caverna-real.jpg',decoration:'rock'},
  tavern:{name:'Taverna 🍺',image:'assets/maps/taverna-do-corvo.jpg',decoration:'barrel'},
  coast:{name:'Costa 🌊',image:'assets/maps/costa-de-arton.jpg',decoration:'rock'},
  ruins:{name:'Ruínas 🏛️',image:'assets/maps/ruinas-esquecidas.jpg',decoration:'rock'},
  dungeon:{name:'Masmorra 🧱',image:'assets/maps/masmorra-de-pedra.jpg',decoration:'rock'}
};
MAPS.push({id:'created',name:'Mapa criado',kind:'Mapa do mestre',description:'Cena criada ou enviada pelo mestre.'});

const renderMapsBeforeCreator=renderMaps;
renderMaps=function(){
  if(role!=='mestre')return renderMapsBeforeCreator();
  const maps=MAPS.filter(map=>!state.room.deletedMaps?.includes(map.id)&&(map.id!=='created'||state.room.createdMap?.data));
  return `<div class="page">${heading('Biblioteca de mapas','Escolha um cenário, crie o seu ou envie uma imagem.',`<button type="button" class="button button-gold" id="openMapCreator">🖌️ Criar mapa</button><label class="button button-outline" for="uploadCreatedMap">⬆️ Enviar mapa</label><input id="uploadCreatedMap" type="file" accept="image/png,image/jpeg,image/webp" hidden><label class="button button-outline" for="uploadWorldMap">🗺️ Trocar mapa de Arton</label><input id="uploadWorldMap" type="file" accept="image/png,image/jpeg,image/webp" hidden>`)}
    <div class="grid-cards">${maps.map(map=>{
      const custom=map.id==='arton'&&state.room.customMap||map.id==='created'&&state.room.createdMap?.data;
      const image=custom?`style="background-image:url('${esc(custom)}')"`:'';
      const name=map.id==='created'?(state.room.createdMap?.name||map.name):map.name;
      return `<article class="map-card"><div class="map-thumb ${map.id} ${custom?'custom-world':''}" ${image}></div><div class="map-card-content"><span class="eyebrow">${esc(map.kind)}</span><h3>${esc(name)}</h3><p>${esc(map.description)}</p><div class="card-actions">${state.room.map===map.id?'<span class="badge">Em uso na mesa</span>':`<button class="button button-outline" data-use-map="${map.id}">Usar na mesa</button>`}${map.id==='created'?'<button class="plain-button" id="editCreatedMap">Editar</button>':''}${map.id!=='arton'?`<button class="plain-button" data-delete-map="${map.id}" type="button">Excluir mapa</button>`:''}</div></div></article>`;
    }).join('')}</div>${state.room.customMap?'<button class="plain-button" id="removeWorldMap" style="margin-top:14px">Restaurar Arton padrão</button>':''}${state.room.deletedMaps?.length?'<button class="plain-button" id="restoreMaps" style="margin-top:14px">Restaurar mapas excluídos</button>':''}
    <p class="source-note">O criador usa cenas locais como base. Exporte um PNG para compartilhar ou publicar em outro serviço. O mapa salvo na campanha aparece aos jogadores quando o mestre o revela.</p></div>`;
};

const bindViewBeforeCreator=bindView;
bindView=function(){
  bindViewBeforeCreator();
  if(view!=='mapas'||role!=='mestre')return;
  $('#openMapCreator').onclick=openMapCreator;
  const edit=$('#editCreatedMap');if(edit)edit.onclick=openMapCreator;
  $('#uploadCreatedMap').onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    try{
      const data=await mapFromFile(file);
      state.room.createdMap={name:file.name.replace(/\.[^.]+$/,'').slice(0,60)||'Meu mapa',data};
      if(state.room.mapMarks)state.room.mapMarks.created=[];
      state.room.map='created';state.room.mapHidden=false;state.room.camera={scale:1,x:0,y:0};
      if(!save())return;
      view='mesa';location.hash='mesa';render();toast('Mapa enviado e colocado na mesa.');
    }catch(error){toast(error.message)}
  };
};

function mapRandom(seed){let n=seed>>>0;return ()=>{n+=0x6D2B79F5;let t=n;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}}

function openMapCreator(){
  if(role!=='mestre')return;
  const recipe=state.room.createdMap?.recipe||{};
  let theme=MAP_THEMES[recipe.theme]?recipe.theme:'forest';
  let seed=Number.isInteger(recipe.seed)?recipe.seed:Math.floor(Math.random()*0xffffffff);
  let strokes=Array.isArray(recipe.strokes)?recipe.strokes.filter(s=>Array.isArray(s.points)).slice(0,250):[];
  let brush='tree',size=70,active=null,image=null,imageKey='',generation=0;
  modal('🖌️ Criador de mapas',`<div class="creator-toolbar"><label>Nome do mapa<input id="creatorName" maxlength="60" value="${esc(state.room.createdMap?.name||'Minha aventura')}"></label><label>Cenário<select id="creatorTheme">${Object.entries(MAP_THEMES).map(([key,item])=>`<option value="${key}" ${key===theme?'selected':''}>${item.name}</option>`).join('')}</select></label><button type="button" class="button button-outline" id="generateMap">🎲 Gerar variação</button></div>
    <div class="creator-brushes" role="group" aria-label="Ferramentas de pintura"><button type="button" class="creator-brush active" data-brush="tree">🌳 Árvore</button><button type="button" class="creator-brush" data-brush="rock">🪨 Pedra</button><button type="button" class="creator-brush" data-brush="path">🟫 Caminho</button><button type="button" class="creator-brush" data-brush="water">🌊 Água</button><button type="button" class="creator-brush" data-brush="wall">🧱 Parede</button><button type="button" class="creator-brush" data-brush="barrel">🛢️ Barril</button></div>
    <div class="creator-tools"><label>Tamanho <input id="creatorSize" type="range" min="25" max="180" value="70"></label><button type="button" class="button button-outline" id="undoMap">↶ Desfazer</button><span class="field-help">Toque ou arraste no mapa para pintar.</span></div>
    <canvas id="creatorCanvas" width="1200" height="675" aria-label="Área de edição do mapa"></canvas><p class="field-help">A imagem será salva nesta campanha. Exporte o PNG para usar fora do site.</p>`,`<button type="button" class="button button-outline" id="downloadMap">⬇️ Exportar PNG</button><button type="button" class="button button-gold" id="saveCreatedMap">💾 Salvar e usar na mesa</button>`,true);
  const canvas=$('#creatorCanvas'),ctx=canvas.getContext('2d');
  const W=canvas.width,H=canvas.height;
  const point=e=>{const r=canvas.getBoundingClientRect();return {x:Math.max(0,Math.min(W,(e.clientX-r.left)*W/r.width)),y:Math.max(0,Math.min(H,(e.clientY-r.top)*H/r.height))}};
  const circle=(x,y,r,color)=>{ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()};
  const stamp=(kind,p,s)=>{
    ctx.save();ctx.shadowColor='#0008';ctx.shadowBlur=8;ctx.shadowOffsetY=4;
    if(kind==='tree'){
      circle(p.x,p.y,s*.53,'#243b25');circle(p.x-s*.14,p.y-s*.12,s*.39,'#36552e');circle(p.x+s*.14,p.y-s*.1,s*.37,'#52713a');circle(p.x,p.y-s*.2,s*.32,'#71934b');
    }else if(kind==='rock'){
      ctx.fillStyle='#6f7068';ctx.beginPath();ctx.moveTo(p.x-s*.48,p.y+s*.22);ctx.lineTo(p.x-s*.24,p.y-s*.34);ctx.lineTo(p.x+s*.2,p.y-s*.45);ctx.lineTo(p.x+s*.48,p.y+s*.13);ctx.lineTo(p.x+s*.14,p.y+s*.4);ctx.closePath();ctx.fill();circle(p.x-s*.1,p.y-s*.16,s*.19,'#a7a79a');
    }else if(kind==='barrel'){
      circle(p.x,p.y,s*.45,'#51331d');circle(p.x,p.y,s*.35,'#9a6835');circle(p.x,p.y,s*.26,'#bd8b4e');
    }
    ctx.restore();
  };
  const drawStroke=stroke=>{
    const pts=stroke.points;if(!pts.length)return;
    if(['tree','rock','barrel'].includes(stroke.brush)){pts.forEach(p=>stamp(stroke.brush,p,stroke.size));return}
    ctx.save();ctx.lineCap='round';ctx.lineJoin='round';ctx.lineWidth=stroke.size;
    ctx.strokeStyle={path:'#92714a',water:'#367e91',wall:'#62615d'}[stroke.brush]||'#92714a';
    ctx.shadowColor='#0007';ctx.shadowBlur=6;
    ctx.beginPath();ctx.moveTo(pts[0].x,pts[0].y);if(pts.length===1)ctx.lineTo(pts[0].x+.01,pts[0].y+.01);else pts.slice(1).forEach(p=>ctx.lineTo(p.x,p.y));ctx.stroke();
    if(stroke.brush==='path'){ctx.lineWidth=stroke.size*.7;ctx.strokeStyle='#b19467';ctx.shadowBlur=0;ctx.stroke()}
    ctx.restore();
  };
  const redraw=()=>{
    ctx.fillStyle='#253138';ctx.fillRect(0,0,W,H);
    if(image?.complete&&image.naturalWidth){
      const scale=Math.max(W/image.width,H/image.height),w=image.width*scale,h=image.height*scale;
      ctx.drawImage(image,(W-w)/2,(H-h)/2,w,h);
    }
    const random=mapRandom(seed),kind=MAP_THEMES[theme].decoration;
    for(let i=0;i<18;i++){
      const p={x:random()*W,y:random()*H};
      if(p.x>W*.2&&p.x<W*.8&&p.y>H*.2&&p.y<H*.8&&random()<.75)continue;
      stamp(kind,p,20+random()*27);
    }
    strokes.forEach(drawStroke);
  };
  const loadTheme=()=>{
    const key=theme,run=++generation;
    if(imageKey===key&&image?.complete){redraw();return}
    imageKey=key;image=new Image();image.onload=()=>{if(run===generation)redraw()};image.onerror=()=>toast('Não foi possível abrir a imagem do cenário.');image.src=MAP_THEMES[key].image;
  };
  loadTheme();
  $('#creatorTheme').onchange=e=>{theme=e.target.value;strokes=[];loadTheme()};
  $('#generateMap').onclick=()=>{seed=Math.floor(Math.random()*0xffffffff);redraw();toast('Nova variação gerada.')};
  $('#creatorSize').oninput=e=>size=Number(e.target.value);
  $('#undoMap').onclick=()=>{strokes.pop();redraw()};
  document.querySelectorAll('[data-brush]').forEach(button=>button.onclick=()=>{brush=button.dataset.brush;document.querySelectorAll('[data-brush]').forEach(b=>b.classList.toggle('active',b===button))});
  canvas.onpointerdown=e=>{if(e.button!==0||!image?.naturalWidth)return;canvas.setPointerCapture(e.pointerId);active={brush,size,points:[point(e)]};strokes.push(active);drawStroke(active)};
  canvas.onpointermove=e=>{
    if(!active)return;const p=point(e),last=active.points.at(-1),gap=['tree','rock','barrel'].includes(active.brush)?active.size*.9:3;
    if(Math.hypot(p.x-last.x,p.y-last.y)<gap||active.points.length>=500)return;
    active.points.push(p);redraw();
  };
  canvas.onpointerup=canvas.onpointercancel=()=>active=null;
  $('#downloadMap').onclick=()=>{
    if(!image?.naturalWidth)return toast('Aguarde o cenário carregar.');
    try{canvas.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=($('#creatorName').value.trim()||'meu-mapa').replace(/[^\w-]+/g,'-')+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)},'image/png')}
    catch{toast('Abra o site pelo endereço publicado ou por um servidor local para exportar este cenário.')}
  };
  $('#saveCreatedMap').onclick=async()=>{
    if(!image?.naturalWidth)return toast('Aguarde o cenário carregar.');
    const name=$('#creatorName').value.trim().slice(0,60)||'Meu mapa';
    let data;
    try{data=canvas.toDataURL('image/jpeg',.78);if(data.length>1200000)data=canvas.toDataURL('image/jpeg',.62)}
    catch{return toast('Abra o site pelo endereço publicado ou por um servidor local para salvar este cenário.')}
    if(data.length>1200000)return toast('O mapa ficou grande demais. Reduza os detalhes e tente novamente.');
    state.room.createdMap={name,data,recipe:{theme,seed,strokes}};
    if(state.room.mapMarks)state.room.mapMarks.created=[];
    state.room.map='created';state.room.mapHidden=false;state.room.camera={scale:1,x:0,y:0};
    const button=$('#saveCreatedMap');button.disabled=true;
    if(!save()){button.disabled=false;return}
    try{await window.confirmOnlineSave()}catch(error){button.disabled=false;toast(error.message);return}
    closeModal();view='mesa';location.hash='mesa';render();toast('Mapa criado e colocado na mesa.');
  };
}

render();
