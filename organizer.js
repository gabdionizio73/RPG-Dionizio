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
    grid.querySelectorAll('.attribute').forEach((cell,index)=>{
      const [key,label]=ATTRS[index];
      cell.insertAdjacentHTML('beforeend',`<button type="button" class="plain-button" data-roll-attribute="${key}">🎲 Rolar ${label}</button>`);
    });
    const roll=mode=>{if(!form.reportValidity())return;return rollSheet(form,state.characters.find(c=>c.id===form.dataset.characterId)||{id:form.dataset.characterId},mode)};
    grid.querySelectorAll('[data-roll-attribute]').forEach(button=>button.onclick=()=>roll('attr:'+button.dataset.rollAttribute));
    const computed=form.querySelector('.computed-row');
    if(computed){
      computed.insertAdjacentHTML('afterend','<div class="resistance-rolls"><button type="button" class="plain-button" data-roll-resistance="fort">🎲 Fortitude</button><button type="button" class="plain-button" data-roll-resistance="ref">🎲 Reflexos</button><button type="button" class="plain-button" data-roll-resistance="will">🎲 Vontade</button></div>');
      form.querySelectorAll('[data-roll-resistance]').forEach(button=>button.onclick=()=>roll('save:'+button.dataset.rollResistance));
    }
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
const renderCreaturesBeforeOrganizer=renderCreatures;
function groupCreatedCreatures(html){
  const doc=new DOMParser().parseFromString(html,'text/html');
  const heading=[...doc.querySelectorAll('.library-heading')].find(item=>item.textContent.includes('Suas criaturas'));
  const grid=heading?.nextElementSibling;
  if(!grid?.classList.contains('grid-cards'))return html;
  const cards=[...grid.querySelectorAll('.creature-card')];
  if(!cards.length)return html;
  const groups=new Map();
  cards.forEach(card=>{const nd=card.querySelector('.nd-tag')?.textContent.trim().replace(/^ND\s*/,'')||'Sem ND';if(!groups.has(nd))groups.set(nd,[]);groups.get(nd).push(card.outerHTML)});
  grid.outerHTML=[...groups].sort(([a],[b])=>bestiaryNdValue(a)-bestiaryNdValue(b)).map(([nd,list])=>`<section class="bestiary-nd-group"><h3>ND ${esc(nd)} <span>${list.length}</span></h3><div class="grid-cards">${list.join('')}</div></section>`).join('');
  return doc.body.innerHTML;
}
const bestiaryNdValue=value=>String(value).includes('/')?Number(String(value).split('/')[0])/Number(String(value).split('/')[1]):Number(value);
function bestiarySheet(entry){
  const stat=(label,value)=>value?`<div class="bestiary-field"><strong>${label}</strong><span>${esc(value)}</span></div>`:'';
  modal(entry.name,`<div class="bestiary-sheet"><div class="bestiary-sheet-head"><span class="nd-tag">ND ${esc(entry.nd)}</span><span>Bestiário de Arton ${entry.book} · p. ${entry.page}</span></div><p class="bestiary-type">${esc(entry.type||'Criatura')}</p><div class="bestiary-vitals"><span>PV <strong>${entry.hp??'—'}</strong></span><span>CA <strong>${entry.ca??'—'}</strong></span><span>Iniciativa <strong>${esc(entry.initiative||'—')}</strong></span></div><div class="bestiary-fields">${stat('Sentidos',entry.senses)}${stat('Resistências',entry.saves)}${stat('Deslocamento',entry.speed)}${stat('Corpo a corpo',entry.melee)}${stat('À distância',entry.ranged)}${stat('Atributos',entry.attributes)}${stat('Perícias',entry.skills)}${stat('Talentos',entry.feats)}${stat('Tesouro',entry.treasure)}</div><p class="field-help">Consulte a página indicada para efeitos completos das habilidades especiais.</p></div>`,`<button class="button button-outline" id="closeBestiarySheet">Fechar</button><button class="button button-gold" id="useBestiarySheet">Criar na campanha</button>`);
  $('#closeBestiarySheet').onclick=closeModal;
  $('#useBestiarySheet').onclick=()=>openCreature(null,{name:entry.name,nd:entry.nd,type:entry.type,hp:entry.hp,ca:entry.ca,attack:entry.melee||entry.ranged,idea:`${entry.saves||''}\n${entry.speed||''}\n${entry.attributes||''}`});
}
renderCreatures=function() {
  const html=groupCreatedCreatures(renderCreaturesBeforeOrganizer());
  if (role!=='mestre'||isGuest)return html;
  const search='<div class="field creature-search"><label for="bestiarySearch">Pesquisar criatura pelo nome</label><input id="bestiarySearch" type="search" placeholder="Digite um nome"></div>';
  const filtered=BESTIARY_ENTRIES.filter(c=>c.nd&&(!creatureFilter||creatureFilter==='todos'||ndBand(c.nd)===creatureFilter)).sort((a,b)=>bestiaryNdValue(a.nd)-bestiaryNdValue(b.nd)||a.name.localeCompare(b.name,'pt-BR'));
  const groups=new Map;filtered.forEach(c=>{if(!groups.has(c.nd))groups.set(c.nd,[]);groups.get(c.nd).push(c)});
  const catalog=`<section class="bestiary-catalog"><h2 class="library-heading">Fichas dos bestiários <span>${filtered.length}</span></h2><p class="field-help">Ordenadas por nível de desafio. Abra uma ficha para consultar os valores de jogo.</p>${[...groups].map(([nd,list])=>`<div class="bestiary-nd-group"><h3>ND ${esc(nd)} <span>${list.length}</span></h3><div class="grid-cards">${list.map(c=>`<article class="idea-card book-entry" data-creature-name="${esc(normalName(c.name))}"><div class="bestiary-card-head"><span class="nd-tag">ND ${esc(c.nd)}</span><small>Livro ${c.book} · p. ${c.page}</small></div><h3>${esc(c.name)}</h3><p>${esc(c.type||'Criatura')}</p><div class="bestiary-card-stats"><span>PV <strong>${c.hp??'—'}</strong></span><span>CA <strong>${c.ca??'—'}</strong></span></div><button class="button button-outline" data-bestiary-index="${BESTIARY_ENTRIES.indexOf(c)}">Abrir ficha</button></article>`).join('')}</div></div>`).join('')}</section>`;
  return html.replace('<div class="creature-toolbar">',search+'<div class="creature-toolbar">').replace('<p class="source-note">',catalog+'<p class="source-note">');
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
    document.querySelectorAll('[data-bestiary-index]').forEach(b=>b.onclick=()=>bestiarySheet(BESTIARY_ENTRIES[Number(b.dataset.bestiaryIndex)]));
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
