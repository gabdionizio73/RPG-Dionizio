/* Oficina de tokens: arte transparente criada no navegador e salva na ficha. */
const tokenArtOk=value=>typeof value==='string'&&/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(value)&&value.length<300000;
const tokenRenderBeforeStudio=renderToken;
renderToken=function(token){
  const character=state.characters.find(c=>c.id===token.characterId)||state.creatures?.find(c=>c.id===token.creatureId);
  const art=character?.tokenArt||token.tokenArt;
  if(!tokenArtOk(art))return tokenRenderBeforeStudio(token);
  const html=tokenRenderBeforeStudio(token);
  return html.replace('class="map-token ','class="map-token fullbody-token ')
    .replace(/(<div class="map-token[^>]*>)(?:<img[^>]*>|<span>[^<]*<\/span>)(<div class="map-token-name">)/,`$1<img class="token-figure" src="${esc(art)}" alt="">$2`);
};

const tokenStudioDefaults={skin:'#c69572',hair:'#302a2a',outfit:'#4b6975',accent:'#d0aa65',hairStyle:'short',clothes:'armor',gear:'sword',cape:true,mode:'full'};
let tokenStudioImage=null;
let tokenStudioCharacterId='';
function tokenStudioCharacters(){return role==='mestre'?[...state.characters,...(state.creatures||[])]:state.characters.filter(c=>c.ownerUsername===loginName)}
function studioTarget(id){return state.characters.find(c=>c.id===id)||role==='mestre'&&state.creatures?.find(c=>c.id===id)}
function studioDestination(c){return state.creatures?.some(item=>item.id===c?.id)?'Criatura':c?.masterOnly?'Ficha de mestre':'Personagem'}
function tokenStudioPage(){
  const chars=tokenStudioCharacters();
  return `<div class="page token-studio-page">${heading('Criador de token','Monte um personagem de corpo inteiro para usar no mapa.')}
    <section class="card token-studio-card"><div class="token-studio-header"><div><h2>Visual do personagem</h2><p>Escolha sua ficha, personalize o corpo e veja a prévia antes de salvar.</p></div></div>
    ${chars.length||role==='mestre'?`<div class="token-studio-layout"><div class="token-studio-controls">
      <div class="field"><label for="studioCharacter">Ficha de destino</label><select id="studioCharacter">${chars.map(c=>`<option value="${esc(c.id)}">${esc(studioDestination(c))} · ${esc(c.name)}</option>`).join('')}${role==='mestre'?'<option value="new-character">+ Criar personagem</option><option value="new-master">+ Criar ficha de mestre</option><option value="new-creature">+ Criar criatura</option>':''}</select></div>
      ${role==='mestre'?'<div class="field" id="studioNameField" hidden><label for="studioName">Nome da nova ficha</label><input id="studioName" maxlength="80" placeholder="Nome do personagem ou criatura"></div>':''}
      <div class="field"><label for="studioUpload">Arte de corpo inteiro</label><input id="studioUpload" type="file" accept="image/png,image/jpeg,image/webp"><span class="field-help">Envie uma arte de corpo inteiro, de preferência PNG transparente. A foto do rosto não será colada no corpo.</span></div>
      <div class="field"><label for="studioMode">Como usar a imagem</label><select id="studioMode"><option value="full">Usar arte de corpo inteiro sem moldura</option><option value="build">Criar esboço de corpo (sem colar o rosto)</option></select></div>
      <div class="studio-example"><img src="assets/tokens/exemplo-corpo-inteiro.png" alt="Exemplo de token detalhado de corpo inteiro"><div><strong>Exemplo de arte detalhada</strong><p>Gerado a partir da referência enviada. Use este exemplo na ficha selecionada ou envie sua própria arte.</p><button type="button" class="button button-outline" id="studioUseExample">Usar este exemplo</button></div></div>
      <div class="token-studio-options"><div class="field"><label for="studioSkin">Pele</label><input id="studioSkin" type="color"></div><div class="field"><label for="studioHair">Cabelo</label><input id="studioHair" type="color"></div><div class="field"><label for="studioOutfit">Roupa</label><input id="studioOutfit" type="color"></div><div class="field"><label for="studioAccent">Detalhes</label><input id="studioAccent" type="color"></div></div>
      <div class="token-studio-options"><div class="field"><label for="studioHairStyle">Penteado</label><select id="studioHairStyle"><option value="short">Curto</option><option value="long">Longo</option><option value="curly">Cacheado</option><option value="hood">Capuz</option></select></div><div class="field"><label for="studioClothes">Traje</label><select id="studioClothes"><option value="armor">Armadura</option><option value="coat">Casaco</option><option value="robe">Manto</option><option value="traveler">Viajante</option></select></div><div class="field"><label for="studioGear">Equipamento</label><select id="studioGear"><option value="none">Nenhum</option><option value="sword">Espada</option><option value="staff">Cajado</option><option value="bow">Arco</option><option value="shield">Escudo</option></select></div><label class="token-studio-cape"><input id="studioCape" type="checkbox"> Capa</label></div>
      <div class="token-studio-actions"><button type="button" class="button button-outline" id="studioGenerate">Gerar prévia</button><button type="button" class="button button-gold" id="studioSave">Salvar na ficha</button><button type="button" class="plain-button" id="studioRemove">Remover visual</button></div>
    </div><div class="token-studio-preview"><div class="token-studio-stage"><canvas id="studioCanvas" width="200" height="300" aria-label="Prévia do token de corpo inteiro"></canvas></div><p id="studioPreviewHint">A imagem salva aparece no mapa sem círculo ou moldura.</p></div></div>`:`<p class="empty">Crie uma ficha de personagem para começar. Cada jogador pode editar apenas os próprios tokens.</p>`}</section></div>`;
}
const tokenStudioBeforeGuide=renderGuide;
renderGuide=function(){return view==='token-studio'?tokenStudioPage():tokenStudioBeforeGuide()};

function studioOptions(){return {skin:$('#studioSkin').value,hair:$('#studioHair').value,outfit:$('#studioOutfit').value,accent:$('#studioAccent').value,hairStyle:$('#studioHairStyle').value,clothes:$('#studioClothes').value,gear:$('#studioGear').value,cape:$('#studioCape').checked,mode:$('#studioMode').value}}
function studioPath(ctx,color,points){ctx.fillStyle=color;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill()}
function studioLine(ctx,color,width,points){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke()}
async function studioLoadImage(src){if(!src)return null;const image=new Image();image.src=src;try{await image.decode();return image}catch{return null}}
async function drawTokenStudio(){
  const canvas=$('#studioCanvas');if(!canvas)return;
  const ctx=canvas.getContext('2d'),o=studioOptions(),c=studioTarget($('#studioCharacter').value);
  ctx.clearRect(0,0,200,300);
  if(o.mode==='full'){
    const image=tokenStudioImage||await studioLoadImage(c?.tokenArt);
    if(!image){$('#studioPreviewHint').textContent='Envie uma imagem de corpo inteiro, de preferência PNG transparente.';return}
    const scale=Math.min(176/image.width,276/image.height),w=image.width*scale,h=image.height*scale;
    ctx.drawImage(image,(200-w)/2,294-h,w,h);
    $('#studioPreviewHint').textContent='Imagem inteira, sem círculo nem moldura.';
    return;
  }
  // A silhueta mantém fundo transparente para funcionar sobre qualquer mapa.
  if(o.cape)studioPath(ctx,o.accent,[[65,104],[136,104],[163,254],[138,268],[100,237],[61,268],[39,250]]);
  studioPath(ctx,'#23313b',[[72,208],[96,208],[94,272],[73,277],[65,265]]);
  studioPath(ctx,'#26333d',[[105,208],[128,208],[135,266],[116,278],[106,271]]);
  studioPath(ctx,o.outfit,[[65,110],[99,101],[135,110],[147,211],[118,228],[78,228],[53,210]]);
  if(o.clothes==='robe')studioPath(ctx,o.outfit,[[67,169],[132,169],[151,262],[104,271],[53,262]]);
  if(o.clothes==='coat')studioLine(ctx,o.accent,7,[[99,116],[101,216]]);
  if(o.clothes==='armor'){studioPath(ctx,o.accent,[[73,120],[98,132],[126,120],[119,169],[99,178],[79,167]]);studioLine(ctx,'#26323a',5,[[98,132],[99,176]])}
  if(o.clothes==='traveler')studioLine(ctx,o.accent,10,[[77,124],[122,193]]);
  studioPath(ctx,o.outfit,[[65,113],[48,128],[34,193],[50,206],[69,166]]);
  studioPath(ctx,o.outfit,[[134,112],[151,130],[166,195],[149,206],[131,166]]);
  studioPath(ctx,o.skin,[[35,190],[50,199],[54,214],[43,227],[29,215]]);
  studioPath(ctx,o.skin,[[149,198],[165,190],[173,216],[160,226],[147,211]]);
  studioPath(ctx,'#191f25',[[67,263],[94,265],[94,283],[63,285],[58,277]]);
  studioPath(ctx,'#191f25',[[109,265],[134,263],[141,279],[136,285],[105,283]]);
  ctx.fillStyle=o.skin;ctx.beginPath();ctx.ellipse(100,70,37,45,0,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#20272c';ctx.fillRect(84,70,5,5);ctx.fillRect(111,70,5,5);studioLine(ctx,'#8d5b4d',2,[[92,91],[100,94],[108,91]]);
  if(o.hairStyle==='hood'){ctx.strokeStyle=o.hair;ctx.lineWidth=17;ctx.beginPath();ctx.arc(100,72,43,Math.PI*1.03,Math.PI*1.97);ctx.stroke()}
  else{studioPath(ctx,o.hair,[[62,68],[67,41],[83,25],[109,26],[132,39],[138,62],[123,54],[108,43],[94,52],[75,53]]);if(o.hairStyle==='long'){studioPath(ctx,o.hair,[[65,58],[76,69],[75,121],[53,134],[55,76]]);studioPath(ctx,o.hair,[[124,59],[137,61],[146,128],[125,123]])}if(o.hairStyle==='curly')for(const [x,y] of [[67,50],[80,36],[99,34],[117,37],[134,49]]){ctx.beginPath();ctx.arc(x,y,13,0,Math.PI*2);ctx.fill()}}
  if(o.gear==='sword'){studioLine(ctx,'#d2d5d2',6,[[164,189],[177,84]]);studioLine(ctx,o.accent,7,[[155,174],[177,178]])}
  if(o.gear==='staff')studioLine(ctx,o.accent,8,[[174,277],[171,49]]);
  if(o.gear==='bow'){ctx.strokeStyle=o.accent;ctx.lineWidth=7;ctx.beginPath();ctx.arc(169,162,55,-Math.PI/2,Math.PI/2);ctx.stroke();studioLine(ctx,'#d9d5c7',2,[[169,107],[169,217]])}
  if(o.gear==='shield'){ctx.fillStyle=o.accent;ctx.beginPath();ctx.ellipse(158,189,27,38,-.2,0,Math.PI*2);ctx.fill();studioLine(ctx,'#32424a',5,[[157,157],[157,217]])}
  $('#studioPreviewHint').textContent='Prévia estilizada com fundo transparente. Salve para aparecer no mapa.';
}
function studioSetOptions(character){const o={...tokenStudioDefaults,...(character?.tokenStyle||{})};for(const [key,id] of [['skin','studioSkin'],['hair','studioHair'],['outfit','studioOutfit'],['accent','studioAccent'],['hairStyle','studioHairStyle'],['clothes','studioClothes'],['gear','studioGear'],['mode','studioMode']])$('#'+id).value=o[key];$('#studioCape').checked=Boolean(o.cape)}
function studioExportArt(){
  if($('#studioMode').value!=='full'||!tokenStudioImage)return $('#studioCanvas').toDataURL('image/png');
  for(const height of [768,640,512,400,300]){
    const canvas=document.createElement('canvas');canvas.width=Math.round(height*2/3);canvas.height=height;
    const image=tokenStudioImage,scale=Math.min(canvas.width*.88/image.width,canvas.height*.92/image.height),w=image.width*scale,h=image.height*scale;
    canvas.getContext('2d').drawImage(image,(canvas.width-w)/2,canvas.height-h,w,h);
    const art=canvas.toDataURL('image/png');if(tokenArtOk(art))return art;
  }
  return '';
}
async function studioLoadCharacter(){const c=studioTarget($('#studioCharacter').value);tokenStudioCharacterId=c?.id||'';tokenStudioImage=null;$('#studioUpload').value='';if($('#studioNameField'))$('#studioNameField').hidden=Boolean(c);studioSetOptions(c);await drawTokenStudio()}
function bindTokenStudio(){
  const select=$('#studioCharacter');if(!select)return;
  select.onchange=studioLoadCharacter;
  $('#studioUpload').onchange=async event=>{const file=event.target.files[0];if(!file)return;if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>8*1024*1024)return toast('Escolha PNG, JPG ou WebP de até 8 MB.');const url=URL.createObjectURL(file);try{tokenStudioImage=await studioLoadImage(url);if(!tokenStudioImage)throw Error('Não foi possível abrir a imagem.');await drawTokenStudio()}catch(error){toast(error.message)}finally{URL.revokeObjectURL(url)}};
  document.querySelectorAll('.token-studio-controls input:not([type=file]),.token-studio-controls select:not(#studioCharacter)').forEach(input=>input.oninput=drawTokenStudio);
  $('#studioGenerate').onclick=drawTokenStudio;
  $('#studioUseExample').onclick=async()=>{tokenStudioImage=await studioLoadImage('assets/tokens/exemplo-corpo-inteiro.png');$('#studioMode').value='full';await drawTokenStudio()};
  $('#studioSave').onclick=async()=>{
    let c=studioTarget(select.value);if(role==='jogador'&&(!c||c.ownerUsername!==loginName))return toast('Escolha uma ficha sua.');
    const creating=role==='mestre'&&!c&&select.value.startsWith('new-');
    if(!c&&!creating)return toast('Escolha uma ficha.');
    if(creating&&!$('#studioName').value.trim())return toast('Informe o nome da nova ficha.');
    if($('#studioMode').value==='full'&&!tokenStudioImage&&!tokenArtOk(c?.tokenArt))return toast('Envie uma arte de corpo inteiro. Um retrato sozinho não gera um corpo sem IA.');
    await drawTokenStudio();const art=studioExportArt();if(!tokenArtOk(art))return toast('A imagem ficou grande demais. Tente uma arte com menos detalhes ou menor resolução.');
    const previous={tokenArt:c?.tokenArt,tokenStyle:c?.tokenStyle},button=$('#studioSave');button.disabled=true;
    try{
      if(creating){const name=$('#studioName').value.trim();c=select.value==='new-creature'?{id:id(),name,type:'Criatura',nd:'1',hp:10,ca:10,portrait:''}:{...defaultCharacter(),name,masterOnly:select.value==='new-master'};(select.value==='new-creature'?state.creatures:state.characters).push(c)}
      if(isGuest)await sendGuestAsync({type:'character-save',character:{...c,tokenArt:art,tokenStyle:studioOptions()}});
      else{c.tokenArt=art;c.tokenStyle=studioOptions();save();await window.confirmOnlineSave()}
      toast('Token salvo na ficha e atualizado no mapa.');
      if(creating)render();
    }catch(error){if(creating){state.characters=state.characters.filter(item=>item!==c);state.creatures=state.creatures.filter(item=>item!==c)}else if(c){c.tokenArt=previous.tokenArt;c.tokenStyle=previous.tokenStyle}toast(error.message)}finally{button.disabled=false}
  };
  $('#studioRemove').onclick=async()=>{const c=studioTarget(select.value);if(!c||role==='jogador'&&c.ownerUsername!==loginName)return;const previous=c.tokenArt;try{if(isGuest)await sendGuestAsync({type:'character-save',character:{...c,tokenArt:''}});else{c.tokenArt='';save();await window.confirmOnlineSave()}toast('Visual removido.')}catch(error){c.tokenArt=previous;toast(error.message)}};
  studioLoadCharacter();
}
const tokenStudioBeforeBind=bindView;
bindView=function(){tokenStudioBeforeBind();if(view==='token-studio')bindTokenStudio()};
