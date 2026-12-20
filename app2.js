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

// === MOTOTAXISTA ===
function iniciarMotorista() {
  document.getElementById('motoristaApp').classList.remove('hidden');
  renderizarPerfil('motTabPerfil'); renderizarApoio('motTabApoio');
  document.getElementById('motInfoMoto').innerText = `${perfilAtual.moto_modelo || ''} • ${perfilAtual.moto_matricula || ''}`;
  if (!perfilAtual.aprovado) { document.getElementById('motAvisoAprovacao').classList.remove('hidden'); document.getElementById('btnToggleDisp').disabled = true; }
  atualizarUIMotoristaDisponivel();
  setTimeout(() => {
    mapMotorista = L.map('mapMotorista', { zoomControl: false }).setView([-8.8390, 13.2894], 15);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(mapMotorista);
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
      if (mkMotEu) mkMotEu.setLatLng([lat, lng]); else { mkMotEu = L.marker([lat, lng], { icon: ico }).addTo(mapMotorista); mapMotorista.setView([lat, lng], 15); }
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
    boxA.innerHTML = `<div style="display:flex;justify-content:space-between;"><strong>Corrida em Curso</strong>${badgeEstado(ativa.estado)}</div>
      <p style="font-size:13px;margin:8px 0;">👤 <strong>${esc(cli.nome_completo)}</strong> (<a href="tel:${esc(cli.telefone)}">${esc(cli.telefone)}</a>)<br>📍 ${esc(ativa.origem_texto)} → 🏁 ${esc(ativa.destino_texto)}<br>💰 <strong>${ativa.preco_estimado} Kz</strong></p>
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
        <strong>${c.preco_estimado} Kz</strong> • ${c.distancia_km} km<br><span style="font-size:12px;">👤 ${esc(c.cliente?.nome_completo)} • 📍 ${esc(c.origem_texto)} → 🏁 ${esc(c.destino_texto)}</span>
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
    <strong>${esc(m.nome_completo)}</strong> (${esc(m.telefone)})<br>🏍️ ${esc(m.moto_modelo)} • <strong>${esc(m.moto_matricula)}</strong><br>${m.aprovado ? '✅ Aprovado' : '⏳ Pendente'} | ${m.bloqueado ? '⛔ Bloqueado' : 'Ativo'}
    <div class="row-actions">${!m.aprovado ? `<button class="btn btn-sm btn-green" onclick="adminAlterarPerfil('${m.id}',{aprovado:true})">Aprovar</button>` : ''}
    <button class="btn btn-sm ${m.bloqueado ? 'btn-blue' : 'btn-red'}" onclick="adminAlterarPerfil('${m.id}',{bloqueado:${!m.bloqueado}})">${m.bloqueado ? 'Desbloquear' : 'Bloquear'}</button></div></div>`).join('');
  document.getElementById('admClientesLista').innerHTML = clis.map(c => `<div style="border-bottom:1px solid #e5e7eb;padding:10px 0;font-size:13px;display:flex;justify-content:space-between;align-items:center;">
    <div><strong>${esc(c.nome_completo)}</strong><br><span style="color:var(--cinza);">📞 ${esc(c.telefone)}</span></div>
    <button class="btn btn-sm ${c.bloqueado ? 'btn-blue' : 'btn-red'}" onclick="adminAlterarPerfil('${c.id}',{bloqueado:${!c.bloqueado}})">${c.bloqueado ? 'Desbloquear' : 'Bloquear'}</button></div>`).join('');
  const f = document.getElementById('admFiltroEstado').value;
  document.getElementById('admCorridasLista').innerHTML = lc.filter(c => f === 'todas' ? true : f === 'pendente' ? ['pendente','aceite','em_andamento'].includes(c.estado) : c.estado === f).map(c => `
    <div style="border-bottom:1px solid #e5e7eb;padding:8px 0;font-size:12px;"><div style="display:flex;justify-content:space-between;"><strong>${c.preco_estimado} Kz</strong>${badgeEstado(c.estado)}</div>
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
// FIM DO APP2.JS
// === PESQUISA DE ENDEREÇOS (DIGITAR PARTIDA E DESTINO) ===
let timerBuscaLugar = null;
function digitarLugar(tipo) {
  clearTimeout(timerBuscaLugar);
  const txt = document.getElementById(tipo === 'origem' ? 'cliOrigemTexto' : 'cliDestinoTexto').value.trim();
  const box = document.getElementById(tipo === 'origem' ? 'sugestoesOrigem' : 'sugestoesDestino');
  if (txt.length < 3 || txt.toLowerCase().includes('minha localização')) {
    box.classList.add('hidden');
    return;
  }
  timerBuscaLugar = setTimeout(() => buscarLugar(tipo), 650);
}

async function buscarLugar(tipo) {
  const input = document.getElementById(tipo === 'origem' ? 'cliOrigemTexto' : 'cliDestinoTexto');
  const box = document.getElementById(tipo === 'origem' ? 'sugestoesOrigem' : 'sugestoesDestino');
  const q = input.value.trim();
  if (q.length < 2) return avisar('Digite pelo menos 2 letras para procurar.');

  box.classList.remove('hidden');
  box.innerHTML = '<div style="padding:10px; font-size:12px; color:#6b7280;">🔍 Procurando em Angola...</div>';

  let resultados = [];
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&countrycodes=ao&limit=5&q=${encodeURIComponent(q)}`);
    const dados = await r.json();
    resultados = (dados || []).map(item => ({
      nome: item.display_name.split(',').slice(0, 3).join(', '),
      lat: parseFloat(item.lat),
      lng: parseFloat(item.lon)
    }));
  } catch {}

  if (resultados.length === 0) {
    try {
      const r2 = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&lat=${cliOrigem[0]}&lon=${cliOrigem[1]}&limit=5`);
      const d2 = await r2.json();
      resultados = (d2.features || []).map(f => {
        const p = f.properties || {};
        const partes = [p.name, p.street, p.city || p.state, p.country].filter(Boolean);
        return {
          nome: partes.slice(0, 3).join(', '),
          lat: f.geometry.coordinates[1],
          lng: f.geometry.coordinates[0]
        };
      });
    } catch {}
  }

  if (resultados.length === 0) {
    box.innerHTML = '<div style="padding:10px; font-size:12px; color:#dc2626;">Local não encontrado. Tente outro nome ou toque no mapa.</div>';
    return;
  }

  box.innerHTML = '';
  resultados.forEach(lug => {
    const div = document.createElement('div');
    div.style.cssText = 'padding:10px; font-size:13px; border-bottom:1px solid #e5e7eb; cursor:pointer;';
    div.innerText = '📍 ' + lug.nome;
    div.onclick = () => selecionarLugar(tipo, lug.nome, lug.lat, lug.lng);
    box.appendChild(div);
  });
}

function selecionarLugar(tipo, nome, lat, lng) {
  const icoOrig = L.divIcon({ className:'custom-icon', html:'📍', iconSize:[30,30], iconAnchor:[15,30] });
  const icoDest = L.divIcon({ className:'custom-icon', html:'🏁', iconSize:[30,30], iconAnchor:[15,30] });

  if (tipo === 'origem') {
    cliOrigem = [lat, lng];
    document.getElementById('cliOrigemTexto').value = nome;
    document.getElementById('sugestoesOrigem').classList.add('hidden');
    if (mkCliOrigem) mkCliOrigem.setLatLng(cliOrigem);
    else mkCliOrigem = L.marker(cliOrigem, { icon: icoOrig }).addTo(mapCliente);
    if (mapCliente) mapCliente.setView(cliOrigem, 15);
  } else {
    cliDestino = [lat, lng];
    document.getElementById('cliDestinoTexto').value = nome;
    document.getElementById('sugestoesDestino').classList.add('hidden');
    if (mkCliDestino) mkCliDestino.setLatLng(cliDestino);
    else mkCliDestino = L.marker(cliDestino, { icon: icoDest }).addTo(mapCliente);
    if (mapCliente) mapCliente.setView(cliDestino, 15);
  }

  if (cliDestino) calcularRotaCliente();
}


