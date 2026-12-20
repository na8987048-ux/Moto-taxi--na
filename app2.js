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
  document.getElementById('sugestoesOrigem')?.classList.add('hidden');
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
    if (online.length === 0) {
      try {
        const r2 = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(qRaw)}&bbox=12.85,-9.85,14.80,-7.95&limit=5`);
        const d2 = await r2.json();
        online = (d2.features || []).map(f => {
          const p = f.properties || {};
          const nm = [p.name, p.street, p.city || p.state].filter(Boolean).slice(0, 3).join(', ');
          return { nome: nm, label: '📍 ' + nm, lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] };
        });
      } catch {}
    }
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
// FIM DO APP2.JS

