const LIMITES_LB = [[-9.85, 12.85], [-7.95, 14.80]];
let LOCAIS_BD = [];

function dentroDeLuandaBengo(lat, lng) { return lat >= -9.85 && lat <= -7.95 && lng >= 12.85 && lng <= 14.80; }
function semAcento(txt) { return String(txt || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }

// === TABELA DE PREÇOS EXATA (PASSAGEIRO E CARGAS) ===
function calcularPrecoTabela(km, tipo) {
  if (tipo === 'carga') {
    if (km <= 0.5) return 700;
    if (km <= 1.1) return 750;
    if (km <= 1.6) return 800;
    if (km <= 2.1) return 850;
    if (km <= 2.6) return 1000;
    if (km <= 3.1) return 1050;
    if (km <= 4.1) return 1500;
    return 1500 + Math.round((km - 4.1) * Number(configApp.preco_km || 300));
  }
  if (km <= 0.3) return 300;
  if (km <= 0.7) return 400;
  if (km <= 1.1) return 450;
  if (km <= 1.5) return 550;
  if (km <= 1.8) return 600;
  if (km <= 2.1) return 650;
  if (km <= 2.5) return 750;
  if (km <= 2.8) return 800;
  if (km <= 3.1) return 850;
  if (km <= 3.5) return 1100;
  if (km <= 3.8) return 1200;
  if (km <= 4.1) return 1250;
  if (km <= 4.6) return 1400;
  if (km <= 5.1) return 1500;
  return 1500 + Math.round((km - 5.1) * Number(configApp.preco_km || 250));
}

function recalcularSePossivel() {
  if (!cliDestino) return;
  const tipo = document.getElementById('cliTipoServico').value;
  cliPrecoEst = calcularPrecoTabela(cliDistKm, tipo);
  document.getElementById('cliDistTxt').innerText = `${cliDistKm} km`;
  document.getElementById('cliPrecoTxt').innerText = `${cliPrecoEst} Kz`;
}

function definirPinoOrigem(lat, lng) {
  cliOrigem = [lat, lng];
  const icoO = L.divIcon({ className:'custom-icon', html:'📍', iconSize:[30,30], iconAnchor:[15,30] });
  if (mkCliOrigem) mkCliOrigem.setLatLng(cliOrigem);
  else {
    mkCliOrigem = L.marker(cliOrigem, { icon: icoO, draggable: true }).addTo(mapCliente);
    mkCliOrigem.on('dragend', () => {
      const p = mkCliOrigem.getLatLng(); cliOrigem = [p.lat, p.lng];
      const inp = document.getElementById('cliOrigemTexto');
      if (!inp.value.trim() || inp.value.startsWith('Partida (')) inp.value = `Partida (${p.lat.toFixed(4)}, ${p.lng.toFixed(4)})`;
      if (cliDestino) calcularRotaCliente();
    });
  }
}

function definirPinoDestino(lat, lng) {
  cliDestino = [lat, lng];
  const icoD = L.divIcon({ className:'custom-icon', html:'🏁', iconSize:[30,30], iconAnchor:[15,30] });
  if (mkCliDestino) mkCliDestino.setLatLng(cliDestino);
  else {
    mkCliDestino = L.marker(cliDestino, { icon: icoD, draggable: true }).addTo(mapCliente);
    mkCliDestino.on('dragend', () => {
      const p = mkCliDestino.getLatLng(); cliDestino = [p.lat, p.lng];
      const inp = document.getElementById('cliDestinoTexto');
      if (!inp.value.trim() || inp.value.startsWith('Destino (')) inp.value = `Destino (${p.lat.toFixed(4)}, ${p.lng.toFixed(4)})`;
      calcularRotaCliente();
    });
  }
}

async function iniciarCliente() {
  document.getElementById('clienteApp').classList.remove('hidden');
  renderizarPerfil('cliTabPerfil'); renderizarApoio('cliTabApoio');

  const { data: locais } = await sb.from('locais').select('*').order('nome');
  LOCAIS_BD = locais || [];

  const origIn = document.getElementById('cliOrigemTexto');
  const destIn = document.getElementById('cliDestinoTexto');
  if (origIn) origIn.addEventListener('focus', () => { cliModoMapa = 'origem'; if (origIn.value.includes('GPS')) origIn.select(); });
  if (destIn) destIn.addEventListener('focus', () => { cliModoMapa = 'destino'; if (!destIn.value.trim()) mostrarPopulares('destino'); });

  setTimeout(() => {
    mapCliente = L.map('mapCliente', {
      zoomControl: false, maxBounds: LIMITES_LB, maxBoundsViscosity: 1.0, minZoom: 8
    }).setView(cliOrigem, 13);
    // Mapa claro e fácil de entender
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', { maxZoom: 19 }).addTo(mapCliente);

    const icones = { escola: '🏫', paragem: '🚏', mercado: '🛒', hospital: '🏥', referencia: '⭐', bairro: '📍' };
    LOCAIS_BD.forEach(l => {
      if (l.tipo === 'bairro') return;
      const ico = L.divIcon({ className: 'custom-icon', html: `<span style="font-size:17px;">${icones[l.tipo] || '📍'}</span>`, iconSize: [22, 22], iconAnchor: [11, 11] });
      L.marker([l.lat, l.lng], { icon: ico }).addTo(mapCliente)
        .bindPopup(`<strong>${esc(l.nome)}</strong><br><small>${esc(l.zona)}</small><br><button class="btn btn-sm btn-primary" onclick="selecionarLugar('destino','${l.nome.replace(/'/g,"\\'")}',${l.lat},${l.lng})">🏁 Ir para aqui</button>`);
    });

    definirPinoOrigem(cliOrigem[0], cliOrigem[1]);
    mapCliente.on('click', (e) => {
      if (cliModoMapa === 'origem') {
        definirPinoOrigem(e.latlng.lat, e.latlng.lng);
        const inp = document.getElementById('cliOrigemTexto');
        if (!inp.value.trim() || inp.value.startsWith('Partida (') || inp.value.includes('GPS')) inp.value = `Partida (${cliOrigem[0].toFixed(4)}, ${cliOrigem[1].toFixed(4)})`;
        document.getElementById('sugestoesOrigem')?.classList.add('hidden');
      } else {
        definirPinoDestino(e.latlng.lat, e.latlng.lng);
        const inp = document.getElementById('cliDestinoTexto');
        if (!inp.value.trim() || inp.value.startsWith('Destino (')) inp.value = `Destino (${cliDestino[0].toFixed(4)}, ${cliDestino[1].toFixed(4)})`;
        document.getElementById('sugestoesDestino')?.classList.add('hidden');
      }
      if (cliDestino) calcularRotaCliente();
    });

    usarMeuGPSCliente();
    carregarEstadoCliente();
    carregarMotosProximas();
  }, 150);
  setInterval(() => { if (perfilAtual && perfilAtual.tipo === 'cliente') carregarMotosProximas(); }, 12000);
}

async function carregarMotosProximas() {
  if (!mapCliente) return;
  const { data: mots } = await sb.from('perfis').select('id, nome_completo, zona_atuacao, moto_modelo, lat, lng')
    .eq('tipo', 'motorista').eq('aprovado', true).eq('disponivel', true).eq('bloqueado', false).not('lat', 'is', null);

  motosProximasMarkers.forEach(m => mapCliente.removeLayer(m));
  motosProximasMarkers = [];
  const lista = mots || [];
  document.getElementById('cliMotosOnlineBadge').innerText = `🏍️ ${lista.length} moto(s) online`;

  const icoMot = L.divIcon({ className:'custom-icon', html:'🏍️', iconSize:[28,28], iconAnchor:[14,14] });
  lista.forEach(m => {
    const dist = (mapCliente.distance(cliOrigem, [m.lat, m.lng]) / 1000).toFixed(1);
    const mk = L.marker([m.lat, m.lng], { icon: icoMot }).addTo(mapCliente)
      .bindPopup(`<strong>🏍️ ${esc(m.nome_completo)}</strong><br>${esc(m.moto_modelo)} • ${esc(m.zona_atuacao || 'Luanda')}<br>📍 A <strong>${dist} km</strong> de si`);
    motosProximasMarkers.push(mk);
  });
}

function usarMeuGPSCliente() {
  document.getElementById('sugestoesOrigem')?.classList.add('hidden');
  if (!navigator.geolocation) return avisar('GPS indisponível.');
  navigator.geolocation.getCurrentPosition(pos => {
    const lat = pos.coords.latitude, lng = pos.coords.longitude;
    if (!dentroDeLuandaBengo(lat, lng)) return avisar('Serviço apenas em Luanda, Ícolo e Bengo e Bengo.');
    definirPinoOrigem(lat, lng);
    if (mapCliente) mapCliente.setView(cliOrigem, 15);
    document.getElementById('cliOrigemTexto').value = 'Minha localização GPS';
    if (cliDestino) calcularRotaCliente();
    carregarMotosProximas();
  }, () => avisar('Ative o GPS do telemóvel.'), { enableHighAccuracy: true });
}

function renderizarSugestoes(box, tipo, lista) {
  box.classList.remove('hidden'); box.innerHTML = '';
  lista.slice(0, 12).forEach(lug => {
    const div = document.createElement('div');
    div.style.cssText = 'padding:10px; font-size:13px; border-bottom:1px solid #e5e7eb; cursor:pointer;' + (lug.custom ? 'background:#fef3c7; font-weight:700;' : '');
    div.innerText = lug.label || lug.nome;
    div.onclick = () => lug.custom ? selecionarPersonalizado(tipo, lug.nome) : selecionarLugar(tipo, lug.nome, lug.lat, lug.lng);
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
  cliModoMapa = tipo; clearTimeout(timerBuscaLugar);
  const txt = document.getElementById(tipo === 'origem' ? 'cliOrigemTexto' : 'cliDestinoTexto').value.trim();
  const box = document.getElementById(tipo === 'origem' ? 'sugestoesOrigem' : 'sugestoesDestino');
  if (!txt) { mostrarPopulares(tipo); return; }
  if (txt.toLowerCase().includes('minha localização')) { box.classList.add('hidden'); return; }

  const q = semAcento(txt);
  const icones = { escola: '🏫', paragem: '🚏', mercado: '🛒', hospital: '🏥', referencia: '⭐', bairro: '📍' };
  const locaisMatch = LOCAIS_BD.filter(l => semAcento(l.nome + ' ' + l.zona + ' ' + l.tipo).includes(q))
    .map(l => ({ nome: l.nome, label: `${icones[l.tipo] || '📍'} ${l.nome} (${l.zona})`, lat: l.lat, lng: l.lng }));
  const livre = { nome: txt, label: `📌 Usar "${txt}" (traçar no mapa)`, custom: true };
  renderizarSugestoes(box, tipo, [...locaisMatch, livre]);
  if (txt.length >= 3) timerBuscaLugar = setTimeout(() => buscarLugar(tipo, locaisMatch), 650);
}

async function buscarLugar(tipo, locaisPrevios = []) {
  cliModoMapa = tipo;
  const qRaw = document.getElementById(tipo === 'origem' ? 'cliOrigemTexto' : 'cliDestinoTexto').value.trim();
  const box = document.getElementById(tipo === 'origem' ? 'sugestoesOrigem' : 'sugestoesDestino');
  if (qRaw.length < 2) { mostrarPopulares(tipo); return; }

  const q = semAcento(qRaw);
  const icones = { escola: '🏫', paragem: '🚏', mercado: '🛒', hospital: '🏥', referencia: '⭐', bairro: '📍' };
  const locais = locaisPrevios.length ? locaisPrevios : LOCAIS_BD.filter(l => semAcento(l.nome + ' ' + l.zona + ' ' + l.tipo).includes(q))
    .map(l => ({ nome: l.nome, label: `${icones[l.tipo] || '📍'} ${l.nome} (${l.zona})`, lat: l.lat, lng: l.lng }));

  let online = [];
  if (locais.length < 4) {
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&countrycodes=ao&viewbox=12.85,-7.95,14.80,-9.85&bounded=1&limit=5&q=${encodeURIComponent(qRaw)}`);
      const dados = await r.json();
      online = (dados || []).map(i => ({ nome: i.display_name.split(',').slice(0, 3).join(', '), label: '📍 ' + i.display_name.split(',').slice(0, 3).join(', '), lat: parseFloat(i.lat), lng: parseFloat(i.lon) }));
    } catch {}
  }
  const livre = { nome: qRaw, label: `📌 Usar "${qRaw}" (traçar no mapa)`, custom: true };
  renderizarSugestoes(box, tipo, [...locais, ...online.filter(r => dentroDeLuandaBengo(r.lat, r.lng)), livre]);
}

function selecionarPersonalizado(tipo, nomeDigitado) {
  const c = mapCliente ? mapCliente.getCenter() : { lat: cliOrigem[0], lng: cliOrigem[1] };
  if (tipo === 'origem') {
    document.getElementById('cliOrigemTexto').value = nomeDigitado;
    document.getElementById('sugestoesOrigem')?.classList.add('hidden');
    definirPinoOrigem(dentroDeLuandaBengo(c.lat, c.lng) ? c.lat : cliOrigem[0], dentroDeLuandaBengo(c.lat, c.lng) ? c.lng : cliOrigem[1]);
  } else {
    document.getElementById('cliDestinoTexto').value = nomeDigitado;
    document.getElementById('sugestoesDestino')?.classList.add('hidden');
    let lat = c.lat, lng = c.lng;
    if (!dentroDeLuandaBengo(lat, lng) || (Math.abs(lat - cliOrigem[0]) < 0.002 && Math.abs(lng - cliOrigem[1]) < 0.002)) {
      lat = cliOrigem[0] + 0.015; lng = cliOrigem[1] + 0.015;
    }
    definirPinoDestino(lat, lng);
    avisar('🏁 Trajetória traçada! Arraste o pino 🏁 ou toque no mapa se precisar ajustar.');
  }
  if (cliDestino) calcularRotaCliente();
}

function selecionarLugar(tipo, nome, lat, lng) {
  if (tipo === 'origem') {
    definirPinoOrigem(lat, lng);
    document.getElementById('cliOrigemTexto').value = nome;
    document.getElementById('sugestoesOrigem')?.classList.add('hidden');
    if (mapCliente) mapCliente.setView(cliOrigem, 15);
  } else {
    definirPinoDestino(lat, lng);
    document.getElementById('cliDestinoTexto').value = nome;
    document.getElementById('sugestoesDestino')?.classList.add('hidden');
    if (mapCliente) mapCliente.setView(cliDestino, 15);
  }
  if (cliDestino) calcularRotaCliente();
}

function tracarRotaDireta() {
  const oTxt = document.getElementById('cliOrigemTexto').value.trim();
  const dTxt = document.getElementById('cliDestinoTexto').value.trim();
  if (!dTxt) return avisar('Digite primeiro o seu destino!');
  const mOrig = LOCAIS_BD.find(l => semAcento(l.nome).includes(semAcento(oTxt)));
  if (mOrig && !oTxt.includes('GPS')) definirPinoOrigem(mOrig.lat, mOrig.lng);
  const mDest = LOCAIS_BD.find(l => semAcento(l.nome).includes(semAcento(dTxt)));
  if (mDest) { selecionarLugar('destino', mDest.nome, mDest.lat, mDest.lng); }
  else { selecionarPersonalizado('destino', dTxt); }
}

async function calcularRotaCliente() {
  try {
    const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${cliOrigem[1]},${cliOrigem[0]};${cliDestino[1]},${cliDestino[0]}?overview=full&geometries=geojson`);
    const d = await res.json();
    if (linhaCliRota) mapCliente.removeLayer(linhaCliRota);
    if (d.routes && d.routes.length > 0) {
      cliDistKm = +(d.routes[0].distance / 1000).toFixed(2);
      linhaCliRota = L.geoJSON(d.routes[0].geometry, { style: { color: '#ff3b1d', weight: 5 } }).addTo(mapCliente);
      mapCliente.fitBounds(linhaCliRota.getBounds(), { padding: [30, 30] });
    } else {
      cliDistKm = +(mapCliente.distance(cliOrigem, cliDestino) / 1000).toFixed(2);
      linhaCliRota = L.polyline([cliOrigem, cliDestino], { color: '#ff3b1d', weight: 4, dashArray: '6,6' }).addTo(mapCliente);
    }
  } catch {
    cliDistKm = +(mapCliente.distance(cliOrigem, cliDestino) / 1000).toFixed(2);
    if (linhaCliRota) mapCliente.removeLayer(linhaCliRota);
    linhaCliRota = L.polyline([cliOrigem, cliDestino], { color: '#ff3b1d', weight: 4, dashArray: '6,6' }).addTo(mapCliente);
  }
  recalcularSePossivel();
  document.getElementById('btnSolicitarCorrida').disabled = false;
}

async function solicitarCorrida() {
  if (!cliDestino) { tracarRotaDireta(); if (!cliDestino) return; }
  const roupaTxt = document.getElementById('cliDescricaoRoupa').value.trim();
  const roupaFile = document.getElementById('cliFotoRoupa').files[0];
  let fotoRoupaUrl = null;
  if (roupaFile) { avisar('Enviando foto...'); fotoRoupaUrl = await uploadFotoPerfil(usuarioAtual.id, roupaFile); }

  const { error } = await sb.from('corridas').insert({
    cliente_id: usuarioAtual.id,
    tipo_servico: document.getElementById('cliTipoServico').value,
    origem_texto: document.getElementById('cliOrigemTexto').value.trim() || 'GPS',
    origem_lat: cliOrigem[0], origem_lng: cliOrigem[1],
    destino_texto: document.getElementById('cliDestinoTexto').value.trim() || 'Destino',
    destino_lat: cliDestino[0], destino_lng: cliDestino[1],
    distancia_km: cliDistKm, preco_estimado: cliPrecoEst,
    metodo_pagamento: document.getElementById('cliPagamento').value,
    descricao_roupa: roupaTxt || null,
    foto_roupa_url: fotoRoupaUrl,
    estado: 'pendente'
  });
  if (error) return avisar('Erro: ' + error.message);
  avisar('🚀 Pedido enviado! Aguardando mototaxista...');
  carregarEstadoCliente();
}

async function carregarEstadoCliente() {
  const { data } = await sb.from('corridas').select('*, motorista:motorista_id(nome_completo, telefone, foto_url, zona_atuacao, moto_modelo, moto_matricula, lat, lng)').eq('cliente_id', usuarioAtual.id).order('criado_em', { ascending: false });
  const lista = data || [], ativa = lista.find(c => ['pendente', 'aceite', 'em_andamento'].includes(c.estado));
  corridaAtivaClienteObj = ativa || null;
  const box = document.getElementById('cliCorridaAtivaBox');
  if (ativa) {
    box.classList.remove('hidden'); const m = ativa.motorista;
    box.innerHTML = `<div style="display:flex;justify-content:space-between;"><strong>${ativa.tipo_servico === 'carga' ? '📦 Entrega/Carga' : '🏍️ Corrida Atual'}</strong>${badgeEstado(ativa.estado)}</div>
      <p style="font-size:13px;margin-top:8px;">📍 ${esc(ativa.origem_texto)} → 🏁 ${esc(ativa.destino_texto)}<br>💰 <strong>${ativa.preco_estimado} Kz</strong> (${ativa.distancia_km} km)</p>
      ${m ? `<div style="background:#f9fafb;padding:10px;border-radius:10px;margin-top:8px;">
        <div style="display:flex;gap:10px;align-items:center;">
          <img src="${esc(m.foto_url || avatarPadrao(m.nome_completo))}" class="avatar-sm" style="width:48px;height:48px;" />
          <div style="font-size:13px;"><strong>${esc(m.nome_completo)}</strong> (${esc(m.zona_atuacao || 'Luanda')})<br>🏍️ ${esc(m.moto_modelo)} • <strong>${esc(m.moto_matricula)}</strong></div>
        </div>
        <div class="grid-2" style="margin-top:8px;">
          <a href="tel:${esc(m.telefone)}" class="btn btn-sm btn-dark" style="margin:0;text-decoration:none;">📞 Ligar</a>
          <a href="${whatsappLink(m.telefone, 'Olá motorista da CabeMotos N.A, já estou à espera!')}" target="_blank" class="btn btn-sm btn-green" style="margin:0;text-decoration:none;">💬 WhatsApp</a>
        </div>
      </div>` : '<p style="font-size:12px;color:#92400e;margin-top:6px;">Procurando mototaxista próximo...</p>'}
      ${ativa.estado === 'pendente' ? `<button class="btn btn-sm btn-red" onclick="cancelarCorridaCliente('${ativa.id}')">Cancelar</button>` : ''}`;
    atualizarPinMotoristaNoMapaCliente();
  } else {
    box.classList.add('hidden');
    if (mkCliMotorista && mapCliente) { mapCliente.removeLayer(mkCliMotorista); mkCliMotorista = null; }
  }
  document.getElementById('cliListaCorridas').innerHTML = lista.length === 0 ? '<p style="font-size:13px;color:var(--cinza);">Sem viagens.</p>' : lista.map(c => `
    <div style="border-bottom:1px solid #e5e7eb;padding:10px 0;">
      <div style="display:flex;justify-content:space-between;"><strong>${c.preco_estimado} Kz (${c.tipo_servico === 'carga' ? 'Carga' : 'Viagem'})</strong>${badgeEstado(c.estado)}</div>
      <div style="font-size:12px;color:#4b5563;">${esc(c.origem_texto)} → ${esc(c.destino_texto)}</div>
      ${c.estado === 'concluida' && !c.avaliacao ? `<button class="btn btn-sm btn-amber" onclick="abrirModalAvaliacao('${c.id}')">⭐ Avaliar</button>` : c.avaliacao ? `<div style="font-size:12px;color:#d97706;">${'★'.repeat(c.avaliacao)}</div>` : ''}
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
function fecharModalAvaliacao() { document.getElementById('modalAvaliacao').classList.add('hiddenfunction selecionarEstrela(n) { notaSelecionada = n; document.querySelectorAll('#estrelasBox span').forEach((s, i) => { s.innerText = i < n ? '★' : '☆'; s.style.color = i < n ? '#f59e0b' : '#9ca3af'; }); }
function selecionarEstrela(n) { notaSelecionada = n; document.querySelectorAll('#estrelasBox span').forEach((s, i) => { s.innerText = i < n ? '★' : '☆'; s.style.color = i < n ? '#f59e0b' : '#9ca3af'; }); }
  async function enviarAvaliacao() { await sb.from('corridas').update({ avaliacao: notaSelecionada, comentario_avaliacao: document.getElementById('avaliacaoComentario').value.trim() }).eq('id', corridaAvaliarId); fecharModalAvaliacao(); avisar('⭐ Obrigado!'); carregarEstadoCliente(); }
// FIM DO APP2.JS
