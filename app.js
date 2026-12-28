const SUPABASE_URL = 'https://aonabgrffcqbmjctaygp.supabase.co';
const SUPABASE_KEY = 'sb_publishable_QVAQeE3VE6mBLVaNN5vyHQ_0ETZ0wi_';

const { createClient } = supabase;
const sb = createClient(SUPABASE_URL, SUPABASE_KEY);

let usuarioAtual = null, perfilAtual = null, CATEGORIAS_BD = [];
let configApp = { tarifa_base: 350, preco_km: 200, telefone_apoio: '+244951026204', dados_pagamento_empresa: 'MCX / BPC: +244 951 026 204', limite_divida_mot: 5000, acrescimo_noturno: 200 };
let mapCliente = null, mkCliOrigem = null, mkCliDestino = null, mkCliMotorista = null, linhaCliRota = null;
let cliOrigem = [-8.8390, 13.2894], cliDestino = null, cliModoMapa = 'destino', cliDistKm = 0, cliEtaMin = 0, cliPrecoEst = 0;
let mapMotorista = null, mkMotEu = null, mkMotCli = null, gpsWatchId = null;
let motCorridasRecusadas = new Set(), motosProximasMarkers = [];
let corridaAvaliarId = null, notaSelecionada = 5, canalRealtime = null, corridaAtivaClienteObj = null;
let audioCtx = null;

function esc(str) { return String(str || '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }
function limparTel(tel) { let d = String(tel || '').replace(/\D/g, ''); if (d.startsWith('244') && d.length > 9) d = d.slice(3); return d; }
function telToEmail(tel) { return `tel${limparTel(tel)}@mototaxina.com`; }
function whatsappLink(tel, txt = '') { let d = String(tel || '').replace(/\D/g, ''); if (d.length === 9) d = '244' + d; return `https://wa.me/${d}${txt ? '?text=' + encodeURIComponent(txt) : ''}`; }
function desbloquearAudio() { try { if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === 'suspended') audioCtx.resume(); } catch {} }
function tocarSomAlerta() {
  try {
    if (localStorage.getItem('cabemotos_notif') === '0') return;
    desbloquearAudio(); if (!audioCtx) return;
    [0, 0.22, 0.44].forEach((a, i) => {
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(i % 2 === 0 ? 880 : 1175, audioCtx.currentTime + a);
      g.gain.setValueAtTime(0.5, audioCtx.currentTime + a); g.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + a + 0.18);
      o.connect(g); g.connect(audioCtx.destination); o.start(audioCtx.currentTime + a); o.stop(audioCtx.currentTime + a + 0.2);
    });
  } catch {}
}
function avisar(msg, notificar = false) {
  const t = document.getElementById('toast');
  t.innerText = msg; t.classList.remove('hidden'); setTimeout(() => t.classList.add('hidden'), 4000);
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
  if (notificar) tocarSomAlerta();
  if (notificar && 'Notification' in window && Notification.permission === 'granted') new Notification('CabeMotos N.A', { body: msg });
}
function avatarPadrao(nome) { return `https://ui-avatars.com/api/?name=${encodeURIComponent(nome || 'NA')}&background=ff3b1d&color=fff&bold=true`; }
function badgeEstado(est) {
  const m = {
    pendente: ['b-pendente', '⏳ Pendente'], aceite: ['b-aceite', '✅ Aceite'],
    a_caminho: ['b-aceite', '🏍️ A caminho'], chegou: ['b-concluida', '📍 Motoqueiro chegou!'],
    em_andamento: ['b-andamento', '🚀 Em viagem'], concluida: ['b-concluida', '🏁 Concluída'],
    cancelada: ['b-cancelada', '❌ Cancelada']
  };
  const i = m[est] || ['b-pendente', est];
  return `<span class="badge ${i[0]}">${i[1]}</span>`;
}
function verSenha(id, btn) { const i = document.getElementById(id), v = i.type === 'text'; i.type = v ? 'password' : 'text'; btn.innerText = v ? '👁️' : '🙈'; }
function verificarSenhasIguais() {
  const s1 = document.getElementById('regSenha').value, s2 = document.getElementById('regSenhaConf').value, msg = document.getElementById('regSenhaMatchMsg');
  if (!s2) { msg.innerText = ''; return; }
  if (s1 === s2 && s1.length >= 6) { msg.style.color = '#16a34a'; msg.innerText = '✅ As senhas coincidem!'; }
  else if (s1 !== s2) { msg.style.color = '#dc2626'; msg.innerText = '❌ As senhas não coincidem.'; }
  else { msg.style.color = '#d97706'; msg.innerText = '⚠️ Mínimo de 6 caracteres.'; }
}

window.addEventListener('DOMContentLoaded', async () => {
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(()=>{});
  const { data: cfg } = await sb.from('configuracoes').select('*').eq('id', 1).maybeSingle();
  if (cfg) Object.assign(configApp, cfg);
  await carregarCategoriasBD();
  const { data: { session } } = await sb.auth.getSession();
  if (session) await iniciarSessaoUsuario(session.user);
});

async function carregarCategoriasBD() {
  const { data } = await sb.from('categorias_transporte').select('*').eq('ativa', true).order('tarifa_0_2');
  CATEGORIAS_BD = data || [];
}
function abrirAuth() { document.getElementById('welcomeScreen').classList.add('hidden'); document.getElementById('authScreen').classList.remove('hidden'); mostrarTelaAuth('login'); }
function voltarAuthTela() {
  if (!document.getElementById('secLogin').classList.contains('hidden')) {
    document.getElementById('authScreen').classList.add('hidden');
    document.getElementById('welcomeScreen').classList.remove('hidden');
  } else { mostrarTelaAuth('login'); }
}
function mostrarTelaAuth(tela) {
  document.getElementById('secLogin').classList.toggle('hidden', tela !== 'login');
  document.getElementById('secRegisto').classList.toggle('hidden', tela !== 'registo');
  document.getElementById('secRecuperar').classList.toggle('hidden', tela !== 'recuperar');
  document.getElementById('btnAuthCriar')?.classList.toggle('hidden', tela !== 'login');
  document.getElementById('btnAuthVoltarLogin')?.classList.toggle('hidden', tela === 'login');
  if (tela === 'registo') irEtapaRegisto(1, true);
}
function irEtapaRegisto(etapa, semVal = false) {
  const tipo = document.getElementById('regTipo').value;
  if (!semVal && etapa === 2 && !document.getElementById('regNome').value.trim()) return avisar('Digite o nome completo.');
  if (!semVal && etapa === 3) {
    if (limparTel(document.getElementById('regTelefone').value).length < 9) return avisar('Telefone inválido (9 dígitos).');
    if (tipo === 'motorista') {
      if (!document.getElementById('regFoto').files[0]) return avisar('📸 Foto de perfil obrigatória para motoqueiros!');
      if (!document.getElementById('regZonaAtuacao').value.trim()) return avisar('Informe a zona onde atua.');
      if (!document.getElementById('regMotoModelo').value.trim() || !document.getElementById('regMotoMatricula').value.trim()) return avisar('Informe dados e matrícula da motorizada.');
      if (!document.getElementById('regFotoMoto').files[0]) return avisar('🏍️ Envie a foto da motorizada!');
      if (!document.getElementById('regDocBIFrente').files[0] || !document.getElementById('regDocBIVerso').files[0]) return avisar('🪪 Envie a foto do BI (Frente e Trás)!');
    }
  }
  [1, 2, 3].forEach(n => document.getElementById(`regStep${n}`).classList.toggle('hidden', n !== etapa));
  document.getElementById('regPassoIndicador').innerText = `Etapa ${etapa} de 3`;
  document.getElementById('regProgressBar').style.width = etapa === 1 ? '33%' : etapa === 2 ? '66%' : '100%';
}
function toggleCamposMotorista() {
  const mot = document.getElementById('regTipo').value === 'motorista';
  document.getElementById('camposMotoristaReg').classList.toggle('hidden', !mot);
  document.getElementById('regFotoObrigMsg').classList.toggle('hidden', !mot);
  document.getElementById('lblRegTel').innerText = mot ? 'Número do WhatsApp (Obrigatório)' : 'Número de telemóvel';
  document.getElementById('lblRegFoto').innerText = mot ? 'Fotografia de Perfil (Obrigatória)' : 'Fotografia de Perfil (Opcional)';
  document.getElementById('msgAtracaoReg').innerHTML = mot ? '💰 Ganhe dinheiro no seu bairro com a sua motorizada!' : '🚀 Viaje rápido ou envie cargas em Luanda e Bengo!';
}
async function uploadFotoPerfil(uid, file) {
  if (!file) return null;
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase(), path = `${uid}/${Date.now()}_${Math.random().toString(36).slice(2,6)}.${ext}`;
  const { error } = await sb.storage.from('avatars').upload(path, file, { upsert: true });
  return error ? null : sb.storage.from('avatars').getPublicUrl(path).data.publicUrl;
}
async function uploadDocumentoBI(uid, file) {
  if (!file) return null;
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase(), path = `${uid}/bi_${Date.now()}_${Math.random().toString(36).slice(2,6)}.${ext}`;
  const { error } = await sb.storage.from('documentos').upload(path, file, { upsert: true });
  return error ? null : path;
}
async function criarConta() {
  const tipo = document.getElementById('regTipo').value, nome = document.getElementById('regNome').value.trim();
  const telefone = limparTel(document.getElementById('regTelefone').value), senha = document.getElementById('regSenha').value, conf = document.getElementById('regSenhaConf').value;
  const fotoFile = document.getElementById('regFoto').files[0], motoFile = document.getElementById('regFotoMoto').files[0];
  const biFrente = document.getElementById('regDocBIFrente').files[0], biVerso = document.getElementById('regDocBIVerso').files[0];
  if (tipo === 'motorista' && (!fotoFile || !motoFile || !biFrente || !biVerso)) return avisar('Foto, foto da moto e BI (frente e trás) são obrigatórios!');
  if (senha.length < 6 || senha !== conf) return avisar('Verifique a palavra-passe (mín. 6 e iguais).');
  const email = telToEmail(telefone); avisar('Criando conta...');
  const { data, error } = await sb.auth.signUp({ email, password: senha });
  if (error) return avisar(error.message.includes('already') ? 'Este número já tem conta!' : 'Erro: ' + error.message);
  if (!data.session) return avisar('Desative "Confirm email" no Supabase.');
  const fotoUrl = await uploadFotoPerfil(data.user.id, fotoFile);
  const motoUrl = tipo === 'motorista' ? await uploadFotoPerfil(data.user.id, motoFile) : null;
  const biFPath = tipo === 'motorista' ? await uploadDocumentoBI(data.user.id, biFrente) : null;
  const biVPath = tipo === 'motorista' ? await uploadDocumentoBI(data.user.id, biVerso) : null;
  const { error: errP } = await sb.from('perfis').upsert({
    id: data.user.id, email, nome_completo: nome, telefone, foto_url: fotoUrl, foto_moto_url: motoUrl, tipo,
    zona_atuacao: tipo === 'motorista' ? document.getElementById('regZonaAtuacao').value.trim() : null,
    moto_modelo: tipo === 'motorista' ? document.getElementById('regMotoModelo').value.trim() : null,
    moto_matricula: tipo === 'motorista' ? document.getElementById('regMotoMatricula').value.trim() : null,
    doc_bi_url: biFPath, doc_bi_verso_url: biVPath,
    estado_docs: tipo === 'motorista' ? 'em_analise' : 'aprovado', aprovado: tipo === 'cliente'
  });
  if (errP) return avisar('Erro perfil: ' + errP.message);
  avisar('✅ Conta criada!'); await iniciarSessaoUsuario(data.user);
}

async function fazerLogin() {
  const tel = limparTel(document.getElementById('loginTel').value), password = document.getElementById('loginSenha').value;
  if (tel.length < 9 || !password) return avisar('Informe telefone e senha.');
  const { data, error } = await sb.auth.signInWithPassword({ email: telToEmail(tel), password });
  if (error) return avisar('Telefone ou palavra-passe incorretos.');
  await iniciarSessaoUsuario(data.user);
}
function recuperarSenha() {
  const tel = limparTel(document.getElementById('recTelefone').value);
  if (tel.length < 9) return avisar('Digite o número da conta.');
  window.open(whatsappLink(configApp.telefone_apoio, `Olá CabeMotos N.A, esqueci a senha da conta ${tel}.`), '_blank');
}
async function sairConta() {
  if (gpsWatchId) navigator.geolocation.clearWatch(gpsWatchId);
  window.OneSignalDeferred?.push(async (OneSignal) => { try { await OneSignal.logout(); } catch {} });
  sb.removeAllChannels(); await sb.auth.signOut(); location.reload();
}
async function iniciarSessaoUsuario(user) {
  usuarioAtual = user;
  const { data: perfil, error } = await sb.from('perfis').select('*').eq('id', user.id).maybeSingle();
  if (error) return avisar('Erro perfil: ' + error.message);
  if (!perfil) { await sb.auth.signOut(); return avisar('Perfil não encontrado. Crie ou entre novamente.'); }
  if (perfil.bloqueado) { await sb.auth.signOut(); return avisar('⛔ Conta suspensa pelo administrador.'); }

  perfilAtual = perfil;
  document.getElementById('welcomeScreen').classList.add('hidden');
  document.getElementById('appHeader').classList.remove('hidden');
  document.getElementById('authScreen').classList.add('hidden');
  document.getElementById('btnSettingsGear')?.classList.remove('hidden');
  document.getElementById('btnNotifBell').classList.remove('hidden');
  document.getElementById('headerUser').classList.remove('hidden');
  document.getElementById('headerNome').innerText = perfil.nome_completo.split(' ')[0];
  document.getElementById('headerAvatar').src = perfil.foto_url || avatarPadrao(perfil.nome_completo);

  if (perfil.tipo === 'cliente') iniciarCliente();
  else if (perfil.tipo === 'motorista') iniciarMotorista();
  else if (perfil.tipo === 'admin') iniciarAdmin();
  carregarNotificacoes();
  iniciarRealtime();

  window.OneSignalDeferred = window.OneSignalDeferred || [];
  window.OneSignalDeferred.push(async (OneSignal) => {
    try { await OneSignal.login(user.id); await OneSignal.Slidedown.promptPush(); } catch {}
  });
}

function iniciarRealtime() {
  sb.removeAllChannels();
  canalRealtime = sb.channel('mudancas-globais')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'corridas' }, payload => {
      const c = payload.new; if (!c) return;
      if (perfilAtual.tipo === 'cliente' && c.cliente_id === usuarioAtual.id) {
        if (payload.eventType === 'UPDATE') {
          if (c.estado === 'aceite') avisar('🏍️ Motoqueiro aceitou a sua corrida!', true);
          if (c.estado === 'a_caminho') avisar('🛣️ Motoqueiro está a caminho!', true);
          if (c.estado === 'chegou') avisar('📍 O motoqueiro chegou ao local de partida!', true);
          if (c.estado === 'em_andamento') avisar('🚀 Viagem iniciada!', true);
          if (c.estado === 'concluida') avisar('🏁 Viagem concluída! Avalie o serviço.', true);
          if (c.estado === 'cancelada') avisar('❌ Corrida cancelada.', true);
          if (c.estado === 'pendente' && c.proposta_valor) avisar(`💬 Motoqueiro propôs ${c.proposta_valor} Kz!`, true);
        }
        carregarEstadoCliente();
      }
      if (perfilAtual.tipo === 'motorista') {
        if (payload.eventType === 'INSERT' && c.estado === 'pendente' && perfilAtual.disponivel && perfilAtual.aprovado) avisar('🔔 Nova solicitação de corrida!', true);
        if (payload.eventType === 'UPDATE' && c.motorista_id === usuarioAtual.id && c.estado === 'cancelada') avisar('❌ O cliente cancelou a corrida.', true);
        carregarEstadoMotorista();
      }
      if (perfilAtual.tipo === 'admin') adminCarregarDados();
    })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'perfis' }, payload => {
      if (perfilAtual.tipo === 'cliente') { atualizarPinMotoristaNoMapaCliente(); carregarMotosProximas(); }
      if (payload.new && payload.new.id === usuarioAtual.id) perfilAtual = payload.new;
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notificacoes' }, payload => {
      if (payload.new && payload.new.utilizador_id === usuarioAtual.id) { avisar(`🔔 ${payload.new.titulo}: ${payload.new.mensagem}`, true); carregarNotificacoes(); }
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'categorias_transporte' }, () => carregarCategoriasBD())
    .subscribe();
}

async function dispararPush(usuariosIds, titulo, mensagem) {
  try { await sb.functions.invoke('enviar-push', { body: { usuarios_ids: usuariosIds, titulo, mensagem } }); } catch {}
}
async function enviarNotificacao(destUserId, corridaId, titulo, mensagem, tipo) {
  if (!destUserId) return;
  await sb.from('notificacoes').insert({ utilizador_id: destUserId, corrida_id: corridaId, titulo, mensagem, tipo });
  dispararPush([destUserId], titulo, mensagem);
}
async function carregarNotificacoes() {
  const { data } = await sb.from('notificacoes').select('*').eq('utilizador_id', usuarioAtual.id).order('criado_em', { ascending: false }).limit(20);
  const lista = data || [], naoLidas = lista.filter(n => !n.lida).length, badge = document.getElementById('notifCountBadge');
  badge.innerText = naoLidas; badge.classList.toggle('hidden', naoLidas === 0);
  document.getElementById('listaNotificacoes').innerHTML = lista.length === 0 ? '<p style="font-size:13px;color:var(--cinza);">Sem notificações.</p>'
    : lista.map(n => `<div style="border-bottom:1px solid #e5e7eb;padding:8px 0;font-size:13px;${!n.lida ? 'font-weight:700;' : ''}"><div>${esc(n.titulo)}</div><div style="font-size:12px;color:#4b5563;">${esc(n.mensagem)}</div></div>`).join('');
}
async function abrirModalNotificacoes() {
  document.getElementById('modalNotificacoes').classList.remove('hidden'); await carregarNotificacoes();
  await sb.from('notificacoes').update({ lida: true }).eq('utilizador_id', usuarioAtual.id).eq('lida', false);
  document.getElementById('notifCountBadge').classList.add('hidden');
}
function fecharModalNotificacoes() { document.getElementById('modalNotificacoes').classList.add('hidden'); }

function renderizarPerfil(cid) {
  const p = perfilAtual;
  document.getElementById(cid).innerHTML = `
    <div class="card" style="text-align:center;">
      <img src="${esc(p.foto_url || avatarPadrao(p.nome_completo))}" class="avatar-lg" />
      <h3 style="justify-content:center;margin-top:8px;">${esc(p.nome_completo)}</h3>
      <span class="badge b-aceite">${p.tipo.toUpperCase()}</span>
      <p style="font-size:13px;color:var(--cinza);margin-top:6px;">📞 ${esc(p.telefone)} ${p.zona_atuacao ? '• 📍 ' + esc(p.zona_atuacao) : ''}</p>
      ${p.tipo === 'motorista' ? `<p style="font-size:12px;margin-top:4px;">Docs BI: <strong>${esc(p.estado_docs || 'pendente')}</strong> • ⭐ ${p.nota_media || 5.0} (${p.total_avaliacoes || 0})</p>` : ''}
    </div>
    <div class="card">
      <h3>✏️ Editar Perfil</h3>
      <label>Nome Completo</label><input type="text" id="editNome_${cid}" value="${esc(p.nome_completo)}" />
      <label>WhatsApp / Telefone</label><input type="tel" id="editTel_${cid}" value="${esc(p.telefone)}" />
      <label>Atualizar Foto de Perfil</label><input type="file" id="editFoto_${cid}" accept="image/*" />
      ${p.tipo === 'motorista' ? `
        <label>Zona onde atua</label><input type="text" id="editZona_${cid}" value="${esc(p.zona_atuacao)}" />
        <label>Dados da Motorizada</label><input type="text" id="editMotoMod_${cid}" value="${esc(p.moto_modelo)}" />
        <label>Matrícula / ID</label><input type="text" id="editMotoMat_${cid}" value="${esc(p.moto_matricula)}" />
        <label>Atualizar Foto da Motorizada</label><input type="file" id="editFotoMoto_${cid}" accept="image/*" />
        <label>Atualizar BI (Frente)</label><input type="file" id="editBIF_${cid}" accept="image/*" />
        <label>Atualizar BI (Trás)</label><input type="file" id="editBIV_${cid}" accept="image/*" />` : ''}
      <button class="btn btn-primary" onclick="salvarPerfil('${cid}')">Guardar</button>
      <button class="btn btn-red" onclick="sairConta()">🚪 Sair da Conta</button>
    </div>`;
}
async function salvarPerfil(cid) {
  const upd = { nome_completo: document.getElementById(`editNome_${cid}`).value.trim(), telefone: limparTel(document.getElementById(`editTel_${cid}`).value) };
  if (perfilAtual.tipo === 'motorista') {
    upd.zona_atuacao = document.getElementById(`editZona_${cid}`).value.trim();
    upd.moto_modelo = document.getElementById(`editMotoMod_${cid}`).value.trim();
    upd.moto_matricula = document.getElementById(`editMotoMat_${cid}`).value.trim();
    const mf = document.getElementById(`editFotoMoto_${cid}`)?.files?.[0];
    if (mf) { const mu = await uploadFotoPerfil(usuarioAtual.id, mf); if (mu) upd.foto_moto_url = mu; }
    const biF = document.getElementById(`editBIF_${cid}`)?.files?.[0], biV = document.getElementById(`editBIV_${cid}`)?.files?.[0];
    if (biF) { const bp = await uploadDocumentoBI(usuarioAtual.id, biF); if (bp) { upd.doc_bi_url = bp; upd.estado_docs = 'em_analise'; } }
    if (biV) { const bv = await uploadDocumentoBI(usuarioAtual.id, biV); if (bv) { upd.doc_bi_verso_url = bv; upd.estado_docs = 'em_analise'; } }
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
  const tel = configApp.telefone_apoio || '+244951026204';
  document.getElementById(cid).innerHTML = `<div class="card"><h3>🎧 Apoio & Reclamações</h3>
    <a href="tel:${esc(tel)}" class="btn btn-dark" style="text-decoration:none;">📞 Ligar: ${esc(tel)}</a>
    <a href="${whatsappLink(tel)}" target="_blank" class="btn btn-green" style="text-decoration:none;">💬 WhatsApp Central</a>
    <button class="btn btn-amber" onclick="abrirModalReclamacao()">⚠️ Enviar Reclamação</button></div>`;
}
function abrirModalReclamacao() { document.getElementById('recAssunto').value = ''; document.getElementById('recDescricao').value = ''; document.getElementById('modalReclamacao').classList.remove('hidden'); }
async function enviarReclamacao() {
  const assunto = document.getElementById('recAssunto').value.trim(), descricao = document.getElementById('recDescricao').value.trim();
  if (!assunto || !descricao) return avisar('Preencha assunto e descrição.');
  const { error } = await sb.from('reclamacoes').insert({ autor_id: usuarioAtual.id, assunto, descricao });
  if (error) return avisar('Erro: ' + error.message);
  document.getElementById('modalReclamacao').classList.add('hidden'); avisar('✅ Reclamação enviada!');
}
function abrirPerfilRapido() {
  if (perfilAtual.tipo === 'cliente') mudarAbaCliente('perfil');
  else if (perfilAtual.tipo === 'motorista') mudarAbaMotorista('perfil');
  else if (perfilAtual.tipo === 'admin') mudarAbaAdmin('perfil');
}
function focarSolicitacao() { mudarAbaCliente('pedir'); document.getElementById('cliCardMapa').scrollIntoView({ behavior: 'smooth' }); }
function mudarAbaCliente(aba, btn) {
  ['cliTabPedir','cliTabCorridas','cliTabPerfil','cliTabApoio'].forEach(id => document.getElementById(id).classList.add('hidden'));
  document.getElementById({ pedir:'cliTabPedir', corridas:'cliTabCorridas', perfil:'cliTabPerfil', apoio:'cliTabApoio' }[aba]).classList.remove('hidden');
  if (btn) { document.querySelectorAll('#clienteApp .nav-item').forEach(b => b.classList.remove('active')); btn.classList.add('active'); }
  if (aba === 'pedir' && mapCliente) setTimeout(() => mapCliente.invalidateSize(), 150);
  if (aba === 'corridas') carregarEstadoCliente();
}
// FIM DO APP.JS
