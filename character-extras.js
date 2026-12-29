/* Inventário, evolução e rolagens da ficha. Regras especiais ficam a cargo da mesa. */
function cleanText(value, limit=120){return String(value??'').trim().slice(0,limit)}
function sanitizeExtras(raw={}){
  const rows=(key,fields)=>Array.isArray(raw[key])?raw[key].slice(0,40).map(item=>Object.fromEntries(fields.map(([name,limit])=>[name,cleanText(item?.[name],limit)]))).filter(item=>item.name||item.choice):[];
  return {
    inventory:rows('inventory',[['name',80],['quantity',12],['description',180]]),
    weapons:rows('weapons',[['name',80],['damage',60],['bonus',8],['type',12],['attackMod',8],['damageMod',8],['criticalMargin',2],['criticalMultiplier',2],['notes',160]]),
    talents:rows('talents',[['name',80],['level',4],['description',300000]]),
    levelHistory:rows('levelHistory',[['level',4],['choice',100],['notes',180]]),
    baseAttack:Math.max(-100,Math.min(100,num(raw.baseAttack))),
    money:{tibares:Math.max(0,Math.min(999999999,num(raw.money?.tibares))),notes:cleanText(raw.money?.notes,180)}
  };
}
function extraRow(kind,item={}){
  const fields={
    inventory:[['name','Item','Ex.: Poção de cura'],['quantity','Qtd.','1'],['description','Descrição / uso','O que faz e onde está']],
    weapons:[['name','Arma','Ex.: Espada longa'],['damage','Dado de dano','Ex.: 1d8'],['type','Tipo: corpo ou distância','corpo'],['attackMod','Ajuste ataque','Ex.: -2'],['damageMod','Ajuste dano','Ex.: +4'],['criticalMargin','Crítico a partir de','20'],['criticalMultiplier','Multiplicador do crítico','2'],['notes','Detalhes','Alcance, tipo, efeitos']],
    talents:[['name','Talento','Nome do talento'],['level','Nível','Ex.: 3'],['description','Efeito / origem','Resumo da escolha']],
    levelHistory:[['level','Nível','Ex.: 2'],['choice','Escolha','Classe, talento ou habilidade'],['notes','Observações','O que mudou na ficha']]
  }[kind];
  return `<div class="extra-row" data-extra-row="${kind}">${fields.map(([key,label,placeholder])=>`<label><span>${label}</span>${kind==='weapons'&&key==='type'?`<select data-field="type"><option value="melee" ${item.type!=='ranged'?'selected':''}>Corpo a corpo</option><option value="ranged" ${item.type==='ranged'?'selected':''}>À distância</option></select>`:`<input data-field="${key}" maxlength="${key==='description'||key==='notes'?180:100}" value="${esc(item[key]||({criticalMargin:'20',criticalMultiplier:'2'}[key]||''))}" placeholder="${esc(placeholder)}">`}</label>`).join('')}${kind==='weapons'&&item.bonus?`<input type="hidden" data-field="bonus" value="${esc(item.bonus)}"><small class="field-help">Bônus antigo: ${esc(item.bonus)}. Confira o BBA e os ajustes da arma.</small>`:''}<button class="plain-button remove-extra" type="button" aria-label="Remover linha">Remover</button></div>`;
}
function extraSection(kind,title,description,items){return `<div class="sheet-section extra-section"><div class="extra-heading"><div><h3>${title}</h3><p class="field-help">${description}</p></div><button class="button button-outline" type="button" data-add-extra="${kind}">+ Adicionar</button></div><div class="extra-list" data-extra-list="${kind}">${items.map(item=>extraRow(kind,item)).join('')}</div></div>`}
function collectExtras(form){
  const raw={};for(const kind of ['inventory','weapons','talents','levelHistory'])raw[kind]=[...form.querySelectorAll(`[data-extra-row="${kind}"]`)].map(row=>Object.fromEntries([...row.querySelectorAll('[data-field]')].map(input=>[input.dataset.field,input.value])));
  raw.money={tibares:form.querySelector('#moneyTibares').value,notes:form.querySelector('#moneyNotes').value};raw.baseAttack=num(form.querySelector('#baseAttack')?.value);return sanitizeExtras(raw);
}
const baseOpenSheet=openSheet;
openSheet=function(characterId){
  baseOpenSheet(characterId);
  const existing=state.characters.find(c=>c.id===characterId),c=existing||defaultCharacter(),extra=sanitizeExtras(c),form=$('#sheetForm');
  form.insertAdjacentHTML('beforeend',`<div class="sheet-section"><h3>Ataques</h3><div class="field"><label for="baseAttack">Bônus base de ataque (BBA)</label><input id="baseAttack" type="number" min="-100" max="100" value="${extra.baseAttack}"><span class="field-help">Luta = BBA + modificador de FOR; Pontaria = BBA + modificador de DES. Informe o BBA da classe aqui.</span></div></div>${extraSection('inventory','Inventário','Registre cada item, quantidade e finalidade.',extra.inventory)}${extraSection('weapons','Armas','Escolha o tipo e o dado. Ajustes de ataque e dano aceitam valores como -2 e +4.',extra.weapons)}${extraSection('talents','Talentos e poderes','Anote o nível em que o personagem obteve cada escolha.',extra.talents)}${extraSection('levelHistory','Progressão por nível','Um histórico do que foi escolhido em cada nível.',extra.levelHistory)}<div class="sheet-section"><h3>Dinheiro</h3><div class="form-grid"><div class="field"><label for="moneyTibares">Tibares</label><input id="moneyTibares" type="number" min="0" step="0.01" value="${extra.money.tibares}"></div><div class="field"><label for="moneyNotes">Anotações de gastos e recompensas</label><input id="moneyNotes" maxlength="180" value="${esc(extra.money.notes)}" placeholder="Ex.: recompensa da missão"></div></div></div>`);
  form.querySelectorAll('[data-add-extra]').forEach(button=>button.onclick=()=>{const list=form.querySelector(`[data-extra-list="${button.dataset.addExtra}"]`);if(list.children.length>=40)return toast('Limite de 40 registros por seção.');list.insertAdjacentHTML('beforeend',extraRow(button.dataset.addExtra));});
  form.onclick=e=>{if(e.target.classList.contains('remove-extra'))e.target.closest('.extra-row').remove()};
  $('#saveSheet').onclick=async()=>{
    if(!form.reportValidity())return;
    const data={...readSheet(form,c.id),...collectExtras(form)};
    data.portrait=form.querySelector('#characterPreview img')?.src||'';
    data.tokenArt=existing?.tokenArt||'';
    data.dead=role==='mestre' ? Boolean(form.querySelector('#sheetDead')?.checked) : Boolean(existing?.dead);
    if(isGuest){const button=$('#saveSheet');button.disabled=true;try{await sendGuestAsync({type:'character-save',character:data});closeModal();render();toast('Ficha salva na web.')}catch(error){button.disabled=false;toast(error.message)}return}
    if(role==='mestre')data.ownerUsername=$('#sheetOwner')?.value||undefined;
    if(existing)Object.assign(existing,data);else state.characters.push(data);
    const button=$('#saveSheet');button.disabled=true;
    save();
    try{await window.confirmOnlineSave();closeModal();render();toast('Ficha salva na web.')}catch(error){button.disabled=false;toast(error.message)}
  };
};

const baseRenderTable=renderTable;
renderTable=function(){
  const html=baseRenderTable();
  const chars=state.characters;
  const modes=[['free','Dado livre'],...ATTRS.map(([key,name])=>['attr:'+key,name]),['save:fort','Fortitude'],['save:ref','Reflexos'],['save:will','Vontade']];
  for(const c of chars)for(let i=0;i<(c.weapons||[]).length;i++){const w=c.weapons[i];modes.push([`attack:${c.id}:${i}`,`${c.name} · Ataque: ${w.name||'arma'}`],[`damage:${c.id}:${i}`,`${c.name} · Dano: ${w.name||'arma'}`])}
  const controls=`<div class="roll-options"><label>Personagem<select id="rollCharacter" class="select">${chars.length?chars.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join(''):'<option value="">Nenhuma ficha</option>'}</select></label><label>Rolagem<select id="rollMode" class="select">${modes.map(([value,label])=>`<option value="${esc(value)}">${esc(label)}</option>`).join('')}</select></label><div id="rollPreview" class="roll-preview">Dado livre, sem bônus</div></div>`;
  return html.replace('<div class="dice-line">',controls+'<div class="dice-line">');
};
function rollRequestFromUI(){return {dice:$('#diceSelect')?.value||'d20',mode:$('#rollMode')?.value||'free',characterId:$('#rollCharacter')?.value||''}}
function calculateRoll(request,username){
  const c=state.characters.find(x=>x.id===request.characterId&&(username===null||x.ownerUsername===username));
  const mode=String(request.mode||'free'),manual=/^d(?:[2-9]|[1-9]\d{1,2}|1000)$/.test(request.dice)?request.dice:'d20';
  if(mode==='free')return {dice:manual,bonus:0,label:'Dado livre',characterName:c?.name||''};
  if(!c)return null;
  const attribute=mode.match(/^attr:(for|des|con|int|sab|car)$/);
  if(attribute)return {dice:manual,bonus:mod(c.attrs[attribute[1]]),label:ATTRS.find(([key])=>key===attribute[1])[1],characterName:c.name};
  const save=mode.match(/^save:(fort|ref|will)$/);
  if(save){const def={fort:['con','fortOther','Fortitude'],ref:['des','refOther','Reflexos'],will:['sab','willOther','Vontade']}[save[1]];return {dice:manual,bonus:resistance(c,def[0],def[1]),label:def[2],characterName:c.name}}
  const weapon=mode.match(/^(attack|damage):([^:]+):(\d+)$/);
  if(weapon&&weapon[2]===c.id){const w=c.weapons?.[Number(weapon[3])];if(!w)return null;
    const attr=w.type==='ranged'?'des':'for',attributeBonus=mod(c.attrs[attr]);
    if(weapon[1]==='attack')return {dice:'d20',bonus:num(c.baseAttack)+attributeBonus+num(w.attackMod),label:`Ataque de ${w.name||'arma'}`,characterName:c.name};
    const expression=String(w.damage||'').replace(/\s/g,'');
    const parsed=expression.match(/^(\d{1,2})?d(2|4|6|8|10|12|20)((?:[+-]\d{1,3})*)$/i);
    if(!parsed||Number(parsed[1]||1)>20)return null;
    return {dice:`${Number(parsed[1]||1)}d${parsed[2]}`,bonus:(parsed[3].match(/[+-]\d+/g)||[]).reduce((sum,value)=>sum+Number(value),0)+attributeBonus+num(w.damageMod),label:`Dano de ${w.name||'arma'}`,characterName:c.name};
  }
  return null;
}
function throwDice(dice){const match=String(dice).match(/^(?:(\d{1,2}))?d(4|6|8|10|12|20|100)$/);if(!match)return null;const count=Number(match[1]||1),sides=Number(match[2]);if(count<1||count>20)return null;const rolls=[];for(let i=0;i<count;i++){const bytes=new Uint32Array(1);crypto.getRandomValues(bytes);rolls.push(1+bytes[0]%sides)}return {rolls,sum:rolls.reduce((a,b)=>a+b,0)}}
function makeRoll(actor,request,username){const spec=calculateRoll(request,username);if(!spec)return null;const thrown=throwDice(spec.dice);if(!thrown)return null;return {actor,characterName:spec.characterName,label:spec.label,dice:spec.dice,bonus:spec.bonus,rolls:thrown.rolls,result:thrown.sum+spec.bonus,time:new Date().toLocaleString('pt-BR')}}
const baseBindView=bindView;
bindView=function(){baseBindView();const mode=$('#rollMode'),character=$('#rollCharacter');if(!mode)return;const update=()=>{const spec=calculateRoll(rollRequestFromUI(),isGuest?loginName:null),preview=$('#rollPreview');preview.textContent=spec?`${spec.label}: ${spec.dice} ${signed(spec.bonus)}`:'Escolha uma ficha válida para esta rolagem.'};mode.onchange=update;character.onchange=()=>{mode.value='free';update()};$('#diceSelect').onchange=update;update()};
const baseRenderCharactersExtras=renderCharacters;
renderCharacters=function(){let index=0;return baseRenderCharactersExtras().replace(/<\/article>/g,()=>{const c=state.characters[index++];if(!c)return '</article>';const extra=sanitizeExtras(c);return `<div class="character-extra-summary"><span>${extra.inventory.length} itens</span><span>${extra.weapons.length} armas</span><span>${extra.talents.length} talentos</span><span>${extra.money.tibares.toLocaleString('pt-BR')} T$</span></div></article>`})};
const baseRenderPanelExtras=renderPanel;
renderPanel=function(){if(panelTab!=='registro')return baseRenderPanelExtras();return `<div class="section-label">Últimas rolagens</div>${state.log.length?state.log.slice(0,12).map(x=>`<div class="roll-entry"><strong>${esc(displayPlayerName(x.actor||'Jogador'))}${x.characterName?` · ${esc(x.characterName)}`:''}</strong><span>${esc(x.label||'Rolagem')}: ${esc(x.dice)} ${signed(num(x.bonus))} = <b>${num(x.result)}</b></span><small>${esc(x.time||'')}</small></div>`).join(''):'<div class="empty">Nenhuma rolagem ainda.</div>'}`};
render();
