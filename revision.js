'use strict';

function levDom(a, b) {
  const x = normDom(a);
  const y = normDom(b);
  if (!x || !y) return 99;
  const d = Array.from({ length: x.length + 1 }, (_, i) => [i].concat(Array(y.length).fill(0)));
  for (let j = 1; j <= y.length; j++) d[0][j] = j;
  for (let i = 1; i <= x.length; i++) for (let j = 1; j <= y.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
  return d[x.length][y.length];
}

function minAbs(f, h) {
  const p = String(f).split('-').map(Number);
  return Date.UTC(p[0], p[1] - 1, p[2]) / 60000 + (minDe(h) || 0);
}

function formCorreccionPesaje(q) {
  const clave = q.claveOrig || clavePesaje(q);
  const m = modal('Corregir pesaje · ticket ' + (q.ticket || '–'), '<p class="sub">El PESAJE.XLS no se puede modificar en el sistema de la balanza. La corrección queda guardada aparte y se mantiene aunque se vuelva a importar el archivo. ' + (esAdmin() ? '' : 'La tiene que autorizar el administrador.') + '</p><div class="form">' +
    '<label class="f">Fecha<input id="cF" type="date" value="' + esc(q.fecha) + '"></label><label class="f">Hora<input id="cH" value="' + esc(q.hora) + '" inputmode="numeric"></label>' +
    '<label class="f">Dominio<input id="cD" value="' + esc(q.dominio) + '" style="text-transform:uppercase"></label>' +
    '<label class="f">Bruto t<input id="cB" type="number" step="0.01" value="' + esc(q.bruto === null || q.bruto === undefined ? '' : q.bruto) + '"></label><label class="f">Tara t<input id="cT" type="number" step="0.01" value="' + esc(q.tara === null || q.tara === undefined ? '' : q.tara) + '"></label>' +
    '<label class="f">Neto t<input id="cN" type="number" step="0.01" value="' + esc(q.neto) + '"></label>' +
    '<label class="chk full"><input type="checkbox" id="cA"> Anular este pesaje (duplicado, no es tierra, prueba de balanza)</label>' +
    '<label class="f full">Motivo de la corrección<input id="cM" placeholder="Ej: el balancero cargó la patente equivocada"></label></div>', [
    { txt: 'Cancelar' },
    {
      txt: esAdmin() ? 'Guardar corrección' : 'Pedir autorización', cls: 'pri', fn: async mm => {
        const mot = $('#cM', mm).value.trim();
        if (!mot) { toast('Indicá el motivo', 'warn'); return false; }
        const d = { clave: clave, motivo: mot, anular: $('#cA', mm).checked, fecha: $('#cF', mm).value, hora: $('#cH', mm).value, dominio: normDom($('#cD', mm).value), bruto: $('#cB', mm).value, tara: $('#cT', mm).value, neto: $('#cN', mm).value };
        bloquear('Guardando…');
        try { const r = await api('corregirPesaje', d); invalidar(); toast(r.pendiente ? 'Pedido enviado: lo autoriza el administrador' : r.anulado ? 'Pesaje anulado' : 'Pesaje corregido', 'ok', 6000); vRevision('cruce'); return true; } catch (e) { toast(e.message, 'bad', 7000); return false; } finally { desbloquear(); }
      }
    }
  ]);
  const neto = () => { const b = num($('#cB', m).value); const t = num($('#cT', m).value); if (b !== null && t !== null) $('#cN', m).value = Math.round((b - t) * 1000) / 1000; };
  $('#cB', m).oninput = neto;
  $('#cT', m).oninput = neto;
  $('#cA', m).onchange = e => { $$('#cF, #cH, #cD, #cB, #cT, #cN', m).forEach(x => { x.disabled = e.target.checked; }); };
  if ($('#cH', m) && typeof mascaraHora === 'function') mascaraHora($('#cH', m));
}

function sugerenciasCruce(C) {
  const vent = num(par('VENTANA_MATCH_MIN', 120)) || 120;
  return C.sinTicket.map(v => {
    let t = minAbs(v.fecha, v.horaDescarga || v.horaCarga);
    if (v.horaDescarga && minDe(v.horaDescarga) < minDe(v.horaCarga)) t += 1440;
    const ops = C.sinViaje.map(q => {
      const dt = Math.round(Math.abs(minAbs(q.fecha, q.hora) - t));
      const dist = levDom(v.dominio, q.dominio);
      let score = 0;
      let motivo = '';
      if (dist === 0 && dt <= 480) { score = 100 - dt / 8; motivo = 'Mismo camión, ' + dt + ' min de diferencia (fuera de la ventana de ' + vent + ' min)'; }
      else if (dist <= 2 && normDom(v.dominio).length >= 5 && dt <= vent * 1.5) { score = 75 - dt / 4; motivo = 'Patente parecida (' + normDom(v.dominio) + ' en el talonario, ' + normDom(q.dominio) + ' en la balanza), ' + dt + ' min'; }
      else if (!normDom(v.dominio) && dt <= vent) { score = 60 - dt / 3; motivo = 'El viaje no tiene patente; pesaje a ' + dt + ' min'; }
      else if (dt <= 25 && v.fecha === q.fecha) { score = 35 - dt; motivo = 'Mismo horario (' + dt + ' min) con otra patente'; }
      return { q: q, dt: dt, score: score, motivo: motivo };
    }).filter(o => o.score > 0).sort((a, b) => b.score - a.score).slice(0, 3);
    return { v: v, ops: ops };
  });
}

async function vRevision(tab) {
  if (!S.ses) { location.hash = '#/inicio'; return; }
  const ok = vivo();
  const st = S.revF || { desde: addDias(hoy(), -14), hasta: hoy() };
  S.revF = st;
  const t = ['controles', 'cruda'].indexOf(tab) >= 0 ? tab : 'cruce';
  const per = [[7, '7 días'], [14, '14 días'], [30, '30 días']];
  const perOn = per.find(p => st.hasta === hoy() && st.desde === addDias(hoy(), -p[0]));
  app().innerHTML = '<div class="vista"><div class="hero"><div><div class="eyebrow">Solo editores</div><h1>Revisión</h1><p class="sub">' + (t === 'cruce' ? 'Cada viaje de los talonarios tiene que tener su pesaje en la balanza de ingreso, y cada pesaje su viaje. Acá aparece lo que no cruza y cómo resolverlo.' : t === 'controles' ? 'Todos los controles automáticos del período, por sector.' : 'El archivo de la balanza tal como vino, para buscar lo que no se tomó.') + '</p></div><div id="segRev"></div></div>' +
    '<div class="rev-per">' + per.map(p => '<button class="chip' + (perOn && perOn[0] === p[0] ? ' on' : '') + '" data-per="' + p[0] + '">' + p[1] + '</button>').join('') +
    '<span class="rev-fechas"><input type="date" id="rD" value="' + st.desde + '"><span>→</span><input type="date" id="rH" value="' + st.hasta + '"><button class="btn sm" id="rAp">Aplicar</button></span></div>' +
    '<div id="revC" class="mt"><div class="card"><div class="skel" style="height:300px"></div></div></div></div>';
  segmento($('#segRev'), [['cruce', '📒 ↔ ⚖️ Talonarios y balanza'], ['controles', '🚦 Controles'], ['cruda', '🗂 Balanza cruda']], t, k => { location.hash = '#/revision/' + k; }, true);
  $('#rAp').onclick = () => { st.desde = $('#rD').value; st.hasta = $('#rH').value; S.revDia = ''; vRevision(t); };
  $$('[data-per]').forEach(b => { b.onclick = () => { st.desde = addDias(hoy(), -Number(b.dataset.per)); st.hasta = hoy(); S.revDia = ''; vRevision(t); }; });
  await cargarResumen();
  if (t === 'cruda') return pintarCruda($('#revC'), st);
  let R;
  try { R = await api('rango', { desde: st.desde, hasta: st.hasta }); } catch (e) { $('#revC').innerHTML = '<div class="alert bad">' + ICON.alerta + '<div>' + esc(e.message) + '</div></div>'; return; }
  if (!ok()) return;
  S.rango = R;
  S.desde = st.desde;
  S.hasta = st.hasta;
  if (t === 'controles') { S.ultControles = controles(R, calcBalance(st.desde, st.hasta)); tabControles($('#revC')); stagger($('#revC')); contar($('#revC')); return; }
  pintarCruce($('#revC'), R, st);
}

const ERR_CRUCE = {
  patente: { ic: '🔤', t: 'Patente distinta', d: 'El viaje y el pesaje parecen el mismo pero la patente no coincide: error de tipeo en la balanza o en el talonario.' },
  hora: { ic: '🕒', t: 'Hora muy distinta', d: 'Mismo camión pero la hora de descarga y la del pesaje están lejos: revisar la hora anotada.' },
  sinPatente: { ic: '❔', t: 'Viaje sin patente', d: 'El talonario no tiene dominio: no se puede cruzar solo.' },
  sinPesaje: { ic: '📒', t: 'Viaje sin pesaje', d: 'No hay ningún pesaje parecido: ¿no pasó por la balanza, falta en el archivo o el viaje no fue a planta?' },
  sinViaje: { ic: '⚖️', t: 'Pesaje sin viaje', d: 'Pesaje de tierra sin talonario: ¿falta cargar el viaje o el pesaje no es de tierra?' },
  neto: { ic: '⚠️', t: 'Neto fuera de lo normal', d: 'Cruzó, pero las toneladas se alejan de lo habitual de ese camión.' },
  pendiente: { ic: '⏳', t: 'Falta importar balanza', d: 'Viajes posteriores al último pesaje importado.' }
};

function pintarCruce(c, R, st) {
  const C = conciliar(R);
  const sug = sugerenciasCruce(C);
  const sugDe = {};
  sug.forEach(s => { sugDe[claveViaje(s.v)] = s.ops; });
  const atipM = {};
  C.atipicos.forEach(x => { atipM[clavePesaje(x)] = x; });
  const hV = v => v.horaDescarga || v.horaCarga || '';
  const libresV = C.sinTicket.concat(C.sinTicketFuera);
  const candV = q => {
    const tq = minAbs(q.fecha, q.hora);
    return libresV.map(v => {
      let tv = minAbs(v.fecha, hV(v));
      if (v.horaDescarga && minDe(v.horaDescarga) < minDe(v.horaCarga)) tv += 1440;
      const dt = Math.round(Math.abs(tv - tq));
      const dist = levDom(v.dominio, q.dominio);
      const mismo = dist === 0 && !!normDom(v.dominio);
      const score = mismo ? 100 - dt / 8 : dist <= 2 && normDom(v.dominio).length >= 5 ? 75 - dt / 4 : !normDom(v.dominio) ? 50 - dt / 3 : dt <= 25 ? 30 - dt : 0;
      return { v: v, dt: dt, dist: dist, mismo: mismo, score: score, motivo: mismo ? 'misma patente · ' + dtTxt(dt) : dist <= 2 && normDom(v.dominio) ? 'patente parecida (' + normDom(v.dominio) + ') · ' + dtTxt(dt) : !normDom(v.dominio) ? 'viaje sin patente · ' + dtTxt(dt) : 'mismo horario · ' + dtTxt(dt) };
    }).filter(o => o.dt <= 480 && o.score > 0).sort((a, b) => b.score - a.score).slice(0, 4);
  };
  const items = [];
  C.sinTicket.forEach(v => {
    const ops = sugDe[claveViaje(v)] || [];
    const top = ops[0];
    const err = !normDom(v.dominio) ? 'sinPatente' : !top ? 'sinPesaje' : levDom(v.dominio, top.q.dominio) === 0 ? 'hora' : levDom(v.dominio, top.q.dominio) <= 2 ? 'patente' : 'sinPesaje';
    items.push({ lado: 'v', fecha: v.fecha, h: minDe(hV(v)), v: v, k: claveViaje(v), err: err, ops: ops });
  });
  C.sinTicketFuera.forEach(v => items.push({ lado: 'v', fecha: v.fecha, h: minDe(hV(v)), v: v, k: claveViaje(v), err: 'pendiente', ops: [] }));
  C.sinViaje.forEach(q => {
    const ops = candV(q);
    const top = ops[0];
    const err = !top ? 'sinViaje' : top.mismo ? 'hora' : top.dist <= 2 && normDom(top.v.dominio) ? 'patente' : 'sinViaje';
    items.push({ lado: 'p', fecha: q.fecha, h: minDe(q.hora), p: q, k: clavePesaje(q), err: err, ops: ops });
  });
  const difs = C.pares.map(p => {
    const d = [];
    if (normDom(p.v.dominio) !== normDom(p.p.dominio)) d.push('patente ' + normDom(p.v.dominio) + ' ≠ ' + normDom(p.p.dominio));
    if (p.dt !== null && p.dt !== undefined && p.dt > 60) d.push(dtTxt(p.dt) + ' entre descarga y pesaje');
    if (atipM[clavePesaje(p.p)]) d.push('neto ' + nf(p.p.neto, 1) + ' t (normal ' + nf(atipM[clavePesaje(p.p)].inf, 1) + '–' + nf(atipM[clavePesaje(p.p)].sup, 1) + ' t)');
    return { par: p, d: d, err: atipM[clavePesaje(p.p)] ? 'neto' : 'patente' };
  }).filter(x => x.d.length);
  const cuentaErr = {};
  items.forEach(i => { cuentaErr[i.err] = (cuentaErr[i.err] || 0) + 1; });
  difs.forEach(x => { if (x.err === 'neto') cuentaErr.neto = (cuentaErr.neto || 0) + 1; });
  const fechas = [];
  for (let f = st.desde; f <= st.hasta; f = addDias(f, 1)) fechas.push(f);
  const porDia = {};
  fechas.forEach(f => { porDia[f] = { v: 0, p: 0, ok: 0, prob: 0, pend: 0, dif: 0 }; });
  C.viajes.forEach(v => { if (porDia[v.fecha]) porDia[v.fecha].v++; });
  C.pes.forEach(q => { if (porDia[q.fecha]) porDia[q.fecha].p++; });
  C.pares.forEach(p => { if (porDia[p.v.fecha]) porDia[p.v.fecha].ok++; });
  items.forEach(i => { if (porDia[i.fecha]) porDia[i.fecha][i.err === 'pendiente' ? 'pend' : 'prob']++; });
  difs.forEach(x => { if (porDia[x.par.v.fecha]) porDia[x.par.v.fecha].dif++; });
  const totV = C.viajes.length;
  const totP = C.pes.length;
  const nOk = C.pares.length;
  const nProb = items.filter(i => i.err !== 'pendiente').length;
  const pct = Math.max(totV, totP) ? nOk / Math.max(totV, totP) * 100 : 100;
  const filtro = S.revErr || '';
  const dia = S.revDia || '';
  const enFiltro = i => (!filtro || i.err === filtro) && (!dia || i.fecha === dia);
  const ver = items.filter(enFiltro);
  const verDif = difs.filter(x => (!filtro || x.err === filtro) && (!dia || x.par.v.fecha === dia));
  const sel = S.revSel || {};
  const puedeCorr = puede('pesaje') || puede('acopiosConsumo');
  const est = d => d.prob ? 'bad' : d.dif || d.pend ? 'warn' : d.v || d.p ? 'ok' : 'nada';
  const cardV = i => {
    const v = i.v;
    const e = ERR_CRUCE[i.err];
    const top = i.ops[0];
    return '<div class="xc v' + (sel.v === i.k ? ' sel' : '') + (sel.p && candDe(sel.p).some(o => claveViaje(o.v) === i.k) ? ' cand' : '') + '" data-sv="' + esc(i.k) + '">' +
      '<div class="xc-h"><span class="xh">' + esc(v.horaCarga || '–') + ' → ' + esc(v.horaDescarga || '–') + '</span><span class="dom">' + (v.dominio ? esc(normDom(v.dominio)) : '<i>sin patente</i>') + '</span><span class="xe ' + i.err + '" title="' + esc(e.d) + '">' + e.ic + ' ' + e.t + '</span></div>' +
      '<div class="sub">📒 ' + esc(v.comprobante || '–') + (v.nroViaje ? ' · viaje ' + v.nroViaje : '') + ' · ' + esc(v.chofer || '') + ' · ' + esc(v.origen || '') + '</div>' +
      (top && i.err !== 'pendiente' ? '<div class="xs">🤔 ¿Ticket <b>' + esc(top.q.ticket || '–') + '</b> ' + esc(top.q.hora) + ' ' + esc(normDom(top.q.dominio)) + '? <small>' + esc(top.motivo) + '</small><button class="btn sm pri" data-par="' + esc(i.k) + '" data-pes="' + esc(clavePesaje(top.q)) + '" data-f="' + v.fecha + '">Asociar</button></div>' : '') +
      (i.err === 'pendiente' ? '<div class="xs"><a class="lnk" href="#/cargar/pesaje">Importar PESAJE.XLS</a></div>' : '<div class="xa"><button class="lnk" data-sp="' + esc(i.k) + '" data-f="' + v.fecha + '">No pasó por balanza</button><a class="lnk" href="#/cargar/viajes/' + v.fecha + '">Corregir viaje</a></div>') + '</div>';
  };
  const cardP = i => {
    const q = i.p;
    const e = ERR_CRUCE[i.err];
    const top = i.ops[0];
    const at = atipM[i.k];
    return '<div class="xc p' + (sel.p === i.k ? ' sel' : '') + (sel.v && (sugDe[sel.v] || []).some(o => clavePesaje(o.q) === i.k) ? ' cand' : '') + '" data-spp="' + esc(i.k) + '">' +
      '<div class="xc-h"><span class="xh">' + esc(q.hora || '–') + '</span><span class="dom">' + esc(normDom(q.dominio)) + '</span><span class="xt">' + nf(q.neto, 1) + ' t</span><span class="xe ' + i.err + '" title="' + esc(e.d) + '">' + e.ic + ' ' + e.t + '</span></div>' +
      '<div class="sub">⚖️ Ticket ' + esc(q.ticket || '–') + (q.corregido ? ' · ✏️ corregido' : '') + (at ? ' · <span class="rojo">fuera de lo normal</span>' : '') + (q.manual ? ' · carga manual' : '') + '</div>' +
      (top ? '<div class="xs">🤔 ¿Viaje <b>' + esc(top.v.horaCarga || '–') + '</b> ' + esc(normDom(top.v.dominio) || 'sin patente') + (top.v.fecha !== q.fecha ? ' (' + fCorta(top.v.fecha) + ')' : '') + '? <small>' + esc(top.motivo) + '</small><button class="btn sm pri" data-par="' + esc(claveViaje(top.v)) + '" data-pes="' + esc(i.k) + '" data-f="' + q.fecha + '">Asociar</button></div>' : '') +
      '<div class="xa">' + (puedeCorr ? '<button class="lnk" data-corr="' + esc(i.k) + '">Corregir pesaje</button>' : '') + '<a class="lnk" href="#/cargar/viajes/' + q.fecha + '">Cargar viaje</a><button class="lnk" data-sinv="' + esc(i.k) + '" data-f="' + q.fecha + '">No es un viaje</button></div></div>';
  };
  function candDe(kp) { const it = items.find(i => i.lado === 'p' && i.k === kp); return it ? it.ops : []; }
  const diasVer = Array.from(new Set(ver.map(i => i.fecha).concat(verDif.map(x => x.par.v.fecha)))).sort().reverse();
  const tablero = diasVer.map(f => {
    const lv = ver.filter(i => i.fecha === f && i.lado === 'v').sort((a, b) => a.h - b.h);
    const lp = ver.filter(i => i.fecha === f && i.lado === 'p').sort((a, b) => a.h - b.h);
    const ld = verDif.filter(x => x.par.v.fecha === f);
    return '<div class="xdia"><div class="xdia-h"><b>' + esc(fLarga(f)) + '</b><span class="sub">' + porDia[f].v + ' viajes · ' + porDia[f].p + ' pesajes · ' + porDia[f].ok + ' cruzados</span><a class="lnk" href="#/dia/' + f + '">ver el día</a></div>' +
      (lv.length || lp.length ? '<div class="xboard"><div class="xcol"><div class="xcol-h">📒 Viajes sin pesaje <b>' + lv.length + '</b></div>' + (lv.length ? lv.map(cardV).join('') : '<div class="xvacio">✓ todos con pesaje</div>') + '</div>' +
        '<div class="xcol"><div class="xcol-h">⚖️ Pesajes sin viaje <b>' + lp.length + '</b></div>' + (lp.length ? lp.map(cardP).join('') : '<div class="xvacio">✓ todos con viaje</div>') + '</div></div>' : '') +
      (ld.length ? '<div class="xdif"><div class="xcol-h">⚠ Cruzados con diferencias <b>' + ld.length + '</b></div>' + ld.map(x => '<div class="xd"><span>📒 ' + esc(x.par.v.horaCarga || '–') + ' ' + esc(normDom(x.par.v.dominio)) + '</span><span class="xl">' + (x.par.manual ? '✋' : x.par.porTicket ? '🎫' : '🔗') + '</span><span>⚖️ ' + esc(x.par.p.ticket || '–') + ' ' + esc(x.par.p.hora) + ' ' + esc(normDom(x.par.p.dominio)) + ' · ' + nf(x.par.p.neto, 1) + ' t</span><span class="xe ' + x.err + '">' + esc(x.d.join(' · ')) + '</span>' + (puedeCorr ? '<button class="lnk" data-corr="' + esc(clavePesaje(x.par.p)) + '">corregir pesaje</button>' : '') + '</div>').join('') + '</div>' : '') + '</div>';
  }).join('');
  const chipsErr = Object.keys(ERR_CRUCE).filter(k => cuentaErr[k]).map(k => '<button class="xchip ' + k + (filtro === k ? ' on' : '') + '" data-err="' + k + '" title="' + esc(ERR_CRUCE[k].d) + '"><span>' + ERR_CRUCE[k].ic + '</span><b>' + cuentaErr[k] + '</b>' + ERR_CRUCE[k].t + '</button>').join('');
  const maxD = Math.max(1, ...fechas.map(f => Math.max(porDia[f].v, porDia[f].p)));
  const tira = '<div class="xtira">' + fechas.map(f => { const d = porDia[f]; const e = est(d); return '<button class="xdi ' + e + (dia === f ? ' on' : '') + '" data-dia="' + f + '" title="' + esc(fLarga(f)) + ': ' + d.v + ' viajes, ' + d.p + ' pesajes, ' + d.ok + ' cruzados' + (d.prob ? ', ' + d.prob + ' sin cruzar' : '') + '"><span class="bb"><i class="bv" style="height:' + (d.v / maxD * 100) + '%"></i><i class="bp" style="height:' + (d.p / maxD * 100) + '%"></i></span><b>' + (d.prob ? d.prob : e === 'ok' ? '✓' : e === 'warn' ? '!' : '·') + '</b><small>' + ['D', 'L', 'M', 'X', 'J', 'V', 'S'][aFecha(f).getDay()] + ' ' + f.slice(8) + '</small></button>'; }).join('') + '</div>';
  c.innerHTML =
    '<div class="card xres"><div class="xres-g">' +
    '<div class="xn v"><span>📒</span><b>' + nf(totV) + '</b><small>viajes en talonarios<br>(destino planta)</small></div>' +
    '<div class="xn ok"><div class="xanillo" style="--p:' + Math.min(100, pct) + '"><b>' + nf(pct, 0) + '%</b></div><small><b>' + nf(nOk) + '</b> cruzados</small></div>' +
    '<div class="xn p"><span>⚖️</span><b>' + nf(totP) + '</b><small>pesajes de tierra<br>en balanza de ingreso</small></div>' +
    '<div class="xn ' + (nProb ? 'bad' : 'ok') + '"><span>' + (nProb ? '🔎' : '✅') + '</span><b>' + nf(nProb) + '</b><small>' + (nProb ? 'sin cruzar para revisar' : 'todo cruzado') + '</small></div></div>' +
    (chipsErr ? '<div class="xchips"><span class="sub">Errores probables:</span>' + chipsErr + (filtro ? '<button class="lnk" data-err="">quitar filtro</button>' : '') + '</div>' : '') +
    '<div class="sub mt">Día por día (barras: <i class="lg v"></i> viajes · <i class="lg p"></i> pesajes; número = registros sin cruzar). Tocá un día para ver solo ese.</div>' + tira + '</div>' +
    '<div class="card"><div class="card-h"><div class="t"><h3>' + (dia ? 'Para revisar · ' + esc(fLarga(dia)) : 'Para revisar') + '</h3><div class="sub">Tocá un viaje para ver qué pesajes podrían ser (y al revés). Con uno de cada lado elegidos aparece «Asociar».</div></div>' + (dia ? '<button class="btn sm ghost" data-dia="">Ver todos los días</button>' : '') + '</div>' +
    (tablero || vacio(filtro || dia ? 'Nada en este filtro.' : '¡Todo cruzado! Cada viaje tiene su pesaje y cada pesaje su viaje.')) + '</div>' +
    '<div class="xbar' + (sel.v && sel.p ? ' on' : '') + '" id="xBar">' + (sel.v && sel.p ? '<span>Asociar el viaje elegido con el pesaje elegido</span><button class="btn pri" id="xAsoc">' + ICON.ok + 'Asociar</button><button class="btn ghost" id="xLimp">Cancelar</button>' : '') + '</div>' +
    '<details class="card xmas"><summary><b>✓ Cruzados (' + nf(nOk) + ')</b><span class="sub">🎫 por N° de ticket ' + C.pares.filter(p => p.porTicket).length + ' · 🔗 por patente y hora ' + C.pares.filter(p => !p.porTicket && !p.manual).length + ' · ✋ a mano ' + C.pares.filter(p => p.manual).length + '</span></summary>' +
    tabla([[p => fCorta(p.v.fecha), 'Fecha'], [p => esc(p.v.horaCarga || '–') + ' → ' + esc(p.v.horaDescarga || '–'), 'Viaje'], [p => esc(normDom(p.v.dominio)), 'Patente'], [p => esc(p.v.comprobante || ''), 'Talonario'], [p => p.manual ? '✋' : p.porTicket ? '🎫' : '🔗', 'Cómo'], [p => esc(p.p.ticket || ''), 'Ticket'], [p => esc(p.p.hora), 'Hora pesaje'], [p => nf(p.p.neto, 2), 'Neto t', 'n'], [p => p.dt === null || p.dt === undefined ? '' : nf(p.dt, 0) + "'", 'Δ', 'n']], C.pares.slice().sort((a, b) => (b.v.fecha + hV(b.v)) < (a.v.fecha + hV(a.v)) ? -1 : 1), { max: true }) + '</details>' +
    '<details class="card xmas"><summary><b>✋ Decisiones y correcciones (' + ((R.asociaciones || []).length + (R.correcciones || []).length) + ')</b><span class="sub">Asociaciones a mano, descartes y correcciones de balanza; se pueden deshacer</span></summary>' + htmlDecisiones(R, C) + '</details>';
  stagger(c);
  const hacer = async (d, txt) => {
    bloquear('Guardando…');
    try { await api(d.id ? 'desasociar' : 'asociar', d); invalidar(); S.revSel = {}; toast(txt, 'ok'); vRevision('cruce'); } catch (e) { toast(e.message, 'bad', 7000); } finally { desbloquear(); }
  };
  const nota = titulo => new Promise(r => { modal(titulo, '<label class="f">Motivo (opcional)<input id="nN" placeholder="Ej: excavación sin pasar por balanza"></label>', [{ txt: 'Cancelar', fn: () => { r(null); } }, { txt: 'Confirmar', cls: 'pri', fn: mm => { r($('#nN', mm).value); return true; } }]); });
  const repintar = () => { const y = window.scrollY; pintarCruce(c, R, st); window.scrollTo(0, y); };
  c.onclick = async e => {
    const b = e.target.closest('button, .xc');
    if (!b) return;
    if (b.dataset.err !== undefined) { S.revErr = S.revErr === b.dataset.err ? '' : b.dataset.err; return repintar(); }
    if (b.dataset.dia !== undefined) { S.revDia = S.revDia === b.dataset.dia ? '' : b.dataset.dia; return repintar(); }
    if (b.dataset.par) return hacer({ tipo: 'par', claveViaje: b.dataset.par, clavePesaje: b.dataset.pes, fecha: b.dataset.f }, 'Viaje asociado al pesaje');
    if (b.dataset.sp) { const n2 = await nota('Viaje sin pesaje'); if (n2 !== null) hacer({ tipo: 'sinPesaje', claveViaje: b.dataset.sp, fecha: b.dataset.f, nota: n2 }, 'Marcado: no pasó por la balanza'); return; }
    if (b.dataset.sinv) { const n2 = await nota('Pesaje sin viaje'); if (n2 !== null) hacer({ tipo: 'sinViaje', clavePesaje: b.dataset.sinv, fecha: b.dataset.f, nota: n2 }, 'Marcado: no corresponde a un viaje'); return; }
    if (b.dataset.des) return hacer({ id: b.dataset.des }, 'Decisión deshecha');
    if (b.dataset.corr) { const q = C.pes.find(x => clavePesaje(x) === b.dataset.corr) || (R.pesajes || []).find(x => clavePesaje(x) === b.dataset.corr); if (q) formCorreccionPesaje(q); return; }
    if (b.dataset.dc) { bloquear('Deshaciendo…'); try { await api('deshacerCorreccionPesaje', { id: b.dataset.dc }); invalidar(); toast('Corrección deshecha: volvió el dato original de la balanza', 'ok'); vRevision('cruce'); } catch (er) { toast(er.message, 'bad', 7000); } finally { desbloquear(); } return; }
    if (b.id === 'xLimp') { S.revSel = {}; return repintar(); }
    if (b.id === 'xAsoc') { const it = items.find(i => i.k === sel.v); return hacer({ tipo: 'par', claveViaje: sel.v, clavePesaje: sel.p, fecha: it ? it.fecha : '' }, 'Viaje asociado al pesaje'); }
    if (e.target.closest('a')) return;
    if (b.dataset.sv) { S.revSel = Object.assign({}, sel, { v: sel.v === b.dataset.sv ? '' : b.dataset.sv }); return repintar(); }
    if (b.dataset.spp) { S.revSel = Object.assign({}, sel, { p: sel.p === b.dataset.spp ? '' : b.dataset.spp }); return repintar(); }
  };
}

function dtTxt(m) {
  return m < 60 ? nf(m, 0) + ' min' : nf(m / 60, 1) + ' h';
}

function htmlDecisiones(R, C) {
  const manuales = R.asociaciones || [];
  const pes = {};
  C.pes.concat(R.pesajes || []).forEach(q => { pes[clavePesaje(q)] = q; });
  const via = {};
  C.viajes.forEach(v => { via[claveViaje(v)] = v; });
  return (manuales.length ? tabla([[a => a.tipo === 'par' ? '<span class="tag t-ok">✋ Asociado</span>' : a.tipo === 'sinPesaje' ? '<span class="tag t-mut">🚫 Viaje sin pesaje</span>' : '<span class="tag t-mut">🚫 Pesaje sin viaje</span>', 'Decisión'],
    [a => a.claveViaje ? '📒 ' + (via[a.claveViaje] ? fCorta(via[a.claveViaje].fecha) + ' ' + esc(via[a.claveViaje].horaCarga) + ' ' + esc(via[a.claveViaje].dominio) : esc(a.claveViaje.split('|').slice(0, 3).join(' '))) : '', 'Viaje'],
    [a => a.clavePesaje ? '⚖️ ' + (pes[a.clavePesaje] ? 'Ticket ' + esc(pes[a.clavePesaje].ticket) + ' · ' + esc(pes[a.clavePesaje].hora) + ' · ' + esc(pes[a.clavePesaje].dominio) : esc(a.clavePesaje)) : '', 'Pesaje'], ['nota', 'Nota'], ['usuario', 'Usuario'],
    [a => '<button class="btn sm dan" data-des="' + a.id + '">Deshacer</button>', '']], manuales) : vacio('Todavía no hay decisiones manuales.')) +
    '<h4 class="mt">✏️ Correcciones de la balanza</h4><div class="sub">Se mantienen aunque se vuelva a importar el PESAJE.XLS.</div>' +
    ((R.correcciones || []).length ? tabla([[x => '⚖️ ' + esc(x.ticket ? 'Ticket ' + x.ticket : x.clave), 'Pesaje'], [x => x.anular ? '<span class="tag t-bad">Anulado</span>' : ['fecha', 'hora', 'dominio', 'bruto', 'tara', 'neto'].filter(k => x[k] !== '' && x[k] !== null && x[k] !== undefined).map(k => '<span class="sub">' + k + '</span> <s>' + esc(x.original[k] === undefined ? '' : String(x.original[k])) + '</s> → <b>' + esc(String(x[k])) + '</b>').join('<br>'), 'Cambio'], ['motivo', 'Motivo', 'wrap'], ['usuario', 'Usuario'],
      [x => esAdmin() ? '<button class="btn sm dan" data-dc="' + x.id + '">Deshacer</button>' : '', '']], R.correcciones) : vacio('Sin correcciones en el período.'));
}


async function pintarCruda(c, st) {
  let crudo;
  let claves;
  let imps;
  const ctx = await contextoBalanza();
  try {
    [crudo, claves, imps] = await Promise.all([api('balanzaCruda', { desde: st.desde, hasta: st.hasta }), api('pesajesClaves', { desde: st.desde, hasta: st.hasta }), api('importaciones')]);
  } catch (e) { c.innerHTML = '<div class="alert bad">' + ICON.alerta + '<div>' + esc(e.message) + '</div></div>'; return; }
  const C = clasificarBalanza(crudo, Object.assign({}, ctx, { codTierra: par('BALANZA_COD_TIERRA', ctx.codTierra || '002'), maxMinSalida: num(par('BALANZA_MAX_MIN_SALIDA', ctx.maxMinSalida || 120)) }));
  const ya = new Set(claves);
  const faltan = C.tierra.map(x => Object.assign(x, { incluir: true, motivo: x.nota || 'Pesaje de tierra completo' })).concat(C.dudosos).filter(x => !ya.has(clavePesaje(x)));
  const filtro = { q: '', mat: String(par('BALANZA_COD_TIERRA', ctx.codTierra || '002')).split(',')[0].trim() };
  const pintarTabla = () => {
    const q = normTxt(filtro.q);
    const l = crudo.filter(r => (!filtro.mat || String(r.cod_mat) === filtro.mat) && (!q || normTxt(BALANZA_COLUMNAS.map(k => r[k]).join(' ')).indexOf(q) >= 0));
    $('#crTab').innerHTML = '<div class="tw max" style="max-height:60vh"><table><thead><tr><th>Archivo</th>' + BALANZA_COLUMNAS.map(k => '<th>' + k + '</th>').join('') + '</tr></thead><tbody>' +
      l.slice(0, 800).map(r => '<tr><td class="sub">' + esc(r._archivo || '') + '</td>' + BALANZA_COLUMNAS.map(k => '<td>' + esc(r[k]) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div><div class="sub mt">' + nf(l.length) + ' filas' + (l.length > 800 ? ' (se muestran 800; descargá el CSV para ver todas)' : '') + '</div>';
  };
  c.innerHTML = '<div class="kpis stagger">' + kpi('Filas crudas guardadas', vn(crudo.length), 'del período, como vienen en el archivo') + kpi('Pesajes de tierra no tomados', vn(faltan.length), 'están en el archivo y no en la base', faltan.length ? 'bad' : 'ok') +
    kpi('Dudosos', vn(C.dudosos.length), 'material o sentido contradictorio', C.dudosos.length ? 'warn' : 'ok') + kpi('Sin pesaje de salida', vn(C.sinSalida.length + C.abiertas.length), C.manuales.length + ' cargas manuales · ' + C.manuales.concat(C.sinSalida).filter(x => !x.observ).length + ' sin justificar', C.sinSalida.length + C.abiertas.length ? 'bad' : 'ok') + '</div>' +
    '<div class="card"><div class="card-h"><div class="t"><h3>No tomados en la base</h3><div class="sub">Control automático: pesajes completos del archivo crudo que no están entre los pesajes procesados</div></div>' + (faltan.length ? '<button class="btn pri" id="crImp">' + ICON.descargar + 'Importar los marcados</button>' : '') + '</div>' + tablaDudosos(faltan, true) + '</div>' +
    '<div class="card">' + resumenPracticas(C) + '</div>' +
    '<div class="card"><div class="card-h"><div class="t"><h3>Archivo crudo</h3><div class="sub">Control manual: todas las filas tal como vienen del PESAJE.XLS</div></div><div class="row"><input id="crQ" placeholder="Buscar patente, ticket…" style="width:200px"><select id="crM"><option value="">Todos los materiales</option>' + Array.from(new Set(crudo.map(r => String(r.cod_mat)))).sort().map(m => '<option' + (m === filtro.mat ? ' selected' : '') + '>' + esc(m) + '</option>').join('') + '</select><button class="btn sm" id="crCsv">' + ICON.descargar + 'CSV</button></div></div><div id="crTab"></div></div>' +
    '<div class="card"><div class="card-h"><div class="t"><h3>Últimas importaciones</h3></div></div>' + tabla([[r => esc(String(r.ts).slice(0, 16).replace('T', ' ')), 'Cuándo'], ['archivo', 'Archivo'], ['usuario', 'Usuario'], [r => nf(r.filas), 'Filas', 'n'], [r => nf(r.tierra), 'Tierra', 'n'], [r => nf(r.nuevos), 'Nuevos', 'n'], [r => nf(r.dudosos), 'Dudosos', 'n'], [r => nf(r.abiertas), 'Sin salida', 'n'], [r => r.desde ? fCorta(r.desde) + ' – ' + fCorta(r.hasta) : '', 'Fechas']], imps, { vacio: 'Sin importaciones registradas todavía.' }) + '</div>';
  stagger(c);
  contar(c);
  pintarTabla();
  $('#crQ').oninput = e => { filtro.q = e.target.value; pintarTabla(); };
  $('#crM').onchange = e => { filtro.mat = e.target.value; pintarTabla(); };
  $('#crCsv').onclick = () => {
    const filas = [['archivo'].concat(BALANZA_COLUMNAS)].concat(crudo.map(r => [r._archivo || ''].concat(BALANZA_COLUMNAS.map(k => r[k]))));
    const csv = filas.map(f => f.map(v => '"' + String(v === undefined || v === null ? '' : v).replace(/"/g, '""') + '"').join(';')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'balanza_cruda_' + st.desde + '_' + st.hasta + '.csv';
    a.click();
  };
  $$('[data-dud]', c).forEach(ch => { ch.onchange = () => { faltan[Number(ch.dataset.dud)].incluir = ch.checked; }; });
  if ($('#crImp')) $('#crImp').onclick = () => {
    const sel = faltan.filter(x => x.incluir);
    if (!sel.length) return toast('Marcá al menos un pesaje', 'warn');
    S.imp = { nombre: 'recuperados de la balanza cruda', balanza: C };
    importarPesajesUI(sel, { sinCrudo: true, alTerminar: r => { invalidar(); toast(r.encolado ? 'Quedó en cola' : r.nuevos + ' pesajes recuperados', 'ok'); vRevision('cruda'); } });
  };
}
