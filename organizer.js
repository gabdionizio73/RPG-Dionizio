/* Organização de fichas, bestiário e testes de atributo. */
const bookEntries = [
  ['Ameba Gigante',1,14],['Aranha Gigante',1,16],['Basilisco',1,16],['Cão do Inferno',1,18],['Carniçal',1,19],['Centauro',1,22],['Couatl',1,27],['Dragão Azul',1,36],['Dragão Branco',1,39],['Fada',1,60],['Gárgula',1,64],['Gnoll',1,74],['Golem de Ferro',1,79],['Grifo',1,80],['Hidra',1,81],['Kobold',1,85],['Lefeu',1,88],['Mantícora',1,96],['Medusa',1,96],['Ogro',1,102],['Orc',1,104],['Tarrasque',1,110],['Troll',1,116],['Urso-Coruja',1,118],['Vampiro',1,119],['Wyvern',1,125],['Zumbi',1,126],
  ['Abelha-Grifo',2,6],['Aboleth',2,7],['Afogado',2,9],['Ankheg',2,16],['Aracnarcano',2,17],['Basilisco Maior',2,17],['Besouro Gigante',2,19],['Bodak',2,20],['Bruxa do Crepúsculo',2,21],['Bulette',2,24],['Cogumelo Anão',2,30],['Dançarino da Água',2,33],['Fada-Dragão',2,43],['Fera do Caos',2,46],['Girallon',2,51],['Golem de Areia',2,52],['Górgona',2,57],['Harpia',2,60],['Kobold Rei',2,73],['Lobisomem',2,75],['Mímico',2,82],['Naga das Trevas',2,85],['Orquídea Carnívora',2,90],['Pássaro Roca',2,96],['Quimera',2,102],['Rakshasa',2,104],['Troll Xamã',2,118],['Verme do Gelo',2,121],['Xorn',2,122]
];
const normalName = value => String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
const renderCharactersBeforeOrganizer = renderCharacters;
renderCharacters = function() {
  const all = state.characters;
  const visible = all.filter(c => !c.masterOnly);
  state.characters = visible;
  try {
    let index=0;
    return renderCharactersBeforeOrganizer().replace(/<\/article>/g,()=>{
      const c=visible[index++];if(!c)return '</article>';
      const talents=sanitizeExtras(c).talents;
      return `${talents.length?`<div class="character-spells"><h4>Talentos</h4>${talents.map((talent,i)=>`<button type="button" class="plain-button" data-talent-detail="${i}" data-character="${esc(c.id)}">${esc(talent.name||'Talento sem nome')}</button>`).join('')}</div>`:''}</article>`;
    });
  }
  finally { state.characters = all; }
};
const renderGuideBeforeOrganizer = renderGuide;
renderGuide = function() {
  if (view !== 'fichas-mestre') return renderGuideBeforeOrganizer();
  if (role !== 'mestre' || isGuest) return '<div class="page">Área exclusiva do mestre.</div>';
  const sheets = state.characters.filter(c => c.masterOnly);
  return `<div class="page">${heading('Fichas do mestre','Personagens reservados para o mestre, separados das fichas dos jogadores e das criaturas.','<button class="button button-gold" id="newMasterSheet">＋ Criar ficha</button>')}<div class="grid-cards">${sheets.map(c=>`<article class="character-card"><div class="character-top">${face(c)}<div><h3>${esc(c.name)}</h3><p>${esc(c.race||'Raça em aberto')} · ${esc(c.className||'Classe em aberto')} · Nível ${num(c.level,1)}</p></div></div><div class="card-actions"><button class="button button-outline" data-open-sheet="${esc(c.id)}">Abrir ficha</button><button class="plain-button" data-place-token="${esc(c.id)}">Colocar no mapa</button></div></article>`).join('')||'<div class="empty card">Nenhuma ficha do mestre criada.</div>'}</div></div>`;
};
const readSheetBeforeOrganizer = readSheet;
readSheet = function(form,idValue) {
  const data = readSheetBeforeOrganizer(form,idValue);
  if (view === 'fichas-mestre' || state.characters.some(c=>c.id===idValue && c.masterOnly)) data.masterOnly = true;
  return data;
};
const openSheetBeforeOrganizer = openSheet;
openSheet = function(characterId) {
  if (isGuest && !characterId && state.characters.filter(c=>c.ownerUsername===loginName).length >= 3) return toast('Limite de 3 fichas por jogador. Peça ao mestre para excluir uma antiga.');
  openSheetBeforeOrganizer(characterId);
  const form = $('#sheetForm'); if (!form) return;
  const current = state.characters.find(c=>c.id===characterId);
  if (view === 'fichas-mestre' || current?.masterOnly) {
    const owner = form.querySelector('#sheetOwner'); if (owner) owner.closest('.field').remove();
  }
  form.querySelectorAll('[data-extra-row="talents"]').forEach(organizeTalentRow);
  const addTalent = form.querySelector('[data-add-extra="talents"]');
  if (addTalent) addTalent.addEventListener('click',()=>setTimeout(()=>form.querySelectorAll('[data-extra-row="talents"]').forEach(organizeTalentRow),0));
  form.querySelectorAll('[data-spell-row]').forEach(organizeSpellRow);
  const addSpell = form.querySelector('#addSpell');
  if (addSpell) addSpell.addEventListener('click',()=>setTimeout(()=>form.querySelectorAll('[data-spell-row]').forEach(organizeSpellRow),0));
  const grid = form.querySelector('.attribute-grid');
  if (grid) {
    grid.insertAdjacentHTML('afterend','<div class="attr-roll-tools"><label>Bônus adicional para o teste <input type="number" id="rawAttributeBonus" value="0" min="-100" max="100"></label><p class="field-help">🎲 Rola 1d20 + valor puro do atributo + bônus adicional. Use os botões abaixo de cada atributo.</p></div>');
    grid.querySelectorAll('.attribute').forEach((cell,index)=>{
      const [key,label]=ATTRS[index];
      cell.insertAdjacentHTML('beforeend',`<button type="button" class="plain-button" data-roll-raw="${key}">🎲 Rolar ${label}</button>`);
    });
    grid.querySelectorAll('[data-roll-raw]').forEach(button=>button.onclick=async()=>{
      const bonus=Number($('#rawAttributeBonus').value);
      if (!Number.isInteger(bonus)||bonus < -100||bonus > 100) return toast('Use um bônus entre -100 e 100.');
      if (window.flushOpenSheetAutosave && !(await window.flushOpenSheetAutosave())) return;
      if (!state.characters.some(c=>c.id===form.dataset.characterId)) return toast('Salve a ficha antes de rolar.');
      const request={type:'roll',mode:'rawattr:'+button.dataset.rollRaw,characterId:form.dataset.characterId,extraBonus:bonus};
      try {
        if (isGuest) await sendGuestAsync(request);
        else { const entry=makeRoll('Mestre',request,null); if (!entry) throw Error('Rolagem inválida.'); state.log.unshift(entry);state.log=state.log.slice(0,30);save(); }
        closeModal();panelTab='registro';view='mesa';location.hash='mesa';render();
      } catch(error) { toast(error.message); }
    });
  }
};
function organizeTalentRow(row) {
  if (row.querySelector('details')) return;
  const input=row.querySelector('[data-field="description"]'); if (!input) return;
  const details=document.createElement('details');details.className='entry-description';details.innerHTML='<summary>Descrição do talento</summary>';
  const area=document.createElement('textarea');area.dataset.field='description';area.value=input.value;area.placeholder='Escreva a descrição completa';
  details.append(area);input.closest('label').replaceWith(details);
  const name=row.querySelector('[data-field="name"]');
  const update=()=>{details.querySelector('summary').textContent='Descrição de '+(name.value.trim()||'talento')};
  name.addEventListener('input',update);update();
}
function organizeSpellRow(row) {
  if (row.querySelector('details')) return;
  const area=row.querySelector('[data-spell-description]'); if (!area) return;
  area.removeAttribute('maxlength');
  const details=document.createElement('details');details.className='entry-description';details.innerHTML='<summary>Descrição da magia</summary>';
  area.parentElement.replaceWith(details);details.append(area);
}
const calculateRollBeforeOrganizer=calculateRoll;
calculateRoll=function(request,username) {
  const match=String(request.mode||'').match(/^rawattr:(for|des|con|int|sab|car)$/);
  if (!match) return calculateRollBeforeOrganizer(request,username);
  const c=state.characters.find(x=>x.id===request.characterId&&(username===null||x.ownerUsername===username));
  const bonus=Number(request.extraBonus||0);if (!c||!Number.isInteger(bonus)||bonus < -100||bonus > 100)return null;
  return {dice:'d20',bonus:num(c.attrs[match[1]],10)+bonus,label:ATTRS.find(([key])=>key===match[1])[1]+' puro',characterName:c.name};
};
const renderCreaturesBeforeOrganizer=renderCreatures;
renderCreatures=function() {
  const html=renderCreaturesBeforeOrganizer();
  if (role!=='mestre'||isGuest)return html;
  const search='<div class="field creature-search"><label for="bestiarySearch">Pesquisar criatura pelo nome</label><input id="bestiarySearch" type="search" placeholder="Digite um nome"></div>';
  const existing=new Set([...state.creatures,...CREATURE_IDEAS].map(c=>normalName(c.name)));
  const entries=bookEntries.filter(([name])=>!existing.has(normalName(name))).map(([name,book,page])=>`<article class="idea-card book-entry" data-creature-name="${esc(normalName(name))}"><span class="nd-tag">Bestiário ${book} · p. ${page}</span><h3>${esc(name)}</h3><p>Consulte a ficha no PDF enviado para preencher os valores.</p><button class="button button-outline" data-book-name="${esc(name)}">Criar ficha desta criatura</button></article>`).join('');
  return html.replace('<div class="creature-toolbar">',search+'<div class="creature-toolbar">').replace('</div><p class="source-note">',`</div><h2 class="library-heading">Índice dos bestiários <span>${bookEntries.length}</span></h2><div class="grid-cards">${entries}</div><p class="source-note">`);
};
const bindViewBeforeOrganizer=bindView;
bindView=function(){
  bindViewBeforeOrganizer();
  document.querySelectorAll('[data-talent-detail]').forEach(button=>button.onclick=()=>{const c=state.characters.find(x=>x.id===button.dataset.character),talent=sanitizeExtras(c||{}).talents[Number(button.dataset.talentDetail)];if(!talent)return;modal(talent.name||'Talento',`<p class="entry-text">${esc(talent.description||'Sem descrição cadastrada.')}</p>`,'<button class="button button-outline" id="closeTalentDetail">Fechar</button>');$('#closeTalentDetail').onclick=closeModal});
  if (view==='fichas-mestre') {
    $('#newMasterSheet').onclick=()=>openSheet();
    document.querySelectorAll('[data-open-sheet]').forEach(b=>b.onclick=()=>openSheet(b.dataset.openSheet));
    document.querySelectorAll('[data-place-token]').forEach(b=>b.onclick=()=>placeToken(b.dataset.placeToken));
  }
  if (view==='criaturas') {
    const search=$('#bestiarySearch');
    if(search)search.oninput=()=>{const query=normalName(search.value);document.querySelectorAll('.creature-card,.idea-card').forEach(card=>{card.hidden=!normalName(card.querySelector('h3')?.textContent).includes(query)});};
    document.querySelectorAll('[data-book-name]').forEach(b=>b.onclick=()=>openCreature(null,{name:b.dataset.bookName,nd:'',type:'',idea:'Consulte o bestiário enviado para preencher a ficha.'}));
  }
  if (role==='mestre'&&!isGuest) {
    const button=$('#bulkDelete');if(button)button.onclick=openBulkDelete;
  }
};
function openBulkDelete(){
  const rows=[...state.characters.map(c=>({kind:'character',id:c.id,name:c.name,group:c.masterOnly?'Ficha do mestre':'Ficha de personagem'})),...state.creatures.map(c=>({kind:'creature',id:c.id,name:c.name,group:'Criatura'}))];
  modal('Excluir vários registros',`<p class="field-help">Selecione as fichas e criaturas que deseja excluir. Os marcadores vinculados também serão removidos.</p><div class="bulk-list">${rows.map(r=>`<label><input type="checkbox" data-bulk-kind="${r.kind}" value="${esc(r.id)}"> ${esc(r.name)} <small>· ${r.group}</small></label>`).join('')||'<p>Nenhum registro.</p>'}</div>`, '<button class="button button-outline" id="cancelBulk">Cancelar</button><button class="button button-danger" id="confirmBulk">Excluir selecionados</button>');
  $('#cancelBulk').onclick=closeModal;
  $('#confirmBulk').onclick=async()=>{
    const chosen=[...document.querySelectorAll('[data-bulk-kind]:checked')];if(!chosen.length)return toast('Selecione ao menos um registro.');
    if(!confirm(`Excluir ${chosen.length} registro(s) e seus marcadores?`))return;
    const before=structuredClone(state),characterIds=new Set(chosen.filter(el=>el.dataset.bulkKind==='character').map(el=>el.value)),creatureIds=new Set(chosen.filter(el=>el.dataset.bulkKind==='creature').map(el=>el.value));
    state.characters=state.characters.filter(c=>!characterIds.has(c.id));state.creatures=state.creatures.filter(c=>!creatureIds.has(c.id));state.tokens=state.tokens.filter(t=>!characterIds.has(t.characterId)&&!creatureIds.has(t.creatureId));
    const button=$('#confirmBulk');button.disabled=true;save();
    try{await window.confirmOnlineSave();closeModal();render();toast(`${chosen.length} registro(s) excluído(s).`)}
    catch(error){state=before;button.disabled=false;toast(error.message)}
  };
}
