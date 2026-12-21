/* Sessão ao vivo: o navegador do mestre guarda a campanha e valida jogadores. */
let hostPeer=null, guestPeer=null, guestConnection=null;
const hostConnections=new Set();
let loginName='';
window.guestConnected=false;
window.ownedIds=new Set();

function roomPeerId(){return 'arton-'+state.room.invite.toLowerCase()}
function liveStatus(label,detail){
  const el=$('#connectionLabel');if(el)el.innerHTML=`${esc(label)}<br><small>${esc(detail)}</small>`;
  const modalLabel=$('#inviteLiveStatus');if(modalLabel)modalLabel.textContent=label+' — '+detail;
}
function safeName(value){return String(value||'').trim().toLowerCase().replace(/\s+/g,' ').slice(0,30)}
function validName(value){return /^[a-zà-ú0-9][a-zà-ú0-9 _.-]{2,29}$/i.test(value)}
function publicState(username){
  const characters=state.characters.filter(c=>c.ownerUsername===username).map(c=>{const copy={...c};delete copy.ownerUsername;return copy});
  const tokens=state.room.mapHidden?[]:state.tokens.map(t=>{
    const c=state.characters.find(x=>x.id===t.characterId)||state.creatures.find(x=>x.id===t.creatureId);
    return {...t,name:c?.name||t.name||'NPC',portrait:portraitOk(c?.portrait)?c.portrait:''};
  });
  return {version:1,room:{name:state.room.name,invite:state.room.invite,map:state.room.mapHidden?'dungeon':state.room.map,mapHidden:state.room.mapHidden,description:state.room.description,customMap:state.room.mapHidden?'':state.room.customMap||'',createdMap:!state.room.mapHidden&&state.room.map==='created'?{name:state.room.createdMap?.name||'Mapa criado',data:state.room.createdMap?.data||''}:null,camera:state.room.camera||{scale:1,x:0,y:0},mapMarks:state.room.mapHidden?{}:state.room.mapMarks||{}},characters,creatures:[],tokens,notes:'',sharedNotes:state.sharedNotes||[],log:state.log.slice(0,20)};
}
function sendSnapshot(conn){if(conn.open&&conn.userName)conn.send({type:'snapshot',state:publicState(conn.userName)})}
function broadcastState(){if(isGuest)return;if(hostPeer&&!hostPeer.destroyed&&hostPeer.id!==roomPeerId()){hostPeer.destroy();hostPeer=null;hostConnections.clear();startHost();return}hostConnections.forEach(conn=>{try{sendSnapshot(conn)}catch(e){console.warn('Falha ao enviar estado',e)}})}
function broadcastCamera(){
  if(isGuest||state.room.mapHidden)return;
  const message={type:'map-camera',map:state.room.map,camera:state.room.camera};
  hostConnections.forEach(conn=>{if(conn.open&&conn.userName)conn.send(message)});
}

async function passwordHash(password,salt){
  const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:Uint8Array.from(salt.match(/../g).map(x=>parseInt(x,16))),iterations:120000,hash:'SHA-256'},key,256);
  return Array.from(new Uint8Array(bits),b=>b.toString(16).padStart(2,'0')).join('');
}
function equalHash(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0}
function randomSalt(){const b=new Uint8Array(16);crypto.getRandomValues(b);return Array.from(b,x=>x.toString(16).padStart(2,'0')).join('')}

function startHost(){
  if(isGuest)return;
  if(!window.Peer){liveStatus('Sem conexão','Biblioteca de sessão indisponível');toast('Não foi possível carregar a conexão. Verifique a internet.');return}
  const wanted=roomPeerId();
  if(hostPeer&&!hostPeer.destroyed&&hostPeer.id===wanted){liveStatus('Mesa online',`${hostConnections.size} conexão(ões) abertas`);return}
  if(hostPeer&&!hostPeer.destroyed)hostPeer.destroy();hostConnections.clear();
  liveStatus('Conectando','Abrindo sala ao vivo');
  hostPeer=new Peer(wanted);
  hostPeer.on('open',()=>{liveStatus('Mesa online','Mantenha esta aba aberta');toast('Mesa online. O convite já pode ser enviado.')});
  hostPeer.on('connection',conn=>{
    hostConnections.add(conn);
    conn.on('open',()=>{conn.send({type:'hello',roomName:state.room.name});liveStatus('Mesa online',`${hostConnections.size} conexão(ões) abertas`)});
    conn.on('data',async message=>{
      if(!message||typeof message!=='object')return;
      if(message.type==='register'||message.type==='login'){
        const username=safeName(message.username),password=String(message.password||'');
        if(!validName(username)||password.length<6||password.length>100){conn.send({type:'auth-error',message:'Use um nome de 3 a 30 caracteres e senha de pelo menos 6 caracteres.'});return}
        state.users ||= [];
        let user=state.users.find(x=>x.username===username);
        if(message.type==='register'){
          if(user){conn.send({type:'auth-error',message:'Esse nome já existe. Entre com a senha cadastrada.'});return}
          const salt=randomSalt();user={username,salt,hash:await passwordHash(password,salt)};state.users.push(user);save();
        }else{
          if(!user||!equalHash(await passwordHash(password,user.salt),user.hash)){conn.send({type:'auth-error',message:'Usuário ou senha incorretos.'});return}
        }
        conn.userName=username;conn.send({type:'auth-ok',username});sendSnapshot(conn);return;
      }
      if(!conn.userName)return;
      if(message.type==='shared-note'){
        if(typeof handleGuestNote==='function')handleGuestNote(conn,message);
        return;
      }
      if(message.type==='map-ping'){
        if(typeof handleGuestPing==='function')handleGuestPing(conn,message);
        return;
      }
      if(message.type==='map-ping-clear'){
        if(typeof handleGuestPingClear==='function')handleGuestPingClear(conn);
        return;
      }
      if(message.type==='character-save'){
        const raw=message.character;if(!raw||JSON.stringify(raw).length>500000||typeof raw.name!=='string'||raw.name.length>80||!raw.attrs||!ATTRS.every(([k])=>Number.isFinite(Number(raw.attrs[k]))))return;
        let existing=state.characters.find(c=>c.id===raw.id);
        if(existing&&existing.ownerUsername!==conn.userName)return;
        const clean=defaultCharacter();
        for(const key of ['name','player','race','className','alignment','deity','speed','notes'])clean[key]=String(raw[key]||'').slice(0,key==='notes'?2000:100);
        for(const key of ['level','hp','hpMax','mp','mpMax','armor','shield','sizeBonus','caOther','fortOther','refOther','willOther'])clean[key]=num(raw[key]);
        clean.level=Math.max(1,Math.min(100,clean.level));clean.attrs=Object.fromEntries(ATTRS.map(([key])=>[key,num(raw.attrs[key],10)]));clean.portrait=portraitOk(raw.portrait)?raw.portrait:'';
        Object.assign(clean,sanitizeExtras(raw));
        clean.id=existing?.id||id();clean.ownerUsername=conn.userName;clean.dead=Boolean(existing?.dead);
        if(existing)Object.assign(existing,clean);else state.characters.push(clean);
        save();return;
      }
      if(message.type==='roll'){
        const entry=makeRoll(conn.userName,message,conn.userName);if(!entry)return;
        state.log.unshift(entry);state.log=state.log.slice(0,30);save();
      }
      if(message.type==='cast-spell'){
        const character=state.characters.find(c=>c.id===message.characterId&&c.ownerUsername===conn.userName);
        if(!character||!Number.isInteger(message.spellIndex))return;
        performSpellCast(character,message.spellIndex,conn.userName);
      }
    });
    conn.on('close',()=>{hostConnections.delete(conn);liveStatus('Mesa online',`${hostConnections.size} conexão(ões) abertas`)});
    conn.on('error',()=>hostConnections.delete(conn));
  });
  hostPeer.on('error',error=>{liveStatus('Sala indisponível',error.type==='unavailable-id'?'Já está aberta em outra aba':'Verifique a internet');console.warn('PeerJS',error)});
  hostPeer.on('disconnected',()=>{liveStatus('Reconectando','Aguardando rede');try{hostPeer.reconnect()}catch{}});
}

function joinMessage(message){const el=$('#joinMessage');if(el)el.textContent=message;liveStatus('Convite de jogador',message)}
function startGuest(force=false){
  if(!isGuest)return;
  if(!window.Peer){joinMessage('Não foi possível carregar a conexão. Verifique a internet e tente novamente.');return}
  if(guestPeer&&!force)return;
  if(guestPeer&&!guestPeer.destroyed)guestPeer.destroy();guestConnection=null;window.guestConnected=false;loginName='';render();
  joinMessage('Procurando a mesa do mestre...');
  guestPeer=new Peer();
  guestPeer.on('open',()=>{
    guestConnection=guestPeer.connect('arton-'+requestedInvite.toLowerCase(),{reliable:true});
    guestConnection.on('open',()=>joinMessage('Conectado. Informe seu usuário e senha para entrar.'));
    guestConnection.on('data',message=>{
      if(!message||typeof message!=='object')return;
      if(message.type==='hello'){showLogin(message.roomName);return}
      if(message.type==='auth-error'){const label=$('#loginError');if(label)label.textContent=message.message;toast(message.message);return}
      if(message.type==='auth-ok'){loginName=message.username;liveStatus('Conectado',`Jogador: ${loginName}`);return}
      if(message.type==='snapshot'&&loginName&&message.state?.room){
        state=message.state;state.creatures=[];state.notes='';window.ownedIds=new Set(state.characters.map(c=>c.id));window.guestConnected=true;role='jogador';render();
      }
      if(message.type==='shared-notes'&&loginName){
        state.sharedNotes=Array.isArray(message.notes)?message.notes:[];
        if(typeof refreshSharedNotes==='function')refreshSharedNotes();
      }
      if(message.type==='map-ping'&&loginName&&typeof showMapPing==='function'){
        showMapPing(message.ping);
      }
      if(message.type==='map-ping-clear'&&loginName&&typeof clearMapPings==='function'){
        clearMapPings(message.map,message.author);
      }
      if(message.type==='map-camera'&&loginName&&typeof applyRemoteMapCamera==='function'){
        applyRemoteMapCamera(message.camera,message.map);
      }
    });
    guestConnection.on('close',()=>{guestConnection=null;window.guestConnected=false;render();joinMessage('A mesa do mestre foi desconectada. Peça para ele manter a aba aberta.')});
    guestConnection.on('error',()=>joinMessage('Não foi possível completar a ligação. Tente novamente.'));
  });
  guestPeer.on('error',error=>{joinMessage(error.type==='peer-unavailable'?'A mesa do mestre está offline. Peça para ele abrir o site e tente novamente.':'Falha na conexão. Tente novamente.');console.warn('PeerJS',error)});
}
function sendGuest(message){if(!guestConnection?.open||!loginName)return false;guestConnection.send(message);return true}
function showLogin(roomName){
  const main=$('#mainContent');main.innerHTML=`<div class="page"><div class="join-state"><span class="eyebrow">Convite de jogador</span><h1>${esc(roomName)}</h1><p>Informe seu usuário e senha. Se for sua primeira visita, crie seu acesso.</p><form id="loginForm"><div class="field"><label for="loginUser">Nome de usuário</label><input id="loginUser" autocomplete="username" maxlength="30" required></div><div class="field"><label for="loginPassword">Senha</label><input id="loginPassword" type="password" autocomplete="current-password" minlength="6" required></div><p id="loginError" class="form-error" role="alert"></p><div class="card-actions"><button type="submit" class="button button-gold" id="loginSubmit">Entrar</button><button type="button" class="button button-outline" id="registerSubmit">Criar acesso</button></div></form><p class="field-help">A senha é verificada na mesa do mestre e não aparece para outros jogadores. O mestre precisa manter esta página aberta.</p></div></div>`;
  const send=kind=>{const form=$('#loginForm');if(!form.reportValidity())return;const username=$('#loginUser').value.trim(),password=$('#loginPassword').value;guestConnection.send({type:kind,username,password});$('#loginError').textContent='Validando acesso...'};
  $('#loginForm').onsubmit=e=>{e.preventDefault();send('login')};$('#registerSubmit').onclick=()=>send('register');$('#loginUser').focus();
}

openInvite=function(){if(isGuest||role!=='mestre')return;const url=new URL(location.href);url.searchParams.set('convite',state.room.invite);url.hash='mesa';const shareable=/^https?:$/.test(location.protocol);
  modal('Convidar jogador',`<div class="callout ${shareable?'':'warn'}">${shareable?'Mantenha esta aba aberta enquanto o grupo joga. Cada jogador criará usuário e senha ao entrar.':'Publique o site no GitHub Pages e abra o endereço publicado para gerar um convite que funcione em outro computador.'}</div><div class="field"><label>Estado da sessão</label><div class="code-field" id="inviteLiveStatus">Conectando...</div></div><div class="field"><label>Código da sala</label><div class="code-field">${esc(state.room.invite)}</div></div><div class="field"><label for="inviteLink">Link do jogador</label><input id="inviteLink" value="${esc(url.href)}" readonly></div>`,`<button class="button button-outline" id="closeInvite">Fechar</button><button class="button button-gold" id="copyInvite" ${shareable?'':'disabled'}>Copiar convite</button>`);
  $('#closeInvite').onclick=closeModal;$('#copyInvite').onclick=async()=>{try{await navigator.clipboard.writeText(url.href);toast('Convite copiado.')}catch{const input=$('#inviteLink');input.select();document.execCommand('copy');toast('Convite copiado.')}};
  startHost();
};
$('#inviteButton').onclick=openInvite;

rollDice=function(){const request=rollRequestFromUI();if(isGuest){if(sendGuest({type:'roll',...request}))$('#diceResult').textContent='Rolagem enviada. O resultado aparecerá no Registro.';else toast('Sem conexão com o mestre.');return}const entry=makeRoll('Mestre',request,null);if(!entry)return toast('Escolha uma rolagem válida. Confira o dano da arma.');state.log.unshift(entry);state.log=state.log.slice(0,30);save();$('#diceResult').innerHTML=`<strong>${esc(entry.actor)}${entry.characterName?' · '+esc(entry.characterName):''}: ${esc(entry.label)} · ${esc(entry.dice)} ${signed(entry.bonus)} = ${entry.result}</strong>`;if(panelTab==='registro')render()};

if(isGuest)startGuest();else if(!showWelcome)startHost();
