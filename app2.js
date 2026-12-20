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

// === MAPA, PARAGENS, ESCOLAS E BAIRROS (LUANDA, ÍCOLO E BENGO E BENGO) ===
const LIMITES_LB = [[-9.85, 12.90], [-8.15, 14.20]];

const LOCAIS_CONHECIDOS = [
  { n: '🚏 Paragem da Mutamba (TCUL)', lat: -8.8151, lng: 13.2324, t: 'paragem' },
  { n: '🚏 Largo 1º de Maio / Independência', lat: -8.8289, lng: 13.2442, t: 'paragem' },
  { n: '🏫 IMEL - Inst. Médio de Economia', lat: -8.8299, lng: 13.2461, t: 'escola' },
  { n: '🏫 IMCL - Inst. Médio Comercial', lat: -8.8289, lng: 13.2442, t: 'escola' },
  { n: '🏫 Escola Portuguesa / Mediateca', lat: -8.8320, lng: 13.2454, t: 'escola' },
  { n: '🏫 UAN - Univ. Agostinho Neto (Camama)', lat: -8.9421, lng: 13.2815, t: 'escola' },
  { n: '🏫 UCAN - Univ. Católica (Palanca)', lat: -8.8543, lng: 13.2812, t: 'escola' },
  { n: '🚏 Paragem do Palanca / Mercado', lat: -8.8607, lng: 13.2661, t: 'paragem' },
  { n: '📍 Bairro Maianga', lat: -8.8469, lng: 13.2370, t: 'bairro' },
  { n: '📍 Golf II / Sector 11A', lat: -8.8814, lng: 13.2756, t: 'bairro' },
  { n: '📍 Cazenga / Hoji ya Henda', lat: -8.8052, lng: 13.2897, t: 'bairro' },
  { n: '🚏 Paragem de Viana (Vila)', lat: -8.9055, lng: 13.3750, t: 'paragem' },
  { n: '📍 Zango (Viana)', lat: -9.0140, lng: 13.3992, t: 'bairro' },
  { n: '🚏 Paragem do Zango III', lat: -9.0481, lng: 13.4118, t: 'paragem' },
  { n: '🚏 Centralidade do Kilamba (Entrada)', lat: -8.9937, lng: 13.2664, t: 'paragem' },
  { n: '📍 Kilamba (Centro)', lat: -9.0199, lng: 13.2560, t: 'bairro' },
  { n: '📍 Talatona (Centro)', lat: -8.9178, lng: 13.1856, t: 'bairro' },
  { n: '📍 Camama (Rotunda)', lat: -8.9361, lng: 13.2652, t: 'bairro' },
  { n: '🚏 Paragem do Benfica (Mercado)', lat: -8.9314, lng: 13.1600, t: 'paragem' },
  { n: '📍 Benfica (Zona Sul)', lat: -8.9385, lng: 13.1587, t: 'bairro' },
  { n: '🚏 Paragem dos Ramiros (Centro)', lat: -9.0626, lng: 13.0456, t: 'paragem' },
  { n: '🏥 Hospital Geral dos Ramiros', lat: -9.0600, lng: 13.0435, t: 'hospital' },
  { n: '🚏 Paragem de Cacuaco / Kikolo', lat: -8.7815, lng: 13.3338, t: 'paragem' },
  { n: '📍 Cacuaco (Via Expressa)', lat: -8.8590, lng: 13.4301, t: 'bairro' },
  { n: '🏫 ISPKA / Cangonjo (Cacuaco)', lat: -8.8329, lng: 13.4193, t: 'escola' },
  { n: '📍 Centralidade do Sequele', lat: -8.8906, lng: 13.4721, t: 'bairro' },
  { n: '🚏 Catete (Ícolo e Bengo)', lat: -9.1100, lng: 13.6896, t: 'paragem' },
  { n: '📍 Calumbo (Viana / Ícolo e Bengo)', lat: -9.1469, lng: 13.4194, t: 'bairro' },
  { n: '🚏 Caxito (Bengo)', lat: -8.5800, lng: 13.6642, t: 'paragem' }
];

function dentroDeLuandaBengo(lat, lng) {
  return lat >= -9.85 && lat <= -8.15 && lng >= 12.90 && lng <= 14.20;
}

function iniciarCliente() {
  document.getElementById('clienteApp').classList.remove('hidden');
  renderizarPerfil('cliTabPerfil'); renderizarApoio('cliTabApoio');
  const destInput = document.getElementById('cliDestinoTexto');
  if (destInput) destInput.addEventListener('focus', () => { if (!destInput.value.trim()) mostrarPopulares('destino'); });

  setTimeout(() => {
    mapCliente = L.map('mapCliente', {
      zoomControl: false, maxBounds: LIMITES_LB, maxBoundsViscosity: 1.0, minZoom: 9
    }).setView(cliOrigem, 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(mapCliente);

    // Mostrar paragens, escolas e hospitais no mapa
    LOCAIS_CONHECIDOS.forEach(l => {
      if (l.t === 'bairro') return;
      const emoji = l.t === 'escola' ? '🏫' : l.t === 'hospital' ? '🏥' : '🚏';
      const ico = L.divIcon({ className: 'custom-icon', html: `<span style="font-size:18px;">${emoji}</span>`, iconSize: [24, 24], iconAnchor: [12, 12] });
      L.marker([l.lat, l.lng], { icon: ico }).addTo(mapCliente)
        .bindPopup(`<strong>${esc(l.n)}</strong><br><button class="btn btn-sm btn-primary" onclick="selecionarLugar('destino','${l.n.replace(/'/g,"\\'")}',${l.lat},${l.lng})">🏁 Ir para aqui</button>`);
    });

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

function iniciarMotorista() {
  document.getElementById('motoristaApp').classList.remove('hidden');
  renderizarPerfil('motTabPerfil'); renderizarApoio('motTabApoio');
  document.getElementById('motInfoMoto').innerText = `${perfilAtual.moto_modelo || ''} • ${perfilAtual.moto_matricula || ''}`;
  if (!perfilAtual.aprovado) { document.getElementById('motAvisoAprovacao').classList.remove('hidden'); document.getElementById('btnToggleDisp').disabled = true; }
  atualizarUIMotoristaDisponivel();
  setTimeout(() => {
    mapMotorista = L.map('mapMotorista', {
      zoomControl: false, maxBounds: LIMITES_LB, maxBoundsViscosity: 1.0, minZoom: 9
    }).setView([-8.8390, 13.2894], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(mapMotorista);
    iniciarGPSMotorista(); carregarEstadoMotorista();
  }, 150);
  setInterval(() => { if (perfilAtual && perfilAtual.tipo === 'motorista') carregarEstadoMotorista(); }, 8000);
}

function usarMeuGPSCliente() {
  if (!navigator.geolocation) return avisar('GPS indisponível.');
  navigator.geolocation.getCurrentPosition(pos => {
    const lat = pos.coords.latitude, lng = pos.coords.longitude;
    if (!dentroDeLuandaBengo(lat, lng)) return avisar('Serviço apenas em Luanda, Ícolo e Bengo e Bengo.');
    cliOrigem = [lat, lng];
    if (mkCliOrigem) mkCliOrigem.setLatLng(cliOrigem);
    if (mapCliente) mapCliente.setView(cliOrigem, 15);
    document.getElementById('cliOrigemTexto').value = 'Minha localização GPS';
    if (cliDestino) calcularRotaCliente();
  }, () => avisar('Ative o GPS do telemóvel.'), { enableHighAccuracy: true });
}

function renderizarSugestoes(box, tipo, lista) {
  box.classList.remove('hidden');
  box.innerHTML = '';
  lista.forEach(lug => {
    const div = document.createElement('div');
    div.style.cssText = 'padding:10px; font-size:13px; border-bottom:1px solid #e5e7eb; cursor:pointer;';
    div.innerText = lug.nome;
    div.onclick = () => selecionarLugar(tipo, lug.nome, lug.lat, lug.lng);
    box.appendChild(div);
  });
}

function mostrarPopulares(tipo) {
  const box = document.getElementById(tipo === 'origem' ? 'sugestoesOrigem' : 'sugestoesDestino');
  if (!box) return;
  renderizarSugestoes(box, tipo, LOCAIS_CONHECIDOS.slice(0, 10).map(l => ({ nome: l.n, lat: l.lat, lng: l.lng })));
}

let timerBuscaLugar = null;
function digitarLugar(tipo) {
  clearTimeout(timerBuscaLugar);
  const txt = document.getElementById(tipo === 'origem' ? 'cliOrigemTexto' : 'cliDestinoTexto').value.trim();
  const box = document.getElementById(tipo === 'origem' ? 'sugestoesOrigem' : 'sugestoesDestino');
  if (!txt) { mostrarPopulares(tipo); return; }
  if (txt.toLowerCase().includes('minha localização')) { box.classList.add('hidden'); return; }

  // Mostra logo os locais conhecidos que combinam
  const qNorm = txt.toLowerCase();
  const locaisMatch = LOCAIS_CONHECIDOS
    .filter(l => l.n.toLowerCase().includes(qNorm))
    .map(l => ({ nome: l.n, lat: l.lat, lng: l.lng }));
  if (locaisMatch.length > 0) renderizarSugestoes(box, tipo, locaisMatch);

  if (txt.length >= 3) timerBuscaLugar = setTimeout(() => buscarLugar(tipo, locaisMatch), 650);
}

async function buscarLugar(tipo, locaisPrevios = []) {
  const input = document.getElementById(tipo === 'origem' ? 'cliOrigemTexto' : 'cliDestinoTexto');
  const box = document.getElementById(tipo === 'origem' ? 'sugestoesOrigem' : 'sugestoesDestino');
  const q = input.value.trim();
  if (q.length < 2) { mostrarPopulares(tipo); return; }

  const qNorm = q.toLowerCase();
  const locais = locaisPrevios.length ? locaisPrevios : LOCAIS_CONHECIDOS
    .filter(l => l.n.toLowerCase().includes(qNorm))
    .map(l => ({ nome: l.n, lat: l.lat, lng: l.lng }));

  if (locais.length === 0) {
    box.classList.remove('hidden');
    box.innerHTML = '<div style="padding:10px; font-size:12px; color:#6b7280;">🔍 Procurando paragens, escolas e bairros...</div>';
  }

  let online = [];
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&countrycodes=ao&viewbox=12.90,-8.15,14.20,-9.85&bounded=1&limit=5&q=${encodeURIComponent(q)}`);
    const dados = await r.json();
    online = (dados || []).map(item => ({
      nome: '📍 ' + item.display_name.split(',').slice(0, 3).join(', '),
      lat: parseFloat(item.lat), lng: parseFloat(item.lon)
    }));
  } catch {}

  if (online.length === 0) {
    try {
      const r2 = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&bbox=12.90,-9.85,14.20,-8.15&limit=5`);
      const d2 = await r2.json();
      online = (d2.features || []).map(f => {
        const p = f.properties || {};
        return {
          nome: '📍 ' + [p.name, p.street, p.city || p.state].filter(Boolean).slice(0, 3).join(', '),
          lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0]
        };
      });
    } catch {}
  }

  const todos = [...locais, ...online.filter(r => dentroDeLuandaBengo(r.lat, r.lng))];
  if (todos.length === 0) {
    box.classList.remove('hidden');
    box.innerHTML = '<div style="padding:10px; font-size:12px; color:#dc2626;">Não encontrado. Tente o nome do bairro (ex: Benfica, Viana, Kilamba) ou toque no mapa.</div>';
    return;
  }
  renderizarSugestoes(box, tipo, todos);
}

function selecionarLugar(tipo, nome, lat, lng) {
  const icoOrig = L.divIcon({ className:'custom-icon', html:'📍', iconSize:[30,30], iconAnchor:[15,30] });
  const icoDest = L.divIcon({ className:'custom-icon', html:'🏁', iconSize:[30,30], iconAnchor:[15,30] });
  if (tipo === 'origem') {
    cliOrigem = [lat, lng];
    document.getElementById('cliOrigemTexto').value = nome;
    document.getElementById('sugestoesOrigem')?.classList.add('hidden');
    if (mkCliOrigem) mkCliOrigem.setLatLng(cliOrigem);
    else mkCliOrigem = L.marker(cliOrigem, { icon: icoOrig }).addTo(mapCliente);
    if (mapCliente) mapCliente.setView(cliOrigem, 15);
  } else {
    cliDestino = [lat, lng];
    document.getElementById('cliDestinoTexto').value = nome;
    document.getElementById('sugestoesDestino')?.classList.add('hidden');
    if (mkCliDestino) mkCliDestino.setLatLng(cliDestino);
    else mkCliDestino = L.marker(cliDestino, { icon: icoDest }).addTo(mapCliente);
    if (mapCliente) mapCliente.setView(cliDestino, 15);
  }
  if (cliDestino) calcularRotaCliente();
}
// FIM DO APP2.JS
