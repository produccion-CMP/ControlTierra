'use strict';

const btnVolver = h => '<a class="btn icon" href="' + h + '" aria-label="Volver">' + ICON.izq + '</a>';

const TIPOS_LUGAR = ['', 'Cantera propia', 'Excavación', 'Planta', 'Relleno', 'Otro'];
const ABREV_LUGAR = [[/\bEXCAV?\b\.?/g, 'EXCAVACION'], [/\bEXC\b/g, 'EXCAVACION'], [/\bCANT\b/g, 'CANTERA'], [/\bBV\b|\bBVD\b|\bBLVD\b/g, 'BOULEVARD'], [/\bB\b/g, 'BARRIO'], [/\bPTA\b/g, 'PLANTA'], [/\bAV\b/g, 'AVENIDA']];

function claveLugar(n) {
  let k = String(n || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9Ñ ]+/g, ' ').replace(/\s+/g, ' ').trim();
  ABREV_LUGAR.forEach(a => { k = k.replace(a[0], a[1]); });
  return k.replace(/\b(DE|DEL|LA|EL|LOS|LAS)\b/g, '').replace(/\s+/g, ' ').trim();
}

function distLev(a, b) {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (!m || !n) return m || n;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

function gruposDuplicados(lista) {
  const ks = lista.map(l => ({ l: l, k: claveLugar(l.nombre) }));
  const padre = ks.map((_, i) => i);
  const raiz = i => { while (padre[i] !== i) i = padre[i] = padre[padre[i]]; return i; };
  for (let i = 0; i < ks.length; i++) {
    for (let j = i + 1; j < ks.length; j++) {
      const a = ks[i].k;
      const b = ks[j].k;
      const tol = Math.min(a.length, b.length) >= 10 ? 2 : 1;
      if (a === b || distLev(a, b) <= tol || (a.length > 6 && b.length > 6 && (a.indexOf(b) === 0 || b.indexOf(a) === 0))) padre[raiz(j)] = raiz(i);
    }
  }
  const g = {};
  ks.forEach((x, i) => { (g[raiz(i)] = g[raiz(i)] || []).push(x.l); });
  return Object.values(g).filter(a => a.length > 1).map(a => a.sort((x, y) => (y.origen + y.destino) - (x.origen + x.destino)));
}

async function vLugares() {
  app().innerHTML = '<div class="vista"><div class="hero"><div class="row">' + btnVolver('#/cargar/corregir') + '<div><div class="eyebrow">Datos maestros</div><h1>Orígenes y destinos</h1><p class="sub">Unificá nombres mal cargados, agrupá excavaciones y marcá el tipo de cada lugar. Se aplica a todos los registros sin tocar la planilla de viajes.</p></div></div></div><div id="lgC"><div class="skel" style="height:300px"></div></div></div>';
  const r = await api('lugaresUso');
  const st = {};
  r.lugares.forEach(l => {
    const g = l.regla || {};
    st[l.nombre] = { nombre: l.nombre, unificado: g.unificado || '', grupo: g.grupo || '', tipo: g.tipo || '', notas: g.notas || '' };
  });
  const nombres = r.lugares.map(l => l.nombre);
  const efectivo = n => { const x = st[n]; return x && x.unificado ? x.unificado : n; };
  const ord = lsGet('tierra_lg_orden', { k: 'nombre', d: 1 });
  const COLS = [['nombre', 'Nombre registrado'], ['origen', 'Origen', 'n'], ['destino', 'Destino', 'n'], ['desde', 'Período'], ['unificado', 'Se muestra como'], ['grupo', 'Grupo'], ['tipo', 'Tipo']];
  const valOrd = (l, k) => k === 'nombre' ? claveLugar(l.nombre) : k === 'origen' || k === 'destino' ? l[k] : k === 'desde' ? (l.desde || '9999') : k === 'unificado' ? claveLugar(efectivo(l.nombre)) + ' ' + claveLugar(l.nombre) : k === 'tipo' ? (st[l.nombre].tipo || (l.info && l.info.tipo) || '~') : (st[l.nombre][k] || '~').toUpperCase();
  const ordenar = arr => arr.slice().sort((a, b) => { const x = valOrd(a, ord.k); const y = valOrd(b, ord.k); return (x < y ? -1 : x > y ? 1 : claveLugar(a.nombre) < claveLugar(b.nombre) ? -1 : 1) * ord.d; });
  const pintar = () => {
    const dups = gruposDuplicados(r.lugares.filter(l => !st[l.nombre].unificado));
    const grupos = {};
    r.lugares.forEach(l => {
      const ef = efectivo(l.nombre);
      const g = st[l.nombre].grupo || (st[ef] && st[ef].grupo) || '';
      if (g) (grupos[g] = grupos[g] || new Set()).add(ef);
    });
    const tipoAuto = l => l.info && l.info.tipo ? l.info.tipo : '';
    $('#lgC').innerHTML = (dups.length ? '<div class="card"><div class="card-h"><div class="t"><h3>🔎 Posibles duplicados</h3><div class="sub">Nombres parecidos que probablemente son el mismo lugar. Se propone el más usado.</div></div></div><div class="lg-dups">' +
      dups.map((g, i) => '<div class="lg-dup"><div class="lg-dn">' + g.map((l, j) => '<span class="tag ' + (j ? 't-warn' : 't-ok') + '">' + esc(l.nombre) + ' · ' + (l.origen + l.destino) + '</span>').join('') + '</div><div class="row"><span class="sub">Unificar en</span><select data-dupsel="' + i + '">' + g.map(l => '<option>' + esc(l.nombre) + '</option>').join('') + '</select><button class="btn sm pri" data-dup="' + i + '">Unificar</button></div></div>').join('') + '</div></div>' : '') +
      '<div class="card mt"><div class="card-h"><div class="t"><h3>Lugares registrados</h3><div class="sub">Viajes como origen / destino. «Se muestra como» unifica; «Grupo» agrupa varias excavaciones o sectores.</div></div><div class="row"><input id="lgQ" placeholder="Buscar" style="max-width:200px"><button class="btn pri" id="lgG">' + ICON.guardar + 'Guardar</button></div></div>' +
      '<datalist id="lgNom">' + nombres.map(n => '<option value="' + esc(n) + '">').join('') + '</datalist><datalist id="lgGru">' + Object.keys(grupos).map(n => '<option value="' + esc(n) + '">').join('') + '</datalist>' +
      '<div class="tw"><table class="t lg-t"><thead><tr>' + COLS.map(c => '<th class="ord' + (c[2] ? ' n' : '') + (ord.k === c[0] ? ' on' : '') + '" data-ord="' + c[0] + '">' + c[1] + (ord.k === c[0] ? (ord.d > 0 ? ' ▲' : ' ▼') : ' ↕') + '</th>').join('') + '</tr></thead><tbody>' +
      ordenar(r.lugares).map(l => { const x = st[l.nombre]; return '<tr data-lg="' + esc(l.nombre) + '" class="' + (x.unificado ? 'lg-uni' : '') + '"><td><b>' + esc(l.nombre) + '</b>' + (l.catalogo ? ' <span class="tag t-mut">solo catálogo</span>' : '') + '</td><td class="n">' + nf(l.origen) + '</td><td class="n">' + nf(l.destino) + '</td><td class="sub">' + (l.desde ? fCorta(l.desde) + ' – ' + fCorta(l.hasta) : '–') + '</td>' +
        '<td><input list="lgNom" data-c="unificado" value="' + esc(x.unificado) + '" placeholder="(igual)"></td><td><input list="lgGru" data-c="grupo" value="' + esc(x.grupo) + '" placeholder="' + esc(x.unificado ? '(del unificado)' : '(sin grupo)') + '"></td>' +
        '<td><select data-c="tipo">' + TIPOS_LUGAR.map(t => '<option value="' + t + '"' + (t === x.tipo ? ' selected' : '') + '>' + (t || (tipoAuto(l) ? 'auto: ' + tipoAuto(l) : '—')) + '</option>').join('') + '</select></td></tr>'; }).join('') + '</tbody></table></div></div>' +
      (Object.keys(grupos).length ? '<div class="card mt"><div class="card-h"><div class="t"><h3>Grupos</h3><div class="sub">Se usan en el tablero (viajes por grupo) y en las reglas de los acopios.</div></div></div><div class="lg-grupos">' + Object.keys(grupos).sort().map(g => '<div class="lg-g"><b>' + esc(g) + '</b><span class="sub">' + [...grupos[g]].map(esc).join(' · ') + '</span></div>').join('') + '</div></div>' : '');
    $('#lgQ').oninput = e => { const q = claveLugar(e.target.value); $$('#lgC tr[data-lg]').forEach(tr => { tr.hidden = q && claveLugar(tr.dataset.lg).indexOf(q) < 0; }); };
    $('#lgC').oninput = e => { const tr = e.target.closest('tr[data-lg]'); if (tr && e.target.dataset.c) st[tr.dataset.lg][e.target.dataset.c] = e.target.value.trim(); };
    $('#lgC').onchange = $('#lgC').oninput;
    $('#lgC').onclick = async e => {
      const th = e.target.closest('th[data-ord]');
      if (th) {
        if (ord.k === th.dataset.ord) ord.d = -ord.d; else { ord.k = th.dataset.ord; ord.d = th.classList.contains('n') ? -1 : 1; }
        lsSet('tierra_lg_orden', ord);
        const q = $('#lgQ').value;
        pintar();
        if (q) { $('#lgQ').value = q; $('#lgQ').oninput({ target: $('#lgQ') }); }
        return;
      }
      const b = e.target.closest('[data-dup]');
      if (b) {
        const g = dups[Number(b.dataset.dup)];
        const destino = $('[data-dupsel="' + b.dataset.dup + '"]').value;
        g.forEach(l => { if (l.nombre !== destino) st[l.nombre].unificado = destino; });
        pintar();
        toast('Unificado en «' + destino + '». Falta guardar.', 'info');
        return;
      }
      if (e.target.closest('#lgG')) {
        $$('#lgC tr[data-lg]').forEach(tr => { $$('[data-c]', tr).forEach(el => { st[tr.dataset.lg][el.dataset.c] = el.value.trim(); }); });
        try {
          await escribir('guardarLugares', { filas: Object.values(st) }, 'Orígenes y destinos');
          await cargarResumen(true);
          S.rango = null;
          toast('Guardado: ' + Object.values(st).filter(x => x.unificado || x.grupo || x.tipo).length + ' lugares con reglas. Los registros ya se muestran unificados.', 'ok');
          vLugares();
        } catch (er) {
          toast(er.message, 'bad');
        }
      }
    };
  };
  pintar();
}

function vPatentes() {
  const N = (S.resumen && S.resumen.netos && S.resumen.netos.camiones) || [];
  const cams = (S.resumen && S.resumen.camiones) || [];
  const mapa = {};
  N.forEach(c => { mapa[normDom(c.dominio)] = { dominio: normDom(c.dominio), n: c.n, media: c.media, ult: c.ult }; });
  cams.forEach(c => { const k = normDom(c.dominio); mapa[k] = Object.assign(mapa[k] || { dominio: k, n: 0, media: null, ult: '' }, { propiedad: c.propiedad, proveedor: c.proveedor, paladas: c.paladas }); });
  (((S.resumen && S.resumen.catalogos) || {}).Dominios || []).forEach(d => { const k = normDom(d.nombre || d); if (k && !mapa[k]) mapa[k] = { dominio: k, n: 0, media: null, ult: '' }; });
  const filas = Object.values(mapa).sort((a, b) => (b.n || 0) - (a.n || 0));
  const provs = [...new Set(cams.map(c => c.proveedor).filter(Boolean))];
  let modo = par('TERCEROS_EVALUACION', 'agrupar');
  app().innerHTML = '<div class="vista"><div class="hero"><div class="row">' + btnVolver('#/cargar/corregir') + '<div><div class="eyebrow">Datos maestros</div><h1>Dominios y proveedores</h1><p class="sub">Los dominios (patentes) de los camiones que transportan tierra: marcá cuáles son de la empresa y cuáles de terceros, con el nombre del proveedor del servicio.</p></div></div><a class="btn" href="#/config/Dominios">📝 Lista del formulario de viajes</a></div>' +
    '<div class="card"><div class="card-h"><div class="t"><h3>En las evaluaciones, los camiones de terceros…</h3><div class="sub">Indicadores por camión, neto por camión e informe de desempeño de camioneros. Cada usuario puede cambiarlo en el tablero.</div></div></div><div id="ptM"></div></div>' +
    '<div class="card mt"><div class="card-h"><div class="t"><h3>Dominios</h3><div class="sub">Pesajes y neto medio de la balanza · paladas por viaje (vacío = ' + par('PALADAS_POR_CAMION', 7) + ')</div></div><button class="btn pri" id="ptG">' + ICON.guardar + 'Guardar</button></div>' +
    '<datalist id="ptProv">' + provs.map(p => '<option value="' + esc(p) + '">').join('') + '</datalist>' +
    tabla([[f => '<span class="patente">' + esc(f.dominio) + '</span>', 'Dominio'], [f => nf(f.n), 'Pesajes', 'n'], [f => f.media === null || f.media === undefined ? '–' : nf(f.media, 2) + ' t', 'Neto medio', 'n'], [f => f.ult ? fCorta(f.ult) : '–', 'Último'],
      [f => '<div class="seg sm" data-pt="' + esc(f.dominio) + '">' + ['Propio', 'Tercero'].map(o => '<button type="button" data-prop="' + o + '" class="' + ((f.propiedad || 'Propio') === o ? 'on' : '') + '">' + (o === 'Propio' ? '🏭 Propio' : '🚚 Tercero') + '</button>').join('') + '</div>', 'Propiedad'],
      [f => '<input list="ptProv" data-ptv="' + esc(f.dominio) + '" value="' + esc(f.proveedor || '') + '" placeholder="Proveedor del servicio"' + (f.propiedad === 'Tercero' ? '' : ' disabled') + '>', 'Proveedor'],
      [f => '<input data-ptp="' + esc(f.dominio) + '" inputmode="numeric" value="' + esc(f.paladas || '') + '" style="max-width:70px">', 'Paladas', 'n']], filas, { vacio: 'Todavía no hay pesajes ni dominios.' }) + '</div></div>';
  segmento($('#ptM'), [['agrupar', '🚚 Se agrupan por proveedor'], ['ocultar', '🙈 No se muestran'], ['mostrar', '👁 Se muestran como los propios']], modo, k => { modo = k; }, true);
  const ed = {};
  const fila = d => ed[d] || (ed[d] = Object.assign({}, mapa[d]));
  app().onclick = e => {
    const b = e.target.closest('[data-prop]');
    if (b) {
      const d = b.parentElement.dataset.pt;
      fila(d).propiedad = b.dataset.prop;
      $$('button', b.parentElement).forEach(x => x.classList.toggle('on', x === b));
      const inp = $('[data-ptv="' + d + '"]');
      inp.disabled = b.dataset.prop !== 'Tercero';
      if (!inp.disabled) inp.focus();
      return;
    }
    if (e.target.closest('#ptG')) guardar();
  };
  app().oninput = e => {
    if (e.target.dataset.ptv) fila(e.target.dataset.ptv).proveedor = e.target.value;
    if (e.target.dataset.ptp) fila(e.target.dataset.ptp).paladas = e.target.value.replace(/\D/g, '');
  };
  const guardar = async () => {
    const cambios = Object.values(ed).map(f => ({ dominio: f.dominio, propiedad: f.propiedad || 'Propio', proveedor: f.propiedad === 'Tercero' ? (f.proveedor || '') : '', paladas: f.paladas === undefined ? undefined : f.paladas }));
    if (cambios.some(c => c.propiedad === 'Tercero' && !c.proveedor)) return toast('Indicá el proveedor de los dominios de terceros', 'bad');
    try {
      await escribir('guardarPatentes', { filas: cambios, modo: modo }, 'Dominios y proveedores');
      try { localStorage.removeItem('tierra_terceros'); } catch (er) { console.warn(er); }
      await cargarResumen(true);
      toast('Dominios guardados', 'ok');
      vPatentes();
    } catch (er) {
      toast(er.message, 'bad');
    }
  };
}
