window.onerror = (m, s, l) => alert('ERRO: ' + m + ' | L:' + l + ' | ' + s);
window.onunhandledrejection = (e) => alert('ERRO ASYNC: ' + (e.reason?.message || e.reason));
window.onerror = (m, s, l) => alert('ERRO: ' + m + ' | Linha: ' + l + ' | ' + s);

const SUPABASE_URL = 'https://aonabgrffcqbmjctaygp.supabase.co';
const SUPABASE_KEY = 'sb_publishable_QVAQeE3VE6mBLVaNN5vyHQ_0ETZ0wi_';

const { createClient } = supabase;
const sb = createClient(SUPABASE_URL, SUPABASE_KEY);

let usuarioAtual = null, perfilAtual = null;
let configApp = { tarifa_base: 300, preco_km: 250, telefone_apoio: '+244 900 000 000' };
let mapCliente = null, mkCliOrigem = null, mkCliDestino = null, mkCliMotorista = null, linhaCliRota = null;
let cliOrigem = [-8.8390, 13.2894], cliDestino = null, cliModoMapa = 'destino', cliDistKm = 0, cliPrecoEst = 0;
let mapMotorista = null, mkMotEu = null, mkMotCli = null, gpsWatchId = null;
let motCorridasRecusadas = new Set(), motosProximasMarkers = [];
let corridaAvaliarId = null, notaSelecionada = 5, canalRealtime = null, corridaAtivaClienteObj = null;

function esc(str) {
  return String(str || '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
}
function limparTel(tel) {
  let d = String(tel || '').replace(/\D/g, '');
  if (d.startsWith('244') && d.length > 9) d = d.slice(3);
  return d;
}
function telToEmail(tel) { return `tel${limparTel(tel)}@mototaxina.com`; }
function whatsappLink(tel, txt = '') {
  let d = String(tel || '').replace(/\D/g, '');
  if (d.length === 9) d = '244' + d;
  return `https://wa.me/${d}${txt ? '?text=' + encodeURIComponent(txt) : ''}`;
}
function avisar(msg, notificar = false) {
  const t = document.getElementById('toast');
  t.innerText = msg; t.classList.remove('hidden');
  setTimeout(() => t.classList.add('hidden'), 4000);
  if (navigator.vibrate) navigator.vibrate([150, 80, 150]);
  if (notificar && 'Notification' in window && Notification.permission === 'granted') new Notification('CabeMotos N.A', { body: msg });
}
function avatarPadrao(nome) {
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(nome || 'NA')}&background=ff3b1d&color=ffffff&bold=true`;
}
function badgeEstado(est) {
  const m = {
    pendente: ['b-pendente', '⏳ Pendente'], aceite: ['b-aceite', '✅ Motorista a caminho'],
    em_andamento: ['b-andamento', '🏍️ Em andamento'], concluida: ['b-concluida', '🏁 Concluída'],
    cancelada: ['b-cancelada', '❌ Cancelada']
  };
  const i = m[est] || ['b-pendente', est];
  return `<span class="badge ${i[0]}">${i[1]}</span>`;
}
function verSenha(id, btn) {
  const inp = document.getElementById(id);
  const vis = inp.type === 'text';
  inp.type = vis ? 'password' : 'text';
  btn.innerText = vis ? '👁️' : '🙈';
}
function verificarSenhasIguais() {
  const s1 = document.getElementById('regSenha').value;
  const s2 = document.getElementById('regSenhaConf').value;
  const msg = document.getElementById('regSenhaMatchMsg');
  if (!s2) { msg.innerText = ''; return; }
  if (s1 === s2 && s1.length >= 6) { msg.style.color = '#16a34a'; msg.innerText = '✅ As palavras-passe coincidem!'; }
  else if (s1 !== s2) { msg.style.color = '#dc2626'; msg.innerText = '❌ As palavras-passe não coincidem.'; }
  else { msg.style.color = '#d97706'; msg.innerText = '⚠️ Mínimo de 6 caracteres.'; }
}

window.addEventListener('DOMContentLoaded', async () => {
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(()=>{});
  const { data } = await sb.from('configuracoes').select('*').eq('id', 1).maybeSingle();
  if (data) configApp = data;
  const { data: { session } } = await sb.auth.getSession();
  if (session) await iniciarSessaoUsuario(session.user);
});

function abrirAuth() {
  document.getElementById('welcomeScreen').classList.add('hidden');
  document.getElementById('appHeader').classList.remove('hidden');
  document.getElementById('authScreen').classList.remove('hidden');
}
function mostrarTelaAuth(tela) {
  document.getElementById('secLogin').classList.toggle('hidden', tela !== 'login');
  document.getElementById('secRegisto').classList.toggle('hidden', tela !== 'registo');
  document.getElementById('secRecuperar').classList.toggle('hidden', tela !== 'recuperar');
  if (tela === 'registo') irEtapaRegisto(1, true);
}
function irEtapaRegisto(etapa, semValidar = false) {
  const tipo = document.getElementById('regTipo').value;
  if (!semValidar && etapa === 2) {
    if (!document.getElementById('regNome').value.trim()) return avisar('Digite o seu nome completo.');
  }
  if (!semValidar && etapa === 3) {
    const tel = limparTel(document.getElementById('regTelefone').value);
    if (tel.length < 9) return avisar('Digite um número de WhatsApp/Telefone válido (9 dígitos).');
    if (tipo === 'motorista') {
      if (!document.getElementById('regFoto').files[0]) return avisar('📸 A fotografia do motoqueiro é obrigatória!');
      if (!document.getElementById('regZonaAtuacao').value.trim()) return avisar('Informe a zona ou bairro onde atua.');
      if (!document.getElementById('regMotoModelo').value.trim() || !document.getElementById('regMotoMatricula').value.trim()) {
        return avisar('Informe os dados e matrícula da motorizada.');
      }
    }
  }
  [1, 2, 3].forEach(n => document.getElementById(`regStep${n}`).classList.toggle('hidden', n !== etapa));
  const titulos = { 1: 'Etapa 1 de 3 • Quem é você?', 2: tipo === 'motorista' ? 'Etapa 2 de 3 • WhatsApp, Foto Obrigatória & Zona' : 'Etapa 2 de 3 • Telefone e Foto', 3: 'Etapa 3 de 3 • Palavra-passe' };
  document.getElementById('regPassoIndicador').innerText = titulos[etapa];
  document.getElementById('regProgressBar').style.width = etapa === 1 ? '33%' : etapa === 2 ? '66%' : '100%';
}
function toggleCamposMotorista() {
  const mot = document.getElementById('regTipo').value === 'motorista';
  document.getElementById('camposMotoristaReg').classList.toggle('hidden', !mot);
  document.getElementById('regFotoObrigMsg').classList.toggle('hidden', !mot);
  document.getElementById('lblRegTel').innerText = mot ? 'Número do WhatsApp (Obrigatório)' : 'Número de Telefone';
  document.getElementById('lblRegFoto').innerText = mot ? 'Fotografia de Perfil (Obrigatória)' : 'Fotografia de Perfil (Opcional)';
  document.getElementById('msgAtracaoReg').innerHTML = mot
    ? '💰 <strong>Ganhe dinheiro todos os dias!</strong> Trabalhe no seu bairro e receba pedidos na hora.'
    : '🚀 <strong>Viaje sem trânsito!</strong> Peça um moto-táxi perto de si em segundos.';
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
  const telefone = limparTel(document.getElementById('regTelefone').value);
  const senha = document.getElementById('regSenha').value;
  const conf = document.getElementById('regSenhaConf').value;
  const fotoFile = document.getElementById('regFoto').files[0];
  const zonaAtuacao = document.getElementById('regZonaAtuacao').value.trim();
  const motoModelo = document.getElementById('regMotoModelo').value.trim();
  const motoMatricula = document.getElementById('regMotoMatricula').value.trim();

  if (tipo === 'motorista' && !fotoFile) return avisar('📸 A fotografia de perfil é obrigatória para motoqueiros!');
  if (senha.length < 6) return avisar('A palavra-passe deve ter no mínimo 6 caracteres.');
  if (senha !== conf) return avisar('As palavras-passe não coincidem.');

  const email = telToEmail(telefone);
  avisar('Criando conta...');
  const { data, error } = await sb.auth.signUp({ email, password: senha });
  if (error) return avisar(error.message.includes('already') ? 'Este número já tem conta!' : 'Erro: ' + error.message);
  if (!data.session) return avisar('Desative "Confirm email" no Supabase.');

  const fotoUrl = await uploadFotoPerfil(data.user.id, fotoFile);
  const { error: errP } = await sb.from('perfis').upsert({
    id: data.user.id, email, nome_completo: nome, telefone, foto_url: fotoUrl, tipo,
    zona_atuacao: tipo === 'motorista' ? zonaAtuacao : null,
    moto_modelo: tipo === 'motorista' ? motoModelo : null,
    moto_matricula: tipo === 'motorista' ? motoMatricula : null,
    aprovado: tipo === 'cliente'
  });
  if (errP) return avisar('Erro ao guardar perfil: ' + errP.message);
  avisar('✅ Conta criada com sucesso!');
  await iniciarSessaoUsuario(data.user);
}
async function fazerLogin() {
  const tel = limparTel(document.getElementById('loginTel').value);
  const password = document.getElementById('loginSenha').value;
  if (tel.length < 9 || !password) return avisar('Informe o telefone e a palavra-passe.');
  const { data, error } = await sb.auth.signInWithPassword({ email: telToEmail(tel), password });
  if (error) return avisar('Número de telefone ou palavra-passe incorretos.');
  await iniciarSessaoUsuario(data.user);
}
function recuperarSenha() {
  const tel = limparTel(document.getElementById('recTelefone').value);
  if (tel.length < 9) return avisar('Digite o número da sua conta.');
  window.open(whatsappLink(configApp.telefone_apoio, `Olá CabeMotos N.A, esqueci a senha da minha conta ${tel}.`), '_blank');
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
  document.getElementById('welcomeScreen').classList.add('hidden');
  document.getElementById('appHeader').classList.remove('hidden');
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
          if (c.estado === 'em_andamento') avisar('🚀 Viagem iniciada!', true);
          if (c.estado === 'concluida') avisar('🏁 Corrida concluída! Avalie o serviço.', true);
        }
        carregarEstadoCliente();
      }
      if (perfilAtual.tipo === 'motorista') {
        if (payload.eventType === 'INSERT' && c.estado === 'pendente' && perfilAtual.disponivel && perfilAtual.aprovado) avisar('🔔 Nova solicitação!', true);
        carregarEstadoMotorista();
      }
      if (perfilAtual.tipo === 'admin') adminCarregarDados();
    })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'perfis' }, () => {
      if (perfilAtual.tipo === 'cliente') { atualizarPinMotoristaNoMapaCliente(); carregarMotosProximas(); }
    }).subscribe();
}

function renderizarPerfil(cid) {
  const p = perfilAtual;
  document.getElementById(cid).innerHTML = `
    <div class="card" style="text-align:center;">
      <img src="${esc(p.foto_url || avatarPadrao(p.nome_completo))}" class="avatar-lg" />
      <h3 style="justify-content:center; margin-top:8px;">${esc(p.nome_completo)}</h3>
      <span class="badge b-aceite">${p.tipo.toUpperCase()}</span>
      <p style="font-size:13px; color:var(--cinza); margin-top:6px;">📞 ${esc(p.telefone)} ${p.zona_atuacao ? '• 📍 ' + esc(p.zona_atuacao) : ''}</p>
    </div>
    <div class="card">
      <h3>✏️ Editar Perfil</h3>
      <label>Nome Completo</label><input type="text" id="editNome_${cid}" value="${esc(p.nome_completo)}" />
      <label>WhatsApp / Telefone</label><input type="tel" id="editTel_${cid}" value="${esc(p.telefone)}" />
      <label>Atualizar Fotografia</label><input type="file" id="editFoto_${cid}" accept="image/*" />
      ${p.tipo === 'motorista' ? `
        <label>Zona onde atua</label><input type="text" id="editZona_${cid}" value="${esc(p.zona_atuacao)}" />
        <label>Dados da Motorizada</label><input type="text" id="editMotoMod_${cid}" value="${esc(p.moto_modelo)}" />
        <label>Matrícula / ID</label><input type="text" id="editMotoMat_${cid}" value="${esc(p.moto_matricula)}" />
      ` : ''}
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
      <h3>🎧 Apoio ao Cliente — CabeMotos N.A</h3>
      <p style="font-size:14px; color:#374151;">Precisa de ajuda? Fale com a nossa central:</p>
      <a href="tel:${esc(tel)}" class="btn btn-dark" style="text-decoration:none;">📞 Ligar: ${esc(tel)}</a>
      <a href="${whatsappLink(tel)}" target="_blank" class="btn btn-green" style="text-decoration:none;">💬 Falar no WhatsApp</a>
    </div>`;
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
