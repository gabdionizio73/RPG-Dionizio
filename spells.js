/* Magias da ficha e gasto de PM validado pelo navegador do mestre. */
const sanitizeExtrasBeforeSpells=sanitizeExtras;
sanitizeExtras=function(raw={}){
  const extra=sanitizeExtrasBeforeSpells(raw);
  extra.spells=Array.isArray(raw.spells)?raw.spells.slice(0,40).map(spell=>({
    name:cleanText(spell?.name,80),
    circle:cleanText(spell?.circle,30),
    cost:Math.max(0,Math.min(999,Math.trunc(num(spell?.cost)))),
    description:cleanText(spell?.description,300000)
  })).filter(spell=>spell.name):[];
  return extra;
};

const collectExtrasBeforeSpells=collectExtras;
collectExtras=function(form){
  const extra=collectExtrasBeforeSpells(form);
  extra.spells=[...form.querySelectorAll('[data-spell-row]')].map(row=>({
    name:row.querySelector('[data-spell-name]').value,
    circle:row.querySelector('[data-spell-circle]').value,
    cost:row.querySelector('[data-spell-cost]').value,
    description:row.querySelector('[data-spell-description]').value
  }));
  return sanitizeExtras(extra);
};

function spellRow(spell={}){
  return `<div class="spell-row" data-spell-row><label>Magia<input data-spell-name maxlength="80" value="${esc(spell.name||'')}" placeholder="Nome da magia"></label><label>Círculo / nível<input data-spell-circle maxlength="30" value="${esc(spell.circle||'')}" placeholder="Ex.: 1º círculo"></label><label>Custo em PM<input data-spell-cost type="number" min="0" max="999" step="1" value="${Math.max(0,Math.min(999,Math.trunc(num(spell.cost,1))))}"></label><details class="entry-description"><summary>Descrição da magia</summary><textarea data-spell-description placeholder="Escreva a descrição completa">${esc(spell.description||'')}</textarea></details><button type="button" class="plain-button" data-remove-spell>Remover</button></div>`;
}

const openSheetBeforeSpells=openSheet;
openSheet=function(characterId){
  openSheetBeforeSpells(characterId);
  const form=$('#sheetForm'),character=state.characters.find(c=>c.id===characterId)||defaultCharacter();
  const spells=sanitizeExtras(character).spells;
  form.insertAdjacentHTML('beforeend',`<div class="sheet-section spell-section"><div class="extra-heading"><div><h3>Magias</h3><p class="field-help">Cadastre as magias e o custo de cada uma. Salve a ficha para usar na lista de personagens. O mestre define os efeitos conforme o livro da mesa.</p></div><button type="button" class="button button-outline" id="addSpell">+ Adicionar magia</button></div><div class="spell-list" id="spellList">${spells.map(spellRow).join('')}</div></div>`);
  $('#addSpell').onclick=()=>{const list=$('#spellList');if(list.children.length>=40)return toast('Limite de 40 magias por ficha.');list.insertAdjacentHTML('beforeend',spellRow());};
  $('#spellList').onclick=e=>{if(e.target.matches('[data-remove-spell]'))e.target.closest('[data-spell-row]').remove()};
};

const renderCharactersBeforeSpells=renderCharacters;
renderCharacters=function(){
  let index=0;
  return renderCharactersBeforeSpells().replace(/<\/article>/g,()=>{
    const character=state.characters[index++];if(!character)return '</article>';
    const spells=sanitizeExtras(character).spells,pm=Math.max(0,num(character.mp));
    if(!spells.length)return '</article>';
    return `<div class="character-spells"><h4>Magias <span>${pm} / ${Math.max(0,num(character.mpMax))} PM</span></h4>${spells.map((spell,i)=>`<div class="character-spell"><div><button type="button" class="plain-button" data-spell-detail="${i}" data-caster="${esc(character.id)}">${esc(spell.name)}</button><small>${spell.circle?esc(spell.circle)+' · ':''}${spell.cost} PM</small></div><button type="button" class="button button-outline" data-cast-spell="${i}" data-caster="${esc(character.id)}" ${pm<spell.cost?'disabled title="PM insuficiente"':''}>Utilizar</button></div>`).join('')}</div></article>`;
  });
};

function performSpellCast(character,index,actor){
  if(!character||!Number.isInteger(index)||index<0)return false;
  const spell=sanitizeExtras(character).spells[index];
  if(!spell||Math.max(0,num(character.mp))<spell.cost)return false;
  character.mp=Math.max(0,num(character.mp)-spell.cost);
  state.log.unshift({kind:'spell',actor,characterName:character.name,label:spell.name,cost:spell.cost,time:new Date().toLocaleString('pt-BR')});
  state.log=state.log.slice(0,30);
  save();render();
  return true;
}

function castSpell(characterId,index){
  const character=state.characters.find(c=>c.id===characterId);
  if(!character||!Number.isInteger(index))return;
  const spell=sanitizeExtras(character).spells[index];
  if(!spell)return;
  if(num(character.mp)<spell.cost)return toast('PM insuficiente para usar esta magia.');
  if(isGuest){
    if(!window.ownedIds?.has(characterId))return;
    if(!sendGuest({type:'cast-spell',characterId,spellIndex:index}))return toast('A conexão com o mestre foi perdida.');
    toast('Magia enviada ao mestre.');return;
  }
  if(performSpellCast(character,index,role==='mestre'?'Mestre':'Jogador'))toast(`${spell.name}: ${spell.cost} PM gastos.`);
}

const bindViewBeforeSpells=bindView;
bindView=function(){
  bindViewBeforeSpells();
  document.querySelectorAll('[data-cast-spell]').forEach(button=>button.onclick=()=>castSpell(button.dataset.caster,Number(button.dataset.castSpell)));
  document.querySelectorAll('[data-spell-detail]').forEach(button=>button.onclick=()=>{const character=state.characters.find(c=>c.id===button.dataset.caster),spell=sanitizeExtras(character||{}).spells[Number(button.dataset.spellDetail)];if(!spell)return;modal(spell.name,`<p class="entry-text">${esc(spell.description||'Sem descrição cadastrada.')}</p>`,'<button class="button button-outline" id="closeSpellDetail">Fechar</button>');$('#closeSpellDetail').onclick=closeModal});
};

const renderPanelBeforeSpells=renderPanel;
renderPanel=function(){
  if(panelTab!=='registro')return renderPanelBeforeSpells();
  return `<div class="section-label">Últimas ações</div>${state.log.length?state.log.slice(0,12).map(entry=>entry.kind==='spell'
    ?`<div class="roll-entry"><strong>${esc(displayPlayerName(entry.actor||'Jogador'))} · ${esc(entry.characterName||'Conjurador')}</strong><span>Usou ${esc(entry.label||'magia')} · <b>−${Math.max(0,num(entry.cost))} PM</b></span><small>${esc(entry.time||'')}</small></div>`
    :`<div class="roll-entry"><strong>${esc(displayPlayerName(entry.actor||'Jogador'))}${entry.characterName?' · '+esc(entry.characterName):''}</strong><span>${esc(entry.label||'Rolagem')}: ${esc(entry.dice)} ${signed(num(entry.bonus))} = <b>${num(entry.result)}</b></span><small>${esc(entry.time||'')}</small></div>`).join(''):'<div class="empty">Nenhuma ação ainda.</div>'}`;
};

render();
