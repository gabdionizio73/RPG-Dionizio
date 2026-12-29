/* Navegação da mesa: o mestre define o enquadramento que os jogadores recebem. */
const ARTON_MAP_URL = 'assets/maps/arton-classico.jpeg';
MAPS[0].name = 'Arton — Reinado e terras próximas';
MAPS[0].description = 'Mapa clássico de Arton, circa 1410. O mestre pode enviar outra imagem.';

const renderBeforeMapControls = render;
render = function(){
  if(role==='mestre' && state?.room && !state.room.legacyTokenMap){state.room.legacyTokenMap=state.room.map;for(const token of state.tokens)token.mapId ||= state.room.map;}
  if(view === 'mapas' && role !== 'mestre'){
    view = 'mesa';
    if(location.hash === '#mapas')history.replaceState(null, '', '#mesa');
  }
  if(view!=='mesa'){window.mapExpanded=false;document.body.classList.remove('map-is-expanded')}
  renderBeforeMapControls();
};

const mapsBeforeMapControls = renderMaps;
renderMaps = function(){
  if(role !== 'mestre')return '<div class="page"><div class="empty">Biblioteca exclusiva do mestre.</div></div>';
  return mapsBeforeMapControls();
};

function mapCamera(){
  const raw=(isGuest?window.personalMapCamera:state.room.camera)||{};
  const scale=mapZoomScale(num(raw.scale,1));
  const limit=activeMap().id==='arton'?Math.max(4,(scale+1)/2):4;
  return {scale,x:Math.max(-limit,Math.min(limit,num(raw.x))),y:Math.max(-limit,Math.min(limit,num(raw.y)))};
}
function mapZoomScale(value){
  if(!Number.isFinite(value))return null;
  return Math.max(1,activeMap().id==='arton'?value:Math.min(4,value));
}
function applyRemoteMapCamera(raw,mapId){
  return; // A câmera recebida não altera a visão individual.
  if(!isGuest||mapId!==state.room.map||!raw||typeof raw!=='object')return;
  if(![raw.scale,raw.x,raw.y].every(Number.isFinite))return;
  state.room.camera={scale:raw.scale,x:raw.x,y:raw.y};
  const surface=$('#mapStage .map-surface');
  if(!surface)return;
  const camera=mapCamera();
  surface.style.transform=`translate(${camera.x*100}%, ${camera.y*100}%) scale(${camera.scale})`;
  if(typeof scaleMapPings==='function')scaleMapPings(camera.scale);
}

function tokensOnCurrentMap(){return state.tokens.filter(token=>token.mapId===state.room.map || (!token.mapId && state.room.map===(state.room.legacyTokenMap||'arton')))}
renderTable = function(){
  const map=activeMap(), hidden=role==='jogador'&&state.room.mapHidden;
  const master=role==='mestre';
  const mapName=map.id==='created'?state.room.createdMap?.name||map.name:map.name;
  const builtInImages={forest:'assets/maps/floresta-das-brumas.jpg',cavernas:'assets/maps/caverna-real.jpg',tavern:'assets/maps/taverna-do-corvo.jpg',ruins:'assets/maps/ruinas-esquecidas.jpg',dungeon:'assets/maps/masmorra-de-pedra.jpg',coast:'assets/maps/costa-de-arton.jpg',malpetrim:'assets/maps/malpetrim-porto.png'};
  const imageSource=map.id==='arton'?state.room.customMap||ARTON_MAP_URL:map.id==='created'?state.room.createdMap?.data:builtInImages[map.id];
  const picture=imageSource?`<img class="map-image" src="${esc(imageSource)}" alt="${esc(map.name)}" draggable="false">`:'';
  return `<div class="page map-page">${heading('Mesa virtual',master?'Arraste o mapa, use a roda do mouse ou os controles para ajustar a visão.':'Acompanhe o mapa conduzido pelo mestre.',master?'<button class="button button-outline" id="roomSettings">⚙ Configurar sala</button>':'')}
    <div class="table-layout"><section class="card map-main-card ${window.mapExpanded?'map-card-expanded':''}"><div class="card-header"><div><h2>${esc(mapName)}</h2><span class="card-subtle">${esc(map.kind)} · ${master?'Visão controlada pelo mestre':'Visão da mesa'}</span></div>
    <div class="map-toolbar">${master?`<button class="icon-button" id="hideMap" title="${state.room.mapHidden?'Mostrar mapa ao jogador':'Ocultar mapa do jogador'}" aria-label="${state.room.mapHidden?'Mostrar mapa ao jogador':'Ocultar mapa do jogador'}">${state.room.mapHidden?'◉':'◎'}</button><select class="select" id="mapSelect" aria-label="Selecionar mapa">${MAPS.filter(m=>!state.room.deletedMaps?.includes(m.id)&&(m.id!=='created'||state.room.createdMap?.data)).map(m=>`<option value="${m.id}" ${m.id===map.id?'selected':''}>${esc(m.id==='created'?state.room.createdMap?.name||m.name:m.name)}</option>`).join('')}</select>`:''}<button type="button" class="icon-button" id="expandMap" aria-label="${window.mapExpanded?'Reduzir mapa':'Ampliar mapa'}" title="${window.mapExpanded?'Reduzir mapa':'Ampliar mapa'}">${window.mapExpanded?'↙':'⛶'}</button></div></div>
    <div class="map-stage ${hidden?'unrevealed':'navigable'} ${master?'master':'viewer'} ${map.id==='arton'&&!state.room.customMap?'arton-original':''}" id="mapStage" aria-label="Mapa da mesa">${hidden?'<div class="map-caption">O mestre ainda não revelou o mapa.</div>':`<div class="map-surface ${map.id}">${picture}<div class="map-decor"></div>${tokensOnCurrentMap().map(t=>renderToken(t)).join('')}</div><div class="map-caption">${esc(mapName)}</div>`}</div>
    <div class="map-navigation" aria-label="Controles do mapa"><div class="map-zoom"><button type="button" class="icon-button" id="zoomOut" aria-label="Diminuir zoom" title="Diminuir zoom">−</button><output id="zoomLabel">100%</output><button type="button" class="icon-button" id="zoomIn" aria-label="Aumentar zoom" title="Aumentar zoom">+</button><button type="button" class="button button-outline" id="resetMap">Centralizar</button></div><div class="map-directions"><button type="button" class="icon-button" data-pan="up" aria-label="Mover mapa para cima">↑</button><button type="button" class="icon-button" data-pan="left" aria-label="Mover mapa para a esquerda">←</button><button type="button" class="icon-button" data-pan="down" aria-label="Mover mapa para baixo">↓</button><button type="button" class="icon-button" data-pan="right" aria-label="Mover mapa para a direita">→</button></div></div>
    <div class="map-footer"><span><strong>${tokensOnCurrentMap().length}</strong> marcadores na cena ${master&&state.room.mapHidden?' · mapa oculto para jogadores':''}</span><div class="footer-tools">${master?'<button class="plain-button" id="addToken">+ Adicionar marcador</button><button class="plain-button" id="clearTokens">Limpar cena</button>':''}</div></div></section>
    <div class="side-stack"><section class="card"><div class="tabs"><button class="tab ${panelTab==='grupo'?'active':''}" data-panel="grupo">Grupo</button><button class="tab ${panelTab==='registro'?'active':''}" data-panel="registro">Registro</button><button class="tab ${panelTab==='notas'?'active':''}" data-panel="notas">Notas</button></div><div class="panel-body">${renderPanel()}</div></section><section class="card dice-card"><h2>⚄ Rolagem rápida</h2><div class="dice-line"><select class="select" id="diceSelect" aria-label="Tipo de dado"><option>d4</option><option>d6</option><option>d8</option><option selected>d20</option><option>d12</option><option>d100</option></select><button class="button button-gold" id="rollDice">Rolar dado</button></div><div class="dice-result" id="diceResult">Escolha um dado e faça sua rolagem.</div></section>${master?'<div class="note-box"><strong>Dica do mestre</strong><br>Arraste uma área livre do mapa para deslocá-lo; arraste um marcador para movê-lo.</div>':''}</div></div></div>`;
};

const bindBeforeMapControls=bindView;
bindView=function(){
  bindBeforeMapControls();
  if(view==='mapas'&&role==='mestre'){
    const page=$('#mainContent .page');
    page?.insertAdjacentHTML('beforeend',`<p class="source-note">Imagem clássica de Arton: <a href="https://imgur.com/gallery/mapa-de-arton-agVdE9K" target="_blank" rel="noopener noreferrer">ver a publicação do mapa</a>.</p>`);
  }
  if(role==='mestre'){
    const select=$('#mapSelect');
    if(select)select.onchange=()=>{state.room.map=select.value;state.room.camera={scale:1,x:0,y:0};save();render()};
    document.querySelectorAll('[data-use-map]').forEach(button=>button.onclick=()=>{
      state.room.map=button.dataset.useMap;state.room.camera={scale:1,x:0,y:0};
      save();view='mesa';location.hash='mesa';render();toast('Mapa colocado na mesa.');
    });
    document.querySelectorAll('[data-map-target]').forEach(button=>button.onclick=()=>{
      state.room.map=button.dataset.mapTarget;state.room.camera={scale:1,x:0,y:0};save();render();
    });
  }
  if(view==='mesa')bindMapControls();
};

function bindMapControls(){
  const stage=$('#mapStage'),surface=stage?.querySelector('.map-surface');
  if(!stage||!surface)return;
  window.mapLayoutAbort?.abort();window.mapLayoutAbort=new AbortController();
  stage.addEventListener('dragstart',event=>event.preventDefault());
  let camera=mapCamera();
  let wheelSaveTimer;
  let lastCameraBroadcast=-Infinity;
  const apply=()=>{
    if(surface.querySelector('.map-image')){const edge=(camera.scale-1)/2;camera.x=Math.max(-edge,Math.min(edge,camera.x));camera.y=Math.max(-edge,Math.min(edge,camera.y));}
    surface.style.transform=`translate(${camera.x*100}%, ${camera.y*100}%) scale(${camera.scale})`;
    if(typeof scaleMapPings==='function')scaleMapPings(camera.scale);
    const label=$('#zoomLabel');if(label)label.textContent=Math.round(camera.scale*100)+'%';
  };
  const persist=()=>{if(isGuest){window.personalMapCamera={...camera};return}state.room.camera={...camera};save()};
  apply();
  const image=surface.querySelector('.map-image');
  const fitImageStage=()=>{
    if(!image?.naturalWidth||!image.naturalHeight)return;
    const availableWidth=stage.closest('.map-main-card').clientWidth;
    const width=availableWidth;
    stage.style.width=`${width}px`;
    stage.style.height=`${width*image.naturalHeight/image.naturalWidth}px`;
    stage.style.aspectRatio=`${image.naturalWidth}/${image.naturalHeight}`;
    stage.classList.add('image-fitted');
  };
  if(image){image.addEventListener('load',fitImageStage);if(image.complete)fitImageStage();window.addEventListener('resize',fitImageStage,{signal:window.mapLayoutAbort?.signal});}
  if(image&&activeMap().id==='arton'&&!state.room.customMap){
    const fallback=()=>{image.onerror=null;image.src='assets/maps/arton-ilustrativo.png';if(!window.mapFallbackNotified){window.mapFallbackNotified=true;toast('Mapa clássico indisponível. Exibindo o mapa ilustrativo.')}};
    image.onerror=fallback;
    if(image.complete&&!image.naturalWidth)fallback();
  }
  const expand=$('#expandMap');if(expand)expand.onclick=()=>{window.mapExpanded=!window.mapExpanded;stage.closest('.map-main-card').classList.toggle('map-card-expanded',window.mapExpanded);document.body.classList.toggle('map-is-expanded',window.mapExpanded);expand.textContent=window.mapExpanded?'↙':'⛶';expand.setAttribute('aria-label',window.mapExpanded?'Reduzir mapa':'Ampliar mapa');fitImageStage();};
  document.body.classList.toggle('map-is-expanded',Boolean(window.mapExpanded));
  if(role!=='mestre' && !isGuest)return;
  const zoom=(factor,point)=>{
    const next=mapZoomScale(Math.round(camera.scale*factor*100)/100);
    if(next===null||next===camera.scale)return;
    const r=stage.getBoundingClientRect(),px=point?.x??r.width/2,py=point?.y??r.height/2;
    const dx=px-r.width/2,dy=py-r.height/2,ratio=next/camera.scale;
    camera.x=(dx-(dx-camera.x*r.width)*ratio)/r.width;
    camera.y=(dy-(dy-camera.y*r.height)*ratio)/r.height;
    camera.scale=next;apply();persist();
  };
  $('#zoomIn').onclick=()=>zoom(1.25);
  $('#zoomOut').onclick=()=>zoom(1/1.25);
  $('#resetMap').onclick=()=>{camera={scale:1,x:0,y:0};apply();persist()};
  stage.addEventListener('wheel',e=>{
    e.preventDefault();const r=stage.getBoundingClientRect();
    const next=mapZoomScale(Math.round(camera.scale*(e.deltaY<0?1.12:1/1.12)*100)/100);
    if(next===null||next===camera.scale)return;
    const dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,ratio=next/camera.scale;
    camera.x=(dx-(dx-camera.x*r.width)*ratio)/r.width;
    camera.y=(dy-(dy-camera.y*r.height)*ratio)/r.height;
    camera.scale=next;apply();
    if(isGuest)window.personalMapCamera={...camera};else state.room.camera={...camera};
    const now=performance.now();
    if(now-lastCameraBroadcast>=60){if(typeof broadcastCamera==='function')broadcastCamera();lastCameraBroadcast=now}
    clearTimeout(wheelSaveTimer);wheelSaveTimer=setTimeout(persist,150);
  },{passive:false});
  document.querySelectorAll('[data-pan]').forEach(button=>button.onclick=()=>{
    const step=70;
    camera.x+=(button.dataset.pan==='left'?-step:button.dataset.pan==='right'?step:0)/stage.clientWidth;
    camera.y+=(button.dataset.pan==='up'?-step:button.dataset.pan==='down'?step:0)/stage.clientHeight;
    apply();persist();
  });
  stage.onpointerdown=e=>{
    if((e.button!==0&&e.button!==2)||(e.button===0&&e.target.closest('.map-token')))return;
    e.preventDefault();
    const start={x:e.clientX,y:e.clientY,cx:camera.x,cy:camera.y};
    window.mapInteractionActive=true;
    stage.setPointerCapture(e.pointerId);stage.classList.add('panning');
    const move=ev=>{camera.x=start.cx+(ev.clientX-start.x)/stage.clientWidth;camera.y=start.cy+(ev.clientY-start.y)/stage.clientHeight;apply()};
    const stop=()=>{stage.removeEventListener('pointermove',move);stage.removeEventListener('pointerup',stop);stage.removeEventListener('pointercancel',stop);stage.classList.remove('panning');persist();window.mapInteractionActive=false};
    stage.addEventListener('pointermove',move);stage.addEventListener('pointerup',stop);stage.addEventListener('pointercancel',stop);
  };
  stage.oncontextmenu=e=>e.preventDefault();
  if(role!=='mestre')return;
  surface.querySelectorAll('.map-token').forEach(el=>{
    el.onpointerdown=e=>{
      if(e.button!==0)return;
      e.stopPropagation();const token=state.tokens.find(t=>t.id===el.dataset.token);if(!token)return;
      el.setPointerCapture(e.pointerId);el.classList.add('dragging');
      window.mapInteractionActive=true;
      const startX=e.clientX,startY=e.clientY;
      const originX=token.x,originY=token.y;
      let moved=false;
      const move=ev=>{
        if(Math.hypot(ev.clientX-startX,ev.clientY-startY)>5)moved=true;
        if(!moved)return;
        const r=stage.getBoundingClientRect();
        token.x=Math.max(0,Math.min(100,50+((ev.clientX-r.left-r.width/2-camera.x*r.width)/camera.scale)/r.width*100));
        token.y=Math.max(0,Math.min(100,50+((ev.clientY-r.top-r.height/2-camera.y*r.height)/camera.scale)/r.height*100));
        el.style.left=token.x+'%';el.style.top=token.y+'%';
      };
      const stop=ev=>{el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',stop);el.removeEventListener('pointercancel',stop);el.classList.remove('dragging');if(moved){const combat=state.room.combat;if(combat?.active&&combat.entries?.[combat.turn]?.tokenId===token.id){combat.ghosts ||= {};combat.ghosts[token.id] ||= {x:originX,y:originY}}if(typeof showTokenTrail==='function')showTokenTrail(surface,originX,originY,token.x,token.y);save();render()}else if(ev.type==='pointerup'&&typeof openTokenActions==='function')openTokenActions(token);window.mapInteractionActive=false};
      el.addEventListener('pointermove',move);el.addEventListener('pointerup',stop);el.addEventListener('pointercancel',stop);
    };
  });
}

render();
