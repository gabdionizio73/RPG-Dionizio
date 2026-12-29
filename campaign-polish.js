/* Ajustes finais de privacidade e turnos da mesa. */
const panelBeforeCampaignPolish=renderPanel;
renderPanel=function(){
  if(panelTab!=='grupo')return panelBeforeCampaignPolish();
  const all=state.characters;
  state.characters=all.filter(character=>!character.masterOnly);
  try{return panelBeforeCampaignPolish()}finally{state.characters=all}
};

const tokenBeforeCampaignPolish=renderToken;
renderToken=function(token){
  let html=tokenBeforeCampaignPolish(token);
  if(role!=='jogador'||!token.creatureId)return html;
  const number=tokensOnCurrentMap().filter(item=>item.creatureId&&tokensOnCurrentMap().indexOf(item)<=tokensOnCurrentMap().indexOf(token)).length;
  const label=`Criatura ${number}`;
  html=html.replace(/aria-label="Marcador: [^"]*"/,`aria-label="Marcador: ${label}"`)
    .replace(/(<div class="map-token-name">)[^<]*/,`$1${label}`)
    .replace(/(<div class="map-token[^>]*>\s*<span>)[^<]*/,`$1C`);
  return html;
};

const combatPanelBeforeCampaignPolish=combatPanel;
combatPanel=function(){
  const html=combatPanelBeforeCampaignPolish();
  return role==='mestre'&&state.room.combat?.active?html.replace('<button class="button button-gold" id="combatNext">','<button class="button button-outline" id="combatPrev">← Turno anterior</button><button class="button button-gold" id="combatNext">'):html;
};

const tableBeforeCampaignPolish=renderTable;
renderTable=function(){
  let html=tableBeforeCampaignPolish();
  const combat=state.room.combat,entry=combat?.entries?.[combat.turn],token=state.tokens.find(item=>item.id===entry?.tokenId),origin=token&&combat?.ghosts?.[token.id];
  if(!combat?.active||!origin||!html.includes('class="map-surface'))return html;
  const ghost=`<div class="turn-origin-ghost" style="left:${Math.max(0,Math.min(100,num(origin.x)))}%;top:${Math.max(0,Math.min(100,num(origin.y)))}%;--token-squares:${Math.max(.5,Math.min(4,num(token.sizeSquares,1)))}" title="Posição inicial deste turno" aria-hidden="true"></div>`;
  return html.replace('<div class="map-decor"></div>','<div class="map-decor"></div>'+ghost);
};

const bindBeforeCampaignPolish=bindView;
bindView=function(){
  bindBeforeCampaignPolish();
  const previous=$('#combatPrev'),next=$('#combatNext');
  if(previous)previous.onclick=()=>{const combat=state.room.combat;if(!combat?.entries?.length)return;if(combat.turn>0)combat.turn--;else if(combat.round>1){combat.round--;combat.turn=combat.entries.length-1}else return;combat.ghosts={};save();render()};
  if(next)next.onclick=()=>{const combat=state.room.combat;if(!combat?.entries?.length)return;if(combat.turn>=combat.entries.length-1){combat.turn=0;combat.round=(combat.round||1)+1}else combat.turn++;combat.ghosts={};save();render()};
};
