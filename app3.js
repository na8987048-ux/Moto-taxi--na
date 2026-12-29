let ultimoLogGps = 0, linhaMotRota = null, mkMotDest = null, pendentesMarkersMot = [], propostasMot = {};
let wakeLockObj = null, pedidosJaAvisados = new Set(), mapAdmin = null, admMotMarkers = [];

async function gerenciarTelaLigada(ativar) {
  try {
    if (ativar && 'wakeLock' in navigator) { if (!wakeLockObj) wakeLockObj = await navigator.wakeLock.request('screen'); }
    else if (!ativar && wakeLockObj) { await wakeLockObj.release(); wakeLockObj = null; }
  } catch {}
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && perfilAtual?.tipo === 'motorista' && perfilAtual.disponivel) gerenciarTelaLigada(true);
});
function formatarHoraPedido(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const hh = String(d.getHours()).padStart(2, '0'), mm = String(d.getMinutes()).padStart(2, '0');
  const min = Math.max(0, Math.floor((Date.now() - d.getTime()) / 60000));
  const tempo = min < 1 ? 'agora' : min < 60 ? `há ${min} min` : `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}`;
  return `🕒 ${hh}:${mm} (${tempo})`;
}
function iniciarMotorista() {
  document.getElementById('motoristaApp').classList.remove('hidden');
  renderizarPerfil('motTabPerfil'); renderizarApoio('motTabApoio');
  document.getElementById('motInfoMoto').innerText = `${perfilAtual.moto_modelo || ''} • ${perfilAtual.moto_matricula || ''} • 📍 ${perfilAtual.zona_atuacao || 'Luanda'}`;
  atualizarAvisoDocsMot(); atualizarUIMotoristaDisponivel();
  setTimeout(() => {
    mapMotorista = L.map('mapMotorista', { zoomControl: false, maxBounds: LIMITES_LB, maxBoundsViscosity: 1.0, minZoom: 8 }).setView([-8.8390, 13.2894], 13);
    adicionarMapaBase(mapMotorista); iniciarGPSMotorista(); carregarEstadoMotorista();
  }, 150);
  setInterval(() => { if (perfilAtual?.tipo === 'motorista') carregarEstadoMotorista(); }, 8000);
}
function atualizarAvisoDocsMot() {
  const box = document.getElementById('motAvisoAprovacao'), msg = document.getElementById('motMsgDocs'), btn = document.getElementById('btnToggleDisp');
  if (!perfilAtual.aprovado) {
    box.classList.remove('hidden'); btn.disabled = true;
    msg.innerText = perfilAtual.estado_docs === 'reprovado' ? '❌ Documento (BI) reprovado. Envie nova foto (Frente e Trás) em Perfil.' : '⏳ O seu BI e foto da motorizada estão em análise pelo administrador.';
  } else { box.classList.add('hidden'); btn.disabled = false; }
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
  document.getElementById('motEstadoLabel').innerText = d ? 'Disponível 🟢' : 'Indisponível 🔴';
  const b = document.getElementById('btnToggleDisp'); b.innerText = d ? 'Ficar Indisponível' : 'Ficar Disponível';
  b.className = d ? 'btn btn-sm btn-red' : 'btn btn-sm btn-green';
}
async function alternarDisponibilidade() {
  if (!perfilAtual.aprovado) return avisar('Aguarde aprovação administrativa.');
  desbloquearAudio();
  if (!perfilAtual.disponivel) {
    const { data: pds } = await sb.from('pagamentos').select('comissao_admin').eq('motorista_id', usuarioAtual.id).eq('comissao_estado', 'pendente');
    const divida = (pds || []).reduce((s, p) => s + Number(p.comissao_admin || 0), 0), lim = Number(configApp.limite_divida_mot ?? 5000);
    if (lim > 0 && divida >= lim) return avisar(`⛔ Comissão pendente de ${divida} Kz atingiu o limite (${lim} Kz). Pague à central primeiro.`);
  }
  const n = !perfilAtual.disponivel;
  const { error } = await sb.from('perfis').update({ disponivel: n }).eq('id', usuarioAtual.id);
  if (error) return avisar('Erro: ' + error.message);
  perfilAtual.disponivel = n; gerenciarTelaLigada(n); atualizarUIMotoristaDisponivel(); carregarEstadoMotorista();
}
function iniciarGPSMotorista() {
  if (!navigator.geolocation) return avisar('Ative o GPS.');
  gpsWatchId = navigator.geolocation.watchPosition(async pos => {
    const lat = pos.coords.latitude, lng = pos.coords.longitude;
    if (!dentroDeLuandaBengo(lat, lng)) return;
    if (mapMotorista) {
      const ico = L.divIcon({ className:'custom-icon', html:'🏍️', iconSize:[30,30], iconAnchor:[15,15] });
      if (mkMotEu) mkMotEu.setLatLng([lat, lng]); else { mkMotEu = L.marker([lat, lng], { icon: ico }).addTo(mapMotorista); mapMotorista.setView([lat, lng], 14); }
    }
    await sb.from('perfis').update({ lat, lng }).eq('id', usuarioAtual.id);
    if (Date.now() - ultimoLogGps > 15000) { ultimoLogGps = Date.now(); await sb.from('localizacoes').insert({ utilizador_id: usuarioAtual.id, lat, lng }); }
  }, () => avisar('Permita acesso ao GPS.'), { enableHighAccuracy: true, maximumAge: 5000 });
}
function verClienteNoMapaMot(oLat, oLng, dLat, dLng, nome) {
  if (!mapMotorista) return;
  const icoP = L.divIcon({ className:'custom-icon', html:'📍', iconSize:[30,30], iconAnchor:[15,30] });
  const icoD = L.divIcon({ className:'custom-icon', html:'🏁', iconSize:[30,30], iconAnchor:[15,30] });
  if (mkMotCli) mkMotCli.setLatLng([oLat, oLng]); else mkMotCli = L.marker([oLat, oLng], { icon: icoP }).addTo(mapMotorista).bindPopup('👤 ' + esc(nome));
  if (mkMotDest) mkMotDest.setLatLng([dLat, dLng]); else mkMotDest = L.marker([dLat, dLng], { icon: icoD }).addTo(mapMotorista).bindPopup('🏁 Destino');
  if (linhaMotRota) mapMotorista.removeLayer(linhaMotRota);
  linhaMotRota = L.polyline([[oLat, oLng], [dLat, dLng]], { color: '#ff2e63', weight: 4, dashArray: '6,6' }).addTo(mapMotorista);
  mapMotorista.fitBounds([[oLat, oLng], [dLat, dLng]], { padding: [35, 35] });
  document.getElementById('mapMotorista').scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function ajustarPropostaMot(id, base, delta) {
  const atual = propostasMot[id] ?? Number(base), novo = Math.max(Number(base), atual + delta);
  propostasMot[id] = novo;
  const btn = document.getElementById(`btnAceitar_${id}`);
  if (btn) btn.innerText = novo > Number(base) ? `💰 Propor ${novo} Kz` : `✅ Aceitar ${base} Kz`;
}
async function enviarAceiteOuProposta(id, base, cliId) {
  const val = propostasMot[id] ?? Number(base);
  if (val <= Number(base)) return aceitarPedido(id);
  const { error } = await sb.rpc('propor_preco_corrida', { p_corrida_id: id, p_novo_valor: val });
  if (error) return avisar('Erro: ' + error.message);
  if (typeof dispararPush === 'function') dispararPush([cliId], '💬 Proposta de Preço!', `O motoqueiro propôs ${val} Kz pela corrida.`);
  avisar(`💬 Proposta de ${val} Kz enviada ao cliente!`); carregarEstadoMotorista();
}
async function carregarEstadoMotorista() {
  atualizarAvisoDocsMot();
  const [{ data: minhas }, { data: pendPags }] = await Promise.all([
    sb.from('corridas').select('*, cliente:cliente_id(nome_completo, telefone)').eq('motorista_id', usuarioAtual.id).order('criado_em', { ascending: false }),
    sb.from('pagamentos').select('comissao_admin').eq('motorista_id', usuarioAtual.id).eq('comissao_estado', 'pendente')
  ]);
  const dividaMot = (pendPags || []).reduce((s, p) => s + Number(p.comissao_admin || 0), 0), limiteDiv = Number(configApp.limite_divida_mot ?? 5000);
  const lista = minhas || [], ativa = lista.find(c => ['aceite', 'a_caminho', 'chegou', 'em_andamento'].includes(c.estado));
  const boxA = document.getElementById('motCorridaAtivaBox');
  pendentesMarkersMot.forEach(m => mapMotorista?.removeLayer(m)); pendentesMarkersMot = [];

  if (ativa) {
    boxA.classList.remove('hidden'); const cli = ativa.cliente || {}, cat = CATEGORIAS_BD.find(ct => ct.id === ativa.categoria_id);
    boxA.innerHTML = `<div style="display:flex;justify-content:space-between;"><strong>${cat ? esc(cat.icone + ' ' + cat.nome) : '🏍️ Corrida Ativa'}</strong>${badgeEstado(ativa.estado)}</div>
      <p style="font-size:13px;margin:8px 0;">👤 <strong>${esc(cli.nome_completo)}</strong><br>📍 ${esc(ativa.origem_texto)} → 🏁 ${esc(ativa.destino_texto)}<br>💰 <strong>${ativa.preco_estimado} Kz</strong> (${ativa.distancia_km} km • ~${ativa.eta_minutos || 5} min)<br><span style="color:#60a5fa;font-size:12px;">Pedido: ${formatarHoraPedido(ativa.criado_em)}</span></p>
      ${ativa.descricao_roupa ? `<div style="background:#fef3c7;color:#111827;padding:8px;border-radius:8px;font-size:12px;margin-bottom:6px;">👕 <strong>Roupa/Ref.:</strong> ${esc(ativa.descricao_roupa)}</div>` : ''}
      ${ativa.foto_roupa_url ? `<img src="${esc(ativa.foto_roupa_url)}" style="width:100%;max-height:150px;object-fit:cover;border-radius:10px;margin-bottom:8px;" />` : ''}
      <div class="grid-2" style="margin-bottom:8px;">
        <a href="tel:${esc(cli.telefone)}" class="btn btn-sm btn-dark" style="margin:0;text-decoration:none;">📞 Ligar</a>
        <a href="${whatsappLink(cli.telefone)}" target="_blank" class="btn btn-sm btn-green" style="margin:0;text-decoration:none;">💬 WhatsApp</a>
      </div>
      <div class="row-actions">
        ${ativa.estado === 'aceite' ? `<button class="btn btn-amber" onclick="atualizarEstadoCorridaMot('${ativa.id}','a_caminho','${ativa.cliente_id}')">🛣️ A Caminho</button>` : ''}
        ${['aceite','a_caminho'].includes(ativa.estado) ? `<button class="btn btn-blue" onclick="atualizarEstadoCorridaMot('${ativa.id}','chegou','${ativa.cliente_id}')">📍 Cheguei ao Local</button>` : ''}
        ${['aceite','a_caminho','chegou'].includes(ativa.estado) ? `<button class="btn btn-primary" onclick="atualizarEstadoCorridaMot('${ativa.id}','em_andamento','${ativa.cliente_id}')">▶️ Iniciar Viagem</button>` : ''}
        ${ativa.estado === 'em_andamento' ? `<button class="btn btn-green" onclick="concluirCorridaMot('${ativa.id}')">🏁 Finalizar Viagem</button>` : ''}
      </div>`;
    if (mapMotorista) verClienteNoMapaMot(ativa.origem_lat, ativa.origem_lng, ativa.destino_lat, ativa.destino_lng, cli.nome_completo);
  } else { boxA.classList.add('hidden'); }

  const bloqueadoPorDiv = limiteDiv > 0 && dividaMot >= limiteDiv;
  const boxP = document.getElementById('motListaPendentes');
  if (!perfilAtual.aprovado || !perfilAtual.disponivel || ativa || bloqueadoPorDiv) {
    boxP.innerHTML = `<p style="font-size:13px;color:var(--cinza);">${bloqueadoPorDiv ? '⛔ Regularize a comissão pendente (' + dividaMot + ' Kz) para voltar a receber pedidos.' : ativa ? 'Finalize a viagem atual.' : 'Fique disponível para receber pedidos.'}</p>`;
  } else {
    const { data: pend } = await sb.from('corridas').select('*, cliente:cliente_id(nome_completo)').eq('estado', 'pendente').order('criado_em', { ascending: false });
    const filt = (pend || []).filter(c => !motCorridasRecusadas.has(c.id));
    filt.forEach(c => {
      if (!pedidosJaAvisados.has(c.id)) { pedidosJaAvisados.add(c.id); avisar(`🔔 Novo pedido: ${c.preco_estimado} Kz!`, true); }
      if (mapMotorista) {
        const ico = L.divIcon({ className:'custom-icon', html:'🙋', iconSize:[28,28], iconAnchor:[14,14] });
        pendentesMarkersMot.push(L.marker([c.origem_lat, c.origem_lng], { icon: ico }).addTo(mapMotorista)
          .bindTooltip(`${esc(c.cliente?.nome_completo || 'Cliente')} (${c.preco_estimado} Kz)`, { permanent: true, direction: 'top', className: 'mot-map-label' }));
      }
    });
    boxP.innerHTML = filt.length === 0 ? '<p style="font-size:13px;color:var(--cinza);">Sem solicitações pendentes.</p>' : filt.map(c => {
      const cat = CATEGORIAS_BD.find(ct => ct.id === c.categoria_id), valAtual = propostasMot[c.id] ?? Number(c.preco_estimado);
      const labelBtn = valAtual > Number(c.preco_estimado) ? `💰 Propor ${valAtual} Kz` : `✅ Aceitar ${c.preco_estimado} Kz`;
      return `<div style="border-bottom:1px solid #e5e7eb;padding:10px 0;">
        <strong>${c.preco_estimado} Kz</strong> • ${c.distancia_km} km • ${cat ? esc(cat.icone + ' ' + cat.nome) : '🏍️'}
        <div style="font-size:12px;color:#60a5fa;font-weight:700;margin:2px 0;">Pedido enviado: ${formatarHoraPedido(c.criado_em)}</div>
        <span style="font-size:12px;">👤 ${esc(c.cliente?.nome_completo)}<br>📍 ${esc(c.origem_texto)} → 🏁 ${esc(c.destino_texto)}</span>
        ${c.descricao_roupa ? `<div style="font-size:11px;color:#f59e0b;margin-top:3px;">👕 ${esc(c.descricao_roupa)}</div>` : ''}
        <div class="row-actions">
          <button class="btn btn-sm btn-blue" onclick="verClienteNoMapaMot(${c.origem_lat},${c.origem_lng},${c.destino_lat},${c.destino_lng},'${esc(c.cliente?.nome_completo)}')">📍 Ver no Mapa</button>
          <button class="btn btn-sm btn-outline" onclick="ajustarPropostaMot('${c.id}',${c.preco_estimado},-100)">−100</button>
          <button class="btn btn-sm btn-amber" onclick="ajustarPropostaMot('${c.id}',${c.preco_estimado},100)">+100 Kz</button>
        </div>
        <div class="row-actions">
          <button id="btnAceitar_${c.id}" class="btn btn-sm btn-green" onclick="enviarAceiteOuProposta('${c.id}',${c.preco_estimado},'${c.cliente_id}')">${labelBtn}</button>
          <button class="btn btn-sm btn-outline" onclick="recusarPedido('${c.id}')">✖️ Recusar</button>
        </div></div>`;
    }).join('');
  }

  const conc = lista.filter(c => c.estado === 'concluida');
  document.getElementById('motTotalCorridas').innerText = conc.length;
  document.getElementById('motTotalGanhos').innerText = `${conc.reduce((s, c) => s + Number(c.ganho_motorista || c.preco_estimado || 0), 0)} Kz`;
  document.getElementById('motNotaMedia').innerText = `${perfilAtual.nota_media || '5.0'} ⭐`;
  const avals = conc.filter(c => c.avaliacao);
  document.getElementById('motAvaliacoesLista').innerHTML = avals.length === 0 ? '<p style="font-size:13px;color:var(--cinza);">Sem avaliações ainda.</p>' : avals.map(a => `
    <div style="border-bottom:1px solid #e5e7eb;padding:8px 0;font-size:12px;"><strong style="color:#d97706;">${'★'.repeat(a.avaliacao)}</strong> (${esc(a.cliente?.nome_completo)})<br><span>${esc(a.comentario_avaliacao || 'Sem comentário.')}</span></div>`).join('');

  const avisoDiv = `<div style="background:${bloqueadoPorDiv ? '#fee2e2;color:#991b1b;border:1.5px solid #dc2626' : '#fef3c7;color:#111827;border:1px solid #f59e0b'};padding:10px;border-radius:10px;margin-bottom:10px;font-size:12px;">
    <strong>💸 Comissão a entregar à CabeMotos: ${dividaMot} Kz</strong> (Limite: ${limiteDiv} Kz)<br>
    🏦 <strong>Enviar para:</strong> ${esc(configApp.dados_pagamento_empresa || configApp.telefone_apoio)}</div>`;
  document.getElementById('motHistoricoLista').innerHTML = avisoDiv + (lista.map(c => `
    <div style="border-bottom:1px solid #e5e7eb;padding:8px 0;font-size:13px;"><div style="display:flex;justify-content:space-between;"><strong>Líq: ${c.ganho_motorista || c.preco_estimado} Kz (Total: ${c.preco_estimado} Kz)</strong>${badgeEstado(c.estado)}</div><div style="color:var(--cinza);font-size:12px;">${formatarHoraPedido(c.criado_em)} • ${esc(c.origem_texto)} → ${esc(c.destino_texto)}</div></div>`).join('') || 'Sem corridas.');
}
async function aceitarPedido(id) {
  const { data, error } = await sb.rpc('aceitar_corrida', { p_corrida_id: id });
  if (error || !data || data.length === 0) return avisar(error?.message || 'Corrida indisponível.');
  avisar('✅ Corrida aceite! Vá até ao cliente.');
  if (typeof dispararPush === 'function') dispararPush([data[0].cliente_id], '🏍️ Corrida aceite!', 'Um motoqueiro aceitou e vai a caminho.');
  carregarEstadoMotorista();
}
function recusarPedido(id) { motCorridasRecusadas.add(id); carregarEstadoMotorista(); }
async function atualizarEstadoCorridaMot(id, est, cliId) {
  const upd = { estado: est, atualizado_em: new Date().toISOString() };
  if (est === 'em_andamento') upd.iniciada_em = new Date().toISOString();
  const { error } = await sb.from('corridas').update(upd).eq('id', id);
  if (error) return avisar('Erro: ' + error.message);
  if (est === 'a_caminho') await enviarNotificacao(cliId, id, 'Motoqueiro a caminho!', 'O seu motoqueiro já saiu para o buscar.', 'a_caminho');
  if (est === 'chegou') await enviarNotificacao(cliId, id, 'Motoqueiro chegou!', 'O seu motoqueiro já está no local de partida!', 'chegou');
  if (est === 'em_andamento') await enviarNotificacao(cliId, id, 'Viagem iniciada!', 'Boa viagem com a CabeMotos N.A.', 'em_andamento');
  avisar(est === 'chegou' ? '📍 Cliente avisado que você chegou!' : est === 'a_caminho' ? '🛣️ A caminho!' : '🚀 Viagem iniciada!');
  carregarEstadoMotorista();
}
async function concluirCorridaMot(id) {
  const { data, error } = await sb.rpc('concluir_corrida', { p_corrida_id: id });
  if (error || !data || data.length === 0) return avisar('Erro ao concluir: ' + (error?.message || ''));
  avisar(`🏁 Viagem concluída! Ganho líquido: ${data[0].ganho_motorista} Kz`);
  if (typeof dispararPush === 'function') dispararPush([data[0].cliente_id], '🏁 Viagem concluída!', 'Chegou ao destino. Avalie o motoqueiro!');
  carregarEstadoMotorista();
}

// === ADMINISTRADOR ===
function iniciarAdmin() {
  document.getElementById('adminApp').classList.remove('hidden'); renderizarPerfil('admTabPerfil');
  const telEl = document.getElementById('admTelApoio');
  telEl.value = configApp.telefone_apoio || '+244951026204';
  if (telEl && !document.getElementById('admDadosPag')) {
    telEl.insertAdjacentHTML('afterend', `
      <label>🏦 Dados BPC / MCX para Comissões</label>
      <input type="text" id="admDadosPag" value="${esc(configApp.dados_pagamento_empresa || 'MCX / BPC: +244 951 026 204')}" />
      <div class="grid-2">
        <div><label>🚧 Limite Dívida Moto (Kz)</label><input type="number" id="admLimDivida" value="${Number(configApp.limite_divida_mot ?? 5000)}" /></div>
        <div><label>🌙 Extra após 17h50 (Kz)</label><input type="number" id="admExtraNoite" value="${Number(configApp.acrescimo_noturno ?? 200)}" /></div>
      </div>`);
  }
  adminCarregarDados();
  setInterval(() => { if (perfilAtual?.tipo === 'admin') adminCarregarDados(); }, 10000);
}
function mudarAbaAdmin(aba, btn) {
  ['admTabRelatorios','admTabMotoristas','admTabClientes','admTabCorridas','admTabPerfil'].forEach(id => document.getElementById(id).classList.add('hidden'));
  document.getElementById({ relatorios:'admTabRelatorios', motoristas:'admTabMotoristas', clientes:'admTabClientes', corridas:'admTabCorridas', perfil:'admTabPerfil' }[aba]).classList.remove('hidden');
  if (btn) { document.querySelectorAll('#adminApp .nav-item').forEach(b => b.classList.remove('active')); btn.classList.add('active'); }
  adminCarregarDados();
  if (aba === 'motoristas') setTimeout(() => { if (mapAdmin) mapAdmin.invalidateSize(); }, 200);
}
function atualizarMapaAdmin(mots) {
  const el = document.getElementById('mapAdmin');
  if (!el || document.getElementById('admTabMotoristas').classList.contains('hidden')) return;
  if (!mapAdmin) {
    mapAdmin = L.map('mapAdmin', { zoomControl: false, maxBounds: LIMITES_LB, maxBoundsViscosity: 1.0, minZoom: 8 }).setView([-8.8390, 13.2894], 12);
    adicionarMapaBase(mapAdmin);
  }
  admMotMarkers.forEach(m => mapAdmin.removeLayer(m)); admMotMarkers = [];
  const pts = [];
  mots.forEach(m => {
    if (!m.lat || !m.lng) return;
    pts.push([m.lat, m.lng]);
    const ico = L.divIcon({ className:'custom-icon', html:'🏍️', iconSize:[28,28], iconAnchor:[14,14] });
    admMotMarkers.push(L.marker([m.lat, m.lng], { icon: ico }).addTo(mapAdmin)
      .bindTooltip(`${m.disponivel ? '🟢' : '🔴'} ${esc(m.nome_completo)}`, { permanent: true, direction: 'top', offset: [0, -10], className: 'mot-map-label' })
      .bindPopup(`<strong>${esc(m.nome_completo)}</strong> (${esc(m.telefone)})<br>🏍️ ${esc(m.moto_modelo)} • <strong>${esc(m.moto_matricula)}</strong><br>📍 ${esc(m.zona_atuacao || 'Luanda')}`));
  });
  if (pts.length > 0 && admMotMarkers.length > 0) mapAdmin.fitBounds(pts, { padding: [40, 40], maxZoom: 15 });
}
async function adminCarregarDados() {
  const [{ data: perfis }, { data: corridas }, { data: pags }, { data: cats }, { data: recls }] = await Promise.all([
    sb.from('perfis').select('*').order('criado_em', { ascending: false }),
    sb.from('corridas').select('*, cliente:cliente_id(nome_completo), motorista:motorista_id(nome_completo)').order('criado_em', { ascending: false }),
    sb.from('pagamentos').select('*').order('criado_em', { ascending: false }),
    sb.from('categorias_transporte').select('*').order('tarifa_0_2'),
    sb.from('reclamacoes').select('*, autor:autor_id(nome_completo, telefone)').order('criado_em', { ascending: false })
  ]);
  const lp = perfis || [], lc = corridas || [], clis = lp.filter(p => p.tipo === 'cliente'), mots = lp.filter(p => p.tipo === 'motorista');
  const conc = lc.filter(c => c.estado === 'concluida'), canc = lc.filter(c => c.estado === 'cancelada');
  const bruto = conc.reduce((s, c) => s + Number(c.preco_estimado || 0), 0), comissoes = conc.reduce((s, c) => s + Number(c.comissao_admin || 0), 0);
  const abertas = (recls || []).filter(r => r.estado !== 'resolvida').length;

  document.getElementById('admStatsGrid').innerHTML = `
    <div class="stat-box"><div class="stat-val">${clis.length}</div><div class="stat-lbl">Clientes</div></div>
    <div class="stat-box"><div class="stat-val">${mots.length}</div><div class="stat-lbl">Motoqueiros</div></div>
    <div class="stat-box"><div class="stat-val" style="color:var(--verde);">${conc.length}</div><div class="stat-lbl">Concluídas</div></div>
    <div class="stat-box"><div class="stat-val" style="color:var(--vermelho);">${canc.length}</div><div class="stat-lbl">Canceladas</div></div>
    <div class="stat-box"><div class="stat-val" style="color:var(--azul);">${bruto} Kz</div><div class="stat-lbl">Total Bruto</div></div>
    <div class="stat-box"><div class="stat-val" style="color:#d97706;">${comissoes} Kz</div><div class="stat-lbl">Comissões (${abertas} recl.)</div></div>`;

  const listaPags = (pags && pags.length > 0) ? pags : conc.map(c => ({ valor_total: c.preco_estimado, comissao_admin: c.comissao_admin, ganho_motorista: c.ganho_motorista, metodo: c.metodo_pagamento }));
  document.getElementById('admPagamentosLista').innerHTML = listaPags.length === 0 ? '<p style="font-size:13px;color:var(--cinza);">Sem pagamentos.</p>' : listaPags.map(p => `
    <div style="border-bottom:1px solid #e5e7eb;padding:8px 0;font-size:12px;">
      <strong>Total: ${p.valor_total || p.valor_pago} Kz</strong> • Comissão: <strong style="color:#d97706;">${p.comissao_admin || 0} Kz</strong> • Moto: <strong style="color:var(--verde);">${p.ganho_motorista || 0} Kz</strong> (${esc(p.metodo || p.metodo_pagamento || 'dinheiro')})
    </div>`).join('');

  atualizarMapaAdmin(mots);
  document.getElementById('admMotoristasLista').innerHTML = mots.map(m => `
    <div style="border-bottom:1px solid #e5e7eb;padding:10px 0;font-size:13px;">
      <strong>${esc(m.nome_completo)}</strong> (${esc(m.telefone)}) • ⭐ ${m.nota_media || 5.0}<br>
      📍 ${esc(m.zona_atuacao || '---')} • 🏍️ ${esc(m.moto_modelo)} • <strong>${esc(m.moto_matricula)}</strong><br>
      Docs BI: <strong>${esc(m.estado_docs || 'pendente')}</strong> | Conta: ${m.aprovado ? '✅ Aprovado' : '⏳ Pendente'} ${m.bloqueado ? '⛔ Suspenso' : ''}
      <div class="row-actions">
        ${m.doc_bi_url ? `<button class="btn btn-sm btn-blue" onclick="adminVerDocumento('${esc(m.doc_bi_url)}')">🪪 BI Frente</button>` : ''}
        ${m.doc_bi_verso_url ? `<button class="btn btn-sm btn-blue" onclick="adminVerDocumento('${esc(m.doc_bi_verso_url)}')">🪪 BI Trás</button>` : ''}
        ${m.foto_moto_url ? `<button class="btn btn-sm btn-amber" onclick="document.getElementById('imgDocumentoPreview').src='${esc(m.foto_moto_url)}';document.getElementById('modalDocumento').classList.remove('hidden')">🏍️ Ver Moto</button>` : ''}
        ${!m.aprovado ? `<button class="btn btn-sm btn-green" onclick="adminAlterarPerfil('${m.id}',{aprovado:true,estado_docs:'aprovado'})">✅ Aprovar</button>` : ''}
        ${m.estado_docs !== 'reprovado' && !m.aprovado ? `<button class="btn btn-sm btn-amber" onclick="adminAlterarPerfil('${m.id}',{aprovado:false,estado_docs:'reprovado'})">❌ Reprovar BI</button>` : ''}
        <button class="btn btn-sm ${m.bloqueado ? 'btn-blue' : 'btn-red'}" onclick="adminAlterarPerfil('${m.id}',{bloqueado:${!m.bloqueado}})">${m.bloqueado ? '🔓 Ativar' : '⛔ Suspender'}</button>
      </div></div>`).join('');

  document.getElementById('admClientesLista').innerHTML = clis.map(c => `
    <div style="border-bottom:1px solid #e5e7eb;padding:10px 0;font-size:13px;display:flex;justify-content:space-between;align-items:center;">
      <div><strong>${esc(c.nome_completo)}</strong><br><span style="color:var(--cinza);">📞 ${esc(c.telefone)}</span></div>
      <button class="btn btn-sm ${c.bloqueado ? 'btn-blue' : 'btn-red'}" onclick="adminAlterarPerfil('${c.id}',{bloqueado:${!c.bloqueado}})">${c.bloqueado ? '🔓 Ativar' : '⛔ Suspender'}</button>
    </div>`).join('');

  document.getElementById('admReclamacoesLista').innerHTML = (!recls || recls.length === 0) ? '<p style="font-size:13px;color:var(--cinza);">Sem reclamações.</p>' : recls.map(r => `
    <div style="border-bottom:1px solid #e5e7eb;padding:10px 0;font-size:12px;">
      <strong>${esc(r.assunto)}</strong> (${esc(r.estado)}) — ${esc(r.autor?.nome_completo)} (${esc(r.autor?.telefone)})<br><p style="margin:4px 0;">${esc(r.descricao)}</p>
      ${r.estado !== 'resolvida' ? `<input type="text" id="respRec_${r.id}" placeholder="Resposta do admin..." style="margin:4px 0;padding:7px;" /><button class="btn btn-sm btn-green" onclick="adminResponderReclamacao('${r.id}','${r.autor_id}')">✅ Resolver</button>` : `<div style="color:var(--verde);">Resposta: ${esc(r.resposta_admin)}</div>`}
    </div>`).join('');

  document.getElementById('admCategoriasLista').innerHTML = (cats || []).map(cat => `
    <div style="border-bottom:1px solid #e5e7eb;padding:10px 0;font-size:12px;"><strong>${esc(cat.icone)} ${esc(cat.nome)}</strong>
      <div class="grid-3" style="margin-top:4px;">
        <div><label>0-2km</label><input type="number" id="c02_${cat.id}" value="${cat.tarifa_0_2}" /></div>
        <div><label>2-5km</label><input type="number" id="c25_${cat.id}" value="${cat.tarifa_2_5}" /></div>
        <div><label>5-10km</label><input type="number" id="c510_${cat.id}" value="${cat.tarifa_5_10}" /></div>
        <div><label>10-15km</label><input type="number" id="c1015_${cat.id}" value="${cat.tarifa_10_15}" /></div>
        <div><label>15-20km</label><input type="number" id="c1520_${cat.id}" value="${cat.tarifa_15_20}" /></div>
        <div><label>Km Extra</label><input type="number" id="cext_${cat.id}" value="${cat.preco_km_extra}" /></div>
      </div>
      <div style="display:flex;gap:8px;align-items:end;margin-top:4px;">
        <div style="flex:1;"><label>Comissão (%)</label><input type="number" id="ccom_${cat.id}" value="${cat.comissao_pct}" /></div>
        <button class="btn btn-sm btn-green" onclick="adminSalvarCategoria('${cat.id}')">💾 Guardar</button>
      </div></div>`).join('');

  const horaAdm = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
  };
  const f = document.getElementById('admFiltroEstado').value;
  document.getElementById('admCorridasLista').innerHTML = lc.filter(c => f === 'todas' ? true : f === 'pendente' ? ['pendente','aceite','a_caminho','chegou','em_andamento'].includes(c.estado) : c.estado === f).map(c => `
    <div style="border-bottom:1px solid #e5e7eb;padding:8px 0;font-size:12px;">
      <div style="display:flex;justify-content:space-between;"><strong>${c.preco_estimado} Kz (${c.distancia_km} km)</strong>${badgeEstado(c.estado)}</div>
      <div>Cliente: ${esc(c.cliente?.nome_completo)} | Moto: ${esc(c.motorista?.nome_completo || '---')}</div>
      <div style="color:#60a5fa;font-size:11px;margin-top:3px;">
        🕒 Pedida: ${horaAdm(c.criado_em)}${c.iniciada_em ? ` • ▶️ Início: ${horaAdm(c.iniciada_em)}` : ''}${c.concluida_em ? ` • 🏁 Fim: ${horaAdm(c.concluida_em)}` : (c.estado === 'cancelada' ? ` • ❌ Canc.: ${horaAdm(c.atualizado_em)}` : '')}
      </div>
    </div>`).join('');
}
async function adminVerDocumento(path) {
  const { data, error } = await sb.storage.from('documentos').createSignedUrl(path, 3600);
  if (error || !data) return avisar('Erro ao abrir documento.');
  document.getElementById('imgDocumentoPreview').src = data.signedUrl;
  document.getElementById('modalDocumento').classList.remove('hidden');
}
async function adminAlterarPerfil(id, campos) {
  await sb.from('perfis').update(campos).eq('id', id);
  if (campos.aprovado === true) await enviarNotificacao(id, null, 'Conta aprovada!', 'Já pode ficar disponível e aceitar corridas.', 'aprovado');
  avisar('✅ Atualizado!'); adminCarregarDados();
}
async function adminSalvarCategoria(id) {
  const upd = {
    tarifa_0_2: Number(document.getElementById(`c02_${id}`).value), tarifa_2_5: Number(document.getElementById(`c25_${id}`).value),
    tarifa_5_10: Number(document.getElementById(`c510_${id}`).value), tarifa_10_15: Number(document.getElementById(`c1015_${id}`).value),
    tarifa_15_20: Number(document.getElementById(`c1520_${id}`).value), preco_km_extra: Number(document.getElementById(`cext_${id}`).value),
    comissao_pct: Number(document.getElementById(`ccom_${id}`).value), atualizado_em: new Date().toISOString()
  };
  const { error } = await sb.from('categorias_transporte').update(upd).eq('id', id);
  if (error) return avisar('Erro ao salvar categoria.');
  await carregarCategoriasBD(); avisar('💲 Tarifas atualizadas!');
}
async function adminSalvarApoio() {
  const telefone_apoio = document.getElementById('admTelApoio').value.trim();
  const dados_pagamento_empresa = document.getElementById('admDadosPag')?.value.trim() || '';
  const limite_divida_mot = Number(document.getElementById('admLimDivida')?.value ?? 5000);
  const acrescimo_noturno = Number(document.getElementById('admExtraNoite')?.value ?? 200);
  const { error } = await sb.from('configuracoes').update({ telefone_apoio, dados_pagamento_empresa, limite_divida_mot, acrescimo_noturno }).eq('id', 1);
  if (error) return avisar('Erro ao guardar.');
  Object.assign(configApp, { telefone_apoio, dados_pagamento_empresa, limite_divida_mot, acrescimo_noturno });
  avisar('✅ Configurações da empresa guardadas!');
}
async function adminResponderReclamacao(id, autorId) {
  const resp = document.getElementById(`respRec_${id}`).value.trim() || 'Resolvido pela administração.';
  await sb.from('reclamacoes').update({ estado: 'resolvida', resposta_admin: resp }).eq('id', id);
  await enviarNotificacao(autorId, null, 'Reclamação resolvida', resp, 'reclamacao');
  avisar('✅ Reclamação resolvida!'); adminCarregarDados();
}
async function adminCadastrarCliente() {
  const nome = document.getElementById('admCliNome').value.trim(), tel = limparTel(document.getElementById('admCliTel').value), senha = document.getElementById('admCliSenha').value;
  if (!nome || tel.length < 9 || senha.length < 6) return avisar('Preencha nome, telefone (9 dígitos) e senha (mín. 6).');
  const email = telToEmail(tel);
  const sbTemp = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await sbTemp.auth.signUp({ email, password: senha });
  if (error) return avisar('Erro: ' + error.message);
  if (data.user) await sb.from('perfis').upsert({ id: data.user.id, email, nome_completo: nome, telefone: tel, tipo: 'cliente', aprovado: true, estado_docs: 'aprovado' });
  avisar('✅ Cliente cadastrado!'); adminCarregarDados();
}
// FIM DO APP3.JS
