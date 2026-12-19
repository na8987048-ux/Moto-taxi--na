const SUPABASE_URL = 'https://aonabgrffcqbmjctaygp.supabase.co';
const SUPABASE_KEY = 'sb_publishable_QVAQeE3VE6mBLVaNN5vyHQ_0ETZ0wi_';

const { createClient } = supabase;
const sb = createClient(SUPABASE_URL, SUPABASE_KEY);

let usuarioAtual = null;
let perfilAtual = null;
let configApp = { tarifa_base: 300, preco_km: 250, telefone_apoio: '+244 900 000 000' };

let mapCliente = null, mkCliOrigem = null, mkCliDestino = null, mkCliMotorista = null, linhaCliRota = null;
let cliOrigem = [-8.8390, 13.2894], cliDestino = null, cliModoMapa = 'destino', cliDistKm = 0, cliPrecoEst = 0;
let mapMotorista = null, mkMotEu = null, mkMotCli = null, gpsWatchId = null;
let motCorridasRecusadas = new Set();
let corridaAvaliarId = null, notaSelecionada = 5, canalRealtime = null, corridaAtivaClienteObj = null;

function esc(str) {
  return String(str || '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
}
function avisar(msg, notificar = false) {
  const t = document.getElementById('toast');
  t.innerText = msg; t.classList.remove('hidden');
  setTimeout(() => t.classList.add('hidden'), 4000);
  if (navigator.vibrate) navigator.vibrate([150, 80, 150]);
  if (notificar && 'Notification' in window && Notification.permission === 'granted') {
    new Notification('Moto Táxi N.A', { body: msg });
  }
}
function avatarPadrao(nome) {
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(nome || 'NA')}&background=f59e0b&color=111827&bold=true`;
}
function badgeEstado(est) {
  const m = {
    pendente: ['b-pendente', '⏳ Pendente'],
    aceite: ['b-aceite', '✅ Motorista a caminho'],
    em_andamento: ['b-andamento', '🏍️ Em andamento'],
    concluida: ['b-concluida', '🏁 Concluída'],
    cancelada: ['b-cancelada', '❌ Cancelada']
  };
  const i = m[est] || ['b-pendente', est];
  return `<span class="badge ${i[0]}">${i[1]}</span>`;
}

window.addEventListener('DOMContentLoaded', async () => {
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(()=>{});
  const { data } = await sb.from('configuracoes').select('*').eq('id', 1).maybeSingle();
  if (data) configApp = data;
  const { data: { session } } = await sb.auth.getSession();
  if (session) await iniciarSessaoUsuario(session.user);
});

function mudarAuthTab(aba, btn) {
  document.querySelectorAll('#authScreen .tab-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  document.getElementById('formLogin').classList.toggle('hidden', aba !== 'login');
  document.getElementById('formRegisto').classList.toggle('hidden', aba !== 'registo');
  document.getElementById('formRecuperar').classList.toggle('hidden', aba !== 'recuperar');
}
function toggleCamposMotorista() {
  document.getElementById('camposMotoristaReg').classList.toggle('hidden', document.getElementById('regTipo').value !== 'motorista');
}
async function uploadFotoPerfil(userId, file) {
  if (!file) return null;
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
  const caminho = `${userId}/${Date.now()}.${ext}`;
  const { error } = await sb.storage.from('avatars').upload(caminho, file, { upsert: true });
  if (error) return null;
  return sb.storage.from('avatars').getPublicUrl(caminho).data.publicUrl;
}
async function criarConta() {
  const tipo = document.getElementById('regTipo').value;
  const nome = document.getElementById('regNome').value.trim();
  const telefone = document.getElementById('regTelefone').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const senha = document.getElementById('regSenha').value;
  const fotoFile = document.getElementById('regFoto').files[0];
  const motoModelo = document.getElementById('regMotoModelo').value.trim();
  const motoMatricula = document.getElementById('regMotoMatricula').value.trim();

  if (!nome || !telefone || !email || senha.length < 6) return avisar('Preencha nome, telefone, e-mail e senha (mín. 6).');
  if (tipo === 'motorista' && (!motoModelo || !motoMatricula)) return avisar('Informe os dados e matrícula da motorizada.');

  avisar('Criando conta...');
  const { data, error } = await sb.auth.signUp({ email, password: senha });
  if (error) return avisar('Erro: ' + error.message);
  if (!data.session) return avisar('Desative "Confirm email" no Supabase Authentication.');

  const fotoUrl = await uploadFotoPerfil(data.user.id, fotoFile);
  const { error: errP } = await sb.from('perfis').upsert({
    id: data.user.id, email, nome_completo: nome, telefone, foto_url: fotoUrl, tipo,
    moto_modelo: tipo === 'motorista' ? motoModelo : null,
    moto_matricula: tipo === 'motorista' ? motoMatricula : null,
    aprovado: tipo === 'cliente'
  });
  if (errP) return avisar('Erro ao guardar perfil: ' + errP.message);
  avisar('✅ Conta criada com sucesso!');
  await iniciarSessaoUsuario(data.user);
}
async function fazerLogin() {
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginSenha').value;
  if (!email || !password) return avisar('Informe e-mail e palavra-passe.');
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return avisar('E-mail ou senha incorretos.');
  await iniciarSessaoUsuario(data.user);
}
async function recuperarSenha() {
  const email = document.getElementById('recEmail').value.trim();
  if (!email) return avisar('Digite o seu e-mail.');
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: window.location.href });
  if (error) return avisar('Erro: ' + error.message);
  avisar('📧 Link de recuperação enviado para o seu e-mail!');
}
async function sairConta() {
  if (gpsWatchId) navigator.geolocation.clearWatch(gpsWatchId);
  sb.removeAllChannels();
  await sb.auth.signOut();
  location.reload();
}
async function iniciarSessaoUsuario(user) {
  usuarioAtual = user;
  const { data: perfil, error } = await sb.from('perfis').select('*').eq('id', user.id).maybeSingle();
  if (error || !perfil) return avisar('Perfil não encontrado.');
  if (perfil.bloqueado) { await sb.auth.signOut(); return avisar('⛔ Conta bloqueada pelo administrador.'); }

  perfilAtual = perfil;
  document.getElementById('authScreen').classList.add('hidden');
  document.getElementById('headerUser').classList.remove('hidden');
  document.getElementById('headerNome').innerText = perfil.nome_completo.split(' ')[0];
  document.getElementById('headerAvatar').src = perfil.foto_url || avatarPadrao(perfil.nome_completo);

  if (perfil.tipo === 'cliente') iniciarCliente();
  else if (perfil.tipo === 'motorista') iniciarMotorista();
  else if (perfil.tipo === 'admin') iniciarAdmin();
  iniciarRealtime();
}

function iniciarRealtime() {
  sb.removeAllChannels();
  canalRealtime = sb.channel('mudancas-globais')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'corridas' }, payload => {
      const c = payload.new; if (!c) return;
      if (perfilAtual.tipo === 'cliente' && c.cliente_id === usuarioAtual.id) {
        if (payload.eventType === 'UPDATE') {
          if (c.estado === 'aceite') avisar('🏍️ Motorista a caminho!', true);
          if (c.estado === 'em_andamento') avisar('🚀 Corrida iniciada!', true);
          if (c.estado === 'concluida') avisar('🏁 Corrida concluída! Avalie o serviço.', true);
        }
        carregarEstadoCliente();
      }
      if (perfilAtual.tipo === 'motorista') {
        if (payload.eventType === 'INSERT' && c.estado === 'pendente' && perfilAtual.disponivel && perfilAtual.aprovado) {
          avisar('🔔 Nova solicitação de Moto Táxi!', true);
        }
        carregarEstadoMotorista();
      }
      if (perfilAtual.tipo === 'admin') adminCarregarDados();
    })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'perfis' }, () => {
      if (perfilAtual.tipo === 'cliente') atualizarPinMotoristaNoMapaCliente();
    }).subscribe();
}

function renderizarPerfil(cid) {
  const p = perfilAtual;
  document.getElementById(cid).innerHTML = `
    <div class="card" style="text-align:center;">
      <img src="${esc(p.foto_url || avatarPadrao(p.nome_completo))}" class="avatar-lg" />
      <h3 style="justify-content:center; margin-top:8px;">${esc(p.nome_completo)}</h3>
      <span class="badge b-aceite">${p.tipo.toUpperCase()}</span>
      <p style="font-size:13px; color:var(--cinza); margin-top:6px;">${esc(p.email)}</p>
    </div>
    <div class="card">
      <h3>✏️ Editar Perfil</h3>
      <label>Nome Completo</label><input type="text" id="editNome_${cid}" value="${esc(p.nome_completo)}" />
      <label>Telefone</label><input type="tel" id="editTel_${cid}" value="${esc(p.telefone)}" />
      <label>Atualizar Fotografia</label><input type="file" id="editFoto_${cid}" accept="image/*" />
      ${p.tipo === 'motorista' ? `
        <label>Dados da Motorizada</label><input type="text" id="editMotoMod_${cid}" value="${esc(p.moto_modelo)}" />
        <label>Matrícula / ID</label><input type="text" id="editMotoMat_${cid}" value="${esc(p.moto_matricula)}" />
      ` : ''}
      <button class="btn btn-primary" onclick="salvarPerfil('${cid}')">Guardar Alterações</button>
      <button class="btn btn-red" onclick="sairConta()">🚪 Terminar Sessão</button>
    </div>`;
}
async function salvarPerfil(cid) {
  const upd = {
    nome_completo: document.getElementById(`editNome_${cid}`).value.trim(),
    telefone: document.getElementById(`editTel_${cid}`).value.trim()
  };
  if (perfilAtual.tipo === 'motorista') {
    upd.moto_modelo = document.getElementById(`editMotoMod_${cid}`).value.trim();
    upd.moto_matricula = document.getElementById(`editMotoMat_${cid}`).value.trim();
  }
  const f = document.getElementById(`editFoto_${cid}`).files[0];
  if (f) { const u = await uploadFotoPerfil(usuarioAtual.id, f); if (u) upd.foto_url = u; }
  const { error } = await sb.from('perfis').update(upd).eq('id', usuarioAtual.id);
  if (error) return avisar('Erro: ' + error.message);
  Object.assign(perfilAtual, upd);
  document.getElementById('headerNome').innerText = perfilAtual.nome_completo.split(' ')[0];
  if (upd.foto_url) document.getElementById('headerAvatar').src = upd.foto_url;
  renderizarPerfil(cid); avisar('✅ Perfil atualizado!');
}
function renderizarApoio(cid) {
  const tel = configApp.telefone_apoio || '+244 900 000 000';
  document.getElementById(cid).innerHTML = `
    <div class="card">
      <h3>🎧 Apoio ao Cliente — Moto Táxi N.A</h3>
      <p style="font-size:14px; color:#374151;">Precisa de ajuda? Fale com a nossa equipa:</p>
      <a href="tel:${esc(tel)}" class="btn btn-green" style="text-decoration:none;">📞 Ligar: ${esc(tel)}</a>
      <a href="https://wa.me/${esc(tel.replace(/\D/g,''))}" target="_blank" class="btn btn-dark" style="text-decoration:none;">💬 WhatsApp</a>
    </div>`;
}
function abrirPerfilRapido() {
  if (perfilAtual.tipo === 'cliente') mudarAbaCliente('perfil');
  else if (perfilAtual.tipo === 'motorista') mudarAbaMotorista('perfil');
  else if (perfilAtual.tipo === 'admin') mudarAbaAdmin('perfil');
}

// === CLIENTE ===
function iniciarCliente() {
  document.getElementById('clienteApp').classList.remove('hidden');
  renderizarPerfil('cliTabPerfil'); renderizarApoio('cliTabApoio');
  setTimeout(() => {
    mapCliente = L.map('mapCliente', { zoomControl: false }).setView(cliOrigem, 15);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(mapCliente);
    const icoO = L.divIcon({ className:'custom-icon', html:'📍', iconSize:[30,30], iconAnchor:[15,30] });
    const icoD = L.divIcon({ className:'custom-icon', html:'🏁', iconSize:[30,30], iconAnchor:[15,30] });
    mkCliOrigem = L.marker(cliOrigem, { icon: icoO }).addTo(mapCliente);
    mapCliente.on('click', (e) => {
      if (cliModoMapa === 'origem') {
        cliOrigem = [e.latlng.lat, e.latlng.lng]; mkCliOrigem.setLatLng(cliOrigem);
        document.getElementById('cliOrigemTexto').value = `Partida (${cliOrigem[0].toFixed(4)}, ${cliOrigem[1].toFixed(4)})`;
      } else {
        cliDestino = [e.latlng.lat, e.latlng.lng];
        if (mkCliDestino) mkCliDestino.setLatLng(cliDestino); else mkCliDestino = L.marker(cliDestino, { icon: icoD }).addTo(mapCliente);
        document.getElementById('cliDestinoTexto').value = `Destino (${cliDestino[0].toFixed(4)}, ${cliDestino[1].toFixed(4)})`;
      }
      if (cliDestino) calcularRotaCliente();
    });
    usarMeuGPSCliente(); carregarEstadoCliente();
  }, 150);
}
function focarSolicitacao() { mudarAbaCliente('pedir'); document.getElementById('cliCardMapa').scrollIntoView({ behavior: 'smooth' }); }
function mudarAbaCliente(aba, btn) {
  ['cliTabPedir','cliTabCorridas','cliTabPerfil','cliTabApoio'].forEach(id => document.getElementById(id).classList.add('hidden'));
  document.getElementById({ pedir:'cliTabPedir', corridas:'cliTabCorridas', perfil:'cliTabPerfil', apoio:'cliTabApoio' }[aba]).classList.remove('hidden');
  if (btn) { document.querySelectorAll('#clienteApp .nav-item').forEach(b => b.classList.remove('active')); btn.classList.add('active'); }
  if (aba === 'pedir' && mapCliente) setTimeout(() => mapCliente.invalidateSize(), 150);
  if (aba === 'corridas') carregarEstadoCliente();
}
function definirModoMapa(m) {
  cliModoMapa = m;
  document.getElementById('cliMapaDica').innerHTML = m === 'origem' ? 'Toque no mapa para marcar a <strong>Partida</strong>.' : 'Toque no mapa para marcar o <strong>Destino</strong>.';
}
function usarMeuGPSCliente() {
  if (!navigator.geolocation) return avisar('GPS indisponível.');
  navigator.geolocation.getCurrentPosition(pos => {
    cliOrigem = [pos.coords.latitude, pos.coords.longitude];
    if (mkCliOrigem) mkCliOrigem.setLatLng(cliOrigem);
    if (mapCliente) mapCliente.setView(cliOrigem, 16);
    document.getElementById('cliOrigemTexto').value = 'Minha localização GPS';
    if (cliDestino) calcularRotaCliente();
  }, () => avisar('Ative o GPS do telemóvel.'), { enableHighAccuracy: true });
}
async function calcularRotaCliente() {
  try {
    const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${cliOrigem[1]},${cliOrigem[0]};${cliDestino[1]},${cliDestino[0]}?overview=full&geometries=geojson`);
    const d = await res.json();
    if (linhaCliRota) mapCliente.removeLayer(linhaCliRota);
    if (d.routes && d.routes.length > 0) {
      cliDistKm = +(d.routes[0].distance / 1000).toFixed(2);
      linhaCliRota = L.geoJSON(d.routes[0].geometry, { style: { color: '#2563eb', weight: 5 } }).addTo(mapCliente);
      mapCliente.fitBounds(linhaCliRota.getBounds(), { padding: [30, 30] });
    } else {
      cliDistKm = +(mapCliente.distance(cliOrigem, cliDestino) / 1000).toFixed(2);
    }
  } catch { cliDistKm = +(mapCliente.distance(cliOrigem, cliDestino) / 1000).toFixed(2); }
  cliPrecoEst = Math.round(Number(configApp.tarifa_base) + (cliDistKm * Number(configApp.preco_km)));
  document.getElementById('cliDistTxt').innerText = `${cliDistKm} km`;
  document.getElementById('cliPrecoTxt').innerText = `${cliPrecoEst} Kz`;
  document.getElementById('btnSolicitarCorrida').disabled = false;
}
async function solicitarCorrida() {
  if (!cliDestino) return avisar('Escolha o destino no mapa.');
  const { error } = await sb.from('corridas').insert({
    cliente_id: usuarioAtual.id, origem_texto: document.getElementById('cliOrigemTexto').value.trim() || 'GPS',
    origem_lat: cliOrigem[0], origem_lng: cliOrigem[1],
    destino_texto: document.getElementById('cliDestinoTexto').value.trim() || 'Destino',
    destino_lat: cliDestino[0], destino_lng: cliDestino[1],
    distancia_km: cliDistKm, preco_estimado: cliPrecoEst,
    metodo_pagamento: document.getElementById('cliPagamento').value, estado: 'pendente'
  });
  if (error) return avisar('Erro: ' + error.message);
  avisar('🚀 Pedido enviado!'); carregarEstadoCliente();
}
async function carregarEstadoCliente() {
  const { data } = await sb.from('corridas').select('*, motorista:motorista_id(nome_completo, telefone, foto_url, moto_modelo, moto_matricula, lat, lng)').eq('cliente_id', usuarioAtual.id).order('criado_em', { ascending: false });
  const lista = data || [], ativa = lista.find(c => ['pendente', 'aceite', 'em_andamento'].includes(c.estado));
  corridaAtivaClienteObj = ativa || null;
  const box = document.getElementById('cliCorridaAtivaBox');
  if (ativa) {
    box.classList.remove('hidden'); const m = ativa.motorista;
    box.innerHTML = `<div style="display:flex;justify-content:space-between;"><strong>Corrida Atual</strong>${badgeEstado(ativa.estado)}</div>
      <p style="font-size:13px;margin-top:8px;">📍 ${esc(ativa.origem_texto)} → 🏁 ${esc(ativa.destino_texto)}<br>💰 <strong>${ativa.preco_estimado} Kz</strong> (${ativa.distancia_km} km)</p>
      ${m ? `<div style="display:flex;gap:10px;background:#f9fafb;padding:10px;border-radius:10px;margin-top:8px;">
        <img src="${esc(m.foto_url || avatarPadrao(m.nome_completo))}" class="avatar-sm" style="width:44px;height:44px;" />
        <div style="font-size:13px;"><strong>${esc(m.nome_completo)}</strong><br>🏍️ ${esc(m.moto_modelo)} • <strong>${esc(m.moto_matricula)}</strong><br>📞 <a href="tel:${esc(m.telefone)}">${esc(m.telefone)}</a></div>
      </div>` : '<p style="font-size:12px;color:#92400e;">Aguardando mototaxista...</p>'}
      ${ativa.estado === 'pendente' ? `<button class="btn btn-sm btn-red" onclick="cancelarCorridaCliente('${ativa.id}')">Cancelar</button>` : ''}`;
    atualizarPinMotoristaNoMapaCliente();
  } else {
    box.classList.add('hidden');
    if (mkCliMotorista && mapCliente) { mapCliente.removeLayer(mkCliMotorista); mkCliMotorista = null; }
  }
  document.getElementById('cliListaCorridas').innerHTML = lista.length === 0 ? '<p style="font-size:13px;color:var(--cinza);">Sem viagens.</p>' : lista.map(c => `
    <div style="border-bottom:1px solid #e5e7eb;padding:10px 0;">
      <div style="display:flex;justify-content:space-between;"><strong>${c.preco_estimado} Kz</strong>${badgeEstado(c.estado)}</div>
      <div style="font-size:12px;color:#4b5563;">${esc(c.origem_texto)} → ${esc(c.destino_texto)}</div>
      ${c.estado === 'concluida' && !c.avaliacao ? `<button class="btn btn-sm btn-primary" onclick="abrirModalAvaliacao('${c.id}')">⭐ Avaliar</button>` : c.avaliacao ? `<div style="font-size:12px;color:#d97706;">${'★'.repeat(c.avaliacao)}</div>` : ''}
    </div>`).join('');
}
async function atualizarPinMotoristaNoMapaCliente() {
  if (!corridaAtivaClienteObj || !corridaAtivaClienteObj.motorista_id || !mapCliente) return;
  const { data: mot } = await sb.from('perfis').select('lat,lng').eq('id', corridaAtivaClienteObj.motorista_id).maybeSingle();
  if (mot && mot.lat && mot.lng) {
    const ico = L.divIcon({ className:'custom-icon', html:'🏍️', iconSize:[30,30], iconAnchor:[15,15] });
    if (mkCliMotorista) mkCliMotorista.setLatLng([mot.lat, mot.lng]); else mkCliMotorista = L.marker([mot.lat, mot.lng], { icon: ico }).addTo(mapCliente);
  }
}
async function cancelarCorridaCliente(id) { await sb.from('corridas').update({ estado: 'cancelada' }).eq('id', id); avisar('Cancelada.'); carregarEstadoCliente(); }
function abrirModalAvaliacao(id) { corridaAvaliarId = id; selecionarEstrela(5); document.getElementById('avaliacaoComentario').value = ''; document.getElementById('modalAvaliacao').classList.remove('hidden'); }
function fecharModalAvaliacao() { document.getElementById('modalAvaliacao').classList.add('hidden'); }
function selecionarEstrela(n) { notaSelecionada = n; document.querySelectorAll('#estrelasBox span').forEach((s, i) => { s.innerText = i < n ? '★' : '☆'; s.style.color = i < n ? '#f59e0b' : '#9ca3af'; }); }
async function enviarAvaliacao() { await sb.from('corridas').update({ avaliacao: notaSelecionada, comentario_avaliacao: document.getElementById('avaliacaoComentario').value.trim() }).eq('id', corridaAvaliarId); fecharModalAvaliacao(); avisar('⭐ Obrigado!'); carregarEstadoCliente(); }
