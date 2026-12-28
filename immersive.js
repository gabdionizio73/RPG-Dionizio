/* Maquete experimental em perspectiva. Usa apenas dados que o mestre já pode ver. */
let immersiveCamera={x:50,y:50,angle:0,observer:''};
let immersiveMapId='';
let immersiveAbort;
const immersiveGuideBefore=renderGuide;
renderGuide=function(){
  if(view!=='imersivo')return immersiveGuideBefore();
  if(role!=='mestre')return '<div class="page"><section class="card" style="padding:24px">Esta área está disponível apenas para o mestre.</section></div>';
  const tokens=tokensOnCurrentMap();
  return `<div class="page immersive-page">${heading('Visão dos personagens','Teste de perspectiva para explorar a cena na altura dos olhos.')}<section class="card immersive-shell"><div class="immersive-toolbar"><label for="immersiveObserver">Observar de <select id="immersiveObserver"><option value="">Centro da cena</option>${tokens.map(t=>{const c=state.characters.find(x=>x.id===t.characterId),monster=state.creatures?.find(x=>x.id===t.creatureId);return `<option value="${esc(t.id)}" ${immersiveCamera.observer===t.id?'selected':''}>${esc(c?.name||t.name||monster?.name||'Marcador')}</option>`}).join('')}</select></label><span class="immersive-map-name">${esc(activeMap().name)}</span></div><div class="immersive-viewport"><canvas id="immersiveCanvas" width="960" height="540" aria-label="Maquete da cena em perspectiva"></canvas><div class="immersive-hint">Arraste para olhar · W/S para andar · A/D para virar</div></div><div class="immersive-controls"><button type="button" class="button button-outline" data-immersive="left">↶ Virar</button><button type="button" class="button button-outline" data-immersive="forward">↑ Avançar</button><button type="button" class="button button-outline" data-immersive="back">↓ Recuar</button><button type="button" class="button button-outline" data-immersive="right">↷ Virar</button><button type="button" class="button button-gold" id="immersiveReset">Reiniciar câmera</button></div></section><div class="immersive-help"><section class="card"><h2>O que este teste mostra</h2><p>Uma maquete em perspectiva com construções ilustradas e os marcadores da cena nas posições atuais. Andar aqui altera só a sua câmera de teste.</p></section><section class="card"><h2>Próximo passo</h2><p>Podemos transformar os mapas em cenários próprios aos poucos, definindo paredes, objetos e pontos de entrada para cada mapa.</p></section></div></div>`;
};
function immersiveTheme(){
  const id=state.room.map;
  if(id==='forest')return {sky:['#243c46','#87a994'],ground:['#365b48','#182a26'],kind:'tree'};
  if(id==='coast'||id==='malpetrim')return {sky:['#1c4c65','#a5c2b8'],ground:['#55716a','#223e44'],kind:id==='coast'?'rock':'house'};
  if(id==='cavernas'||id==='dungeon')return {sky:['#111a29','#344250'],ground:['#303b45','#151d27'],kind:'pillar'};
  if(id==='tavern')return {sky:['#271c23','#765441'],ground:['#5b3a2c','#241e22'],kind:'house'};
  return {sky:['#243947','#9c9c87'],ground:['#5d6752','#26372e'],kind:'house'};
}
const immersiveStructures=[
  {x:58,y:47,type:'house',size:1.3},{x:61,y:54,type:'house',size:1.2},
  {x:68,y:43,type:'house',size:1.6},{x:69,y:58,type:'house',size:1.4},
  {x:82,y:46,type:'house',size:1.4},{x:82,y:57,type:'house',size:1.5},
  {x:72,y:68,type:'tree',size:1.2},{x:43,y:76,type:'tree',size:1.5},
  {x:26,y:62,type:'rock',size:1.1},{x:86,y:81,type:'pillar',size:1.2},
  {x:13,y:45,type:'tree',size:1.4},{x:56,y:86,type:'rock',size:1.3}
];
function drawImmersive(){
  const canvas=document.querySelector('#immersiveCanvas');if(!canvas||view!=='imersivo')return;
  const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,horizon=h*.43,f=w*.7;
  const theme=immersiveTheme(),sky=ctx.createLinearGradient(0,0,0,horizon);sky.addColorStop(0,theme.sky[0]);sky.addColorStop(1,theme.sky[1]);ctx.fillStyle=sky;ctx.fillRect(0,0,w,horizon);
  ctx.fillStyle='#1a2730a8';ctx.beginPath();ctx.moveTo(0,horizon);for(let i=0;i<=12;i++){const x=i*w/12;ctx.lineTo(x,horizon-35-22*Math.sin(i*1.7)-13*Math.cos(i*2.3))}ctx.lineTo(w,horizon);ctx.fill();
  const ground=ctx.createLinearGradient(0,horizon,0,h);ground.addColorStop(0,theme.ground[0]);ground.addColorStop(1,theme.ground[1]);ctx.fillStyle=ground;ctx.fillRect(0,horizon,w,h-horizon);
  const project=(x,y)=>{const dx=x-immersiveCamera.x,dy=y-immersiveCamera.y,ca=Math.cos(immersiveCamera.angle),sa=Math.sin(immersiveCamera.angle),depth=dx*ca+dy*sa,side=-dx*sa+dy*ca;if(depth<=.7)return null;return {x:w/2+side/depth*f,y:horizon+3/depth*f,scale:f/depth,depth}};
  ctx.fillStyle='#baa98138';ctx.beginPath();ctx.moveTo(w/2-5,horizon);ctx.lineTo(w/2+5,horizon);ctx.lineTo(w/2+w*.36,h);ctx.lineTo(w/2-w*.36,h);ctx.closePath();ctx.fill();
  ctx.strokeStyle='#eee2bd31';ctx.lineWidth=1;
  for(const depth of [5,7,10,14,20,28,40,60,90]){const y=horizon+3/depth*f;if(y<=h){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()}}
  for(const side of [-24,-18,-12,-6,0,6,12,18,24]){ctx.beginPath();ctx.moveTo(w/2+side/90*f,horizon+3/90*f);ctx.lineTo(w/2+side/4*f,horizon+3/4*f);ctx.stroke()}
  const objects=immersiveStructures.map((o,i)=>({...o,type:theme.kind==='tree'?(i%4===0?'rock':'tree'):theme.kind==='pillar'?(i%5===0?'rock':'pillar'):theme.kind==='rock'?(i%4===0?'house':'rock'):o.type,projected:project(o.x,o.y)}));
  for(const token of tokensOnCurrentMap()){if(token.id===immersiveCamera.observer)continue;const character=state.characters.find(c=>c.id===token.characterId),creature=state.creatures?.find(c=>c.id===token.creatureId);objects.push({x:token.x,y:token.y,type:'token',name:character?.name||token.name||creature?.name||'Marcador',npc:!!token.npc,size:Math.max(.6,Math.min(2,Number(token.sizeSquares)||1)),projected:project(token.x,token.y)})}
  objects.filter(o=>o.projected&&o.projected.depth<100).sort((a,b)=>b.projected.depth-a.projected.depth).forEach(o=>{
    const p=o.projected;if(p.x< -200||p.x>w+200||p.y< -300)return;
    const s=Math.min(p.scale*o.size,160),base=p.y;
    ctx.save();ctx.translate(p.x,base);
    if(o.type==='token'){
      const radius=Math.max(7,Math.min(38,s*.26));ctx.fillStyle=o.npc?'#b96760':'#d9ad66';ctx.beginPath();ctx.arc(0,-radius*2,radius,0,Math.PI*2);ctx.fill();ctx.fillStyle='#15232d';ctx.beginPath();ctx.arc(0,-radius*2,radius*.78,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ede3d0';ctx.font=`700 ${Math.max(9,radius*.8)}px sans-serif`;ctx.textAlign='center';ctx.fillText(String(o.name).slice(0,2).toUpperCase(),0,-radius*1.7);ctx.fillStyle='#13222dcf';ctx.fillRect(-radius*2,3,radius*4,21);ctx.fillStyle='#f2e5ce';ctx.font='12px sans-serif';ctx.fillText(String(o.name).slice(0,18),0,18);
    }else if(o.type==='tree'){
      ctx.fillStyle='#46392b';ctx.fillRect(-s*.09,-s*.75,s*.18,s*.75);ctx.fillStyle='#2c5644';for(const [cx,cy,r] of [[0,-s*.85,s*.45],[-s*.22,-s*.65,s*.3],[s*.24,-s*.68,s*.32]]){ctx.beginPath();ctx.arc(cx,cy,r,0,Math.PI*2);ctx.fill()}ctx.fillStyle='#79a17455';ctx.beginPath();ctx.arc(-s*.1,-s*.95,s*.22,0,Math.PI*2);ctx.fill();
    }else if(o.type==='rock'){
      ctx.fillStyle='#717f7c';ctx.beginPath();ctx.moveTo(-s*.45,0);ctx.lineTo(-s*.3,-s*.42);ctx.lineTo(s*.25,-s*.5);ctx.lineTo(s*.5,-s*.16);ctx.lineTo(s*.3,0);ctx.fill();ctx.strokeStyle='#a8aca055';ctx.stroke();
    }else if(o.type==='pillar'){
      ctx.fillStyle='#5a666e';ctx.fillRect(-s*.18,-s*1.5,s*.36,s*1.5);ctx.fillStyle='#899298';ctx.fillRect(-s*.25,-s*1.55,s*.5,s*.15);ctx.fillRect(-s*.24,-s*.12,s*.48,s*.12);
    }else{
      ctx.fillStyle='#7a6859';ctx.beginPath();ctx.moveTo(s*.55,-s*1.25);ctx.lineTo(s*.7,-s*1.37);ctx.lineTo(s*.7,-s*.14);ctx.lineTo(s*.55,0);ctx.fill();ctx.fillStyle='#b39a79';ctx.fillRect(-s*.55,-s*1.25,s*1.1,s*1.25);ctx.fillStyle='#54443b';ctx.beginPath();ctx.moveTo(-s*.68,-s*1.25);ctx.lineTo(0,-s*1.7);ctx.lineTo(s*.68,-s*1.25);ctx.fill();ctx.fillStyle='#27323a';ctx.fillRect(-s*.13,-s*.55,s*.26,s*.55);ctx.fillStyle='#e6c984';ctx.fillRect(-s*.4,-s*.95,s*.18,s*.2);ctx.fillRect(s*.23,-s*.95,s*.18,s*.2);
    }
    ctx.restore();
  });
  ctx.strokeStyle='#f6e5c08c';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(w/2-8,h/2);ctx.lineTo(w/2+8,h/2);ctx.moveTo(w/2,h/2-8);ctx.lineTo(w/2,h/2+8);ctx.stroke();
  ctx.fillStyle='#101a22bd';ctx.fillRect(14,h-43,195,29);ctx.fillStyle='#f0dfbf';ctx.font='13px sans-serif';ctx.fillText(`Posição ${immersiveCamera.x.toFixed(0)}, ${immersiveCamera.y.toFixed(0)}  ·  ${Math.round(immersiveCamera.angle*180/Math.PI)%360}°`,24,h-24);
}
function bindImmersive(){
  if(view!=='imersivo'||role!=='mestre')return;
  immersiveAbort?.abort();immersiveAbort=new AbortController();const {signal}=immersiveAbort;
  if(immersiveMapId!==state.room.map){immersiveMapId=state.room.map;immersiveCamera={x:50,y:50,angle:0,observer:''}}
  const canvas=document.querySelector('#immersiveCanvas'),observer=document.querySelector('#immersiveObserver');
  const move=kind=>{if(kind==='left')immersiveCamera.angle-=Math.PI/12;if(kind==='right')immersiveCamera.angle+=Math.PI/12;if(kind==='forward'||kind==='back'){const step=kind==='forward'?2.5:-2.5;immersiveCamera.x=Math.max(1,Math.min(99,immersiveCamera.x+Math.cos(immersiveCamera.angle)*step));immersiveCamera.y=Math.max(1,Math.min(99,immersiveCamera.y+Math.sin(immersiveCamera.angle)*step))}drawImmersive()};
  document.querySelectorAll('[data-immersive]').forEach(b=>b.onclick=()=>move(b.dataset.immersive));
  observer.onchange=()=>{const t=tokensOnCurrentMap().find(t=>t.id===observer.value);immersiveCamera.observer=t?.id||'';immersiveCamera.x=t?.x??50;immersiveCamera.y=t?.y??50;drawImmersive()};
  document.querySelector('#immersiveReset').onclick=()=>{immersiveCamera={x:50,y:50,angle:0,observer:''};observer.value='';drawImmersive()};
  window.addEventListener('keydown',e=>{if(view!=='imersivo'||document.activeElement?.matches('input,textarea,select'))return;const key=e.key.toLowerCase(),kind={w:'forward',arrowup:'forward',s:'back',arrowdown:'back',a:'left',arrowleft:'left',d:'right',arrowright:'right'}[key];if(kind){e.preventDefault();move(kind)}},{signal});
  let lastX=null;canvas.onpointerdown=e=>{if(e.button!==0)return;lastX=e.clientX;canvas.setPointerCapture(e.pointerId)};canvas.onpointermove=e=>{if(lastX===null)return;immersiveCamera.angle+=(e.clientX-lastX)*.006;lastX=e.clientX;drawImmersive()};canvas.onpointerup=canvas.onpointercancel=()=>{lastX=null};
  drawImmersive();
}
const immersiveBindBefore=bindView;
bindView=function(){immersiveBindBefore();bindImmersive()};
