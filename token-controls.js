/* Cada jogador controla somente os marcadores vinculados às suas fichas. */
const tokenRenderBeforeOwnership = renderToken;
renderToken = function(token) {
  const character = state.characters.find(c => c.id === token.characterId);
  const canControl = role === 'mestre' || (isGuest && character?.ownerUsername === loginName);
  const size = Number.isFinite(Number(token.sizeSquares)) ? Math.max(.5, Math.min(4, Number(token.sizeSquares))) : 1;
  return tokenRenderBeforeOwnership(token)
    .replace('class="map-token ', `class="map-token ${canControl ? 'owned-token ' : ''}`)
    .replace('style="left:', `style="--token-squares:${size};left:`);
};

const tableRenderBeforeOwnership = renderTable;
renderTable = function() {
  const html = tableRenderBeforeOwnership();
  const presence = `<section class="card presence-card"><h2>Pessoas na mesa <span id="presenceCount">${onlinePeople.length ? `(${onlinePeople.length} online)` : ''}</span></h2><div id="presenceList">${renderOnlinePresence()}</div></section>`;
  return html.replace('<section class="card dice-card">', presence + '<section class="card dice-card">');
};

const panelRenderBeforeOwnership = renderPanel;
renderPanel = function() {
  const html = panelRenderBeforeOwnership();
  if (panelTab !== 'grupo' || !isGuest) return html;
  const available = state.characters.filter(c => c.ownerUsername === loginName && !tokensOnCurrentMap().some(t => t.characterId === c.id));
  return html + (available.length ? '<button class="button button-outline" id="addOwnToken" type="button" style="margin-top:12px">+ Colocar minha ficha no mapa</button>' : '');
};

function openOwnTokenPicker() {
  const characters = state.characters.filter(c => c.ownerUsername === loginName && !tokensOnCurrentMap().some(t => t.characterId === c.id));
  if (!characters.length) return toast('Suas fichas já estão no mapa.');
  modal('Colocar ficha no mapa', `<div class="field"><label for="ownTokenCharacter">Sua ficha</label><select id="ownTokenCharacter">${characters.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></div><p class="field-help">O marcador começa com o tamanho de um quadrado da grade.</p>`, '<button class="button button-outline" id="cancelOwnToken">Cancelar</button><button class="button button-gold" id="confirmOwnToken">Colocar no mapa</button>');
  $('#cancelOwnToken').onclick = closeModal;
  $('#confirmOwnToken').onclick = async () => {
    const button = $('#confirmOwnToken'); button.disabled = true;
    try {
      await sendGuestAsync({ type: 'token-add', characterId: $('#ownTokenCharacter').value });
      closeModal(); view = 'mesa'; location.hash = 'mesa'; render(); toast('Sua ficha está no mapa.');
    } catch (error) { button.disabled = false; toast(error.message); }
  };
}

openTokenActions = function(token) {
  const character = state.characters.find(c => c.id === token.characterId);
  if (role !== 'mestre' && !(isGuest && character?.ownerUsername === loginName)) return;
  const creature = state.creatures.find(c => c.id === token.creatureId);
  const name = character?.name || token.name || creature?.name || 'Marcador';
  const size = Number(token.sizeSquares) || 1;
  const colors = {gold:'#d5a758',silver:'#cbd4db',red:'#ed7771',blue:'#70b9e9',green:'#8ccf88'};
  const frameColor = /^#[0-9a-f]{6}$/i.test(token.frame) ? token.frame : colors[token.frame] || (token.creatureId?'#5b1720':character?.masterOnly?'#080a0d':colors.gold);
  modal(name, `<p>Este marcador ocupa <strong id="tokenSizeLabel">${size}</strong> quadrado(s) da grade.</p><div class="field"><label for="tokenSize">Tamanho do marcador</label><input id="tokenSize" type="range" min="0.5" max="4" step="0.5" value="${size}"><span class="field-help">De meio a quatro quadrados.</span></div><div class="field"><label for="tokenColor">Cor do círculo</label><input id="tokenColor" type="color" value="${frameColor}"></div>`, `<button class="button button-outline" id="closeTokenActions">Fechar</button>${character ? '<button class="button button-outline" id="openTokenSheet">Abrir ficha</button>' : ''}<button class="button button-danger" id="removeToken">Remover do mapa</button><button class="button button-gold" id="saveTokenSize">Salvar alterações</button>`);
  $('#closeTokenActions').onclick = () => { closeModal(); render(); };
  const marker=document.querySelector(`[data-token="${CSS.escape(token.id)}"]`);
  $('#tokenSize').oninput = () => { $('#tokenSizeLabel').textContent = $('#tokenSize').value; marker?.style.setProperty('--token-squares',$('#tokenSize').value); };
  $('#tokenColor').oninput = () => marker?.style.setProperty('--token-frame',$('#tokenColor').value);
  if (character) $('#openTokenSheet').onclick = () => { closeModal(); openSheet(character.id); };
  $('#saveTokenSize').onclick = async () => {
    const value = Number($('#tokenSize').value), color = $('#tokenColor').value, button = $('#saveTokenSize'); button.disabled = true; button.textContent='Salvando...';
    try {
      const changedSize=value !== size,changedFrame=color.toLowerCase() !== frameColor.toLowerCase();
      if (isGuest) { if(changedSize||changedFrame)await sendGuestAsync({ type: 'token-appearance', tokenId: token.id, ...(changedSize?{sizeSquares:value}:{}), ...(changedFrame?{frame:color}:{}) }); }
      else if(changedSize||changedFrame) { if(changedSize)token.sizeSquares=value;if(changedFrame)token.frame=color;save();await window.confirmOnlineSave(); }
      closeModal(); render(); toast('Tamanho do marcador salvo.');
    } catch (error) { button.disabled = false; button.textContent='Salvar alterações'; toast(error.message); }
  };
  $('#removeToken').onclick = async () => {
    const button = $('#removeToken'); button.disabled = true;
    try {
      if (isGuest) await sendGuestAsync({ type: 'token-remove', tokenId: token.id });
      else { state.tokens = state.tokens.filter(t => t.id !== token.id); save(); }
      closeModal(); render(); toast('Marcador removido do mapa.');
    } catch (error) { button.disabled = false; toast(error.message); }
  };
};

function bindOwnTokenDrag() {
  if (!isGuest || role !== 'jogador') return;
  const stage = $('#mapStage'); if (!stage) return;
  stage.querySelectorAll('.owned-token').forEach(el => {
    el.onpointerdown = event => {
      if (event.button !== 0) return;
      if (['line','cone','radius','square'].includes(activeMapTool)) return;
      const token = state.tokens.find(t => t.id === el.dataset.token);
      if (!token || !state.characters.some(c => c.id === token.characterId && c.ownerUsername === loginName)) return;
      event.preventDefault(); event.stopPropagation();
      el.setPointerCapture(event.pointerId);
      el.classList.add('dragging'); window.mapInteractionActive = true;
      const start = { x: token.x, y: token.y, clientX: event.clientX, clientY: event.clientY };
      let moved = false;
      const move = ev => {
        if (!moved && Math.hypot(ev.clientX - start.clientX, ev.clientY - start.clientY) < 5) return;
        moved = true;
        const r = stage.getBoundingClientRect(), camera = mapCamera();
        token.x = Math.max(0, Math.min(100, 50 + ((ev.clientX - r.left - r.width / 2 - camera.x * r.width) / camera.scale) / r.width * 100));
        token.y = Math.max(0, Math.min(100, 50 + ((ev.clientY - r.top - r.height / 2 - camera.y * r.height) / camera.scale) / r.height * 100));
        el.style.left = token.x + '%'; el.style.top = token.y + '%';
      };
      const stop = async ev => {
        el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', stop); el.removeEventListener('pointercancel', stop);
        el.classList.remove('dragging');
        if (ev.type === 'pointercancel') { token.x = start.x; token.y = start.y; el.style.left = token.x + '%'; el.style.top = token.y + '%'; window.mapInteractionActive = false; return; }
        if (!moved) { window.mapInteractionActive = false; return openTokenActions(token); }
        if (typeof showTokenTrail === 'function') showTokenTrail(stage.querySelector('.map-surface'), start.x, start.y, token.x, token.y);
        const movement = sendGuestAsync({ type: 'token-move', tokenId: token.id, x: token.x, y: token.y });
        window.mapInteractionActive = false;
        try { await movement; }
        catch (error) { token.x = start.x; token.y = start.y; el.style.left = token.x + '%'; el.style.top = token.y + '%'; toast(error.message); }
      };
      el.addEventListener('pointermove', move); el.addEventListener('pointerup', stop); el.addEventListener('pointercancel', stop);
    };
  });
}

const bindBeforeOwnership = bindView;
bindView = function() {
  bindBeforeOwnership();
  if (view === 'mesa') bindOwnTokenDrag();
  const add = $('#addOwnToken'); if (add) add.onclick = openOwnTokenPicker;
  if (isGuest && view === 'mesa') $('#mapStage')?.querySelectorAll('.owned-token').forEach(el => el.onkeydown = event => {
    if ((event.key === 'Enter' || event.key === ' ') && !['line','cone','radius','square'].includes(activeMapTool)) { event.preventDefault(); const token = state.tokens.find(t => t.id === el.dataset.token); if (token) openTokenActions(token); }
  });
};
