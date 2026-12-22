// === MOTOTAXISTA ===
function iniciarMotorista() {
  document.getElementById('motoristaApp').classList.remove('hidden');
  renderizarPerfil('motTabPerfil'); renderizarApoio('motTabApoio');
  document.getElementById('motInfoMoto').innerText = `${perfilAtual.moto_modelo || ''} • ${perfilAtual.moto_matricula || ''} • 📍 ${perfilAtual.zona_atuacao || 'Luanda'}`;
  if (!perfilAtual.aprovado) { document.getElementById('motAvisoAprovacao').classList.remove('hidden'); document.getElementById('btnToggleDisp').disabled = true; }
  atualizarUIMotoristaDisponivel();
  setTimeout(() => {
    mapMotorista = L.map('mapMotorista', { zoomControl: false, maxBounds: LIMITES_LB, maxBoundsViscosity: 1.0, minZoom: 8 }).setView([-8.8390, 13.2894], 13);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', { maxZoom: 19 }).addTo(mapMotorista);
    iniciarGPSMotorista(); carregarEstadoMotorista();
  }, 150);
  setInterval(() => { if (perfilAtual && perfilAtual.tipo === 'motorista') carregarEstadoMotorista(); }, 8000);
}
function mudarAbaMotorista(aba, btn) {
  ['motTabPedidos','motTabGanhos','motTabPerfil','motTabApoio'].forEach(id => document.getElementById(id).classList.add('hidden'));
  document.getElementById({ pedidos:'motTabPedidos', ganhos:'motTabGanhos', perfil:'motTabPerfil', apoio:'motTabApoio' }[aba]).classList.remove('hidden');
  if (btn) { document.querySelectorAll('#motoristaApp .nav-item').forEach(b => b.classList.remove('active')); btn.classList.add('active'); }
  if (aba === 'pedidos' && mapMotorista) setTimeout(() => mapMotorista.invalidateSize(), 150);
  if (aba === 'ganhos') carregarEstadoMotorista();
}
function atualizarUIMotoristaDisponivel() {
  const d = perfilAtual.disponivel;
  document.getElementById('motEstadoLabel').innerText = d ? 'Estado: Disponível 🟢' : 'Estado: Indisponível 🔴';
  const b = document.getElementById('btnToggleDisp'); b.innerText = d ? 'Ficar Indisponível' : 'Ficar Disponível';
  b.className = d ? 'btn btn-sm btn-red' : 'btn btn-sm btn-green';
}
async function alternarDisponibilidade() {
  const n = !perfilAtual.disponivel;
  const { error } = await sb.from('perfis').update({ disponivel: n }).eq('id', usuarioAtual.id);
  if (error) return avisar('Erro.');
  perfilAtual.disponivel = n; atualizarUIMotoristaDisponivel(); carregarEstadoMotorista();
}
function iniciarGPSMotorista() {
  if (!navigator.geolocation) return;
  gpsWatchId = navigator.geolocation.watchPosition(async pos => {
    const lat = pos.coords.latitude, lng = pos.coords.longitude;
    if (mapMotorista) {
      const ico = L.divIcon({ className:'custom-icon', html:'🏍️', iconSize:[30,30], iconAnchor:[15,15] });
      if (mkMotEu) mkMotEu.setLatLng([lat, lng]); else { mkMotEu = L.marker([lat, lng], { icon: ico }).addTo(mapMotorista); mapMotorista.setView([lat, lng], 14); }
    }
    await sb.from('perfis').update({ lat, lng }).eq('id', usuarioAtual.id);
  }, null, { enableHighAccuracy: true, maximumAge: 5000 });
}
async function carregarEstadoMotorista() {
  const { data: minhas } = await sb.from('corridas').select('*, cliente:cliente_id(nome_completo, telefone)').eq('motorista_id', usuarioAtual.id).order('criado_em', { ascending: false });
  const lista = minhas || [], ativa = lista.find(c => ['aceite', 'em_andamento'].includes(c.estado));
  const boxA = document.getElementById('motCorridaAtivaBox');
  if (ativa) {
    boxA.classList.remove('hidden'); const cli = ativa.cliente || {};
    boxA.innerHTML = `<div style="display:flex;justify-content:space-between;"><strong>${ativa.tipo_servico === 'carga' ? '📦 Transporte de Carga' : '🏍️ Viagem em Curso'}</strong>${badgeEstado(ativa.estado)}</div>
      <p style="font-size:13px;margin:8px 0;">👤 <strong>${esc(cli.nome_completo)}</strong><br>📍 ${esc(ativa.origem_texto)} → 🏁 ${esc(ativa.destino_texto)}<br>💰 <strong>${ativa.preco_estimado} Kz</strong> (${ativa.distancia_km} km)</p>
      ${ativa.descricao_roupa ? `<div style="background:#fef3c7;padding:8px;border-radius:8px;font-size:12px;margin-bottom:6px;">👕 <strong>Roupa / Ref.:</strong> ${esc(ativa.descricao_roupa)}</div>` : ''}
      ${ativa.foto_roupa_url ? `<img src="${esc(ativa.foto_roupa_url)}" style="width:100%;max-height:150px;object-fit:cover;border-radius:10px;margin-bottom:8px;" />` : ''}
      <div class="grid-2" style="margin-bottom:8px;">
        <a href="tel:${esc(cli.telefone)}" class="btn btn-sm btn-dark" style="margin:0;text-decoration:none;">📞 Ligar</a>
        <a href="${whatsappLink(cli.telefone)}" target="_blank" class="btn btn-sm btn-green" style="margin:0;text-decoration:none;">💬 WhatsApp</a>
      </div>
      <div class="row-actions">${ativa.estado === 'aceite' ? `<button class="btn btn-blue" onclick="atualizarEstadoCorridaMot('${ativa.id}','em_andamento')">▶️ Iniciar</button>` : `<button class="btn btn-green" onclick="atualizarEstadoCorridaMot('${ativa.id}','concluida')">🏁 Concluir</button>`}</div>`;
    if (mapMotorista) {
      const ico = L.divIcon({ className:'custom-icon', html:'📍', iconSize:[30,30], iconAnchor:[15,30] });
      if (mkMotCli) mkMotCli.setLatLng([ativa.origem_lat, ativa.origem_lng]); else mkMotCli = L.marker([ativa.origem_lat, ativa.origem_lng], { icon: ico }).addTo(mapMotorista);
    }
  } else {
    boxA.classList.add('hidden');
    if (mkMotCli && mapMotorista) { mapMotorista.removeLayer(mkMotCli); mkMotCli = null; }
  }
  const boxP = document.getElementById('motListaPendentes');
  if (!perfilAtual.aprovado || !perfilAtual.disponivel || ativa) {
    boxP.innerHTML = `<p style="font-size:13px;color:var(--cinza);">${ativa ? 'Finalize a corrida atual.' : 'Fique disponível para receber pedidos.'}</p>`;
  } else {
    const { data: pend } = await sb.from('corridas').select('*, cliente:cliente_id(nome_completo)').eq('estado', 'pendente').order('criado_em', { ascending: false });
    const filt = (pend || []).filter(c => !motCorridasRecusadas.has(c.id));
    boxP.innerHTML = filt.length === 0 ? '<p style="font-size:13px;color:var(--cinza);">Sem solicitações.</p>' : filt.map(c => `
      <div style="border-bottom:1px solid #e5e7eb;padding:10px 0;">
        <strong>${c.preco_estimado} Kz</strong> • ${c.distancia_km} km • ${c.tipo_servico === 'carga' ? '📦 Carga' : '🏍️ Passageiro'}<br>
        <span style="font-size:12px;">👤 ${esc(c.cliente?.nome_completo)}<br>📍 ${esc(c.origem_texto)} → 🏁 ${esc(c.destino_texto)}</span>
        ${c.descricao_roupa ? `<div style="font-size:11px;color:#92400e;margin-top:3px;">👕 ${esc(c.descricao_roupa)}</div>` : ''}
        <div class="row-actions"><button class="btn btn-sm btn-green" onclick="aceitarPedido('${c.id}')">✅ Aceitar</button><button class="btn btn-sm btn-outline" onclick="recusarPedido('${c.id}')">✖️ Recusar</button></div>
      </div>`).join('');
  }
  const conc = lista.filter(c => c.estado === 'concluida');
  document.getElementById('motTotalCorridas').innerText = conc.length;
  document.getElementById('motTotalGanhos').innerText = `${conc.reduce((s, c) => s + Number(c.preco_estimado || 0), 0)} Kz`;
  document.getElementById('motHistoricoLista').innerHTML = lista.map(c => `<div style="border-bottom:1px solid #e5e7eb;padding:8px 0;font-size:13px;"><div style="display:flex;justify-content:space-between;"><strong>${c.preco_estimado} Kz</strong>${badgeEstado(c.estado)}</div><div style="color:var(--cinza);font-size:12px;">${esc(c.origem_texto)} → ${esc(c.destino_texto)}</div></div>`).join('') || 'Sem corridas.';
}
async function aceitarPedido(id) {
  const { data, error } = await sb.from('corridas').update({ motorista_id: usuarioAtual.id, estado: 'aceite' }).eq('id', id).eq('estado', 'pendente').select();
  if (error || !data || data.length === 0) return avisar('Pedido indisponível.');
  avisar('✅ Corrida aceite!'); carregarEstadoMotorista();
}
function recusarPedido(id) { motCorridasRecusadas.add(id); carregarEstadoMotorista(); }
async function atualizarEstadoCorridaMot(id, est) { await sb.from('corridas').update({ estado: est }).eq('id', id); avisar(est === 'concluida' ? '🏁 Concluída!' : '🚀 Iniciada!'); carregarEstadoMotorista(); }

// === ADMINISTRADOR ===
function iniciarAdmin() {
  document.getElementById('adminApp').classList.remove('hidden'); renderizarPerfil('admTabPerfil');
  document.getElementById('admTarifaBase').value = configApp.tarifa_base;
  document.getElementById('admPrecoKm').value = configApp.preco_km;
  document.getElementById('admTelApoio').value = configApp.telefone_apoio;
  adminCarregarDados();
}
function mudarAbaAdmin(aba, btn) {
  ['admTabRelatorios','admTabMotoristas','admTabClientes','admTabCorridas','admTabPerfil'].forEach(id => document.getElementById(id).classList.add('hidden'));
  document.getElementById({ relatorios:'admTabRelatorios', motoristas:'admTabMotoristas', clientes:'admTabClientes', corridas:'admTabCorridas', perfil:'admTabPerfil' }[aba]).classList.remove('hidden');
  if (btn) { document.querySelectorAll('#adminApp .nav-item').forEach(b => b.classList.remove('active')); btn.classList.add('active'); }
  adminCarregarDados();
}
async function adminCarregarDados() {
  const [{ data: perfis }, { data: corridas }] = await Promise.all([
    sb.from('perfis').select('*').order('criado_em', { ascending: false }),
    sb.from('corridas').select('*, cliente:cliente_id(nome_completo), motorista:motorista_id(nome_completo)').order('criado_em', { ascending: false })
  ]);
  const lp = perfis || [], lc = corridas || [], clis = lp.filter(p => p.tipo === 'cliente'), mots = lp.filter(p => p.tipo === 'motorista');
  const conc = lc.filter(c => c.estado === 'concluida'), canc = lc.filter(c => c.estado === 'cancelada');
  const fat = conc.reduce((s, c) => s + Number(c.preco_estimado || 0), 0);

  document.getElementById('admStatsGrid').innerHTML = `
    <div class="stat-box"><div class="stat-val">${clis.length}</div><div class="stat-lbl">Clientes</div></div>
    <div class="stat-box"><div class="stat-val">${mots.length}</div><div class="stat-lbl">Motoristas</div></div>
    <div class="stat-box"><div class="stat-val" style="color:var(--verde);">${conc.length}</div><div class="stat-lbl">Concluídas</div></div>
    <div class="stat-box"><div class="stat-val" style="color:var(--vermelho);">${canc.length}</div><div class="stat-lbl">Canceladas</div></div>
    <div class="stat-box" style="grid-column:span 2;"><div class="stat-val" style="color:var(--azul);">${fat} Kz</div><div class="stat-lbl">Total Pagamentos</div></div>`;
  document.getElementById('admPagamentosLista').innerHTML = conc.map(c => `<div style="border-bottom:1px solid #e5e7eb;padding:8px 0;font-size:13px;"><strong>${c.preco_estimado} Kz</strong> (${esc(c.metodo_pagamento)}) — ${esc(c.cliente?.nome_completo)} ➔ ${esc(c.motorista?.nome_completo)}</div>`).join('') || 'Sem pagamentos.';
  document.getElementById('admMotoristasLista').innerHTML = mots.map(m => `<div style="border-bottom:1px solid #e5e7eb;padding:10px 0;font-size:13px;">
    <strong>${esc(m.nome_completo)}</strong> (${esc(m.telefone)}) • 📍 ${esc(m.zona_atuacao || '---')}<br>🏍️ ${esc(m.moto_modelo)} • <strong>${esc(m.moto_matricula)}</strong><br>${m.aprovado ? '✅ Aprovado' : '⏳ Pendente'} | ${m.bloqueado ? '⛔ Bloqueado' : 'Ativo'}
    <div class="row-actions">${!m.aprovado ? `<button class="btn btn-sm btn-green" onclick="adminAlterarPerfil('${m.id}',{aprovado:true})">Aprovar</button>` : ''}
    <button class="btn btn-sm ${m.bloqueado ? 'btn-blue' : 'btn-red'}" onclick="adminAlterarPerfil('${m.id}',{bloqueado:${!m.bloqueado}})">${m.bloqueado ? 'Desbloquear' : 'Bloquear'}</button></div></div>`).join('');
  document.getElementById('admClientesLista').innerHTML = clis.map(c => `<div style="border-bottom:1px solid #e5e7eb;padding:10px 0;font-size:13px;display:flex;justify-content:space-between;align-items:center;">
    <div><strong>${esc(c.nome_completo)}</strong><br><span style="color:var(--cinza);">📞 ${esc(c.telefone)}</span></div>
    <button class="btn btn-sm ${c.bloqueado ? 'btn-blue' : 'btn-red'}" onclick="adminAlterarPerfil('${c.id}',{bloqueado:${!c.bloqueado}})">${c.bloqueado ? 'Desbloquear' : 'Bloquear'}</button></div>`).join('');
  const f = document.getElementById('admFiltroEstado').value;
  document.getElementById('admCorridasLista').innerHTML = lc.filter(c => f === 'todas' ? true : f === 'pendente' ? ['pendente','aceite','em_andamento'].includes(c.estado) : c.estado === f).map(c => `
    <div style="border-bottom:1px solid #e5e7eb;padding:8px 0;font-size:12px;"><div style="display:flex;justify-content:space-between;"><strong>${c.preco_estimado} Kz (${c.tipo_servico === 'carga' ? 'Carga' : 'Viagem'})</strong>${badgeEstado(c.estado)}</div>
    <div>Cliente: ${esc(c.cliente?.nome_completo)} | Moto: ${esc(c.motorista?.nome_completo || '---')}</div></div>`).join('');
}
async function adminAlterarPerfil(id, c) { await sb.from('perfis').update(c).eq('id', id); avisar('✅ Atualizado!'); adminCarregarDados(); }
async function adminSalvarPrecos() {
  const tarifa_base = Number(document.getElementById('admTarifaBase').value), preco_km = Number(document.getElementById('admPrecoKm').value), telefone_apoio = document.getElementById('admTelApoio').value.trim();
  const { error } = await sb.from('configuracoes').update({ tarifa_base, preco_km, telefone_apoio }).eq('id', 1);
  if (error) return avisar('Erro ao salvar.');
  configApp = { id: 1, tarifa_base, preco_km, telefone_apoio }; avisar('💲 Preços salvos!');
}
async function adminCadastrarCliente() {
  const nome = document.getElementById('admCliNome').value.trim(), tel = limparTel(document.getElementById('admCliTel').value), senha = document.getElementById('admCliSenha').value;
  if (!nome || tel.length < 9 || senha.length < 6) return avisar('Preencha nome, telefone (9 dígitos) e senha (mín. 6).');
  const email = telToEmail(tel);
  const sbTemp = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await sbTemp.auth.signUp({ email, password: senha });
  if (error) return avisar('Erro: ' + error.message);
  if (data.user) await sb.from('perfis').upsert({ id: data.user.id, email, nome_completo: nome, telefone: tel, tipo: 'cliente', aprovado: true });
  avisar('✅ Cliente cadastrado!'); adminCarregarDados();
}
// FIM DO APP3.JS
