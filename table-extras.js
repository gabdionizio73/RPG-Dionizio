/* Ferramentas de grupo e trilha sonora da mesa. */
const BUILTIN_MUSIC = [
  {id:'tavern-night',name:'Taverna ao Anoitecer',url:'assets/music/taverna-ao-anoitecer.wav'},
  {id:'moon-forest',name:'Bosque ao Luar',url:'assets/music/bosque-ao-luar.wav'}
];
let selectedTableTokens = new Set();
let tableAudio = new Audio();
let previewAudio = new Audio();
let heardMusicKey = '';
let tableAudioAllowed = sessionStorage.getItem('arton-audio-enabled') === '1';
tableAudio.loop = true;
tableAudio.preload = 'none';
previewAudio.preload = 'none';
previewAudio.loop = false;
tableAudio.addEventListener('loadedmetadata',()=>{if(onlineReady)updateTableAudio()});
function resumeAfterInteraction(){if(onlineReady&&musicSetting().playing&&!tableAudioAllowed&&sessionStorage.getItem('arton-audio-enabled')==='1'){tableAudioAllowed=true;updateTableAudio()}}
document.addEventListener('pointerdown',resumeAfterInteraction,true);
document.addEventListener('keydown',resumeAfterInteraction,true);
function musicTracks(){return [...BUILTIN_MUSIC,...(Array.isArray(state.room?.musicTracks)?state.room.musicTracks:[])];}
function musicSetting(){return state.room?.music || {trackId:'',playing:false,position:0,startedAt:0};}
function musicSeconds(m){return m.playing?Math.max(0,(Date.now()-Number(m.startedAt||Date.now()))/1000):Math.max(0,Number(m.position)||0);}
function localMusicVolume(){const stored=localStorage.getItem('arton-music-volume');if(stored===null)return .22;const n=Number(stored);return Number.isFinite(n)&&n>=0&&n<=1?n:.22;}
function validAudioLink(value){try{const u=new URL(value);return u.protocol==='https:'&&/\.(mp3|ogg|oga|wav|m4a|aac)(?:$|[?#])/i.test(u.href)}catch{return false}}
function youtubeId(value){try{const u=new URL(value);if(u.protocol!=='https:')return '';const host=u.hostname.toLowerCase();let id='';if(host==='youtu.be'||host==='www.youtu.be')id=u.pathname.split('/')[1];else if(['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com','www.youtube-nocookie.com'].includes(host)){id=u.pathname==='/watch'?u.searchParams.get('v'):u.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1]}return /^[A-Za-z0-9_-]{11}$/.test(id||'')?id:''}catch{return ''}}
const directAudioLink=validAudioLink;
validAudioLink=value=>directAudioLink(value)||Boolean(youtubeId(value));
let youtubePlayer=null,youtubePreview=null,youtubeLoading=null,youtubePlayerTask=null,youtubePreviewTask=null;
let youtubeErrorShown=false;
function loadYouTube(){if(window.YT?.Player)return Promise.resolve();if(youtubeLoading)return youtubeLoading;youtubeLoading=new Promise((resolve,reject)=>{const previous=window.onYouTubeIframeAPIReady;window.onYouTubeIframeAPIReady=()=>{previous?.();resolve()};const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.onerror=()=>reject(Error('YouTube indisponível.'));document.head.append(script)});return youtubeLoading}
async function ensureYouTube(preview=false){
  await loadYouTube();
  if(preview&&!document.querySelector('#youtubePreviewDock')){youtubePreview=null;youtubePreviewTask=null}
  if(preview?youtubePreview:youtubePlayer)return preview?youtubePreview:youtubePlayer;
  if(preview?youtubePreviewTask:youtubePlayerTask)return preview?youtubePreviewTask:youtubePlayerTask;
  const key=preview?'youtubePreview':'youtubePlayer';
  const dock=document.createElement('div');dock.className=preview?'youtube-preview-player':'youtube-table-player';dock.id=key+'Dock';dock.innerHTML=`<div id="${key}"></div>`;
  (preview?document.querySelector('.music-card'):document.body).append(dock);
  const task=new Promise(resolve=>new YT.Player(key,{width:320,height:180,playerVars:{playsinline:1,controls:1,origin:location.origin},events:{onReady:event=>resolve(event.target),onError:()=>toast('Este vídeo não permite reprodução incorporada.')}}));
  if(preview)youtubePreviewTask=task;else youtubePlayerTask=task;
  const player=await task;
  if(preview)youtubePreview=player;else youtubePlayer=player;
  return player;
}
function pauseYouTube(){youtubePlayer?.pauseVideo?.();const dock=document.querySelector('#youtubePlayerDock');if(dock)dock.hidden=true}
async function updateYouTubeMusic(track,m){const id=youtubeId(track.url),player=await ensureYouTube();const dock=document.querySelector('#youtubePlayerDock');if(dock)dock.hidden=false;const current=player.getVideoData?.().video_id;if(current!==id)player.cueVideoById({videoId:id,startSeconds:musicSeconds(m)});player.setVolume(Math.round(localMusicVolume()*100));if(!m.playing){player.pauseVideo();return}if(!tableAudioAllowed){showMusicUnlock();return}const target=musicSeconds(m);if(current===id&&Math.abs((player.getCurrentTime?.()||0)-target)>3)player.seekTo(target,true);if(player.getPlayerState?.()!==YT.PlayerState.PLAYING)player.playVideo()}
function updateTableAudio(){
  if(!onlineReady)return;
  const m=musicSetting(),track=musicTracks().find(t=>t.id===m.trackId);
  if(track&&youtubeId(track.url)){tableAudio.pause();updateYouTubeMusic(track,m).catch(()=>{if(!youtubeErrorShown){youtubeErrorShown=true;toast('Não foi possível abrir o vídeo do YouTube.')}});return}
  pauseYouTube();
  const key=track?.url||'';
  tableAudio.volume=localMusicVolume();
  if(key!==heardMusicKey){tableAudio.pause();heardMusicKey=key;if(key){tableAudio.src=key;tableAudio.load()}else tableAudio.removeAttribute('src');}
  if(!track||!m.playing){tableAudio.pause();if(track&&Number.isFinite(Number(m.position)))try{tableAudio.currentTime=Number(m.position)||0}catch{};return}
  const at=musicSeconds(m),duration=tableAudio.duration;
  const target=Number.isFinite(duration)&&duration>0?at%duration:at;
  if(tableAudio.readyState>0&&Math.abs(tableAudio.currentTime-target)>2)try{tableAudio.currentTime=target}catch{}
  if(tableAudioAllowed)tableAudio.play().then(()=>showMusicUnlock()).catch(()=>{tableAudioAllowed=false;showMusicUnlock()});
  else showMusicUnlock();
}
function showMusicUnlock(){
  const active=!!musicSetting().playing&&!tableAudioAllowed;
  const b=document.querySelector('#musicUnlock');if(b)b.hidden=!active;
  let dock=document.querySelector('#musicResumeDock');
  if(!dock){dock=document.createElement('div');dock.id='musicResumeDock';dock.className='music-resume-dock';dock.innerHTML='<span id="musicResumeLabel"></span><button type="button" class="button button-gold" id="musicResume">Retomar áudio</button>';document.body.append(dock);dock.querySelector('#musicResume').onclick=()=>{tableAudioAllowed=true;sessionStorage.setItem('arton-audio-enabled','1');updateTableAudio()};}
  dock.hidden=!active;
  if(active){const track=musicTracks().find(t=>t.id===musicSetting().trackId),seconds=Math.floor(musicSeconds(musicSetting()));dock.querySelector('#musicResumeLabel').textContent=`${track?.name||'Música da mesa'} · ${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}. Toque para ouvir daqui.`;}
}
function musicCard(){
  const master=role==='mestre',m=musicSetting(),tracks=musicTracks(),current=tracks.find(t=>t.id===m.trackId);
  return `<section class="card music-card"><h2>Faixas da campanha</h2><p class="field-help">${master?'Escolha a faixa e o ponto de início para todos.':'O mestre escolhe a faixa. Seu volume só muda neste navegador.'}</p>
    <div class="music-row"><strong id="musicNow">${esc(current?.name||'Nenhuma faixa selecionada')}</strong></div>
    ${master?`<div class="music-row"><select class="select" id="musicTrack" aria-label="Faixa da mesa"><option value="">Sem música</option>${tracks.map(t=>`<option value="${esc(t.id)}" ${t.id===m.trackId?'selected':''}>${esc(t.name)}</option>`).join('')}</select><button type="button" class="button button-outline" id="musicPreview">Prévia</button></div><div class="music-row"><label for="musicMinute">Iniciar em</label><input id="musicMinute" type="number" min="0" max="180" step="1" value="${Math.floor(musicSeconds(m)/60)}" aria-label="Minuto inicial"><span>min</span><button type="button" class="button button-gold" id="musicStart">${m.playing?'Trocar / reiniciar':'Tocar para todos'}</button><button type="button" class="button button-outline" id="musicPause">Pausar</button></div><div class="music-row"><input id="musicName" maxlength="80" placeholder="Nome da faixa" aria-label="Nome da faixa"><input id="musicUrl" type="url" placeholder="Link HTTPS de áudio ou vídeo do YouTube" aria-label="Link de áudio ou YouTube"><button type="button" class="button button-outline" id="musicAdd">Adicionar</button></div><div class="music-list">${(state.room.musicTracks||[]).map(t=>`<button type="button" class="plain-button" data-remove-music="${esc(t.id)}" title="Remover faixa">× ${esc(t.name)}</button>`).join('')}</div>`:''}
    <div class="music-row"><label for="musicVolume">Meu volume</label><input id="musicVolume" type="range" min="0" max="100" value="${Math.round(localMusicVolume()*100)}"><output id="musicVolumeLabel">${Math.round(localMusicVolume()*100)}%</output><button type="button" class="button button-outline" id="musicUnlock" hidden>Ouvir música</button></div></section>`;
}
const tableExtrasRender=renderTable;
function sceneSummary(){
  const hidden=role==='jogador'&&state.room.mapHidden;
  const seen=new Set();
  const localEntries=(hidden?[]:tokensOnCurrentMap()).flatMap(token=>{
    const character=state.characters.find(c=>c.id===token.characterId);
    if(!character||character.masterOnly||seen.has(character.id))return [];
    seen.add(character.id);
    return [{character,token}];
  });
  const entries=role==='jogador'&&isGuest?(hidden?[]:(state.sceneRoster||[]).map(character=>({character,token:{dead:character.dead}}))):localEntries;
  const seenMaster=new Set();
  const localNpcs=(hidden?[]:tokensOnCurrentMap()).flatMap(token=>{
    const masterSheet=state.characters.find(c=>c.id===token.characterId&&c.masterOnly);
    const creature=state.creatures?.find(c=>c.id===token.creatureId);
    if(!masterSheet&&!creature||masterSheet&&seenMaster.has(masterSheet.id))return [];
    if(masterSheet)seenMaster.add(masterSheet.id);
    return [{character:masterSheet||creature,token,kind:creature?'creature':'master'}];
  });
  const publicNpcs=(state.sceneNpcs?.length?state.sceneNpcs:(state.tokens||[]).filter(token=>token.sceneKind==='master'||token.sceneKind==='creature'||token.creatureId).map(token=>({id:token.id,kind:token.creatureId?'creature':'master',name:token.name||'Figura da cena',portrait:token.portrait||'',hpRatio:1,dead:token.dead})));
  const npcs=role==='jogador'&&isGuest?(hidden?[]:publicNpcs.map(character=>({character,token:{id:character.id,dead:character.dead},kind:character.kind}))):localNpcs;
  const clamp=value=>Math.max(0,Math.min(1,value));
  const hpColor=ratio=>{
    const stops=[[0,[191,65,63]],[.15,[204,86,70]],[.55,[202,166,82]],[.9,[179,197,112]],[1,[151,199,163]]];
    const upper=stops.findIndex(stop=>ratio<=stop[0]);
    if(upper<=0)return 'rgb(191,65,63)';
    const [from,first]=stops[upper-1],[to,last]=stops[upper],mix=(ratio-from)/(to-from);
    return `rgb(${first.map((part,i)=>Math.round(part+(last[i]-part)*mix)).join(',')})`;
  };
  const cards=entries.map(({character:c,token})=>{
    const visibleCharacter=state.characters.find(item=>item.id===c.id);
    const own=role==='mestre'||Boolean(loginName&&visibleCharacter?.ownerUsername===loginName);
    const ownCharacter=own?visibleCharacter:null;
    const hp=num(ownCharacter?.hp),hpMax=Math.max(0,num(ownCharacter?.hpMax)),mp=num(ownCharacter?.mp),mpMax=Math.max(0,num(ownCharacter?.mpMax));
    const life=ownCharacter?(hpMax?clamp(hp/hpMax):0):isGuest?clamp(num(c.hpRatio)):num(c.hpMax)>0?clamp(num(c.hp)/num(c.hpMax)):0;
    const magic=ownCharacter?(mpMax?clamp(mp/mpMax):0):isGuest?clamp(num(c.mpRatio)):num(c.mpMax)>0?clamp(num(c.mp)/num(c.mpMax)):0;
    const dead=Boolean(token.dead),unconscious=!dead&&life<=0;
    const status=dead?'Morto':unconscious?'Inconsciente':'';
    const master=role==='mestre',tag=master?'button':'article',showNumbers=master||own;
    return `<${tag} ${master?'type="button" data-scene-character="'+esc(c.id)+'"':''} class="scene-character ${master?'scene-character-editable':''} ${dead?'is-dead':unconscious?'is-unconscious':''}" style="--scene-hp:${dead?'#080a0c':hpColor(life)};--scene-hp-width:${dead?100:life*100}%;--scene-mp-width:${magic*100}%" ${master?`aria-label="Editar PV e PM de ${esc(c.name)}"`:''}>
      ${face(c,'scene-portrait')}
      <div class="scene-character-details"><div class="scene-character-heading"><strong title="${esc(c.name)}">${esc(c.name)}</strong>${master&&status?`<span class="scene-condition">${status}</span>`:''}</div>
      <div class="scene-meter scene-hp" ${showNumbers?`role="progressbar" aria-label="PV de ${esc(c.name)}" aria-valuemin="0" aria-valuemax="${hpMax}" aria-valuenow="${Math.max(0,Math.min(hp,hpMax))}"`:`role="img" aria-label="Estado dos pontos de vida"`}><div class="scene-meter-fill"></div>${showNumbers?`<span>PV ${hp}/${hpMax}</span>`:''}</div>
      <div class="scene-meter scene-mp" ${showNumbers?`role="progressbar" aria-label="PM de ${esc(c.name)}" aria-valuemin="0" aria-valuemax="${mpMax}" aria-valuenow="${Math.max(0,Math.min(mp,mpMax))}"`:`role="img" aria-label="Estado dos pontos de magia"`}><div class="scene-meter-fill"></div>${showNumbers?`<span>PM ${mp}/${mpMax}</span>`:''}</div></div></${tag}>`;
  }).join('');
  const npcCards=npcs.map(({character:c,token,kind})=>{
    const master=role==='mestre',creature=kind==='creature';
    const current=creature?num(token.hp??c.hp):num(c.hp),maximum=Math.max(0,creature?num(token.hpMax??c.hpMax??c.hp):num(c.hpMax));
    const life=master||!isGuest?(maximum?clamp(current/maximum):0):clamp(num(c.hpRatio));
    const dead=Boolean(token.dead),unconscious=!dead&&life<=0;
    const name=creature?(master?token.name||c.name:`Criatura ${npcs.filter(item=>item.kind==='creature'&&npcs.indexOf(item)<=npcs.findIndex(row=>row.token.id===token.id)).length}`):c.name;
    const portrait=creature&&master?token.portrait||c.portrait:c.portrait;
    const tag=master?'button':'article';
    return `<${tag} ${master?`type="button" data-scene-npc="${esc(token.id)}"`:''} class="scene-character scene-npc ${master?'scene-character-editable':''} ${dead?'is-dead':unconscious?'is-unconscious':''}" style="--scene-hp:${dead?'#080a0c':hpColor(life)};--scene-hp-width:100%" ${master?`aria-label="Editar PV de ${esc(name)}"`:''}>${face({name,portrait},'scene-portrait')}<div class="scene-character-details"><div class="scene-character-heading"><strong title="${esc(name)}">${esc(name)}</strong>${master?`<span class="scene-npc-kind">${creature?'Criatura':'Ficha do mestre'}</span>`:''}</div><div class="scene-meter scene-hp" ${master?`role="progressbar" aria-label="PV de ${esc(name)}" aria-valuemin="0" aria-valuemax="${maximum}" aria-valuenow="${Math.max(0,Math.min(current,maximum))}"`:`role="img" aria-label="Estado dos pontos de vida"`}><div class="scene-meter-fill"></div>${master?`<span>PV ${current}/${maximum}</span>`:''}</div></div></${tag}>`;
  }).join('');
  const playersBlock=`<section class="card scene-summary"><div class="scene-summary-head"><div><h2>Cena em foco</h2><p>${hidden?'O mapa ainda não foi revelado pelo mestre.':`${esc(activeMap().name)} · ${entries.length} personagem(ns) em cena`}</p></div><button type="button" class="button button-outline" data-scene-link="musica">Músicas</button></div>${cards?`<div class="scene-character-grid">${cards}</div>`:`<p class="scene-empty">${hidden?'Os personagens aparecerão quando o mapa for revelado.':role==='mestre'?'Coloque personagens no mapa para acompanhar PV e PM.':'Os personagens deste mapa aparecerão aqui.'}</p>`}</section>`;
  const npcBlock=`<section class="card scene-summary scene-npc-summary"><div class="scene-summary-head"><div><h2>Figuras em cena</h2><p>Fichas do mestre e criaturas · ${npcs.length} em cena</p></div></div>${npcCards?`<div class="scene-character-grid">${npcCards}</div>`:`<p class="scene-empty">${hidden?'Aparecerão quando o mapa for revelado.':'As fichas do mestre e criaturas deste mapa aparecerão aqui.'}</p>`}</section>`;
  return playersBlock+npcBlock;
}
function openSceneVitals(characterId){
  if(role!=='mestre')return;
  const character=state.characters.find(c=>c.id===characterId);
  if(!character)return;
  const resource=(key,label)=>`<div class="scene-vital-editor"><h3>${label}</h3><div class="scene-vital-quick"><button type="button" data-vital-change="${key}" data-amount="-5">−5</button><button type="button" data-vital-change="${key}" data-amount="-1">−1</button><input id="scene-${key}" type="number" min="0" max="9999" step="1" value="${Math.max(0,num(character[key]))}" aria-label="${label} atual"><button type="button" data-vital-change="${key}" data-amount="1">+1</button><button type="button" data-vital-change="${key}" data-amount="5">+5</button></div><label>Máximo <input id="scene-${key}Max" type="number" min="0" max="9999" step="1" value="${Math.max(0,num(character[key+'Max']))}"></label></div>`;
  modal(`PV e PM · ${character.name}`,`<p class="field-help">Ajuste os recursos do personagem nesta cena. Os jogadores veem apenas as barras coloridas.</p>${resource('hp','Pontos de vida')}${resource('mp','Pontos de magia')}`,`<button type="button" class="button button-outline" id="sceneVitalsCancel">Cancelar</button><button type="button" class="button button-gold" id="sceneVitalsSave">Salvar PV e PM</button>`);
  $('#sceneVitalsCancel').onclick=closeModal;
  document.querySelectorAll('[data-vital-change]').forEach(button=>button.onclick=()=>{const input=$('#scene-'+button.dataset.vitalChange);input.value=Math.max(0,Math.min(9999,num(input.value)+Number(button.dataset.amount)))});
  $('#sceneVitalsSave').onclick=async()=>{
    const values={};
    for(const key of ['hp','mp'])for(const suffix of ['','Max']){
      const input=$('#scene-'+key+suffix),value=Number(input.value);
      if(!Number.isInteger(value)||value<0||value>9999)return toast('Use valores inteiros entre 0 e 9999.');
      values[key+suffix]=value;
    }
    const previous={hp:character.hp,hpMax:character.hpMax,mp:character.mp,mpMax:character.mpMax};
    Object.assign(character,values);
    const button=$('#sceneVitalsSave');button.disabled=true;
    try{save();await window.confirmOnlineSave();closeModal();render();toast('PV e PM atualizados.')}
    catch(error){Object.assign(character,previous);button.disabled=false;toast(error.message)}
  };
}
function openSceneNpcVitals(tokenId){
  if(role!=='mestre')return;
  const token=state.tokens.find(item=>item.id===tokenId),creature=state.creatures?.find(c=>c.id===token?.creatureId),sheet=state.characters.find(c=>c.id===token?.characterId&&c.masterOnly);
  if(!token||!creature&&!sheet)return;
  const target=creature?token:sheet,name=creature?token.name||creature.name:sheet.name;
  const current=num(creature?token.hp??creature.hp:sheet.hp),maximum=Math.max(0,num(creature?token.hpMax??creature.hpMax??creature.hp:sheet.hpMax));
  modal(`Vida · ${name}`,`<p class="field-help">A barra dos jogadores permanece cheia e muda apenas de cor.</p><div class="scene-vital-editor"><h3>Pontos de vida</h3><div class="scene-vital-quick"><button type="button" data-npc-change="-5">−5</button><button type="button" data-npc-change="-1">−1</button><input id="sceneNpcHp" type="number" min="0" max="9999" step="1" value="${Math.max(0,current)}" aria-label="PV atual"><button type="button" data-npc-change="1">+1</button><button type="button" data-npc-change="5">+5</button></div><label>Máximo <input id="sceneNpcMax" type="number" min="1" max="9999" step="1" value="${Math.max(1,maximum)}"></label><label class="scene-npc-dead"><input id="sceneNpcDead" type="checkbox" ${token.dead?'checked':''}> Morto</label></div>`,`<button type="button" class="button button-outline" id="sceneNpcCancel">Cancelar</button><button type="button" class="button button-gold" id="sceneNpcSave">Salvar vida</button>`);
  $('#sceneNpcCancel').onclick=closeModal;
  document.querySelectorAll('[data-npc-change]').forEach(button=>button.onclick=()=>{const input=$('#sceneNpcHp');input.value=Math.max(0,Math.min(9999,num(input.value)+Number(button.dataset.npcChange)))});
  $('#sceneNpcSave').onclick=async()=>{
    const hp=Number($('#sceneNpcHp').value),hpMax=Number($('#sceneNpcMax').value);
    if(!Number.isInteger(hp)||hp<0||hp>9999||!Number.isInteger(hpMax)||hpMax<1||hpMax>9999)return toast('Use PV inteiro entre 0 e 9999 e máximo entre 1 e 9999.');
    const before={hp:target.hp,hpMax:target.hpMax,dead:token.dead};target.hp=hp;target.hpMax=hpMax;token.dead=$('#sceneNpcDead').checked;
    const button=$('#sceneNpcSave');button.disabled=true;
    try{save();await window.confirmOnlineSave();closeModal();render();toast('Vida atualizada.')}
    catch(error){target.hp=before.hp;target.hpMax=before.hpMax;token.dead=before.dead;button.disabled=false;toast(error.message)}
  };
}
renderTable=function(){let html=tableExtrasRender();html=html.replace('<div class="map-footer">','<div class="group-actions" id="groupActions" hidden><span id="groupCount"></span><button type="button" class="button button-danger" id="groupDelete">Apagar selecionados</button><button type="button" class="button button-outline" id="groupDeselect">Desmarcar</button></div><div class="map-footer">');const start='<div class="table-layout"><section class="card map-main-card';if(html.includes(start))html=html.replace(start,'<div class="table-layout"><div class="map-column"><section class="card map-main-card').replace('<div class="side-stack">',`${sceneSummary()}</div><div class="side-stack">`);return html;};
const tableExtrasGuide=renderGuide;
renderGuide=function(){return view==='musica'?`<div class="page music-page">${heading('Músicas','Trilha sonora da campanha e volume individual.')}${musicCard()}</div>`:tableExtrasGuide();};
function refreshGroupUI(){const box=document.querySelector('#groupActions');if(!box)return;box.hidden=role!=='mestre'||!selectedTableTokens.size;document.querySelector('#groupCount').textContent=`${selectedTableTokens.size} selecionado(s) · arraste um deles para mover o grupo`;document.querySelectorAll('#mapStage .map-token').forEach(el=>el.classList.toggle('group-selected',selectedTableTokens.has(el.dataset.token)));}
function bindGroupSelection(){
  const stage=document.querySelector('#mapStage'),surface=stage?.querySelector('.map-surface');
  if(!stage||!surface||role!=='mestre')return;
  selectedTableTokens=new Set([...selectedTableTokens].filter(id=>tokensOnCurrentMap().some(t=>t.id===id)));
  refreshGroupUI();
  stage.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    const el=e.target.closest('.map-token');
    if(el){
      if(!selectedTableTokens.has(el.dataset.token))return;
      e.preventDefault();e.stopImmediatePropagation();
      const origin=new Map(tokensOnCurrentMap().filter(t=>selectedTableTokens.has(t.id)).map(t=>[t.id,{x:t.x,y:t.y}]));
      const sx=e.clientX,sy=e.clientY;let moved=false;
      el.setPointerCapture(e.pointerId);window.mapInteractionActive=true;
      const move=ev=>{const dx=(ev.clientX-sx)/stage.clientWidth/mapCamera().scale*100,dy=(ev.clientY-sy)/stage.clientHeight/mapCamera().scale*100;if(Math.hypot(ev.clientX-sx,ev.clientY-sy)>4)moved=true;if(!moved)return;origin.forEach((p,id)=>{const t=state.tokens.find(x=>x.id===id),node=stage.querySelector(`[data-token="${CSS.escape(id)}"]`);if(t){t.x=Math.max(0,Math.min(100,p.x+dx));t.y=Math.max(0,Math.min(100,p.y+dy));if(node){node.style.left=t.x+'%';node.style.top=t.y+'%'}}})};
      const end=ev=>{el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',end);el.removeEventListener('pointercancel',end);window.mapInteractionActive=false;if(ev.type==='pointercancel'){origin.forEach((p,id)=>{const t=state.tokens.find(x=>x.id===id);if(t){t.x=p.x;t.y=p.y}});render();return}if(moved)save()};
      el.addEventListener('pointermove',move);el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);return;
    }
    if(!document.querySelector('#groupSelectMode')?.checked)return;
    e.preventDefault();e.stopImmediatePropagation();window.mapInteractionActive=true;
    const rect=stage.getBoundingClientRect(),sx=e.clientX-rect.left,sy=e.clientY-rect.top;
    const box=document.createElement('div');box.className='selection-box';stage.append(box);stage.setPointerCapture(e.pointerId);
    const move=ev=>{const x=ev.clientX-rect.left,y=ev.clientY-rect.top;Object.assign(box.style,{left:Math.min(sx,x)+'px',top:Math.min(sy,y)+'px',width:Math.abs(x-sx)+'px',height:Math.abs(y-sy)+'px'})};
    const end=ev=>{stage.removeEventListener('pointermove',move);stage.removeEventListener('pointerup',end);stage.removeEventListener('pointercancel',end);box.remove();window.mapInteractionActive=false;if(ev.type==='pointercancel')return;const x=ev.clientX-rect.left,y=ev.clientY-rect.top,left=Math.min(sx,x),right=Math.max(sx,x),top=Math.min(sy,y),bottom=Math.max(sy,y);selectedTableTokens=new Set([...surface.querySelectorAll('.map-token')].filter(node=>{const token=state.tokens.find(t=>t.id===node.dataset.token);if(!token?.characterId)return false;const r=node.getBoundingClientRect(),cx=r.left+r.width/2-rect.left,cy=r.top+r.height/2-rect.top;return cx>=left&&cx<=right&&cy>=top&&cy<=bottom}).map(node=>node.dataset.token));refreshGroupUI()};
    stage.addEventListener('pointermove',move);stage.addEventListener('pointerup',end);stage.addEventListener('pointercancel',end);
  },true);
  const footer=document.querySelector('.map-footer .footer-tools');footer?.insertAdjacentHTML('afterbegin','<label class="plain-button"><input type="checkbox" id="groupSelectMode"> Selecionar área</label>');
  document.querySelector('#groupDelete')?.addEventListener('click',()=>{if(!selectedTableTokens.size||!confirm(`Apagar ${selectedTableTokens.size} marcador(es) selecionado(s)?`))return;state.tokens=state.tokens.filter(t=>!selectedTableTokens.has(t.id));selectedTableTokens.clear();save();render()});
  document.querySelector('#groupDeselect')?.addEventListener('click',()=>{selectedTableTokens.clear();refreshGroupUI()});
}
function bindMusicCard(){
  if(view!=='musica')return;
  const vol=document.querySelector('#musicVolume');if(vol)vol.oninput=()=>{const n=Number(vol.value)/100;localStorage.setItem('arton-music-volume',String(n));tableAudio.volume=n;youtubePlayer?.setVolume?.(Number(vol.value));youtubePreview?.setVolume?.(Number(vol.value));document.querySelector('#musicVolumeLabel').textContent=vol.value+'%'};
  const unlock=document.querySelector('#musicUnlock');if(unlock)unlock.onclick=()=>{tableAudioAllowed=true;sessionStorage.setItem('arton-audio-enabled','1');updateTableAudio();unlock.hidden=true};
  if(role==='mestre'){
    const select=document.querySelector('#musicTrack');
    document.querySelector('#musicPreview').onclick=async()=>{const track=musicTracks().find(t=>t.id===select.value);if(!track)return toast('Escolha uma faixa para ouvir.');if(youtubeId(track.url)){previewAudio.pause();const player=await ensureYouTube(true);player.loadVideoById({videoId:youtubeId(track.url),startSeconds:0});player.setVolume(Math.round(localMusicVolume()*100));return}youtubePreview?.pauseVideo?.();if(previewAudio.src!==new URL(track.url,location.href).href)previewAudio.src=track.url;previewAudio.volume=.22;previewAudio.currentTime=0;previewAudio.play().catch(()=>toast('Não foi possível tocar a prévia. Confira o link.'))};
    document.querySelector('#musicStart').onclick=()=>{const track=musicTracks().find(t=>t.id===select.value);if(!track)return toast('Escolha uma faixa.');const pos=Math.max(0,Math.min(10800,Number(document.querySelector('#musicMinute').value)||0))*60;state.room.music={trackId:track.id,playing:true,position:pos,startedAt:Date.now()-pos*1000};previewAudio.pause();tableAudioAllowed=true;sessionStorage.setItem('arton-audio-enabled','1');save();updateTableAudio();render()};
    document.querySelector('#musicPause').onclick=()=>{const m=musicSetting();state.room.music={...m,playing:false,position:musicSeconds(m)};save();updateTableAudio();render()};
    document.querySelector('#musicAdd').onclick=()=>{const name=document.querySelector('#musicName').value.trim(),url=document.querySelector('#musicUrl').value.trim();if(!name||!validAudioLink(url))return toast('Informe um nome e um link HTTPS de áudio ou YouTube.');(state.room.musicTracks ||= []).push({id:crypto.randomUUID(),name,url});save();render();toast('Faixa adicionada.')};
    document.querySelectorAll('[data-remove-music]').forEach(b=>b.onclick=()=>{const id=b.dataset.removeMusic;state.room.musicTracks=(state.room.musicTracks||[]).filter(t=>t.id!==id);if(state.room.music?.trackId===id)state.room.music={trackId:'',playing:false,position:0,startedAt:0};save();render()});
  }
  updateTableAudio();
}
const tableExtrasBind=bindView;
bindView=function(){tableExtrasBind();if(view==='mesa'){bindGroupSelection();document.querySelectorAll('[data-scene-link]').forEach(b=>b.onclick=()=>{view=b.dataset.sceneLink;location.hash=view;render()});document.querySelectorAll('[data-scene-character]').forEach(b=>b.onclick=()=>openSceneVitals(b.dataset.sceneCharacter));document.querySelectorAll('[data-scene-npc]').forEach(b=>b.onclick=()=>openSceneNpcVitals(b.dataset.sceneNpc))}if(view==='musica')bindMusicCard();else {previewAudio.pause();youtubePreview?.pauseVideo?.()}};
setInterval(()=>{if(!onlineReady)return;updateTableAudio();if(view==='musica'){const m=musicSetting();const minute=document.querySelector('#musicNow');if(minute&&m.trackId){const t=musicTracks().find(x=>x.id===m.trackId);minute.textContent=(t?.name||'Faixa removida')+' · '+Math.floor(musicSeconds(m)/60)+':'+String(Math.floor(musicSeconds(m)%60)).padStart(2,'0')}}},1000);
