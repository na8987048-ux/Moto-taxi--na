// === FUNÇÕES DO CLIENTE (MAPA EM TEMPO REAL, CANCELAR E AVALIAR) ===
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

// === MAPA E PESQUISA LIGADOS AO SUPABASE (LUANDA, ÍCOLO E BENGO E BENGO) ===
const LIMITES_LB = [[-9.85, 12.85], [-7.95, 14.80]];
let LOCAIS_BD = [];

function dentroDeLuandaBengo(lat, lng) {
  return lat >= -9.85 && lat <= -7.95 && lng >= 12.85 && lng <= 14.80;
}
function semAcento(txt) {
  return String(txt || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

async function iniciarCliente() {
  document.getElementById('clienteApp').classList.remove('hidden');
  renderizarPerfil('cliTabPerfil'); renderizarApoio('cliTabApoio');

  const { data: locais } = await sb.from('locais').select('*').order('nome');
  LOCAIS_BD = locais || [];

  const destIn = document.getElementById('cliDestinoTexto');
  if (destIn) destIn.addEventListener('focus', () => { if (!destIn.value.trim()) mostrarPopulares('destino'); });

  setTimeout(() => {
    mapCliente = L.map('mapCliente', {
      zoomControl: false, maxBounds: LIMITES_LB, maxBoundsViscosity: 1.0, minZoom: 8
    }).setView(cliOrigem, 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(mapCliente);

    const icones = { escola: '🏫', paragem: '🚏', mercado: '🛒', hospital: '🏥', referencia: '⭐', bairro: '📍' };
    LOCAIS_BD.forEach(l => {
      if (l.tipo === 'bairro') return;
      const ico = L.divIcon({ className: 'custom-icon', html: `<span style="font-size:17px;">${icones[l.tipo] || '📍'}</span>`, iconSize: [22, 22], iconAnchor: [11, 11] });
      L.marker([l.lat, l.lng], { icon: ico }).addTo(mapCliente)
        .bindPopup(`<strong>${esc(l.nome)}</strong><br><small>${esc(l.zona)}</small><br><button class="btn btn-sm btn-primary" onclick="selecionarLugar('destino','${l.nome.replace(/'/g,"\\'")}',${l.lat},${l.lng})">🏁 Ir para aqui</button>`);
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
  box.classList.remove('hidden'); box.innerHTML = '';
  lista.slice(0, 12).forEach(lug => {
    const div = document.createElement('div');
    div.style.cssText = 'padding:10px; font-size:13px; border-bottom:1px solid #e5e7eb; cursor:pointer;';
    div.innerText = lug.label || lug.nome;
    div.onclick = () => selecionarLugar(tipo, lug.nome, lug.lat, lug.lng);
    box.appendChild(div);
  });
}

function mostrarPopulares(tipo) {
  const box = document.getElementById(tipo === 'origem' ? 'sugestoesOrigem' : 'sugestoesDestino');
  if (!box || LOCAIS_BD.length === 0) return;
  const icones = { escola: '🏫', paragem: '🚏', mercado: '🛒', hospital: '🏥', referencia: '⭐', bairro: '📍' };
  const principais = LOCAIS_BD.filter(l => ['paragem', 'escola', 'mercado', 'bairro'].includes(l.tipo)).slice(0, 12)
    .map(l => ({ nome: l.nome, label: `${icones[l.tipo]} ${l.nome} (${l.zona})`, lat: l.lat, lng: l.lng }));
  renderizarSugestoes(box, tipo, principais);
}

let timerBuscaLugar = null;
function digitarLugar(tipo) {
  clearTimeout(timerBuscaLugar);
  const txt = document.getElementById(tipo === 'origem' ? 'cliOrigemTexto' : 'cliDestinoTexto').value.trim();
  const box = document.getElementById(tipo === 'origem' ? 'sugestoesOrigem' : 'sugestoesDestino');
  if (!txt) { mostrarPopulares(tipo); return; }
  if (txt.toLowerCase().includes('minha localização')) { box.classList.add('hidden'); return; }

  const q = semAcento(txt);
  const icones = { escola: '🏫', paragem: '🚏', mercado: '🛒', hospital: '🏥', referencia: '⭐', bairro: '📍' };
  const locaisMatch = LOCAIS_BD
    .filter(l => semAcento(l.nome + ' ' + l.zona + ' ' + l.tipo).includes(q))
    .map(l => ({ nome: l.nome, label: `${icones[l.tipo] || '📍'} ${l.nome} (${l.zona})`, lat: l.lat, lng: l.lng }));

  if (locaisMatch.length > 0) renderizarSugestoes(box, tipo, locaisMatch);
  if (txt.length >= 3) timerBuscaLugar = setTimeout(() => buscarLugar(tipo, locaisMatch), 650);
}

async function buscarLugar(tipo, locaisPrevios = []) {
  const input = document.getElementById(tipo === 'origem' ? 'cliOrigemTexto' : 'cliDestinoTexto');
  const box = document.getElementById(tipo === 'origem' ? 'sugestoesOrigem' : 'sugestoesDestino');
  const qRaw = input.value.trim();
  if (qRaw.length < 2) { mostrarPopulares(tipo); return; }

  const q = semAcento(qRaw);
  const icones = { escola: '🏫', paragem: '🚏', mercado: '🛒', hospital: '🏥', referencia: '⭐', bairro: '📍' };
  const locais = locaisPrevios.length ? locaisPrevios : LOCAIS_BD
    .filter(l => semAcento(l.nome + ' ' + l.zona + ' ' + l.tipo).includes(q))
    .map(l => ({ nome: l.nome, label: `${icones[l.tipo] || '📍'} ${l.nome} (${l.zona})`, lat: l.lat, lng: l.lng }));

  if (locais.length === 0) {
    box.classList.remove('hidden');
    box.innerHTML = '<div style="padding:10px; font-size:12px; color:#6b7280;">🔍 Procurando em Luanda / Ícolo e Bengo / Bengo...</div>';
  }

  let online = [];
  if (locais.length < 4) {
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&countrycodes=ao&viewbox=12.85,-7.95,14.80,-9.85&bounded=1&limit=5&q=${encodeURIComponent(qRaw)}`);
      const dados = await r.json();
      online = (dados || []).map(i => ({ nome: i.display_name.split(',').slice(0, 3).join(', '), label: '📍 ' + i.display_name.split(',').slice(0, 3).join(', '), lat: parseFloat(i.lat), lng: parseFloat(i.lon) }));
    } catch {}
  }

  const todos = [...locais, ...online.filter(r => dentroDeLuandaBengo(r.lat, r.lng))];
  if (todos.length === 0) {
    box.classList.remove('hidden');
    box.innerHTML = '<div style="padding:10px; font-size:12px; color:#dc2626;">Local não encontrado. Tente outro nome (ex: Kilamba, Talatona, Benfica, Ramiros, Catete, Caxito).</div>';
    return;
  }
  renderizarSugestoes(box, tipo, todos);
}

function selecionarLugar(tipo, nome, lat, lng) {
  const icoO = L.divIcon({ className:'custom-icon', html:'📍', iconSize:[30,30], iconAnchor:[15,30] });
  const icoD = L.divIcon({ className:'custom-icon', html:'🏁', iconSize:[30,30], iconAnchor:[15,30] });
  if (tipo === 'origem') {
    cliOrigem = [lat, lng];
    document.getElementById('cliOrigemTexto').value = nome;
    document.getElementById('sugestoesOrigem')?.classList.add('hidden');
    if (mkCliOrigem) mkCliOrigem.setLatLng(cliOrigem); else mkCliOrigem = L.marker(cliOrigem, { icon: icoO }).addTo(mapCliente);
    if (mapCliente) mapCliente.setView(cliOrigem, 15);
  } else {
    cliDestino = [lat, lng];
    document.getElementById('cliDestinoTexto').value = nome;
    document.getElementById('sugestoesDestino')?.classList.add('hidden');
    if (mkCliDestino) mkCliDestino.setLatLng(cliDestino); else mkCliDestino = L.marker(cliDestino, { icon: icoD }).addTo(mapCliente);
    if (mapCliente) mapCliente.setView(cliDestino, 15);
  }
  if (cliDestino) calcularRotaCliente();
}

// === MOTOTAXISTA ===
function iniciarMotorista() {
  document.getElementById('motoristaApp').classList.remove('hidden');
  renderizarPerfil('motTabPerfil'); renderizarApoio('motTabApoio');
  document.getElementById('motInfoMoto').innerText = `${perfilAtual.moto_modelo || ''} • ${perfilAtual.moto_matricula || ''}`;
  if (!perfilAtual.aprovado) { document.getElementById('motAvisoAprovacao').classList.remove('hidden'); document.getElementById('btnToggleDisp').disabled = true; }
  atualizarUIMotoristaDisponivel();
  setTimeout(() => {
    mapMotorista = L.map('mapMotorista', {
      zoomControl: false, maxBounds: LIMITES_LB, maxBoundsViscosity: 1.0, minZoom: 8
    }).setView([-8.8390, 13.2894], 13);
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
    <strong>${esc(m.nome_completo)}</strong> (${esc(m.telefone)
