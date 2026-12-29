/* Campanhas online: todas as alterações são enviadas ao servidor. */
let loginName = '';
const hostConnections = new Set();
let onlineUser = null;
let onlineReady = false;
let onlineScreen = 'loading';
let onlineCampaigns = [];
let onlineInvite = '';
let onlineRevision = 0;
let onlineBaseline = null;
let saveGeneration = 0;
let savedGeneration = 0;
let saving = false;
let saveTimer = null;
let onlinePeople = [];
function displayPlayerName(value) {
  const text = String(value || '').trim();
  if (!text.includes('@')) return text || 'Jogador';
  if (onlineUser?.email === text && onlineUser.name) return onlineUser.name;
  const member = (state.users || []).find(user => user.username === text);
  if (member?.name) return member.name;
  const character = state.characters?.find(item => item.ownerUsername === text && item.player?.trim());
  if (character) return character.player.trim();
  return text.split('@')[0];
}
let presenceTimer = null;
let presenceBusy = false;
const apiOrigin = window.ARTON_API_ORIGIN || '';
const tokenKey = 'arton-web-session';
window.guestConnected = false;
window.ownedIds = new Set();

async function api(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (apiOrigin && localStorage.getItem(tokenKey)) headers.set('Authorization', 'Bearer ' + localStorage.getItem(tokenKey));
  const response = await fetch(apiOrigin + '/api/' + path, { credentials: apiOrigin ? 'omit' : 'same-origin', cache: 'no-store', ...options, headers });
  let result;
  try { result = await response.json(); } catch { throw Error('O servidor não respondeu corretamente.'); }
  if (!response.ok) throw Error(result.error || 'Falha na comunicação com o servidor.');
  return result;
}
const post = (path, data) => api(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
function connection(label, detail) {
  const node = $('#connectionLabel');
  if (node) node.innerHTML = esc(label) + '<br><small>' + esc(detail) + '</small>';
}
function saveLabel(text) { const node = $('#saveStatus'); if (node) node.textContent = text; }

function renderGate() {
  showWelcome = true;
  updateChrome();
  $('#importBtn').hidden = true;
  const main = $('#mainContent');
  const shell = (title, text, content) => `<div class="page"><div class="join-state"><span class="eyebrow">Crônicas de Arton</span><h1>${esc(title)}</h1><p>${esc(text)}</p>${content}</div></div>`;
  if (onlineScreen === 'loading') { main.innerHTML = shell('Conectando...', 'Buscando sua conta no servidor.', ''); return; }
  if (onlineScreen === 'auth') {
    const guest = isGuest;
    main.innerHTML = shell(guest ? 'Entrar como jogador' : 'Sua conta de mestre', guest ? 'Entre ou crie uma conta para acessar a campanha pelo convite.' : 'Entre ou crie uma conta antes de criar sua campanha.',
      `<form id="onlineAuth"><div class="field"><label for="authEmail">Email</label><input id="authEmail" type="email" autocomplete="email" required maxlength="254"></div><div class="field"><label for="authPassword">Senha</label><input id="authPassword" type="password" autocomplete="current-password" minlength="8" maxlength="100" required></div><div class="field" id="authNameWrap" hidden><label for="authName">Seu nome</label><input id="authName" autocomplete="name" maxlength="60"></div><p class="form-error" id="authError" role="alert"></p><div class="card-actions"><button class="button button-gold" type="submit" id="authSubmit">Entrar</button><button class="button button-outline" type="button" id="authToggle">Criar conta</button></div></form>${guest ? '' : '<div class="sheet-section" style="margin-top:24px"><h3>Recebeu um convite?</h3><form id="joinCodeForm"><div class="field"><label for="joinCode">Código da campanha</label><input id="joinCode" maxlength="24" required></div><button class="button button-outline" type="submit">Entrar como jogador</button></form></div>'}`);
    let register = false;
    $('#authToggle').onclick = () => { register = !register; $('#authNameWrap').hidden = !register; $('#authName').required = register; $('#authSubmit').textContent = register ? 'Criar conta' : 'Entrar'; $('#authToggle').textContent = register ? 'Já tenho conta' : 'Criar conta'; $('#authError').textContent = ''; };
    $('#onlineAuth').onsubmit = async event => {
      event.preventDefault();
      const button = $('#authSubmit'); button.disabled = true; $('#authError').textContent = '';
      try {
        const result = await post('auth/' + (register ? 'register' : 'login'), { email: $('#authEmail').value, password: $('#authPassword').value, name: $('#authName').value });
        if (apiOrigin && result.token) localStorage.setItem(tokenKey, result.token);
        onlineUser = result.user; loginName = onlineUser.email; await afterAuth();
      } catch (error) { $('#authError').textContent = error.message; button.disabled = false; }
    };
    if (!guest) $('#joinCodeForm').onsubmit = event => { event.preventDefault(); const code = $('#joinCode').value.trim().toUpperCase(); if (!/^[A-F0-9]{24}$/.test(code)) return toast('O código deve ter 24 caracteres.'); const url = new URL(location.href); url.searchParams.set('convite', code); location.href = url.href; };
    return;
  }
  if (onlineScreen === 'campaigns') {
    main.innerHTML = shell('Suas campanhas', `Conectado como ${esc(onlineUser.name)}. Crie uma mesa ou abra uma campanha já salva.`,
      `<form id="newCampaignForm"><div class="field"><label for="newCampaignName">Nome da nova campanha</label><input id="newCampaignName" maxlength="80" required placeholder="Ex.: A Queda da Estrela"></div><button class="button button-gold" type="submit">Criar nova campanha</button></form><div class="sheet-section" style="margin-top:24px"><h3>Campanhas salvas</h3>${onlineCampaigns.length ? onlineCampaigns.map(c => `<button type="button" class="button button-outline" data-open-campaign="${esc(c.invite)}" style="display:block;margin:8px 0">${esc(c.name || 'Campanha sem nome')}</button>`).join('') : '<p>Nenhuma campanha ainda.</p>'}</div><button class="plain-button" id="logoutBtn" type="button">Sair da conta</button>`);
    $('#newCampaignForm').onsubmit = async event => { event.preventDefault(); const button = event.submitter; button.disabled = true; try { const fresh = initial(); fresh.characters = []; fresh.creatures = []; fresh.tokens = []; fresh.notes = ''; fresh.log = []; fresh.sharedNotes = []; const result = await post('campaigns', { name: $('#newCampaignName').value, state: fresh }); useRoom(result, 'mestre'); } catch (error) { toast(error.message); button.disabled = false; } };
    main.querySelectorAll('[data-open-campaign]').forEach(button => button.onclick = async () => { try { await loadRoom(button.dataset.openCampaign); } catch (error) { toast(error.message); } });
    $('#logoutBtn').onclick = async () => { try { await post('auth/logout', {}); } finally { if (apiOrigin) localStorage.removeItem(tokenKey); onlineUser = null; onlineScreen = 'auth'; render(); } };
    return;
  }
  if (onlineScreen === 'error') {
    main.innerHTML = shell('Campanha indisponível', 'Confira o convite ou peça um novo link ao mestre.', '<button class="button button-outline" id="retryRoom">Tentar novamente</button>');
    $('#retryRoom').onclick = () => loadRoom(requestedInvite).catch(error => toast(error.message));
  }
}
const localRender = render;
render = function () { if (!onlineReady) return renderGate(); showWelcome = false; localRender(); };

function useRoom(result, expectedRole) {
  onlineInvite = result.state.room.invite;
  onlineRevision = result.revision;
  onlineBaseline = structuredClone(result.state);
  state = result.state;
  role = result.role || expectedRole;
  onlineReady = true;
  onlinePeople = [];
  showWelcome = false;
  if (role === 'jogador') { loginName = onlineUser.email; window.ownedIds = new Set(state.characters.map(c => c.id)); window.guestConnected = true; }
  else localStorage.setItem('arton-active-invite', onlineInvite);
  connection('Mesa na web', role === 'mestre' ? 'Campanha salva no servidor' : 'Ficha salva no servidor');
  saveLabel('● Salvo na web');
  render();
  applyOnlinePings();
  startPolling();
  startPresence();
}
function renderOnlinePresence() {
  if (!onlinePeople.length) return '<div class="presence-empty">Ninguém ativo no momento.</div>';
  return onlinePeople.map(person => `<div class="presence-person"><span class="presence-dot" aria-label="Online"></span><span class="presence-name">${esc(person.name)}</span><small>${person.role === 'mestre' ? 'Mestre' : 'Jogador'}${person.id === onlineUser?.id ? ' · você' : ''}</small></div>`).join('');
}
function updatePresenceView() {
  const list = $('#presenceList');
  if (list) list.innerHTML = renderOnlinePresence();
  const count = $('#presenceCount');
  if (count) count.textContent = onlinePeople.length ? `(${onlinePeople.length} online)` : '';
}
async function refreshPresence(heartbeat = false) {
  if (!onlineReady || !onlineUser || document.hidden || presenceBusy) return;
  presenceBusy = true;
  const invite = onlineInvite;
  try {
    const result = await api('rooms/' + encodeURIComponent(invite) + '/presence', heartbeat ? { method: 'POST' } : {});
    if (onlineReady && invite === onlineInvite) { onlinePeople = result.people || []; updatePresenceView(); }
  } catch { /* A lista será tentada novamente; salvar a campanha continua independente. */ }
  finally { presenceBusy = false; }
}
function startPresence() {
  clearInterval(presenceTimer);
  refreshPresence(true);
  let ticks = 0;
  presenceTimer = setInterval(() => { if (document.hidden || !onlineReady) return; ticks++; refreshPresence(ticks % 2 === 0); }, 10000);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && onlineReady) refreshPresence(true); });
function applyOnlinePings() {
  if (typeof clearMapPings !== 'function' || typeof showMapPing !== 'function') return;
  clearMapPings(state.room.map, null);
  for (const ping of state.mapPings || []) if (ping.map === state.room.map) showMapPing(ping);
}
async function loadRoom(invite) {
  onlineScreen = 'loading'; if (!onlineReady) render();
  const result = await api('rooms/' + encodeURIComponent(invite));
  if (isGuest && result.role === 'mestre') { const url = new URL(location.href); url.searchParams.delete('convite'); location.replace(url.href); return; }
  useRoom(result, result.role);
}
async function afterAuth() {
  if (isGuest) {
    try { await loadRoom(requestedInvite); } catch (error) { onlineScreen = 'error'; render(); toast(error.message); }
    return;
  }
  const result = await api('campaigns'); onlineCampaigns = result.campaigns || [];
  const last = localStorage.getItem('arton-active-invite');
  if (last && onlineCampaigns.some(c => c.invite === last)) { try { await loadRoom(last); return; } catch {} }
  onlineScreen = 'campaigns'; render();
}
async function bootOnline() {
  if (apiOrigin && !localStorage.getItem(tokenKey)) { onlineScreen = 'auth'; render(); return; }
  try { const result = await api('me'); onlineUser = result.user; loginName = onlineUser?.email || ''; if (onlineUser) await afterAuth(); else { onlineScreen = 'auth'; render(); } }
  catch (error) { onlineScreen = 'error'; render(); toast('Não foi possível conectar ao servidor.'); }
}

window.onlineSave = function () {
  if (!onlineReady || role !== 'mestre' || isGuest) return false;
  saveGeneration++;
  saveLabel('● Salvando na web...');
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flushSave, 200);
  return true;
};
async function flushSave() {
  if (saving || savedGeneration === saveGeneration || !onlineReady) return;
  saving = true;
  const generation = saveGeneration, snapshot = structuredClone(state);
  const before = new Map((onlineBaseline?.characters || []).map(c => [c.id, JSON.stringify(c)]));
  const changedCharacterIds = snapshot.characters.filter(c => before.get(c.id) !== JSON.stringify(c)).map(c => c.id);
  for (const c of onlineBaseline?.characters || []) if (!snapshot.characters.some(x => x.id === c.id)) changedCharacterIds.push(c.id);
  const beforeTokens = new Map((onlineBaseline?.tokens || []).map(t => [t.id, JSON.stringify(t)]));
  const changedTokenIds = snapshot.tokens.filter(t => beforeTokens.get(t.id) !== JSON.stringify(t)).map(t => t.id);
  const previousTokens = new Map((onlineBaseline?.tokens || []).map(t => [t.id, t]));
  const changedTokenFields = Object.fromEntries(snapshot.tokens.filter(t => changedTokenIds.includes(t.id)).map(t => [t.id, Object.keys(t).filter(key => key !== 'id' && JSON.stringify(t[key]) !== JSON.stringify(previousTokens.get(t.id)?.[key]))]));
  for (const t of onlineBaseline?.tokens || []) if (!snapshot.tokens.some(x => x.id === t.id)) changedTokenIds.push(t.id);
  try {
    const visibilityChanged = snapshot.room.mapHidden !== onlineBaseline?.room?.mapHidden;
    const musicChanged = JSON.stringify([snapshot.room.music,snapshot.room.musicTracks]) !== JSON.stringify([onlineBaseline?.room?.music,onlineBaseline?.room?.musicTracks]);
    const areasChanged = JSON.stringify(snapshot.room.lockedAreas||[]) !== JSON.stringify(onlineBaseline?.room?.lockedAreas||[]);
    const removedAreaIds=(onlineBaseline?.room?.lockedAreas||[]).filter(area=>!(snapshot.room.lockedAreas||[]).some(item=>item.id===area.id)).map(area=>area.id);
    const result = await api('rooms/' + encodeURIComponent(onlineInvite), { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ state: snapshot, baseRevision: onlineRevision, changedCharacterIds, changedTokenFields, changedTokenIds, visibilityChanged, musicChanged, areasChanged, removedAreaIds }) });
    onlineRevision = result.revision; onlineBaseline = structuredClone(result.state); savedGeneration = generation;
    if (saveGeneration === generation && !window.mapInteractionActive) { state = result.state; saveLabel('● Salvo na web'); if ($('#modalRoot')?.hidden && !document.activeElement?.matches('input,textarea')) render(); }
  } catch (error) { saveLabel('● Falha ao salvar na web'); toast(error.message); setTimeout(flushSave, 5000); }
  finally { saving = false; if (saveGeneration > savedGeneration && saveGeneration !== generation) setTimeout(flushSave, 100); }
}
// O botão Salvar só pode confirmar quando a revisão foi aceita pelo servidor.
window.confirmOnlineSave = async function () {
  clearTimeout(saveTimer);
  while (saving) await new Promise(resolve => setTimeout(resolve, 50));
  for (let attempt = 0; attempt < 3 && savedGeneration < saveGeneration; attempt++) {
    await flushSave();
    if (savedGeneration < saveGeneration) await new Promise(resolve => setTimeout(resolve, 350 * (attempt + 1)));
  }
  if (savedGeneration < saveGeneration) throw new Error('A alteração ainda não foi salva na web. Tente novamente.');
  return true;
};
let pollTimer;
let pendingGuestActions = 0;
function startPolling() { clearInterval(pollTimer); pollTimer = setInterval(pollRoom, 3000); }
async function pollRoom() {
  if (!onlineReady || document.hidden || saving || pendingGuestActions || window.mapInteractionActive || saveGeneration !== savedGeneration || !$('#modalRoot')?.hidden) return;
  try {
    const result = await api('rooms/' + encodeURIComponent(onlineInvite));
    if (saving || pendingGuestActions || window.mapInteractionActive || saveGeneration !== savedGeneration || !$('#modalRoot')?.hidden) return;
    if (result.revision <= onlineRevision) return;
    onlineRevision = result.revision; onlineBaseline = structuredClone(result.state); state = result.state;
    if (isGuest) window.ownedIds = new Set(state.characters.map(c => c.id));
    if (!document.activeElement?.matches('input,textarea')) { render(); applyOnlinePings(); }
  } catch (error) { saveLabel('● Sem conexão com o servidor'); }
}
async function sendGuestAsync(message) {
  if (!onlineReady || !isGuest || !onlineUser) throw Error('Entre na campanha para salvar.');
  pendingGuestActions++;
  saveLabel('● Salvando na web...');
  try {
  const result = await post('rooms/' + encodeURIComponent(onlineInvite) + '/action', message);
  if (window.mapInteractionActive) { saveLabel('● Salvo na web'); return true; }
  if (result.revision >= onlineRevision) {
    onlineRevision = result.revision; onlineBaseline = structuredClone(result.state); state = result.state;
    window.ownedIds = new Set(state.characters.map(c => c.id));
    if ($('#modalRoot')?.hidden && !document.activeElement?.matches('input,textarea')) { render(); applyOnlinePings(); }
  }
  saveLabel('● Salvo na web');
  return true;
  } finally { pendingGuestActions--; }
}
function sendGuest(message) {
  if (!onlineReady || !isGuest || !onlineUser) return false;
  sendGuestAsync(message).catch(error => { saveLabel('● Alteração não salva'); toast(error.message); });
  return true;
}
openInvite = function () {
  if (isGuest || role !== 'mestre') return;
  const url = new URL(location.href); url.searchParams.set('convite', onlineInvite); url.hash = 'mesa';
  modal('Convidar jogador', `<div class="callout">O jogador abre este link, entra com email e senha e pode editar sua ficha mesmo quando você fechar a página.</div><div class="field"><label for="inviteLink">Link do jogador</label><input id="inviteLink" readonly value="${esc(url.href)}"></div><div class="field"><label>Código da campanha</label><div class="code-field">${esc(onlineInvite)}</div></div>`, '<button class="button button-outline" id="closeInvite">Fechar</button><button class="button button-gold" id="copyInvite">Copiar link</button>');
  $('#closeInvite').onclick = closeModal;
  $('#copyInvite').onclick = async () => { try { await navigator.clipboard.writeText(url.href); toast('Link copiado.'); } catch { $('#inviteLink').select(); document.execCommand('copy'); toast('Link copiado.'); } };
};
$('#inviteButton').onclick = openInvite;
openRoomSettings = function () {
  if (role !== 'mestre') return;
  modal('Configurar campanha', `<div class="field"><label for="roomName">Nome da campanha</label><input id="roomName" maxlength="80" value="${esc(state.room.name)}"></div><div class="field"><label for="roomDescription">Descrição</label><textarea id="roomDescription">${esc(state.room.description || '')}</textarea></div><button class="plain-button" id="allCampaigns" type="button">Ver minhas campanhas</button>`, '<button class="button button-outline" id="cancelRoom">Cancelar</button><button class="button button-gold" id="saveRoom">Salvar</button>');
  $('#cancelRoom').onclick = closeModal;
  $('#saveRoom').onclick = async () => {
    state.room.name = $('#roomName').value.trim() || 'Campanha sem nome';
    state.room.description = $('#roomDescription').value;
    const button = $('#saveRoom'); button.disabled = true;
    save();
    try { await window.confirmOnlineSave(); closeModal(); render(); toast('Campanha salva na web.'); }
    catch (error) { button.disabled = false; toast(error.message); }
  };
  $('#allCampaigns').onclick = async () => { closeModal(); if (saveGeneration !== savedGeneration) await flushSave(); const result = await api('campaigns'); onlineCampaigns = result.campaigns || []; onlineReady = false; onlinePeople = []; clearInterval(presenceTimer); onlineScreen = 'campaigns'; render(); };
};
function broadcastCamera() { window.onlineSave?.(); }
rollDice = function () {
  const request = rollRequestFromUI();
  if (isGuest) { if (sendGuest({ type: 'roll', ...request })) $('#diceResult').textContent = 'Rolagem enviada. O resultado aparecerá no Registro.'; else toast('Entre na campanha para rolar.'); return; }
  const entry = makeRoll('Mestre', request, null); if (!entry) return toast('Rolagem inválida.');
  state.log.unshift(entry); state.log = state.log.slice(0, 30); save();
  $('#diceResult').textContent = `${displayPlayerName(entry.actor)}: ${entry.label} · ${entry.dice} ${signed(entry.bonus)} = ${entry.result}`;
  if (panelTab === 'registro') render();
};
bootOnline();
