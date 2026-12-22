/* Recursos visuais e bestiário da campanha. Os encontros sugeridos não reproduzem fichas oficiais. */
const CREATURE_IDEAS = [
  {name:'Batedores kobolds',nd:'1/4',type:'Humanoides',idea:'Sentinelas escondidos perto de uma estrada comercial.'},
  {name:'Zumbi errante',nd:'1/2',type:'Morto-vivo',idea:'Um vulto sem descanso ronda uma vila abandonada.'},
  {name:'Saqueador orc',nd:'1',type:'Humanoide',idea:'Um guerreiro bloqueia a passagem para cobrar pedágio.'},
  {name:'Alcateia da mata',nd:'2',type:'Animal',idea:'Predadores cercam a trilha quando cai a noite.'},
  {name:'Ogro da ponte',nd:'3',type:'Gigante',idea:'Um ogro exige pagamento para cruzar o rio.'},
  {name:'Horror lefeu',nd:'5',type:'Aberração',idea:'Sinais da Tormenta surgem dentro de uma caverna.'},
  {name:'Dragão jovem',nd:'10',type:'Dragão',idea:'A criatura reclama uma ruína antiga como seu território.'}
];
let creatureFilter='todos';
const portraitOk = value => typeof value==='string' && /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value) && value.length<350000;
const face = (item, className='avatar') => portraitOk(item.portrait)
  ? `<div class="${className} has-image"><img src="${esc(item.portrait)}" alt="Retrato de ${esc(item.name)}"></div>`
  : `<div class="${className}">${esc((item.name||'?').slice(0,1).toUpperCase())}</div>`;

async function imageFromFile(file){
  if(!file || !['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Escolha uma imagem PNG, JPG ou WebP.');
  if(file.size>8*1024*1024)throw Error('A imagem precisa ter até 8 MB.');
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();img.src=url;await img.decode();
    const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#202b35';ctx.fillRect(0,0,256,256);
    const scale=Math.max(256/img.width,256/img.height),w=img.width*scale,h=img.height*scale;
    ctx.drawImage(img,(256-w)/2,(256-h)/2,w,h);
    const result=canvas.toDataURL('image/jpeg',.76);
    if(result.length>350000)throw Error('Não foi possível reduzir a imagem para a ficha.');
    return result;
  }finally{URL.revokeObjectURL(url)}
}
async function mapFromFile(file){
  if(!file || !['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Escolha um mapa PNG, JPG ou WebP.');
  if(file.size>15*1024*1024)throw Error('O mapa precisa ter até 15 MB.');
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();img.src=url;await img.decode();
    const scale=Math.min(1,2200/Math.max(img.width,img.height));
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
    let data=canvas.toDataURL('image/jpeg',.78);
    if(data.length>1200000)data=canvas.toDataURL('image/jpeg',.62);
    if(data.length>1200000)throw Error('O mapa ficou grande demais para o armazenamento do navegador.');
    return data;
  }finally{URL.revokeObjectURL(url)}
}

function worldLandmarks(){return `<div class="world-overlay" aria-label="Locais de Arton">
  <svg class="world-roads" viewBox="0 0 1000 560" preserveAspectRatio="none" aria-hidden="true"><path d="M310 320 C420 235 505 300 590 245 S710 310 765 355"/><path d="M310 320 C330 380 410 430 510 455"/><path d="M590 245 C585 180 650 145 710 120"/></svg>
  <button class="landmark" style="left:31%;top:56%" data-map-target="malpetrim" title="Abrir mapa de Nova Malpetrim">◈ <span>Nova Malpetrim</span></button>
  <span class="landmark static" style="left:56%;top:43%">◈ <span>Valkaria</span></span>
  <span class="landmark static" style="left:42%;top:27%">◈ <span>Vectora</span></span>
  <button class="landmark cave" style="left:73%;top:62%" data-map-target="cavernas" title="Abrir mapa das cavernas">◆ <span>Cavernas</span></button>
  <span class="road-label" style="left:49%;top:55%">Estrada dos aventureiros</span>
  </div>`}

renderTable = function(){
  const map=activeMap(), hidden=role==='jogador'&&state.room.mapHidden;
  return `<div class="page">${heading('Mesa virtual','Explore o cenário, mova marcadores e registre a aventura.',role==='mestre'?'<button class="button button-outline" id="roomSettings">⚙ Configurar sala</button>':'')}
  <div class="table-layout"><section class="card"><div class="card-header"><div><h2>${esc(map.name)}</h2><span class="card-subtle">${esc(map.kind)} · ${map.id==='arton'?'Mapa ilustrativo de campanha':'Cena ilustrada com grade opcional'}</span></div>
  <div class="map-toolbar">${role==='mestre'?`<button class="icon-button" id="hideMap" title="${state.room.mapHidden?'Mostrar mapa ao jogador':'Ocultar mapa do jogador'}" aria-label="${state.room.mapHidden?'Mostrar mapa ao jogador':'Ocultar mapa do jogador'}">${state.room.mapHidden?'◉':'◎'}</button><select class="select" id="mapSelect" aria-label="Selecionar mapa">${MAPS.map(m=>`<option value="${m.id}" ${m.id===map.id?'selected':''}>${esc(m.name)}</option>`).join('')}</select>`:''}</div></div>
  <div class="map-stage ${hidden?'unrevealed':map.id} ${map.id==='arton'?'world-stage':''} ${map.id==='arton'&&state.room.customMap?'custom-world':''}" id="mapStage" aria-label="Mapa da mesa" ${!hidden&&map.id==='arton'&&state.room.customMap?`style="background-image:url('${esc(state.room.customMap)}')"`:''}><div class="map-decor"></div>${hidden?'<div class="map-caption">O mestre ainda não revelou o mapa.</div>':`${map.id==='arton'&&!state.room.customMap?worldLandmarks():''}<div class="map-caption">${esc(map.name)}${map.id==='arton'?' · mapa de campanha':' · arraste os marcadores'}</div>${state.tokens.map(t=>renderToken(t)).join('')}`}</div>
  <div class="map-footer"><span><strong>${state.tokens.length}</strong> marcadores na cena ${role==='mestre'&&state.room.mapHidden?' · mapa oculto para jogadores':''}</span><div class="footer-tools">${role==='mestre'?'<button class="plain-button" id="addToken">+ Adicionar marcador</button><button class="plain-button" id="clearTokens">Limpar cena</button>':''}</div></div></section>
  <div class="side-stack"><section class="card"><div class="tabs"><button class="tab ${panelTab==='grupo'?'active':''}" data-panel="grupo">Grupo</button><button class="tab ${panelTab==='registro'?'active':''}" data-panel="registro">Registro</button><button class="tab ${panelTab==='notas'?'active':''}" data-panel="notas">Notas</button></div><div class="panel-body">${renderPanel()}</div></section><section class="card dice-card"><h2>⚄ Rolagem rápida</h2><div class="dice-line"><select class="select" id="diceSelect" aria-label="Tipo de dado"><option>d4</option><option>d6</option><option>d8</option><option selected>d20</option><option>d12</option><option>d100</option></select><button class="button button-gold" id="rollDice">Rolar dado</button></div><div class="dice-result" id="diceResult">Escolha um dado e faça sua rolagem.</div></section>${role==='mestre'?'<div class="note-box"><strong>Dica do mestre</strong><br>Abra Criaturas para preparar encontros e colocar ameaças na mesa.</div>':''}</div></div></div>`;
};

renderToken = function(t){
  const item=state.characters.find(x=>x.id===t.characterId)||state.creatures.find(x=>x.id===t.creatureId);
  const name=item?.name||t.name||'NPC',portrait=item?.portrait||t.portrait;
  return `<div class="map-token ${t.npc||t.creatureId?'npc':''} ${portraitOk(portrait)?'has-image':''}" data-token="${esc(t.id)}" style="left:${Math.max(0,Math.min(100,num(t.x)))}%;top:${Math.max(0,Math.min(100,num(t.y)))}%" role="button" tabindex="0" aria-label="Marcador: ${esc(name)}">${portraitOk(portrait)?`<img src="${esc(portrait)}" alt="">`:`<span>${esc(name.trim().slice(0,1).toUpperCase())}</span>`}<div class="map-token-name">${esc(name)}</div></div>`;
};

renderCharacters = function(){return `<div class="page">${heading('Personagens','Fichas editáveis para acompanhar a história e os cálculos da mesa.','<button class="button button-gold" id="newCharacter">＋ Criar personagem</button>')}<div class="grid-cards">${state.characters.map(c=>`<article class="character-card"><div class="character-top">${face(c)}<div><h3>${esc(c.name)}</h3><p style="margin:2px 0">${esc(c.race||'Raça em aberto')} · ${esc(c.className||'Classe em aberto')} · Nível ${num(c.level,1)}</p></div></div><div class="character-stats"><div class="stat-pill"><strong>${num(c.hp)}/${num(c.hpMax)}</strong><small>PV</small></div><div class="stat-pill"><strong>${ca(c)}</strong><small>CA</small></div><div class="stat-pill"><strong>${signed(mod(c.attrs.for))}</strong><small>FOR</small></div></div><div class="card-actions"><button class="button button-outline" data-open-sheet="${esc(c.id)}">Abrir ficha</button>${role==='mestre'?`<button class="plain-button" data-place-token="${esc(c.id)}">Colocar no mapa</button>`:''}</div></article>`).join('')}</div></div>`};

renderMaps = function(){return `<div class="page">${heading('Biblioteca de mapas','Cenários ilustrados e mapas prontos para conduzir a campanha.',role==='mestre'?'<label class="button button-gold" for="uploadWorldMap">＋ Enviar mapa de Arton</label><input id="uploadWorldMap" type="file" accept="image/png,image/jpeg,image/webp" hidden>':'')}<div class="grid-cards">${MAPS.map(m=>`<article class="map-card"><div class="map-thumb ${m.id} ${m.id==='arton'&&state.room.customMap?'custom-world':''}" ${m.id==='arton'&&state.room.customMap?`style="background-image:url('${esc(state.room.customMap)}')"`:''}></div><div class="map-card-content"><span class="eyebrow">${esc(m.kind)}</span><h3>${esc(m.name)}</h3><p>${m.id==='arton'&&state.room.customMap?'Seu mapa enviado pelo mestre está ativo nesta campanha.':esc(m.description)}</p><div class="card-actions">${state.room.map===m.id?'<span class="badge">Em uso na mesa</span>':role==='mestre'?`<button class="button button-outline" data-use-map="${m.id}">Usar na mesa</button>`:'<span class="muted" style="font-size:12px">Disponível para o mestre</span>'}</div></div></article>`).join('')}</div>${role==='mestre'&&state.room.customMap?'<button class="plain-button" id="removeWorldMap" style="margin-top:14px">Usar novamente o mapa ilustrativo padrão</button>':''}</div>`};

function ndBand(nd){const n=String(nd).includes('/')?Number(nd.split('/')[0])/Number(nd.split('/')[1]):Number(nd);return n<2?'ND 0–1':n<5?'ND 2–4':n<10?'ND 5–9':'ND 10+'}
function renderCreatures(){if(role!=='mestre')return '<div class="page"><div class="empty">Painel exclusivo do mestre.</div></div>';
  const options=['todos','ND 0–1','ND 2–4','ND 5–9','ND 10+'];
  const own=state.creatures.filter(c=>creatureFilter==='todos'||ndBand(c.nd)===creatureFilter);
  const ideas=CREATURE_IDEAS.filter(c=>creatureFilter==='todos'||ndBand(c.nd)===creatureFilter);
  return `<div class="page">${heading('Painel de criaturas','Prepare ameaças, registre estatísticas e leve criaturas para a mesa.','<button class="button button-gold" id="newCreature">＋ Criar criatura</button>')}
  <div class="creature-toolbar"><div class="callout warn">Ideias inspiradas nos tipos de criaturas de Arton. Os ND abaixo são sugestões de encontro, não estatísticas oficiais. Confira a edição do seu manual.</div><select class="select" id="creatureFilter" aria-label="Filtrar por ND">${options.map(o=>`<option value="${o}" ${creatureFilter===o?'selected':''}>${o==='todos'?'Todos os ND':o}</option>`).join('')}</select></div>
  <h2 class="library-heading">Suas criaturas <span>${own.length}</span></h2><div class="grid-cards">${own.length?own.map(c=>`<article class="creature-card"><div class="creature-card-top">${face(c,'creature-face')}<div><span class="nd-tag">ND ${esc(c.nd)}</span><h3>${esc(c.name)}</h3><small>${esc(c.type||'Tipo não definido')}</small></div></div><div class="creature-numbers"><span>PV <strong>${num(c.hp)}</strong></span><span>CA <strong>${num(c.ca)}</strong></span><span>${esc(c.attack||'Ataque não definido')}</span></div><p>${esc(c.notes||'Sem observações.')}</p><div class="card-actions"><button class="button button-outline" data-edit-creature="${esc(c.id)}">Editar</button><button class="plain-button" data-creature-token="${esc(c.id)}">Colocar na mesa</button></div></article>`).join(''):'<div class="empty card">Nenhuma criatura nesta faixa de ND.</div>'}</div>
  <h2 class="library-heading" style="margin-top:30px">Ideias para encontros <span>${ideas.length}</span></h2><div class="grid-cards">${ideas.map((c)=>`<article class="idea-card"><span class="nd-tag">ND sugerido ${esc(c.nd)}</span><h3>${esc(c.name)}</h3><small>${esc(c.type)}</small><p>${esc(c.idea)}</p><button class="button button-outline" data-idea="${esc(c.name)}">Usar como base</button></article>`).join('')}</div><p class="source-note">Tipos de criaturas inspirados no <a href="https://jamboeditora.com.br/produto/bestiario-de-arton-digital/" target="_blank" rel="noopener noreferrer">Bestiário de Arton clássico da Jambô</a>. As fichas e os ND oficiais devem ser consultados no livro.</p></div>`;
}

const originalBindView=bindView;
bindView=function(){originalBindView();
  document.querySelectorAll('[data-map-target]').forEach(b=>b.onclick=()=>{if(role!=='mestre')return toast('O mestre escolhe quando abrir esta cena.');state.room.map=b.dataset.mapTarget;state.room.mapHidden=false;save();render()});
  const upload=$('#uploadWorldMap');if(upload)upload.onchange=async e=>{try{state.room.customMap=await mapFromFile(e.target.files[0]);state.room.map='arton';save();render();toast('Mapa de Arton enviado para a campanha.')}catch(error){toast(error.message)}};
  const removeWorld=$('#removeWorldMap');if(removeWorld)removeWorld.onclick=()=>{state.room.customMap='';save();render()};
  const filter=$('#creatureFilter');if(filter)filter.onchange=()=>{creatureFilter=filter.value;render()};
  const newOne=$('#newCreature');if(newOne)newOne.onclick=()=>openCreature();
  document.querySelectorAll('[data-idea]').forEach(b=>b.onclick=()=>openCreature(null,CREATURE_IDEAS.find(x=>x.name===b.dataset.idea)));
  document.querySelectorAll('[data-edit-creature]').forEach(b=>b.onclick=()=>openCreature(b.dataset.editCreature));
  document.querySelectorAll('[data-creature-token]').forEach(b=>b.onclick=()=>{state.tokens.push({id:id(),creatureId:b.dataset.creatureToken,x:40+Math.random()*20,y:40+Math.random()*20,npc:true});state.room.mapHidden=false;save();view='mesa';render();toast('Criatura colocada na mesa.')});
};

const originalRenderPanel=renderPanel;
renderPanel=function(){if(panelTab!=='grupo')return originalRenderPanel();return `<div class="section-label">${isGuest?'Seu personagem':'Personagens da campanha'}</div>${state.characters.length?state.characters.map(c=>`<div class="person-row">${face(c)}<div class="person-info"><strong>${esc(c.name)}</strong><small>${esc(c.className||'Classe indefinida')} · Nível ${num(c.level,1)}</small></div><button class="mini-link" data-open-sheet="${esc(c.id)}">Ficha</button></div>`).join(''):'<div class="empty">Nenhuma ficha criada.</div>'}<button class="plain-button" id="newCharacterPanel" style="margin-top:13px">+ Nova ficha</button>`};

function openCreature(creatureId,idea){if(role!=='mestre')return;const existing=state.creatures.find(c=>c.id===creatureId);const c=existing||{id:id(),name:idea?.name||'',nd:idea?.nd||'1',type:idea?.type||'',hp:0,ca:10,attack:'',notes:idea?.idea||'',portrait:''};let portrait=portraitOk(c.portrait)?c.portrait:'';
  modal(existing?'Editar criatura':'Criar criatura',`<div class="portrait-editor"><div id="creaturePreview">${face(c,'portrait-preview')}</div><div><label class="button button-outline" for="creaturePortrait">Escolher imagem</label><input id="creaturePortrait" type="file" accept="image/png,image/jpeg,image/webp" hidden><p class="field-help">JPG, PNG ou WebP. O site reduz a imagem para o token.</p><button type="button" class="plain-button" id="removeCreaturePortrait">Remover imagem</button></div></div><div class="form-grid"><div class="field"><label for="creatureName">Nome</label><input id="creatureName" maxlength="80" value="${esc(c.name)}" required></div><div class="field"><label for="creatureNd">ND</label><input id="creatureNd" maxlength="8" value="${esc(c.nd)}" placeholder="Ex.: 1/2, 3, 10"></div><div class="field"><label for="creatureType">Tipo</label><input id="creatureType" maxlength="60" value="${esc(c.type)}"></div><div class="field"><label for="creatureAttack">Ataque</label><input id="creatureAttack" maxlength="100" value="${esc(c.attack)}"></div><div class="field"><label for="creatureHp">PV</label><input id="creatureHp" type="number" value="${num(c.hp)}"></div><div class="field"><label for="creatureCa">CA</label><input id="creatureCa" type="number" value="${num(c.ca)}"></div></div><div class="field"><label for="creatureNotes">Táticas e observações</label><textarea id="creatureNotes">${esc(c.notes)}</textarea></div>`,`<button class="button button-outline" id="cancelCreature">Cancelar</button>${existing?'<button class="button button-danger" id="deleteCreature">Excluir</button>':''}<button class="button button-gold" id="saveCreature">Salvar criatura</button>`);
  $('#cancelCreature').onclick=closeModal;
  $('#creaturePortrait').onchange=async e=>{try{portrait=await imageFromFile(e.target.files[0]);$('#creaturePreview').innerHTML=face({name:c.name,portrait},'portrait-preview')}catch(error){toast(error.message)}};
  $('#removeCreaturePortrait').onclick=()=>{portrait='';$('#creaturePreview').innerHTML=face({name:c.name},'portrait-preview')};
  $('#saveCreature').onclick=async()=>{const name=$('#creatureName').value.trim();if(!name)return toast('Dê um nome à criatura.');const data={id:c.id,name,nd:$('#creatureNd').value.trim()||'1',type:$('#creatureType').value.trim(),attack:$('#creatureAttack').value.trim(),hp:num($('#creatureHp').value),ca:num($('#creatureCa').value),notes:$('#creatureNotes').value.trim(),portrait};if(existing)Object.assign(existing,data);else state.creatures.push(data);const button=$('#saveCreature');button.disabled=true;save();try{await window.confirmOnlineSave();closeModal();render();toast('Criatura salva na web.')}catch(error){button.disabled=false;toast(error.message)}};
  const del=$('#deleteCreature');if(del)del.onclick=()=>{if(!confirm(`Excluir ${c.name}?`))return;state.creatures=state.creatures.filter(x=>x.id!==c.id);state.tokens=state.tokens.filter(x=>x.creatureId!==c.id);save();closeModal();render()};
}

const originalOpenSheet=openSheet;
openSheet=function(characterId){originalOpenSheet(characterId);const existing=state.characters.find(c=>c.id===characterId);const c=existing||defaultCharacter();let portrait=portraitOk(c.portrait)?c.portrait:'';
  $('#sheetForm').insertAdjacentHTML('afterbegin',`<div class="portrait-editor"><div id="characterPreview">${face(c,'portrait-preview')}</div><div><label class="button button-outline" for="characterPortrait">Escolher imagem</label><input id="characterPortrait" type="file" accept="image/png,image/jpeg,image/webp" hidden><p class="field-help">A imagem aparecerá na ficha e no marcador do mapa.</p><button type="button" class="plain-button" id="removeCharacterPortrait">Remover imagem</button></div></div>`);
  if(!isGuest&&role==='mestre')$('#sheetForm').insertAdjacentHTML('afterbegin',`<div class="field"><label for="sheetOwner">Ficha do jogador</label><select id="sheetOwner"><option value="">Sem jogador vinculado</option>${(state.users||[]).map(u=>`<option value="${esc(u.username)}" ${c.ownerUsername===u.username?'selected':''}>${esc(u.username)}</option>`).join('')}</select><span class="field-help">Vincule uma conta para que esse jogador veja a ficha ao entrar.</span></div>`);
  $('#characterPortrait').onchange=async e=>{try{portrait=await imageFromFile(e.target.files[0]);$('#characterPreview').innerHTML=face({name:c.name,portrait},'portrait-preview')}catch(error){toast(error.message)}};
  $('#removeCharacterPortrait').onclick=()=>{portrait='';$('#characterPreview').innerHTML=face({name:c.name},'portrait-preview')};
  const canEdit=!isGuest||!existing||window.ownedIds?.has(c.id);
  if(!canEdit){$('#sheetForm').querySelectorAll('input,textarea').forEach(el=>el.disabled=true);$('#saveSheet').hidden=true;$('#removeCharacterPortrait').hidden=true;$('#characterPreview').parentElement.querySelector('label').hidden=true;return}
  $('#saveSheet').onclick=()=>{const form=$('#sheetForm');if(!form.reportValidity())return;const data=readSheet(form,c.id);data.portrait=portrait;if(isGuest){if(typeof sendGuest!=='function'||!sendGuest({type:'character-save',character:data}))return toast('A conexão com o mestre foi perdida.');closeModal();toast('Ficha enviada ao mestre.');return}if(role==='mestre')data.ownerUsername=$('#sheetOwner').value||undefined;if(existing)Object.assign(existing,data);else state.characters.push(data);save();closeModal();render();toast('Ficha salva.')};
};

openTokenModal=function(){if(role!=='mestre')return;modal('Adicionar marcador',`<div class="field"><label for="tokenKind">Origem do marcador</label><select id="tokenKind"><option value="character">Personagem</option><option value="creature">Criatura</option><option value="npc">NPC livre</option></select></div><div class="field"><label for="tokenReference">Escolha</label><select id="tokenReference"></select></div><div class="field"><label for="tokenName">Nome do NPC livre</label><input id="tokenName" maxlength="50" placeholder="Ex.: Guarda da floresta"></div>`,`<button class="button button-outline" id="cancelToken">Cancelar</button><button class="button button-gold" id="saveToken">Adicionar</button>`);const fill=()=>{const kind=$('#tokenKind').value;const list=kind==='character'?state.characters:kind==='creature'?state.creatures:[];$('#tokenReference').innerHTML=list.map(x=>`<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')||'<option value="">Nenhum cadastro disponível</option>';$('#tokenReference').disabled=kind==='npc';$('#tokenName').disabled=kind!=='npc'};$('#tokenKind').onchange=fill;fill();$('#cancelToken').onclick=closeModal;$('#saveToken').onclick=()=>{const kind=$('#tokenKind').value,reference=$('#tokenReference').value,name=$('#tokenName').value.trim();if(kind==='npc'&&!name)return toast('Dê nome ao NPC.');if(kind!=='npc'&&!reference)return toast('Cadastre uma ficha antes de criar o marcador.');state.tokens.push({id:id(),characterId:kind==='character'?reference:null,creatureId:kind==='creature'?reference:null,name:kind==='npc'?name:'',x:40+Math.random()*20,y:40+Math.random()*20,npc:kind!=='character'});save();closeModal();render()}}

render();
