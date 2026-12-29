const LIMITES_LB = [[-9.85, 12.85], [-7.70, 15.40]];
let LOCAIS_BD = [], cliPrecoRecomendado = 0;

function dentroDeLuandaBengo(lat, lng) { return lat >= -9.85 && lat <= -7.70 && lng >= 12.85 && lng <= 15.40; }
function semAcento(txt) { return String(txt || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
function ehHorarioNoturno() {
  const a = new Date(), totalMin = ((a.getUTCHours() + 1) % 24) * 60 + a.getUTCMinutes();
  return totalMin >= (17 * 60 + 50) || totalMin < (5 * 60);
}
function adicionarMapaBase(mapa) {
  try { if (typeof L.maplibreGL === 'function') { L.maplibreGL({ style: 'https://tiles.openfreemap.org/styles/fiord' }).addTo(mapa); return; } } catch {}
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19 }).addTo(mapa);
}
function calcularPrecoCategoria(km, catId) {
  const cat = CATEGORIAS_BD.find(c => c.id === catId);
  let preco = 350;
  if (!cat) {
    if (km <= 2) preco = 350; else if (km <= 5) preco = 700; else if (km <= 10) preco = 1200;
    else if (km <= 15) preco = 1800; else if (km <= 20) preco = 2500; else preco = 2500 + Math.round((km - 20) * 200);
  } else {
    if (km <= 2) preco = Number(cat.tarifa_0_2); else if (km <= 5) preco = Number(cat.tarifa_2_5);
    else if (km <= 10) preco = Number(cat.tarifa_5_10); else if (km <= 15) preco = Number(cat.tarifa_10_15);
    else if (km <= 20) preco = Number(cat.tarifa_15_20); else preco = Number(cat.tarifa_15_20) + Math.round((km - 20) * Number(cat.preco_km_extra || 200));
  }
  const extra = ehHorarioNoturno() ? Number(configApp.acrescimo_noturno || 0) : 0;
  return Math.max(350 + extra, preco + extra);
}
function renderizarCategoriasHeetch() {
  const box = document.getElementById('cliCategoriasCards'); if (!box) return;
  const atual = document.getElementById('cliCategoriaId').value || 'moto_2_rodas';
  const extra = ehHorarioNoturno() ? Number(configApp.acrescimo_noturno || 0) : 0;
  const lista = CATEGORIAS_BD.length > 0 ? CATEGORIAS_BD : [
    { id:'moto_2_rodas', nome:'Moto 2 Rodas', icone:'🏍️', descricao:'1 passageiro', tarifa_0_2:350, tarifa_2_5:700, tarifa_5_10:1200, tarifa_10_15:1800, tarifa_15_20:2500, preco_km_extra:200 },
    { id:'moto_3_rodas', nome:'Moto 3 Rodas', icone:'🛺', descricao:'Kupapata', tarifa_0_2:600, tarifa_2_5:1000, tarifa_5_10:1600, tarifa_10_15:2300, tarifa_15_20:3000, preco_km_extra:250 },
    { id:'carga_pequena', nome:'Pequenas Cargas', icone:'📦', descricao:'Encomendas', tarifa_0_2:750, tarifa_2_5:1200, tarifa_5_10:1800, tarifa_10_15:2500, tarifa_15_20:3200, preco_km_extra:250 },
    { id:'carga_grande', nome:'Cargas Maiores', icone:'🚚', descricao:'Mercadorias', tarifa_0_2:1200, tarifa_2_5:1800, tarifa_5_10:2600, tarifa_10_15:3500, tarifa_15_20:4500, preco_km_extra:350 }
  ];
  box.innerHTML = lista.map(c => {
    const p = cliDestino ? calcularPrecoCategoria(cliDistKm, c.id) : Math.max(350 + extra, Number(c.tarifa_0_2) + extra);
    return `<div class="cat-card ${c.id === atual ? 'selected' : ''}" onclick="selecionarCategoriaHeetch('${esc(c.id)}')">
      <div class="cat-left"><span class="cat-ico">${esc(c.icone)}</span><div><div class="cat-name">${esc(c.nome)}</div><div class="cat-desc">${esc(c.descricao || '')}</div></div></div>
      <div class="cat-price">${p} KZ</div></div>`;
  }).join('');
}
function selecionarCategoriaHeetch(id) { document.getElementById('cliCategoriaId').value = id; renderizarCategoriasHeetch(); recalcularSePossivel(); }
function recalcularSePossivel() {
  renderizarCategoriasHeetch(); if (!cliDestino) return;
  const catId = document.getElementById('cliCategoriaId').value || 'moto_2_rodas';
  cliPrecoRecomendado = calcularPrecoCategoria(cliDistKm, catId); cliPrecoEst = cliPrecoRecomendado;
  document.getElementById('cliDistTxt').innerText = `${cliDistKm} km`;
  document.getElementById('cliEtaTxt').innerText = `~${cliEtaMin} min`;
  document.getElementById('cliPrecoTxt').innerText = `${cliPrecoEst} KZ`;
  const recEl = document.getElementById('cliRecVal'), extra = ehHorarioNoturno() ? Number(configApp.acrescimo_noturno || 0) : 0;
  if (recEl) recEl.innerText = `${cliPrecoRecomendado} KZ${extra > 0 ? ' (🌙 pós-17h50)' : ''}`;
}
function ajustarPrecoHeetch(delta) {
  if (!cliDestino) return avisar('Escolha primeiro o destino no mapa.');
  const extra = ehHorarioNoturno() ? Number(configApp.acrescimo_noturno || 0) : 0;
  const minimo = Math.max(350 + extra, cliPrecoRecomendado);
  cliPrecoEst = Math.max(minimo, cliPrecoEst + delta);
  document.getElementById('cliPrecoTxt').innerText = `${cliPrecoEst} KZ`;
}
function definirPinoOrigem(lat, lng) {
  cliOrigem = [lat, lng];
  const icoO = L.divIcon({ className:'custom-icon', html:'<div class="pin-ring-start"></div>', iconSize:[22,22], iconAnchor:[11,11] });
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
  const icoD = L.divIcon({ className:'custom-icon', html:'<div class="pin-ring-end"></div>', iconSize:[22,22], iconAnchor:[11,11] });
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
  if (CATEGORIAS_BD.length === 0) await carregarCategoriasBD();
  renderizarCategoriasHeetch();
  const { data: locais } = await sb.from('locais').select('*').order('nome');
  LOCAIS_BD = locais || [];
  const origIn = document.getElementById('cliOrigemTexto'), destIn = document.getElementById('cliDestinoTexto');
  if (origIn) origIn.addEventListener('focus', () => { cliModoMapa = 'origem'; if (origIn.value.includes('GPS')) origIn.select(); });
  if (destIn) destIn.addEventListener('focus', () => { cliModoMapa = 'destino'; if (!destIn.value.trim()) mostrarPopulares('destino'); });
  setTimeout(() => {
    mapCliente = L.map('mapCliente', { zoomControl: false, maxBounds: LIMITES_LB, maxBoundsViscosity: 1.0, minZoom: 8 }).setView(cliOrigem, 14);
    adicionarMapaBase(mapCliente); definirPinoOrigem(cliOrigem[0], cliOrigem[1]);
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
    usarMeuGPSCliente(); carregarEstadoCliente(); carregarMotosProximas();
  }, 150);
  setInterval(() => { if (perfilAtual?.tipo === 'cliente') { carregarMotosProximas(); if (corridaAtivaClienteObj) carregarEstadoCliente(); } }, 8000);
}
async function carregarMotosProximas() {
  if (!mapCliente) return;
  const { data: mots } = await sb.from('perfis').select('id, nome_completo, zona_atuacao, moto_modelo, nota_media, lat, lng')
    .eq('tipo', 'motorista').eq('aprovado', true).eq('disponivel', true).eq('bloqueado', false).not('lat', 'is', null);
  motosProximasMarkers.forEach(m => mapCliente.removeLayer(m)); motosProximasMarkers = [];
  const lista = mots || [], badge = document.getElementById('cliMotosOnlineBadge');
  if (badge) badge.innerText = `🏍️ ${lista.length} moto(s) online`;
  const icoMot = L.divIcon({ className:'custom-icon', html:'🏍️', iconSize:[28,28], iconAnchor:[14,14] });
  lista.forEach(m => {
    const dist = (mapCliente.distance(cliOrigem, [m.lat, m.lng]) / 1000).toFixed(1);
    motosProximasMarkers.push(L.marker([m.lat, m.lng], { icon: icoMot }).addTo(mapCliente)
      .bindPopup(`<strong>🏍️ ${esc(m.nome_completo)}</strong> (⭐ ${m.nota_media || 5.0})<br>${esc(m.moto_modelo)} • ${esc(m.zona_atuacao || 'Luanda')}<br>📍 A <strong>${dist} km</strong> de si`));
  });
}
function usarMeuGPSCliente() {
  document.getElementById('sugestoesOrigem')?.classList.add('hidden');
  if (!navigator.geolocation) return avisar('GPS indisponível.');
  navigator.geolocation.getCurrentPosition(async pos => {
    const lat = pos.coords.latitude, lng = pos.coords.longitude;
    if (!dentroDeLuandaBengo(lat, lng)) return avisar('Serviço apenas em Luanda, Ícolo e Bengo e Bengo.');
    definirPinoOrigem(lat, lng); if (mapCliente) mapCliente.setView(cliOrigem, 15);
    document.getElementById('cliOrigemTexto').value = 'Minha localização GPS';
    if (cliDestino) calcularRotaCliente(); carregarMotosProximas();
    if (usuarioAtual) await sb.from('localizacoes').insert({ utilizador_id: usuarioAtual.id, lat, lng });
  }, () => avisar('Ative o GPS do telemóvel.'), { enableHighAccuracy: true });
}
function renderizarSugestoes(box, tipo, lista) {
  if (!box) return; box.classList.remove('hidden'); box.innerHTML = '';
  lista.slice(0, 80).forEach(lug => {
    const div = document.createElement('div');
    div.style.cssText = 'padding:10px; font-size:13px; border-bottom:1px solid #e5e7eb; cursor:pointer;' + (lug.custom ? 'background:#fef3c7; color:#111827; font-weight:700;' : 'color:#111827;');
    div.innerText = lug.label || lug.nome;
    div.onclick = () => lug.custom ? selecionarPersonalizado(tipo, lug.nome) : selecionarLugar(tipo, lug.nome, lug.lat, lug.lng);
    box.appendChild(div);
  });
}
function filtrarLocaisOrdenados(qRaw) {
  const q = semAcento(qRaw), icones = { escola: '🏫', paragem: '🚏', mercado: '🛒', hospital: '🏥', referencia: '⭐', bairro: '📍' };
  const peso = { bairro: 1, paragem: 2, mercado: 3, escola: 4, hospital: 5, referencia: 6 };
  return LOCAIS_BD.filter(l => semAcento(l.nome + ' ' + l.zona + ' ' + l.tipo).includes(q))
    .sort((a, b) => (peso[a.tipo] || 9) - (peso[b.tipo] || 9))
    .map(l => ({ nome: l.nome, label: `${icones[l.tipo] || '📍'} ${l.nome} (${l.zona})`, lat: l.lat, lng: l.lng }));
}
function mostrarPopulares(tipo) {
  const box = document.getElementById(tipo === 'origem' ? 'sugestoesOrigem' : 'sugestoesDestino');
  if (!box || LOCAIS_BD.length === 0) return;
  const icones = { escola: '🏫', paragem: '🚏', mercado: '🛒', hospital: '🏥', referencia: '⭐', bairro: '📍' };
  renderizarSugestoes(box, tipo, LOCAIS_BD.filter(l => ['bairro', 'paragem', 'escola', 'mercado'].includes(l.tipo)).slice(0, 20)
    .map(l => ({ nome: l.nome, label: `${icones[l.tipo]} ${l.nome} (${l.zona})`, lat: l.lat, lng: l.lng })));
}
let timerBuscaLugar = null;
function digitarLugar(tipo) {
  cliModoMapa = tipo; clearTimeout(timerBuscaLugar);
  const txt = document.getElementById(tipo === 'origem' ? 'cliOrigemTexto' : 'cliDestinoTexto').value.trim();
  const box = document.getElementById(tipo === 'origem' ? 'sugestoesOrigem' : 'sugestoesDestino');
  if (!txt) { mostrarPopulares(tipo); return; }
  if (txt.toLowerCase().includes('minha localização')) { box?.classList.add('hidden'); return; }
  const locaisMatch = filtrarLocaisOrdenados(txt), livre = { nome: txt, label: `📌 Usar "${txt}" (traçar no mapa)`, custom: true };
  renderizarSugestoes(box, tipo, [...locaisMatch, livre]);
  if (txt.length >= 3 && locaisMatch.length < 4) timerBuscaLugar = setTimeout(() => buscarLugar(tipo, locaisMatch), 650);
}
async function buscarLugar(tipo, locaisPrevios = []) {
  cliModoMapa = tipo;
  const qRaw = document.getElementById(tipo === 'origem' ? 'cliOrigemTexto' : 'cliDestinoTexto').value.trim();
  const box = document.getElementById(tipo === 'origem' ? 'sugestoesOrigem' : 'sugestoesDestino');
  if (qRaw.length < 2) { mostrarPopulares(tipo); return; }
  const locais = locaisPrevios.length ? locaisPrevios : filtrarLocaisOrdenados(qRaw);
  let online = [];
  if (locais.length < 4) {
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&countrycodes=ao&viewbox=12.85,-7.70,15.40,-9.85&bounded=1&limit=5&q=${encodeURIComponent(qRaw)}`);
      const dados = await r.json();
      online = (dados || []).map(i => ({ nome: i.display_name.split(',').slice(0, 3).join(', '), label: '📍 ' + i.display_name.split(',').slice(0, 3).join(', '), lat: parseFloat(i.lat), lng: parseFloat(i.lon) }));
    } catch {}
    if (online.length === 0) {
      try {
        const r2 = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(qRaw)}&bbox=12.85,-9.85,15.40,-7.70&limit=5`);
        const d2 = await r2.json();
        online = (d2.features || []).map(f => { const p = f.properties || {}, nm = [p.name, p.street, p.city || p.state].filter(Boolean).slice(0, 3).join(', '); return { nome: nm, label: '📍 ' + nm, lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] }; });
      } catch {}
    }
  }
  const livre = { nome: qRaw, label: `📌 Usar "${qRaw}" (traçar no mapa)`, custom: true };
  renderizarSugestoes(box, tipo, [...locais, ...online.filter(r => dentroDeLuandaBengo(r.lat, r.lng)), livre]);
}
function selecionarPersonalizado(tipo, nomeDigitado) {
  const c = mapCliente ? mapCliente.getCenter() : { lat: cliOrigem[0], lng: cliOrigem[1] };
  if (tipo === 'origem') {
    document.getElementById('cliOrigemTexto').value = nomeDigitado; document.getElementById('sugestoesOrigem')?.classList.add('hidden');
    definirPinoOrigem(dentroDeLuandaBengo(c.lat, c.lng) ? c.lat : cliOrigem[0], dentroDeLuandaBengo(c.lat, c.lng) ? c.lng : cliOrigem[1]);
  } else {
    document.getElementById('cliDestinoTexto').value = nomeDigitado; document.getElementById('sugestoesDestino')?.classList.add('hidden');
    let lat = c.lat, lng = c.lng;
    if (!dentroDeLuandaBengo(lat, lng) || (Math.abs(lat - cliOrigem[0]) < 0.002 && Math.abs(lng - cliOrigem[1]) < 0.002)) { lat = cliOrigem[0] + 0.015; lng = cliOrigem[1] + 0.015; }
    definirPinoDestino(lat, lng); avisar('🏁 Trajetória traçada! Arraste o pino ou toque no mapa.');
  }
  if (cliDestino) calcularRotaCliente();
}
function selecionarLugar(tipo, nome, lat, lng) {
  if (tipo === 'origem') {
    definirPinoOrigem(lat, lng); document.getElementById('cliOrigemTexto').value = nome;
    document.getElementById('sugestoesOrigem')?.classList.add('hidden'); if (mapCliente) mapCliente.setView(cliOrigem, 15);
  } else {
    definirPinoDestino(lat, lng); document.getElementById('cliDestinoTexto').value = nome;
    document.getElementById('sugestoesDestino')?.classList.add('hidden'); if (mapCliente) mapCliente.setView(cliDestino, 15);
  }
  if (cliDestino) calcularRotaCliente();
}
function tracarRotaDireta() {
  const oTxt = document.getElementById('cliOrigemTexto').value.trim(), dTxt = document.getElementById('cliDestinoTexto').value.trim();
  if (!dTxt) return avisar('Digite primeiro o seu destino!');
  const mOrig = LOCAIS_BD.find(l => semAcento(l.nome).includes(semAcento(oTxt)));
  if (mOrig && !oTxt.includes('GPS')) definirPinoOrigem(mOrig.lat, mOrig.lng);
  const mDest = LOCAIS_BD.find(l => semAcento(l.nome).includes(semAcento(dTxt)));
  if (mDest) selecionarLugar('destino', mDest.nome, mDest.lat, mDest.lng); else selecionarPersonalizado('destino', dTxt);
}
async function calcularRotaCliente() {
  try {
    const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${cliOrigem[1]},${cliOrigem[0]};${cliDestino[1]},${cliDestino[0]}?overview=full&geometries=geojson`);
    const d = await res.json(); if (linhaCliRota) mapCliente.removeLayer(linhaCliRota);
    if (d.routes && d.routes.length > 0) {
      cliDistKm = +(d.routes[0].distance / 1000).toFixed(2); cliEtaMin = Math.max(2, Math.round(d.routes[0].duration / 60));
      linhaCliRota = L.geoJSON(d.routes[0].geometry, { style: { color: '#ff2e63', weight: 5 } }).addTo(mapCliente);
      mapCliente.fitBounds(linhaCliRota.getBounds(), { padding: [30, 30] });
    } else {
      cliDistKm = +(mapCliente.distance(cliOrigem, cliDestino) / 1000).toFixed(2); cliEtaMin = Math.max(2, Math.round((cliDistKm / 28) * 60));
      linhaCliRota = L.polyline([cliOrigem, cliDestino], { color: '#ff2e63', weight: 4, dashArray: '6,6' }).addTo(mapCliente);
    }
  } catch {
    cliDistKm = +(mapCliente.distance(cliOrigem, cliDestino) / 1000).toFixed(2); cliEtaMin = Math.max(2, Math.round((cliDistKm / 28) * 60));
    if (linhaCliRota) mapCliente.removeLayer(linhaCliRota);
    linhaCliRota = L.polyline([cliOrigem, cliDestino], { color: '#ff2e63', weight: 4, dashArray: '6,6' }).addTo(mapCliente);
  }
  recalcularSePossivel(); document.getElementById('btnSolicitarCorrida').disabled = false;
}
async function solicitarCorrida() {
  if (!cliDestino) { tracarRotaDireta(); if (!cliDestino) return; }
  if (corridaAtivaClienteObj) return avisar('Você já tem uma corrida aberta! Cancele ou aguarde a atual.');
  const btnSol = document.getElementById('btnSolicitarCorrida'); if (btnSol) btnSol.disabled = true;
  const catId = document.getElementById('cliCategoriaId')?.value || 'moto_2_rodas';
  const roupaTxt = document.getElementById('cliDescricaoRoupa')?.value.trim() || '', roupaFile = document.getElementById('cliFotoRoupa')?.files?.[0];
  let fotoRoupaUrl = null;
  if (roupaFile) { avisar('Enviando foto...'); fotoRoupaUrl = await uploadFotoPerfil(usuarioAtual.id, roupaFile); }
  const { error } = await sb.from('corridas').insert({
    cliente_id: usuarioAtual.id, categoria_id: catId, tipo_servico: catId,
    origem_texto: document.getElementById('cliOrigemTexto').value.trim() || 'GPS', origem_lat: cliOrigem[0], origem_lng: cliOrigem[1],
    destino_texto: document.getElementById('cliDestinoTexto').value.trim() || 'Destino', destino_lat: cliDestino[0], destino_lng: cliDestino[1],
    distancia_km: cliDistKm, eta_minutos: cliEtaMin, preco_estimado: cliPrecoEst,
    metodo_pagamento: 'dinheiro', descricao_roupa: roupaTxt || null, foto_roupa_url: fotoRoupaUrl, estado: 'pendente'
  });
  if (error) { if (btnSol) btnSol.disabled = false; return avisar('Erro: ' + error.message); }
  avisar('🚀 Solicitação enviada! Procurando motoqueiros aprovados...');
  const { data: motsOn } = await sb.from('perfis').select('id').eq('tipo', 'motorista').eq('aprovado', true).eq('disponivel', true).eq('bloqueado', false);
  if (motsOn && motsOn.length > 0 && typeof dispararPush === 'function') dispararPush(motsOn.map(m => m.id), '🔔 Nova Corrida CabeMotos!', `${cliPrecoEst} Kz • ${cliDistKm} km`);
  carregarEstadoCliente();
}
async function carregarEstadoCliente() {
  const { data } = await sb.from('corridas')
    .select('*, motorista:motorista_id(nome_completo, telefone, foto_url, foto_moto_url, zona_atuacao, moto_modelo, moto_matricula, nota_media, lat, lng), proposta_mot:proposta_motorista_id(nome_completo, nota_media)')
    .eq('cliente_id', usuarioAtual.id).order('criado_em', { ascending: false });
  const lista = data || [], ativa = lista.find(c => ['pendente', 'aceite', 'a_caminho', 'chegou', 'em_andamento'].includes(c.estado));
  corridaAtivaClienteObj = ativa || null;
  const box = document.getElementById('cliCorridaAtivaBox');
  if (ativa) {
    box.classList.remove('hidden'); const m = ativa.motorista, cat = CATEGORIAS_BD.find(ct => ct.id === ativa.categoria_id);
    let etaChegada = '';
    if (m && m.lat && m.lng && ['aceite', 'a_caminho'].includes(ativa.estado) && mapCliente) {
      const kmChegada = (mapCliente.distance([m.lat, m.lng], [ativa.origem_lat, ativa.origem_lng]) / 1000).toFixed(1);
      etaChegada = `<div style="font-size:12px;color:var(--azul);font-weight:700;margin-top:4px;">⏱️ Chega em ~${Math.max(1, Math.round((kmChegada / 28) * 60))} min (${kmChegada} km)</div>`;
    }
    const podeCancelar = ['pendente', 'aceite', 'a_caminho', 'chegou'].includes(ativa.estado);
    const msgPartilha = m ? encodeURIComponent(`🛡️ Viagem CabeMotos N.A\nMotoqueiro: ${m.nome_completo}\nMotorizada: ${m.moto_modelo} (${m.moto_matricula})\nPartida: ${ativa.origem_texto}\nDestino: ${ativa.destino_texto}\nValor: ${ativa.preco_estimado} Kz`) : '';
    box.innerHTML = `<div style="display:flex;justify-content:space-between;"><strong>${cat ? esc(cat.icone + ' ' + cat.nome) : '🏍️ Corrida'}</strong>${badgeEstado(ativa.estado)}</div>
      <p style="font-size:13px;margin-top:8px;">📍 ${esc(ativa.origem_texto)} → 🏁 ${esc(ativa.destino_texto)}<br>💰 <strong>${ativa.preco_estimado} Kz</strong> (${ativa.distancia_km} km • ~${ativa.eta_minutos || 5} min)</p>
      ${m ? `<div style="background:#f9fafb;color:#111827;padding:10px;border-radius:10px;margin-top:8px;">
        <div style="display:flex;gap:10px;align-items:center;"><img src="${esc(m.foto_url || avatarPadrao(m.nome_completo))}" class="avatar-sm" style="width:48px;height:48px;" />
          <div style="font-size:13px;"><strong>${esc(m.nome_completo)}</strong> (⭐ ${m.nota_media || 5.0})<br>📍 ${esc(m.zona_atuacao || 'Luanda')} • 🏍️ ${esc(m.moto_modelo)} • <strong>${esc(m.moto_matricula)}</strong></div></div>
        ${etaChegada}
        ${m.foto_moto_url ? `<img src="${esc(m.foto_moto_url)}" class="moto-foto-cli" alt="Foto da Motorizada" onclick="document.getElementById('imgDocumentoPreview').src='${esc(m.foto_moto_url)}';document.getElementById('modalDocumento').classList.remove('hidden')" />` : ''}
        <div class="grid-2" style="margin-top:8px;">
          <a href="tel:${esc(m.telefone)}" class="btn btn-sm btn-dark" style="margin:0;text-decoration:none;">📞 Ligar</a>
          <a href="${whatsappLink(m.telefone, 'Olá motoqueiro da CabeMotos N.A, já estou à espera!')}" target="_blank" class="btn btn-sm btn-green" style="margin:0;text-decoration:none;">💬 WhatsApp</a>
        </div>
        <a href="https://wa.me/?text=${msgPartilha}" target="_blank" class="btn btn-sm btn-blue" style="width:100%;margin-top:6px;text-decoration:none;">🛡️ Partilhar Viagem no WhatsApp</a>
      </div>` : '<p style="font-size:12px;color:#92400e;margin-top:6px;">Procurando motoqueiro aprovado...</p>'}
      ${ativa.estado === 'pendente' && ativa.proposta_valor && ativa.proposta_mot ? `
        <div style="background:#fef3c7;color:#111827;padding:10px;border-radius:10px;margin-top:8px;border:1.5px solid #f59e0b;">
          <strong>💬 Proposta de ${esc(ativa.proposta_mot.nome_completo)} (⭐ ${ativa.proposta_mot.nota_media || 5.0})</strong><br>
          <span>Propõe fazer a corrida por <strong>${ativa.proposta_valor} Kz</strong></span>
          <div class="grid-2" style="margin-top:6px;">
            <button class="btn btn-sm btn-green" style="margin:0;" onclick="responderPropostaCli('${ativa.id}',true)">✅ Aceitar ${ativa.proposta_valor} Kz</button>
            <button class="btn btn-sm btn-red" style="margin:0;" onclick="responderPropostaCli('${ativa.id}',false)">✖️ Recusar</button>
          </div></div>` : ''}
      ${podeCancelar ? `<button class="btn btn-sm btn-red" onclick="cancelarCorridaCliente('${ativa.id}','${ativa.estado}','${ativa.motorista_id || ''}')">Cancelar Solicitação</button>` : ''}`;
    atualizarPinMotoristaNoMapaCliente();
  } else {
    box.classList.add('hidden');
    if (cliDestino) document.getElementById('btnSolicitarCorrida').disabled = false;
    if (mkCliMotorista && mapCliente) { mapCliente.removeLayer(mkCliMotorista); mkCliMotorista = null; }
  }
  document.getElementById('cliListaCorridas').innerHTML = lista.length === 0 ? '<p style="font-size:13px;color:var(--cinza);">Sem viagens.</p>' : lista.map(c => `
    <div style="border-bottom:1px solid #e5e7eb;padding:10px 0;">
      <div style="display:flex;justify-content:space-between;"><strong>${c.preco_estimado} Kz</strong>${badgeEstado(c.estado)}</div>
      <div style="font-size:12px;color:#4b5563;">${esc(c.origem_texto)} → ${esc(c.destino_texto)} (${c.distancia_km} km)</div>
      ${c.estado === 'concluida' && !c.avaliacao ? `<button class="btn btn-sm btn-amber" onclick="abrirModalAvaliacao('${c.id}')">⭐ Avaliar</button>` : c.avaliacao ? `<div style="font-size:12px;color:#d97706;">${'★'.repeat(c.avaliacao)}</div>` : ''}
    </div>`).join('');
}
async function responderPropostaCli(id, aceitar) {
  const { data, error } = await sb.rpc('responder_proposta_corrida', { p_corrida_id: id, p_aceitar: aceitar });
  if (error) return avisar('Erro: ' + error.message);
  if (aceitar && data && data[0]?.motorista_id && typeof dispararPush === 'function') dispararPush([data[0].motorista_id], '✅ Proposta aceite!', `O cliente aceitou ${data[0].preco_estimado} Kz!`);
  avisar(aceitar ? '✅ Proposta aceite! Motoqueiro a caminho.' : 'Proposta recusada.'); carregarEstadoCliente();
}
async function atualizarPinMotoristaNoMapaCliente() {
  if (!corridaAtivaClienteObj || !corridaAtivaClienteObj.motorista_id || !mapCliente) return;
  const { data: mot } = await sb.from('perfis').select('lat,lng').eq('id', corridaAtivaClienteObj.motorista_id).maybeSingle();
  if (mot && mot.lat && mot.lng) {
    const ico = L.divIcon({ className:'custom-icon', html:'🏍️', iconSize:[30,30], iconAnchor:[15,15] });
    if (mkCliMotorista) mkCliMotorista.setLatLng([mot.lat, mot.lng]); else mkCliMotorista = L.marker([mot.lat, mot.lng], { icon: ico }).addTo(mapCliente);
  }
}
async function cancelarCorridaCliente(id, estadoAtual, motId) {
  if (estadoAtual !== 'pendente' && !confirm('O motoqueiro já aceitou. Deseja mesmo cancelar?')) return;
  await sb.from('corridas').update({ estado: 'cancelada', motivo_cancelamento: 'Cancelada pelo cliente (' + estadoAtual + ')' }).eq('id', id);
  if (motId) await enviarNotificacao(motId, id, 'Corrida cancelada', 'O cliente cancelou a corrida.', 'cancelada');
  avisar('Corrida cancelada.'); carregarEstadoCliente();
}
function abrirModalAvaliacao(id) { corridaAvaliarId = id; selecionarEstrela(5); document.getElementById('avaliacaoComentario').value = ''; document.getElementById('modalAvaliacao').classList.remove('hidden'); }
function fecharModalAvaliacao() { document.getElementById('modalAvaliacao').classList.add('hidden'); }
function selecionarEstrela(n) { notaSelecionada = n; document.querySelectorAll('#estrelasBox span').forEach((s, i) => { s.innerText = i < n ? '★' : '☆'; s.style.color = i < n ? '#f59e0b' : '#9ca3af'; }); }
async function enviarAvaliacao() {
  const { error } = await sb.rpc('avaliar_corrida', { p_corrida_id: corridaAvaliarId, p_nota: notaSelecionada, p_comentario: document.getElementById('avaliacaoComentario').value.trim() });
  if (error) return avisar('Erro: ' + error.message);
  fecharModalAvaliacao(); avisar('⭐ Obrigado!'); carregarEstadoCliente();
}
// FIM DO APP2.JS
