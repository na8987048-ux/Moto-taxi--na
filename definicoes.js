// === DEFINIÇÕES (⚙️), PREFERÊNCIAS E CARTEIRA FINANCEIRA DO ADMIN ===
let telaAnteriorDef = 'welcomeScreen';

const TEXTOS_IDIOMA = {
  pt: { entrar: 'Iniciar sessão com o número de telefone', titulo: 'CONFIÁVEIS E\nECONÓMICAS', sub: 'VIAGENS', def: '⚙️ Definições' },
  en: { entrar: 'Sign in with your phone number', titulo: 'RELIABLE AND\nAFFORDABLE', sub: 'RIDES', def: '⚙️ Settings' }
};

window.addEventListener('DOMContentLoaded', () => {
  if (localStorage.getItem('cabemotos_dark') === '1') document.body.classList.add('dark-mode');
  aplicarIdioma(localStorage.getItem('cabemotos_lang') || 'pt');
});

function aplicarIdioma(lang) {
  localStorage.setItem('cabemotos_lang', lang);
  const t = TEXTOS_IDIOMA[lang] || TEXTOS_IDIOMA.pt;
  const btn = document.querySelector('#welcomeScreen .btn-yango');
  if (btn) btn.innerText = t.entrar;
  const h1 = document.querySelector('#welcomeScreen h1');
  if (h1) h1.innerHTML = t.titulo.replace('\n', '<br>');
  const sp = document.querySelector('#welcomeScreen .welcome-hero-row span');
  if (sp) sp.innerText = t.sub;
}

function alternarModoEscuro(ativo) {
  document.body.classList.toggle('dark-mode', ativo);
  localStorage.setItem('cabemotos_dark', ativo ? '1' : '0');
}

function alternarNotificacoesPref(ativo) {
  localStorage.setItem('cabemotos_notif', ativo ? '1' : '0');
  if (ativo && 'Notification' in window) Notification.requestPermission().catch(() => {});
  avisar(ativo ? '🔔 Notificações ativadas.' : '🔕 Notificações silenciadas.');
}

function abrirDefinicoes() {
  const telas = ['welcomeScreen', 'authScreen', 'clienteApp', 'motoristaApp', 'adminApp'];
  telaAnteriorDef = telas.find(id => !document.getElementById(id).classList.contains('hidden')) || 'welcomeScreen';
  telas.forEach(id => document.getElementById(id).classList.add('hidden'));
  document.getElementById('appHeader').classList.remove('hidden');
  document.getElementById('settingsScreen').classList.remove('hidden');
  renderizarDefinicoes();
}

function fecharDefinicoes() {
  document.getElementById('settingsScreen').classList.add('hidden');
  if (telaAnteriorDef === 'welcomeScreen') document.getElementById('appHeader').classList.add('hidden');
  document.getElementById(telaAnteriorDef).classList.remove('hidden');
}

async function renderizarDefinicoes() {
  const box = document.getElementById('settingsBody');
  const logado = Boolean(usuarioAtual && perfilAtual);
  const isAdmin = logado && perfilAtual.tipo === 'admin';
  const darkOn = document.body.classList.contains('dark-mode');
  const notifOn = localStorage.getItem('cabemotos_notif') !== '0';
  const gpsHigh = localStorage.getItem('cabemotos_gps_high') !== '0';
  const langAtual = localStorage.getItem('cabemotos_lang') || 'pt';
  const telApoio = configApp.telefone_apoio || '+244951026204';

  box.innerHTML = `
    <div class="card">
      <h3>1. 👤 Conta</h3>
      ${logado ? `
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:8px;">
          <img src="${esc(perfilAtual.foto_url || avatarPadrao(perfilAtual.nome_completo))}" class="avatar-sm" style="width:46px;height:46px;" />
          <div><strong>${esc(perfilAtual.nome_completo)}</strong><br><small>📞 ${esc(perfilAtual.telefone)} (${esc(perfilAtual.tipo)})</small></div>
        </div>
        <label>Nome</label><input type="text" id="defNome" value="${esc(perfilAtual.nome_completo)}" />
        <label>Telefone</label><input type="tel" id="defTel" value="${esc(perfilAtual.telefone)}" />
        <label>Alterar Fotografia</label><input type="file" id="defFoto" accept="image/*" />
        <button class="btn btn-primary" onclick="defSalvarConta()">💾 Guardar Dados</button>
      ` : `<p style="font-size:13px;color:var(--cinza);">Inicie sessão para editar nome, telefone e foto.</p>
           <button class="btn btn-primary" onclick="fecharDefinicoes();abrirAuth();">🔐 Iniciar Sessão</button>`}
    </div>

    <div class="card">
      <h3>2. 📱 Aplicativo</h3>
      <div class="set-item"><span>🔔 Notificações</span><input type="checkbox" style="width:auto;" ${notifOn ? 'checked' : ''} onchange="alternarNotificacoesPref(this.checked)" /></div>
      <div class="set-item"><span>🌙 Modo Escuro</span><input type="checkbox" style="width:auto;" ${darkOn ? 'checked' : ''} onchange="alternarModoEscuro(this.checked)" /></div>
      <label>🌍 Idioma</label>
      <select onchange="aplicarIdioma(this.value)">
        <option value="pt" ${langAtual === 'pt' ? 'selected' : ''}>🇦🇴 Português (Angola)</option>
        <option value="en" ${langAtual === 'en' ? 'selected' : ''}>🇬🇧 English</option>
      </select>
    </div>

    ${logado ? `
    <div class="card">
      <h3>3. 🔒 Segurança</h3>
      <label>Nova Palavra-passe (mín. 6)</label>
      <div class="pwd-wrap"><input type="password" id="defNovaSenha" placeholder="******" /><button type="button" class="pwd-eye" onclick="verSenha('defNovaSenha', this)">👁️</button></div>
      <button class="btn btn-dark" onclick="defAlterarSenha()">🔑 Alterar Palavra-passe</button>
      <div class="row-actions">
        <button class="btn btn-outline" style="flex:1;" onclick="defEncerrarTodasSessoes()">📱 Encerrar Todas Sessões</button>
        <button class="btn btn-red" style="flex:1;" onclick="sairConta()">🚪 Sair</button>
      </div>
    </div>` : ''}

    <div class="card">
      <h3>4. 📍 Localização & GPS</h3>
      <div class="set-item"><span>🛰️ GPS Alta Precisão</span><input type="checkbox" style="width:auto;" ${gpsHigh ? 'checked' : ''} onchange="localStorage.setItem('cabemotos_gps_high',this.checked?'1':'0')" /></div>
      <p id="defGpsStatus" style="font-size:12px;color:var(--cinza);margin-top:6px;">Toque abaixo para verificar a permissão do GPS.</p>
      <button class="btn btn-blue" onclick="defTestarGPS()">🎯 Testar / Atualizar GPS Agora</button>
    </div>

    ${logado ? `
    <div class="card">
      <h3>5. 💳 Pagamentos</h3>
      <p style="font-size:12px;color:var(--cinza);">Métodos ativos: 💵 Dinheiro (Kz) • 📱 Multicaixa Express (presencial ao motoqueiro).</p>
      <div id="defPagamentosHist" style="margin-top:8px;font-size:12px;">Carregando histórico...</div>
    </div>` : ''}

    ${isAdmin ? `
    <div class="card" style="border:2px solid #f59e0b;">
      <h3>6. 👑 Painel Financeiro & Admin</h3>
      <div id="defAdminCarteiraBox">Carregando carteira...</div>
      <div class="grid-2" style="margin-top:8px;">
        <button class="btn btn-amber" onclick="fecharDefinicoes();mudarAbaAdmin('corridas');">💲 Comissões</button>
        <button class="btn btn-dark" onclick="fecharDefinicoes();mudarAbaAdmin('motoristas');">🏍️ Motoqueiros/Clientes</button>
      </div>
    </div>` : ''}

    <div class="card">
      <h3>7. 🎧 Suporte & Legal</h3>
      <a href="tel:${esc(telApoio)}" class="btn btn-dark" style="text-decoration:none;">📞 Ligar Suporte (${esc(telApoio)})</a>
      <a href="${whatsappLink(telApoio)}" target="_blank" class="btn btn-green" style="text-decoration:none;">💬 WhatsApp Central</a>
      <button class="btn btn-amber" onclick="abrirModalReclamacao()">⚠️ Reportar Problema / Reclamação</button>
      <div class="row-actions">
        <button class="btn btn-sm btn-outline" style="flex:1;" onclick="abrirInfoLegal('termos')">📄 Termos e Condições</button>
        <button class="btn btn-sm btn-outline" style="flex:1;" onclick="abrirInfoLegal('privacidade')">🛡️ Privacidade</button>
      </div>
    </div>
  `;

  if (logado) carregarPagamentosDef();
  if (isAdmin) carregarCarteiraAdmin('defAdminCarteiraBox');
}

async function defSalvarConta() {
  const nome = document.getElementById('defNome').value.trim(), tel = limparTel(document.getElementById('defTel').value);
  if (!nome || tel.length < 9) return avisar('Nome e telefone válidos são obrigatórios.');
  const upd = { nome_completo: nome, telefone: tel };
  const f = document.getElementById('defFoto').files[0];
  if (f) { const u = await uploadFotoPerfil(usuarioAtual.id, f); if (u) upd.foto_url = u; }
  const { error } = await sb.from('perfis').update(upd).eq('id', usuarioAtual.id);
  if (error) return avisar('Erro: ' + error.message);
  Object.assign(perfilAtual, upd);
  document.getElementById('headerNome').innerText = nome.split(' ')[0];
  if (upd.foto_url) document.getElementById('headerAvatar').src = upd.foto_url;
  avisar('✅ Dados atualizados!'); renderizarDefinicoes();
}

async function defAlterarSenha() {
  const pw = document.getElementById('defNovaSenha').value;
  if (pw.length < 6) return avisar('Mínimo de 6 caracteres.');
  const { error } = await sb.auth.updateUser({ password: pw });
  if (error) return avisar('Erro: ' + error.message);
  document.getElementById('defNovaSenha').value = '';
  avisar('🔑 Palavra-passe alterada com sucesso!');
}

async function defEncerrarTodasSessoes() {
  await sb.auth.signOut({ scope: 'global' });
  location.reload();
}

function defTestarGPS() {
  const st = document.getElementById('defGpsStatus');
  if (!navigator.geolocation) { st.innerText = '❌ GPS não suportado.'; return; }
  st.innerText = '⏳ Obtendo coordenadas...';
  navigator.geolocation.getCurrentPosition(p => {
    st.innerText = `✅ GPS Ativo: ${p.coords.latitude.toFixed(5)}, ${p.coords.longitude.toFixed(5)}`;
  }, () => { st.innerText = '❌ Permissão negada. Ative a localização nas definições do Android.'; }, { enableHighAccuracy: true });
}

async function carregarPagamentosDef() {
  const { data } = await sb.from('pagamentos').select('*').or(`cliente_id.eq.${usuarioAtual.id},motorista_id.eq.${usuarioAtual.id}`).order('criado_em', { ascending: false }).limit(10);
  const el = document.getElementById('defPagamentosHist');
  if (!el) return;
  el.innerHTML = (!data || data.length === 0) ? '<span style="color:var(--cinza);">Nenhum pagamento registado.</span>' : data.map(p => `
    <div style="border-bottom:1px solid #e5e7eb;padding:6px 0;">
      <strong>${p.valor_total || p.valor_pago} Kz</strong> (${esc(p.metodo || p.metodo_pagamento)}) • ${esc(p.estado)}
    </div>`).join('');
}

// === CARTEIRA DIGITAL DO ADMINISTRADOR & LEVANTAMENTOS ===
async function carregarCarteiraAdmin(targetId) {
  const box = document.getElementById(targetId);
  if (!box || !perfilAtual || perfilAtual.tipo !== 'admin') return;

  const [{ data: cart }, { data: pags }, { data: levs }, { data: trans }] = await Promise.all([
    sb.from('carteira_admin').select('*').eq('id', 1).maybeSingle(),
    sb.from('pagamentos').select('*, motorista:motorista_id(nome_completo)').order('criado_em', { ascending: false }).limit(20),
    sb.from('levantamentos').select('*').order('criado_em', { ascending: false }).limit(15),
    sb.from('transacoes_financeiras').select('*').order('criado_em', { ascending: false }).limit(20)
  ]);

  const c = cart || { saldo_disponivel: 0, total_comissoes_recebidas: 0, total_levantado: 0 };
  const pendentes = (pags || []).filter(p => p.comissao_estado === 'pendente');
  const totalPend = pendentes.reduce((s, p) => s + Number(p.comissao_admin || 0), 0);

  box.innerHTML = `
    <div class="grid-3" style="margin-bottom:10px;">
      <div class="stat-box"><div class="stat-val" style="color:var(--verde);font-size:15px;">${c.saldo_disponivel} Kz</div><div class="stat-lbl">Disponível</div></div>
      <div class="stat-box"><div class="stat-val" style="color:#d97706;font-size:15px;">${totalPend} Kz</div><div class="stat-lbl">Pendentes</div></div>
      <div class="stat-box"><div class="stat-val" style="color:var(--azul);font-size:15px;">${c.total_comissoes_recebidas} Kz</div><div class="stat-lbl">Recebidas</div></div>
    </div>

    <div style="background:rgba(245,158,11,0.1);padding:10px;border-radius:10px;margin-bottom:10px;">
      <strong>💸 Levantar Dinheiro</strong>
      <label>Valor (Kz)</label><input type="number" id="levValor_${targetId}" placeholder="Ex: 2000" />
      <label>Método</label>
      <select id="levMetodo_${targetId}">
        <option value="Transferência Bancária (IBAN)">🏦 Transferência Bancária (IBAN)</option>
        <option value="Multicaixa Express">📱 Multicaixa Express</option>
        <option value="Caixa / Presencial">💵 Levantamento em Caixa</option>
      </select>
      <label>IBAN / Telefone / Observação</label><input type="text" id="levDest_${targetId}" placeholder="Ex: 951026204 ou IBAN AO06..." />
      <button class="btn btn-green" onclick="adminSolicitarLevantamento('${targetId}')">💸 Levantar dinheiro</button>
    </div>

    <strong style="font-size:13px;">⏳ Comissões Pendentes dos Motoqueiros (${pendentes.length})</strong>
    <div style="max-height:130px;overflow-y:auto;margin-bottom:10px;">
      ${pendentes.length === 0 ? '<p style="font-size:12px;color:var(--cinza);">Nenhuma comissão pendente.</p>' : pendentes.map(p => `
        <div class="set-item">
          <div><strong>${p.comissao_admin} Kz</strong> • ${esc(p.motorista?.nome_completo || 'Motoqueiro')}</div>
          <button class="btn btn-sm btn-blue" onclick="adminConfirmarComissao('${p.id}','${targetId}')">✅ Confirmar Recebido</button>
        </div>`).join('')}
    </div>

    <strong style="font-size:13px;">🏦 Histórico de Levantamentos</strong>
    <div style="max-height:140px;overflow-y:auto;margin-bottom:10px;">
      ${(!levs || levs.length === 0) ? '<p style="font-size:12px;color:var(--cinza);">Sem levantamentos.</p>' : levs.map(l => `
        <div style="border-bottom:1px solid #e5e7eb;padding:6px 0;font-size:12px;">
          <strong>${l.valor} Kz</strong> (${esc(l.metodo)}) • <span class="badge ${l.estado === 'aprovado' ? 'b-concluida' : l.estado === 'rejeitado' ? 'b-cancelada' : 'b-pendente'}">${esc(l.estado)}</span>
          ${l.estado === 'pendente' ? `<div class="row-actions">
            <button class="btn btn-sm btn-green" onclick="adminProcessarLevantamento('${l.id}','aprovar','${targetId}')">✅ Aprovar</button>
            <button class="btn btn-sm btn-red" onclick="adminProcessarLevantamento('${l.id}','rejeitar','${targetId}')">✖️ Rejeitar</button>
          </div>` : ''}
        </div>`).join('')}
    </div>

    <strong style="font-size:13px;">📑 Histórico de Transações</strong>
    <div style="max-height:130px;overflow-y:auto;">
      ${(!trans || trans.length === 0) ? '<p style="font-size:12px;color:var(--cinza);">Sem transações.</p>' : trans.map(t => `
        <div style="border-bottom:1px solid #e5e7eb;padding:5px 0;font-size:11px;">
          <strong>${t.valor} Kz</strong> — ${esc(t.descricao)} (${esc(t.estado)})
        </div>`).join('')}
    </div>`;
}

async function adminConfirmarComissao(pagId, targetId) {
  if (!confirm('Confirmar que o motoqueiro entregou esta comissão à plataforma?')) return;
  const { error } = await sb.rpc('confirmar_comissao', { p_pagamento_id: pagId });
  if (error) return avisar('Erro: ' + error.message);
  avisar('✅ Comissão adicionada ao Saldo Disponível!');
  carregarCarteiraAdmin(targetId);
}

async function adminSolicitarLevantamento(targetId) {
  const val = Number(document.getElementById(`levValor_${targetId}`).value);
  const met = document.getElementById(`levMetodo_${targetId}`).value;
  const dest = document.getElementById(`levDest_${targetId}`).value.trim();
  if (!val || val <= 0 || !dest) return avisar('Informe valor e destino do levantamento.');
  if (!confirm(`Confirmar pedido de levantamento de ${val} Kz via ${met}?`)) return;
  const { error } = await sb.rpc('solicitar_levantamento', { p_valor: val, p_metodo: met, p_destino: dest });
  if (error) return avisar('Erro: ' + error.message);
  avisar('💸 Pedido de levantamento registado (pendente de confirmação)!');
  carregarCarteiraAdmin(targetId);
}

async function adminProcessarLevantamento(id, acao, targetId) {
  if (!confirm(`Deseja mesmo ${acao} este levantamento?`)) return;
  const { error } = await sb.rpc('processar_levantamento', { p_levantamento_id: id, p_acao: acao });
  if (error) return avisar('Erro: ' + error.message);
  avisar(acao === 'aprovar' ? '✅ Levantamento aprovado!' : '↩️ Levantamento rejeitado e saldo devolvido!');
  carregarCarteiraAdmin(targetId);
}

function abrirInfoLegal(tipo) {
  const tit = document.getElementById('legalTitulo'), txt = document.getElementById('legalTexto');
  if (tipo === 'termos') {
    tit.innerText = '📄 Termos e Condições — CabeMotos N.A';
    txt.innerText = 'A CabeMotos N.A intermedeia solicitações de transporte (moto 2 rodas, 3 rodas e cargas) em Luanda, Ícolo e Bengo e Bengo. Os valores exibidos seguem a tabela por distância. Motoristas devem atuar com documento válido (BI), capacete e matrícula regularizada. Contas que violem regras podem ser suspensas.';
  } else {
    tit.innerText = '🛡️ Política de Privacidade';
    txt.innerText = 'Recolhemos nome, telefone/WhatsApp, fotografia, localização GPS em tempo real durante corridas e Bilhete de Identidade (apenas para verificação de motoristas, em armazenamento privado). Os dados nunca são vendidos a terceiros e servem exclusivamente para operar viagens com segurança.';
  }
  document.getElementById('modalInfoLegal').classList.remove('hidden');
}
// FIM DO DEFINICOES.JS
