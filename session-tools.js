/* Ferramentas compartilhadas da sessão. O mestre valida e guarda as alterações. */
const NOTE_LIMIT=4000;
let activeMapTool='move';
const noteTimers=new Map();
let mapGridObserver;
const activeMapPings=new Map();

function sessionNotes(){
  if(!Array.isArray(state.sharedNotes))state.sharedNotes=[];
  return state.sharedNotes;
}
function noteCard(note){
  const canEdit=role==='mestre'||(isGuest&&note.author===loginName);
  const authorName=displayPlayerName(note.authorName||note.author);
  return `<div class="session-note"><div class="session-note-head"><strong>${esc(authorName)}</strong><small>${esc(note.updated||'')}</small>${canEdit?`<button class="plain-button" data-remove-note="${esc(note.id)}" type="button">Excluir</button>`:''}</div><textarea data-shared-note="${esc(note.id)}" maxlength="${NOTE_LIMIT}" aria-label="Anotação de ${esc(authorName)}" ${canEdit?'':'readonly'}>${esc(note.text||'')}</textarea></div>`;
}
const panelBeforeSessionTools=renderPanel;
renderPanel=function(){
  if(panelTab!=='notas')return panelBeforeSessionTools();
  return `<div class="section-label">Anotações da sessão</div><p class="field-help">As anotações aparecem para todos durante a sessão. Cada jogador edita as suas.</p><div id="sharedNotesList">${sessionNotes().map(noteCard).join('')||'<div class="empty">Nenhuma anotação ainda.</div>'}</div><button class="button button-outline" id="addSharedNote" type="button">+ Nova anotação</button>${role==='mestre'?`<div class="private-notes"><div class="section-label">Notas privadas do mestre</div><div class="note-box" style="white-space:pre-wrap">${esc(state.notes||'Nenhuma nota privada.')}</div><button class="plain-button" id="editNotes">Editar notas privadas</button></div>`:''}`;
};
function refreshSharedNotes(){
  if(view!=='mesa'||panelTab!=='notas')return;
  const list=$('#sharedNotesList');if(!list)return;
  const active=document.activeElement;
  const focusId=active?.dataset?.sharedNote;
  const selection=focusId?{start:active.selectionStart,end:active.selectionEnd}:null;
  list.innerHTML=sessionNotes().map(noteCard).join('')||'<div class="empty">Nenhuma anotação ainda.</div>';
  if(focusId){const restored=[...list.querySelectorAll('[data-shared-note]')].find(el=>el.dataset.sharedNote===focusId);if(restored){restored.focus();restored.setSelectionRange(selection.start,selection.end)}}
}
function publishSharedNotes(){
  if(isGuest)return;
  save();
  refreshSharedNotes();
}
function handleGuestNote(conn,message){
  const notes=sessionNotes();
  if(message.action==='create'){
    if(notes.length>=80)return;
    notes.push({id:id(),author:conn.userName,text:'',updated:''});
  }else{
    const note=notes.find(item=>item.id===message.id);
    if(!note||note.author!==conn.userName)return;
    if(message.action==='update'){
      if(typeof message.text!=='string'||message.text.length>NOTE_LIMIT)return;
      note.text=message.text;note.updated=new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
    }else if(message.action==='delete')state.sharedNotes=notes.filter(item=>item.id!==message.id);
    else return;
  }
  publishSharedNotes();
}
function bindSharedNotes(){
  const list=$('#sharedNotesList');if(!list)return;
  $('#addSharedNote').onclick=()=>{
    if(isGuest){if(!sendGuest({type:'shared-note',action:'create'}))toast('Sem conexão com o mestre.');return}
    if(sessionNotes().length>=80)return toast('Limite de 80 anotações.');
    const note={id:id(),author:'Mestre',text:'',updated:''};sessionNotes().push(note);publishSharedNotes();
    list.querySelector(`[data-shared-note="${note.id}"]`)?.focus();
  };
  list.oninput=event=>{
    const field=event.target.closest('[data-shared-note]');if(!field)return;
    const note=sessionNotes().find(item=>item.id===field.dataset.sharedNote);if(!note)return;
    note.text=field.value;
    clearTimeout(noteTimers.get(note.id));
    noteTimers.set(note.id,setTimeout(()=>{
      if(isGuest)sendGuest({type:'shared-note',action:'update',id:note.id,text:note.text});
      else{note.updated=new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});publishSharedNotes()}
      noteTimers.delete(note.id);
    },220));
  };
  list.onclick=event=>{
    const button=event.target.closest('[data-remove-note]');if(!button)return;
    const note=sessionNotes().find(item=>item.id===button.dataset.removeNote);if(!note)return;
    if(!confirm('Excluir esta anotação da sessão?'))return;
    if(isGuest)sendGuest({type:'shared-note',action:'delete',id:note.id});
    else{state.sharedNotes=sessionNotes().filter(item=>item.id!==note.id);publishSharedNotes()}
  };
}

/* Oitenta quadrados na largura do mapa; cada quadrado mede 1,5 m. */
const METRES_PER_SQUARE=1.5;
const GRID_COLUMNS=80;
function mapWorldPoint(event,stage){
  const r=stage.getBoundingClientRect(),camera=mapCamera();
  const content=mapContentRect(stage);
  const x=r.width/2+(event.clientX-r.left-r.width/2-camera.x*r.width)/camera.scale;
  const y=r.height/2+(event.clientY-r.top-r.height/2-camera.y*r.height)/camera.scale;
  return {x:Math.max(0,Math.min(100,(x-content.left)/content.width*100)),y:Math.max(0,Math.min(100,(y-content.top)/content.height*100))};
}
function mapScreenPoint(event,stage){const r=stage.getBoundingClientRect();return {x:Math.max(0,Math.min(r.width,event.clientX-r.left)),y:Math.max(0,Math.min(r.height,event.clientY-r.top))}}
function fixed(n){return Number(n.toFixed(2))}
let pendingArea=null;
let squareDraftStart=null;
function squareDimensions(stage){
  const width=Math.max(1,Math.min(60,Number($('#areaWidth')?.value)||1));
  const height=Math.max(1,Math.min(60,Number($('#areaHeight')?.value)||width));
  const cell=mapContentRect(stage).width/GRID_COLUMNS*mapCamera().scale;
  return {width,height,pxWidth:Math.ceil(width/METRES_PER_SQUARE)*cell,pxHeight:Math.ceil(height/METRES_PER_SQUARE)*cell};
}
function draggedSquare(stage,start,end){
  const cell=mapContentRect(stage).width/GRID_COLUMNS*mapCamera().scale;
  const width=Math.min(60,Math.max(1,Math.ceil(Math.abs(end.x-start.x)/cell-1e-9))*METRES_PER_SQUARE);
  const height=Math.min(60,Math.max(1,Math.ceil(Math.abs(end.y-start.y)/cell-1e-9))*METRES_PER_SQUARE);
  return {x:end.x<start.x?start.x-Math.ceil(width/METRES_PER_SQUARE)*cell:start.x,y:end.y<start.y?start.y-Math.ceil(height/METRES_PER_SQUARE)*cell:start.y,width,height,pxWidth:Math.ceil(width/METRES_PER_SQUARE)*cell,pxHeight:Math.ceil(height/METRES_PER_SQUARE)*cell};
}
function mapContentRect(stage){
  const width=stage.clientWidth,height=stage.clientHeight,image=stage.querySelector('.map-image');
  if(!image?.naturalWidth)return {left:0,top:0,width,height};
  const fit=Math.min(width/image.naturalWidth,height/image.naturalHeight);
  const imageWidth=image.naturalWidth*fit,imageHeight=image.naturalHeight*fit;
  return {left:(width-imageWidth)/2,top:(height-imageHeight)/2,width:imageWidth,height:imageHeight};
}
function updateMapOverlayBounds(stage){
  const box=mapContentRect(stage);
  for(const selector of ['#mapGrid','#mapDrawings','#mapPings']){
    const el=$(selector);if(!el)continue;
    el.style.inset='auto';el.style.left=box.left+'px';el.style.top=box.top+'px';el.style.width=box.width+'px';el.style.height=box.height+'px';
  }
  renderMapGrid(stage);
}
function drawMeasurement(stage,start,end,kind,manualSquare=false){
  const svg=$('#measureOverlay');if(!svg)return;
  const width=stage.clientWidth,height=stage.clientHeight,cell=mapContentRect(stage).width/GRID_COLUMNS*mapCamera().scale;
  const dx=end.x-start.x,dy=end.y-start.y,distance=Math.hypot(dx,dy);
  const squares=Math.max(1,Math.ceil(distance/cell-1e-9));
  const radius=squares*cell,ux=distance?dx/distance:1,uy=distance?dy/distance:0;
  const metres=squares*METRES_PER_SQUARE;
  svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
  let shape='',sideX=start.x,sideY=start.y,square=null;
  if(kind==='square'){
    square=manualSquare?{x:start.x,y:start.y,...squareDimensions(stage)}:draggedSquare(stage,start,end);
    if(!manualSquare){$('#areaWidth').value=square.width;$('#areaHeight').value=square.height}
    shape=`<rect x="${fixed(square.x)}" y="${fixed(square.y)}" width="${fixed(square.pxWidth)}" height="${fixed(square.pxHeight)}"/>`;
  }
  else if(kind==='radius')shape=`<circle cx="${fixed(start.x)}" cy="${fixed(start.y)}" r="${fixed(radius)}"/>`;
  else if(kind==='cone'){
    const angle=Math.atan2(uy,ux),parts=[];
    for(let i=0;i<=24;i++){const a=angle-Math.PI/4+i*Math.PI/48;parts.push(`${fixed(start.x+Math.cos(a)*radius)} ${fixed(start.y+Math.sin(a)*radius)}`)}
    shape=`<path d="M ${fixed(start.x)} ${fixed(start.y)} L ${parts.join(' L ')} Z"/>`;
  }else{
    const half=cell/2,x=start.x,y=start.y,ex=x+ux*radius,ey=y+uy*radius;
    shape=`<path d="M ${fixed(x-uy*half)} ${fixed(y+ux*half)} L ${fixed(ex-uy*half)} ${fixed(ey+ux*half)} L ${fixed(ex+uy*half)} ${fixed(ey-ux*half)} L ${fixed(x+uy*half)} ${fixed(y-ux*half)} Z"/>`;
  }
  svg.innerHTML=`<g class="measure-shape">${shape}</g><circle class="measure-origin" cx="${fixed(start.x)}" cy="${fixed(start.y)}" r="5"/>`;
  const label={line:'Linha',cone:'Cone de 90°',radius:'Raio',square:'Quadrado'}[kind];
  $('#measureResult').textContent=kind==='square'?`Quadrado: ${square.width} m de largura × ${square.height} m de altura`:`${label}: ${squares} quadrado${squares===1?'':'s'} = ${metres.toLocaleString('pt-BR')} m${kind==='line'?' · largura 1,5 m':''}`;
  if(kind==='square'){
    sideX=square.x+square.pxWidth+8;sideY=square.y+square.pxHeight/2;
    svg.innerHTML+=`<text class="measure-side-label" x="${fixed(Math.min(width-65,Math.max(4,sideX)))}" y="${fixed(Math.min(height-8,Math.max(16,sideY)))}">${square.height} m</text><text class="measure-side-label" x="${fixed(Math.min(width-65,Math.max(4,square.x+square.pxWidth/2)))}" y="${fixed(Math.max(16,square.y-8))}">${square.width} m</text>`;
  }else{
    sideX=start.x+ux*radius+8;sideY=start.y+uy*radius-8;
    svg.innerHTML+=`<text class="measure-side-label" x="${fixed(Math.min(width-65,Math.max(4,sideX)))}" y="${fixed(Math.min(height-8,Math.max(16,sideY)))}">${metres.toLocaleString('pt-BR')} m</text>`;
  }
  return square;
}
function mapMarks(){state.room.mapMarks ||= {};return state.room.mapMarks}
function renderMapGrid(stage){
  const svg=$('#mapGrid');if(!svg)return;
  const content=mapContentRect(stage),width=content.width,height=content.height,cell=width/GRID_COLUMNS;
  stage.style.setProperty('--token-grid-cell',cell+'px');
  const paths=[];
  for(let x=cell;x<width;x+=cell)paths.push(`M ${fixed(x)} 0 V ${height}`);
  for(let y=cell;y<height;y+=cell)paths.push(`M 0 ${fixed(y)} H ${width}`);
  svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
  svg.innerHTML=`<path d="${paths.join(' ')}"/>`;
  const locked=$('#lockedAreas');
  if(locked){
    locked.style.left=content.left+'px';locked.style.top=content.top+'px';locked.style.width=width+'px';locked.style.height=height+'px';
    locked.setAttribute('viewBox',`0 0 ${width} ${height}`);
    locked.innerHTML=(state.room.lockedAreas||[]).filter(area=>area.map===state.room.map).map(area=>{
      const kind=area.kind||'square',x=num(area.x)*width/100,y=num(area.y)*height/100;
      let shape='',label='',lx=x,ly=y;
      if(kind==='square'){
        const w=Math.ceil(num(area.width)/METRES_PER_SQUARE)*cell,h=Math.ceil(num(area.height)/METRES_PER_SQUARE)*cell;
        shape=`<rect x="${fixed(x)}" y="${fixed(y)}" width="${fixed(w)}" height="${fixed(h)}"/>`;
        label=`${num(area.width)} × ${num(area.height)} m`;lx=x+w+8;ly=y+h/2;
      }else{
        const dx=num(area.endX)*width/100-x,dy=num(area.endY)*height/100-y,distance=Math.hypot(dx,dy);
        const squares=Math.max(1,Math.ceil(distance/cell-1e-9)),r=squares*cell,ux=distance?dx/distance:1,uy=distance?dy/distance:0;
        label=`${squares*METRES_PER_SQUARE} m`;lx=x+ux*r+8;ly=y+uy*r;
        if(kind==='radius')shape=`<circle cx="${fixed(x)}" cy="${fixed(y)}" r="${fixed(r)}"/>`;
        else if(kind==='cone'){
          const angle=Math.atan2(uy,ux),parts=[];
          for(let i=0;i<=24;i++){const a=angle-Math.PI/4+i*Math.PI/48;parts.push(`${fixed(x+Math.cos(a)*r)} ${fixed(y+Math.sin(a)*r)}`)}
          shape=`<path d="M ${fixed(x)} ${fixed(y)} L ${parts.join(' L ')} Z"/>`;
        }else{
          const half=cell/2,ex=x+ux*r,ey=y+uy*r;
          shape=`<path d="M ${fixed(x-uy*half)} ${fixed(y+ux*half)} L ${fixed(ex-uy*half)} ${fixed(ey+ux*half)} L ${fixed(ex+uy*half)} ${fixed(ey-ux*half)} L ${fixed(x+uy*half)} ${fixed(y-ux*half)} Z"/>`;
        }
      }
      return `<g class="locked-area">${shape}<text class="locked-side-label" x="${fixed(Math.min(width-45,Math.max(4,lx)))}" y="${fixed(Math.min(height-6,Math.max(14,ly)))}">${esc(label)}</text></g>`;
    }).join('');
  }
}
function renderMapMarks(draft){
  const svg=$('#mapDrawings');if(!svg)return;
  const strokes=[...(mapMarks()[state.room.map]||[]),...(draft?[draft]:[])];
  svg.innerHTML=strokes.map(stroke=>`<polyline points="${stroke.map(point=>`${fixed(point[0]*10)},${fixed(point[1]*10)}`).join(' ')}"/>`).join('');
}
function scaleMapPings(scale){
  const layer=$('#mapPings');if(layer)layer.style.setProperty('--ping-scale',String(1/scale));
}
function renderMapPings(){
  const layer=$('#mapPings');if(!layer)return;
  layer.innerHTML='';
  for(const ping of activeMapPings.values()){
    if(ping.map!==state.room.map||state.room.mapHidden)continue;
    const el=document.createElement('div');el.className='map-ping';
    el.style.left=ping.x+'%';el.style.top=ping.y+'%';
    el.innerHTML=`<svg class="map-ping-hand" viewBox="0 0 24 30" aria-hidden="true"><path d="M12 1c-1.4 0-2.4 1.1-2.4 2.5v12l-2.6-3c-1.8-1.9-4.3.3-3 2.3l5.2 9.5c1.1 2 2.7 3.1 5.2 3.1h5.1c2.2 0 3.7-1.8 3.7-4V14c0-2-2.8-2.4-4-1.1-.8-2.4-3.5-2.7-4.7-.8V3.5C14.5 2.1 13.4 1 12 1Z"/></svg><small>${esc(ping.displayName||ping.author.split('@')[0])}</small>`;
    layer.append(el);
  }
  scaleMapPings(mapCamera().scale);
  const finger=$('[data-map-tool="finger"]');
  const canClear=[...activeMapPings.values()].some(ping=>ping.map===state.room.map&&(role==='mestre'||ping.author===loginName));
  if(finger)finger.textContent=activeMapTool==='finger'&&canClear?'👆 Apagar dedo':'👆 Apontar';
}
function showMapPing(ping){
  if(!ping||typeof ping.map!=='string'||typeof ping.author!=='string'||!Number.isFinite(ping.x)||!Number.isFinite(ping.y))return;
  activeMapPings.set(ping.map+':'+ping.author,{map:ping.map,author:ping.author,displayName:ping.displayName||'',x:Math.max(0,Math.min(100,ping.x)),y:Math.max(0,Math.min(100,ping.y))});
  renderMapPings();
}
function clearMapPings(mapId,author){
  for(const [key,ping] of activeMapPings)if(ping.map===mapId&&(!author||ping.author===author))activeMapPings.delete(key);
  renderMapPings();
}
function clearOwnMapPing(){
  const mapId=state.room.map,author=isGuest?loginName:null;
  clearMapPings(mapId,author);
  if(isGuest)sendGuest({type:'map-ping-clear'});
  else {state.mapPings=[];save()}
}
function handleGuestPingClear(conn){
  clearMapPings(state.room.map,conn.userName);
  hostConnections.forEach(other=>{if(other.open&&other.userName)other.send({type:'map-ping-clear',map:state.room.map,author:conn.userName})});
}
function handleGuestPing(conn,message){
  const p=message.ping;
  if(state.room.mapHidden||!p||p.map!==state.room.map||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>100||p.y<0||p.y>100)return;
  const ping={map:p.map,x:p.x,y:p.y,author:conn.userName};showMapPing(ping);
  hostConnections.forEach(other=>{if(other.open&&other.userName)other.send({type:'map-ping',ping})});
}
function sendMapPing(point){
  const ping={map:state.room.map,x:fixed(point.x),y:fixed(point.y),author:isGuest?loginName:'Mestre',displayName:isGuest?onlineUser?.name||loginName.split('@')[0]:'Mestre'};
  showMapPing(ping);
  if(isGuest)sendGuest({type:'map-ping',ping});
  else {state.mapPings ||= [];state.mapPings.push(ping);state.mapPings=state.mapPings.slice(-20);save()}
}
function toolButton(value,label,masterOnly=false){return masterOnly&&role!=='mestre'?'':`<button class="button button-outline map-tool" type="button" data-map-tool="${value}" aria-pressed="${activeMapTool===value}">${label}</button>`}
const tableBeforeSessionTools=renderTable;
renderTable=function(){
  let html=tableBeforeSessionTools();
  if(role==='jogador'&&state.room.mapHidden)return html;
  const toolbar=`<div class="map-toolbox" aria-label="Ferramentas do mapa">${toolButton('move','Mover')}${toolButton('line','Linha')}${toolButton('cone','Cone')}${toolButton('radius','Raio')}${toolButton('square','Quadrado')}${toolButton('pencil','✎ Grifar',true)}${toolButton('finger','👆 Apontar')}<label class="square-size">Largura <input id="areaWidth" type="number" min="1" max="60" step="0.5" value="12"> m</label><label class="square-size">Altura <input id="areaHeight" type="number" min="1" max="60" step="0.5" value="12"> m</label><button class="button button-gold" id="confirmArea" type="button" hidden>Confirmar área</button><button class="plain-button" id="clearMeasure" type="button">Limpar régua</button>${role==='mestre'?'<button class="plain-button" id="undoMapMark" type="button">Desfazer grifo</button><button class="plain-button" id="clearMapMarks" type="button">Limpar grifos</button><button class="plain-button" id="removeArea" type="button">Remover última área</button>':''}<output id="measureResult">1 quadrado = 1,5 m</output></div>`;
  html=html.replace('<div class="map-footer">',toolbar+'<div class="map-footer">');
  if(html.includes('class="map-surface'))html=html.replace('<div class="map-decor"></div>','<div class="map-decor"></div><svg id="mapGrid" class="map-grid" aria-hidden="true"></svg><svg id="mapDrawings" class="map-drawings" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true"></svg><svg id="lockedAreas" class="locked-areas" aria-hidden="true"></svg><div id="mapPings" class="map-pings" aria-live="polite"></div>');
  return html;
};
function bindMapTools(){
  const stage=$('#mapStage'),surface=stage?.querySelector('.map-surface');if(!surface)return;
  stage.insertAdjacentHTML('beforeend','<svg id="measureOverlay" class="measure-overlay" aria-hidden="true"></svg>');
  updateMapOverlayBounds(stage);
  stage.querySelector('.map-image')?.addEventListener('load',()=>updateMapOverlayBounds(stage));
  mapGridObserver?.disconnect();
  mapGridObserver=new ResizeObserver(()=>{
    updateMapOverlayBounds(stage);
    const measure=$('#measureOverlay'),result=$('#measureResult');
    if(measure)measure.innerHTML='';
    if(result)result.textContent='1 quadrado = 1,5 m';
  });mapGridObserver.observe(stage);
  renderMapMarks();
  renderMapPings();
  const choose=value=>{activeMapTool=value;pendingArea=null;squareDraftStart=null;document.querySelectorAll('[data-map-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mapTool===value)));stage.classList.toggle('tool-active',value!=='move');stage.classList.toggle('measuring',['line','cone','radius','square'].includes(value));$('#measureOverlay').innerHTML='';$('#measureResult').textContent='1 quadrado = 1,5 m';$('#confirmArea').hidden=!['line','cone','radius','square'].includes(value);document.querySelectorAll('.square-size').forEach(el=>el.hidden=value!=='square');renderMapPings()};
  if(role!=='mestre'&&activeMapTool==='pencil')activeMapTool='move';
  choose(activeMapTool);
  for(const id of ['#areaWidth','#areaHeight'])$(id).addEventListener('input',()=>{if(!pendingArea||pendingArea.kind!=='square'||!squareDraftStart)return;const dimensions=squareDimensions(stage);pendingArea.width=dimensions.width;pendingArea.height=dimensions.height;drawMeasurement(stage,squareDraftStart,squareDraftStart,'square',true)});
  document.querySelectorAll('[data-map-tool]').forEach(button=>button.onclick=()=>{
    if(button.dataset.mapTool==='finger'&&activeMapTool==='finger'){
      clearOwnMapPing();choose(role==='mestre'?'move':'line');return;
    }
    choose(button.dataset.mapTool);
  });
  stage.addEventListener('contextmenu',event=>{
    if(event.button!==2||![...activeMapPings.values()].some(ping=>ping.map===state.room.map&&(role==='mestre'||ping.author===loginName)))return;
    event.preventDefault();clearOwnMapPing();
  });
  $('#clearMeasure').onclick=()=>{pendingArea=null;squareDraftStart=null;$('#measureOverlay').innerHTML='';$('#measureResult').textContent='1 quadrado = 1,5 m';if(typeof clearSharedMeasure==='function')clearSharedMeasure()};
  $('#confirmArea').onclick=async()=>{if(!pendingArea||pendingArea.map!==state.room.map)return toast('Desenhe a área no mapa antes de confirmar.');const area={...pendingArea,id:crypto.randomUUID()};const button=$('#confirmArea');button.disabled=true;try{if(isGuest)await sendGuestAsync({type:'area-confirm',area});else{(state.room.lockedAreas ||= []).push(area);save();await window.confirmOnlineSave()}pendingArea=null;if(typeof clearSharedMeasure==='function')clearSharedMeasure();render();toast('Área confirmada no mapa.')}catch(error){button.disabled=false;toast(error.message)}};
  if(role==='mestre'){
    $('#undoMapMark').onclick=()=>{const marks=mapMarks()[state.room.map]||[];marks.pop();renderMapMarks();save()};
    $('#clearMapMarks').onclick=()=>{if(!confirm('Limpar todos os grifos deste mapa?'))return;mapMarks()[state.room.map]=[];renderMapMarks();save()};
    $('#removeArea').onclick=()=>{const areas=state.room.lockedAreas||[];const index=areas.findLastIndex(area=>area.map===state.room.map);if(index<0)return toast('Nenhuma área neste mapa.');areas.splice(index,1);save();render()};
  }
  stage.addEventListener('pointerdown',event=>{
    if(event.target.closest('.owned-token')&&!['line','cone','radius','square'].includes(activeMapTool))return;
    if(activeMapTool==='move'||event.button!==0)return;
    event.preventDefault();event.stopPropagation();
    const kind=activeMapTool;
    if(kind==='finger'){sendMapPing(mapWorldPoint(event,stage));return}
    stage.setPointerCapture(event.pointerId);
    const start=mapScreenPoint(event,stage),stroke=[];
    if(kind==='pencil')stroke.push([fixed(mapWorldPoint(event,stage).x),fixed(mapWorldPoint(event,stage).y)]);
    else drawMeasurement(stage,start,start,kind);
    const move=ev=>{
      if(kind==='pencil'){
        const point=mapWorldPoint(ev,stage),last=stroke.at(-1);
        if(Math.hypot(point.x-last[0],point.y-last[1])>.25&&stroke.length<400){stroke.push([fixed(point.x),fixed(point.y)]);renderMapMarks(stroke)}
      }else drawMeasurement(stage,start,mapScreenPoint(ev,stage),kind);
    };
    const stop=ev=>{
      stage.removeEventListener('pointermove',move);stage.removeEventListener('pointerup',stop);stage.removeEventListener('pointercancel',stop);
      if(ev.type==='pointercancel'){renderMapMarks();return}
      if(kind==='pencil'){
        if(stroke.length===1)stroke.push([fixed(Math.min(100,stroke[0][0]+.2)),stroke[0][1]]);
        const marks=mapMarks()[state.room.map]||[];marks.push(stroke);if(marks.length>60)marks.shift();mapMarks()[state.room.map]=marks;renderMapMarks();save();
      }else {const end=mapScreenPoint(ev,stage),square=drawMeasurement(stage,start,end,kind);const rect=stage.getBoundingClientRect(),areaStart=square?{x:square.x,y:square.y}:start;const origin=mapWorldPoint({clientX:rect.left+areaStart.x,clientY:rect.top+areaStart.y},stage),target=mapWorldPoint({clientX:rect.left+end.x,clientY:rect.top+end.y},stage);pendingArea={map:state.room.map,kind,x:fixed(origin.x),y:fixed(origin.y),...(square?{width:square.width,height:square.height}:{endX:fixed(target.x),endY:fixed(target.y)})};squareDraftStart=square?areaStart:null;if(kind!=='square'&&typeof publishMeasure==='function')publishMeasure(stage,start,end,kind)}
    };
    stage.addEventListener('pointermove',move);stage.addEventListener('pointerup',stop);stage.addEventListener('pointercancel',stop);
  },true);
}

function openTokenActions(token){
  if(role!=='mestre')return;
  const character=state.characters.find(c=>c.id===token.characterId);
  const creature=state.creatures.find(c=>c.id===token.creatureId);
  const name=character?.name||creature?.name||token.name||'Marcador';
  modal(name,`<p>Escolha o que fazer com este marcador.</p>`,`<button class="button button-outline" id="closeTokenActions">Fechar</button>${character?'<button class="button button-outline" id="openTokenSheet">Abrir ficha</button>':''}<button class="button button-danger" id="removeToken">Remover do mapa</button>`);
  $('#closeTokenActions').onclick=closeModal;
  if(character)$('#openTokenSheet').onclick=()=>{closeModal();openSheet(character.id)};
  $('#removeToken').onclick=()=>{state.tokens=state.tokens.filter(item=>item.id!==token.id);save();closeModal();render();toast('Marcador removido do mapa.')};
}

const sheetBeforeSessionTools=openSheet;
openSheet=function(characterId){
  sheetBeforeSessionTools(characterId);
  const c=state.characters.find(item=>item.id===characterId);
  const form=$('#sheetForm');if(!form)return;
  const status=role==='mestre'?`<label class="death-control"><input type="checkbox" id="sheetDead" ${c?.dead?'checked':''}> Marcar como morto</label>`:c?.dead?'<div class="death-status">☠ Morto</div>':'';
  form.insertAdjacentHTML('afterbegin',status);
};
const tokenBeforeSessionTools=renderToken;
renderToken=function(token){
  const html=tokenBeforeSessionTools(token),character=state.characters.find(c=>c.id===token.characterId);
  return character?.dead?html.replace('class="map-token ','class="map-token dead '):html;
};
const charactersBeforeSessionTools=renderCharacters;
renderCharacters=function(){
  let index=0;
  return charactersBeforeSessionTools().replace(/<article class="character-card">[\s\S]*?<\/article>/g,card=>{
    const c=state.characters[index++];return c?.dead?card.replace('<div class="card-actions">','<div class="death-status">☠ Morto</div><div class="card-actions">'):card;
  });
};
const bindBeforeSessionTools=bindView;
bindView=function(){
  bindBeforeSessionTools();
  if(view==='mesa'){
    bindSharedNotes();bindMapTools();
    $('#mapStage')?.querySelectorAll('.map-token').forEach(el=>el.onkeydown=event=>{if(role==='mestre'&&(event.key==='Enter'||event.key===' ')){event.preventDefault();const token=state.tokens.find(item=>item.id===el.dataset.token);if(token)openTokenActions(token)}});
  }else{mapGridObserver?.disconnect();mapGridObserver=null}
  if(view==='mapas'&&role==='mestre'){
    document.querySelectorAll('[data-delete-map]').forEach(button=>button.onclick=()=>{
      const mapId=button.dataset.deleteMap,map=MAPS.find(item=>item.id===mapId);if(!map||mapId==='arton')return;
      if(!confirm(`Excluir ${mapId==='created'?state.room.createdMap?.name||map.name:map.name} da biblioteca?`))return;
      if(mapId==='created')state.room.createdMap=null;
      else{state.room.deletedMaps ||= [];state.room.deletedMaps.push(mapId)}
      delete mapMarks()[mapId];
      if(state.room.map===mapId){state.room.map='arton';state.room.camera={scale:1,x:0,y:0}}
      save();render();toast('Mapa excluído da biblioteca.');
    });
    const restore=$('#restoreMaps');if(restore)restore.onclick=()=>{state.room.deletedMaps=[];save();render();toast('Mapas restaurados.')};
  }
};
render();
