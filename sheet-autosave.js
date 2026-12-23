/* Salva alterações da ficha sem fechar a edição e preserva a ordem das ações dos jogadores. */
const sendGuestBeforeQueue = sendGuestAsync;
let guestActionQueue = Promise.resolve();
sendGuestAsync = function(action) {
  const next = guestActionQueue.then(() => sendGuestBeforeQueue(action));
  guestActionQueue = next.catch(() => {});
  return next;
};

const openSheetBeforeAutosave = openSheet;
openSheet = function(characterId) {
  window.flushOpenSheetAutosave = null;
  openSheetBeforeAutosave(characterId);
  const form = $('#sheetForm');
  const saveButton = $('#saveSheet');
  if (!form || !saveButton || saveButton.hidden) return;
  const sheetId = form.dataset.characterId;
  if (isGuest && characterId && !window.ownedIds?.has(characterId)) return;
  let timer, draft = null, running = false, cancelled = false;
  const delay = 750;

  function snapshot() {
    if (!form.isConnected || !form.checkValidity() || !form.querySelector('#sheet-name')?.value.trim()) return null;
    const data = {...readSheet(form, sheetId), ...collectExtras(form)};
    data.portrait = form.querySelector('#characterPreview img')?.src || '';
    data.dead = role === 'mestre' ? Boolean(form.querySelector('#sheetDead')?.checked) : Boolean(state.characters.find(c => c.id === sheetId)?.dead);
    if (role === 'mestre') data.ownerUsername = form.querySelector('#sheetOwner')?.value || undefined;
    return data;
  }

  function schedule() {
    if (cancelled) return;
    const next = snapshot();
    if (!next) return;
    draft = next;
    clearTimeout(timer);
    timer = setTimeout(flush, delay);
  }

  async function flush() {
    if (running) {
      while (running) await new Promise(resolve => setTimeout(resolve, 50));
      return draft ? flush() : true;
    }
    if (cancelled || !draft) return true;
    running = true;
    clearTimeout(timer);
    let sending = null;
    try {
      while (draft && !cancelled) {
        const data = draft;
        draft = null;
        sending = data;
        if (isGuest) await sendGuestAsync({type:'character-save', character:data});
        else {
          const live = state.characters.find(c => c.id === sheetId);
          if (live) Object.assign(live, data);
          else state.characters.push(data);
          save();
          await window.confirmOnlineSave();
        }
        sending = null;
      }
    } catch (error) {
      draft ||= sending;
      toast('Falha ao salvar a ficha: ' + error.message);
      saveLabel('● Falha ao salvar na web');
      return false;
    } finally {
      running = false;
      if (draft && !cancelled) timer = setTimeout(flush, 5000);
    }
    return true;
  }

  form.addEventListener('input', schedule);
  window.flushOpenSheetAutosave = async () => { schedule(); return flush(); };
  form.addEventListener('change', event => {
    schedule();
    if (event.target.id === 'sheetDead') {
      const live = state.characters.find(c => c.id === sheetId);
      if (live) live.dead = event.target.checked;
      render();
    }
  });
  form.addEventListener('click', event => {
    if (event.target.matches('[data-add-extra],.remove-extra')) setTimeout(schedule, 0);
  });
  const portrait = form.querySelector('#characterPreview');
  if (portrait) new MutationObserver(schedule).observe(portrait, {childList:true,subtree:true,attributes:true,attributeFilter:['src']});
  $('#deleteSheet')?.addEventListener('click', () => {cancelled = true;draft = null;clearTimeout(timer)}, {capture:true});
  saveButton.onclick = async () => {
    if (!form.reportValidity()) return;
    schedule();
    saveButton.disabled = true;
    const saved = await flush();
    if (!saved || draft || cancelled) {saveButton.disabled = false;return}
    closeModal();
    render();
    toast('Ficha salva na web.');
  };
};
