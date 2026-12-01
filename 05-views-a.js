/* ===================== FLUJO — views A: resumen, movimientos, cuotas ===================== */

const VIEWS = [
  { id: 'resumen', label: 'Resumen', short: 'Resumen' },
  { id: 'movimientos', label: 'Movimientos', short: 'Gastos' },
  { id: 'cuotas', label: 'Cuotas y fijos', short: 'Cuotas' },
  { id: 'tarjetas', label: 'Tarjetas y pagos', short: 'Tarjetas' },
  { id: 'cartera', label: 'Cartera', short: 'Cartera' },
  { id: 'plan', label: 'Presupuesto e inversión', short: 'Plan' },
  { id: 'tendencias', label: 'Tendencias', short: 'Tendencias' },
  { id: 'config', label: 'Configuración', short: 'Ajustes' },
];
const VIEW_TITLES = {
  resumen: ['Resumen', 'Cómo viene el mes'], movimientos: ['Movimientos', 'Todo lo que gastaste'], cuotas: ['Cuotas y fijos', 'Lo que ya está comprometido'],
  tarjetas: ['Tarjetas', 'Qué va en cada resumen'], cartera: ['Cartera', 'Tus CEDEARs, valuados hoy'], plan: ['Presupuesto e inversión', 'Cuánto sobra para invertir'], tendencias: ['Tendencias', 'Patrones y evolución'], config: ['Configuración', 'Tu perfil, tarjetas y datos'],
};

const catChip = (catId) => { const c = L.cat(catId); return `<span class="cat-chip"><i style="background:${L.catColor(catId)}"></i>${esc(c.nombre)}</span>`; };
const necBadge = (n) => `<span class="nec nec-${n || 1}" title="${NECESIDAD[n || 1]}">${n || 1}</span>`;
const medioLabel = (m) => m.medio === 'tarjeta' ? (L.tarjeta(m.tarjetaId) ? L.tarjeta(m.tarjetaId).nombre : 'Tarjeta') : (MEDIOS[m.medio] || m.medio || '—').split(' /')[0];
const deltaPill = (cur, prev, invert = false) => { if (!prev) return ''; const d = (cur - prev) / prev; const up = d > 0; const good = invert ? up : !up; return `<b class="${Math.abs(d) < 0.02 ? 'neutral' : good ? 'down' : 'up'}">${up ? '+' : ''}${M.pct(d)}</b>`; };
/** aclaraciones: una "i" chica que al tocarla muestra el texto (Facu: ahorrar espacio, hay cosas que ya sabe) */
const infoBtn = t => `<button type="button" class="i-btn" data-act="info" data-id="${esc(encodeURIComponent(t))}" aria-label="Qu\u00e9 es esto">i</button>`;
/** pasa a "i" las aclaraciones: p.aclara y las descripciones largas de los items de Ajustes/Plan.
 *  La "i" va al lado del titulo mas cercano (h2/h3 de la tarjeta o del modal) o, si no hay, al final del item. */
function aplicarInfo(root) {
  if (!root) return;
  root.querySelectorAll('p.aclara').forEach(p => {
    const txt = p.textContent.trim(); if (!txt) return;
    const cont = p.closest('.card, #modal'); let h = cont ? cont.querySelector('.card-head h2, .card-head h3, .m-head h2') : null;
    if (h && !h.textContent.trim()) h = null;
    const btn = document.createElement('span'); btn.innerHTML = infoBtn(txt);
    if (h) h.appendChild(btn.firstChild); else { const row = document.createElement('div'); row.className = 'i-row'; row.appendChild(btn.firstChild); p.before(row); }
    p.remove();
  });
  // ayudas de campos largas (sin links ni botones adentro) -> "i" al lado de la etiqueta
  root.querySelectorAll('.field > .help').forEach(h => {
    const txt = h.textContent.trim(); if (txt.length <= 30) return;
    const lab = h.parentElement.querySelector('label'); if (!lab) return;
    const acc = [...h.querySelectorAll('a, button')];
    const solo = acc.length ? [...h.childNodes].filter(n => !acc.includes(n)).map(n => n.textContent).join('').trim() : txt;
    if (solo.length <= 30) return;
    const tmp = document.createElement('span'); tmp.innerHTML = infoBtn(solo); lab.appendChild(tmp.firstChild);
    if (acc.length) { h.innerHTML = ''; acc.forEach(a => h.appendChild(a)); } else h.remove();
  });
  // subtitulos largos de tarjetas -> "i" en el titulo
  root.querySelectorAll('.card-head > .hint').forEach(h => {
    const txt = h.textContent.trim(); if (txt.length <= 40 || h.querySelector('a, button, .crit-text, .warn-text')) return;
    const t = h.parentElement.querySelector('h2, h3'); if (!t) return;
    const tmp = document.createElement('span'); tmp.innerHTML = infoBtn(txt); t.appendChild(tmp.firstChild); h.remove();
  });
  root.querySelectorAll('.list-item > div > .sub.small.muted').forEach(sub => {
    const txt = sub.textContent.trim(); if (txt.length <= 55 || sub.classList.contains('ver')) return;  // .ver = estado, queda a la vista
    const b = sub.parentElement.querySelector('b'); if (!b) return;
    const tmp = document.createElement('span'); tmp.innerHTML = infoBtn(txt); b.after(tmp.firstChild); sub.remove();
  });
}
const kpi = ({ label, value, sub = '', cls = '', spark = '', stats = null, foot = '', act = '' }) => `<div class="card kpi ${cls}${act ? ' tap' : ''}"${act ? ` data-act="${act}"` : ''}><div class="label">${label}</div><div class="value">${value}</div>${stats ? `<div class="mini">${stats.map(x => `<div><span class="k">${x.k}</span><b class="${x.cls || ''}">${x.v}</b></div>`).join('')}</div>` : ''}${sub ? `<div class="delta">${sub}</div>` : ''}${foot ? `<div class="foot">${foot}</div>` : ''}${spark}</div>`;

/* ---------- RESUMEN ---------- */
/** Día de cobro: la app pregunta cuánto cobraste (hasta registrar el mes; "Después" lo posterga hasta mañana) */
function renderCobroBanner() {
  const pend = E.cobroPendiente(); if (!pend.length || Cobro.pospuestoHoy()) return '';
  const ym = pend[pend.length - 1]; const prev = E.sueldo(D.addMonths(ym, -1)); const mes = D.monthName(ym).split(' ')[0];
  return `<div class="callout" style="margin-bottom:14px"><b>¿Cuánto cobraste el ${D.fmt(E.fechaCobro(ym))}?</b><br><span class="small muted">Sueldo de ${mes} · con el número real se recalcula todo.</span><div class="row" style="margin-top:10px;gap:8px"><button class="btn sm primary" data-act="cobro-cargar" data-id="${ym}">Cargar</button>${prev.monto ? `<button class="btn sm" data-act="cobro-igual" data-id="${ym}">Igual: ${M.f(prev.monto)}</button>` : ''}<button class="btn sm ghost" data-act="cobro-later" data-id="${ym}">Después</button></div></div>`;
}
/** Fijos del mes cuyo día ya pasó y no están confirmados: ¿quedaron igual o cambiaron? */
function renderFijosBanner() {
  const ym = D.thisMonth(); const pend = E.fijosPendientes(ym); if (!pend.length || !state.settings.ingreso) return '';
  const tot = sum(pend.map(v => M.toARS(v.monto, v.moneda)));
  return `<div class="callout amber" style="margin-bottom:14px"><b>Fijos de ${D.monthName(ym).split(' ')[0]}: ${pend.length} por confirmar</b><br><span class="small muted">${pend.slice(0, 4).map(v => esc(v.desc)).join(', ')}${pend.length > 4 ? '…' : ''} · ${M.f(tot)} estimados</span><div class="row" style="margin-top:10px;gap:8px"><button class="btn sm primary" data-act="fijos-revisar" data-id="${ym}">Revisar</button></div></div>`;
}
function renderCierreBanner() {
  if (ui.cierreDismiss) return '';
  const hoy = D.today();
  for (const t of state.tarjetas) {
    const cy = E.cycle(t, hoy); const ym = D.ym(cy.cierre);
    if (t.cierres && t.cierres[ym]) continue;
    return `<div class="callout amber" style="margin-bottom:14px"><b>¿Cuándo cierra ${esc(t.nombre)} este período?</b><br><span class="small muted">Estoy estimando el ${D.fmt(cy.cierre, { year: true })}. La fecha exacta cambia un poco cada mes; con la real, cada compra cae en el resumen justo.</span><div class="row" style="margin-top:10px;gap:8px"><button class="btn sm primary" data-act="cierre-ok" data-id="${t.id}|${ym}|${cy.cierre}">Es el ${D.fmt(cy.cierre)}</button><button class="btn sm" data-act="cierre-edit" data-id="${t.id}|${ym}|${cy.cierre}">Otra fecha</button><button class="btn sm ghost" data-act="cierre-later">Después</button></div></div>`;
  }
  return '';
}

function viewResumen() {
  const ym = ui.mes; const isCur = ym === D.thisMonth();
  const c = E.consumo(ym), prev = E.consumo(D.addMonths(ym, -1)), ing = E.ingreso(ym), proj = E.proyeccion(ym);
  if (sinDatos()) return viewOnboarding();
  const dia = Number(D.today().slice(8, 10));
  const avg = E.promedioAcumulado(ym);
  const avgToDate = avg.vals ? avg.vals[(isCur ? dia : D.daysIn(ym)) - 1] : null;
  const last6 = D.range(D.addMonths(ym, -5), 6).map(m => E.consumo(m).total);
  const margen = E.margen(ym); const mesN = D.monthName(ym).split(' ')[0];
  const projPct = margen.presupuesto ? proj.total / margen.presupuesto : 0; const pres = margen.presupuesto; const comp = margen.fijos + c.cuotas;

  let html = renderRespaldoBanner() + renderCobroBanner() + renderFijosBanner() + renderCierreBanner();
  html += `<div class="grid g-kpi">`;
  // --- 4 tarjetas: numero grande + 3 filas parejas, sin parrafos (mismo criterio que Cartera)
  const kARS = v => `$ ${abrevARS(v)}`;
  const semPres = x => x > 1 ? 'neg' : x > 0.85 ? 'mid' : 'pos';
  // vs promedio: lo gastado con fecha hasta hoy contra el promedio a este mismo dia. Antes usaba c.total, que suma lo
  // cargado con fecha futura (fijos del 26, etc.): el 1-dic daba +34 % con -17 % real (Facu, 1-dic).
  const realHoy = isCur ? Object.entries(c.byDay || {}).reduce((a, [d, v]) => Number(d) <= dia ? a + (v || 0) : a, 0) : c.total;
  const deltaProm = avgToDate ? (realHoy - avgToDate) / avgToDate : null;
  // --- dos tarjetas (Facu: cuatro + el grafico eran redundantes)
  html += kpi({ label: `Gastos de ${mesN}`, value: M.f(c.total), cls: 'hero', stats: [
    { k: 'Promedio', v: deltaProm != null ? `${deltaProm >= 0 ? '+' : '\u2212'}${Math.round(Math.abs(deltaProm) * 100)} %` : '\u2014', cls: deltaProm == null ? '' : deltaProm > 0.05 ? 'neg' : deltaProm < -0.05 ? 'pos' : '' },
    { k: 'Compras', v: kARS(c.compras) },
    { k: 'Cuotas', v: kARS(c.cuotas) },
    { k: 'Fijos', v: kARS(margen.fijos) },
  ] });
  html += kpi({ label: isCur ? 'Te queda' : ym < D.thisMonth() ? 'Te qued\u00f3' : 'Quedar\u00e1', value: `<span class="${margen.queda < 0 ? 'neg' : ''}">${M.f(margen.queda)}</span>`, stats: [
    { k: 'Presup.', v: pres ? kARS(pres) : '\u2014' },
    { k: isCur ? 'Cierre' : 'Gastado', v: isCur ? kARS(proj.total) : kARS(c.total), cls: pres ? semPres((isCur ? proj.total : c.total) / pres) : '' },
    // pasado el 100 % se muestra el exceso (+16 %), no el total (116 %): Facu
    (() => { const r = pres ? (isCur ? proj.total : c.total) / pres : null; return r != null && r > 1 ? { k: isCur ? 'Te pas\u00e1s' : 'Te pasaste', v: `+${M.pct(r - 1, 0)}`, cls: 'neg' } : { k: 'Del presup.', v: r != null ? M.pct(r, 0) : '\u2014', cls: r != null ? semPres(r) : '' }; })(),
    { k: 'Por d\u00eda', v: isCur && margen.restantes ? kARS(Math.max(0, margen.queda) / margen.restantes) : '\u2014' },
  ] });
  html += `</div>`;

  // ritmo + margen
  const days = D.daysIn(ym); const labels = Array.from({ length: days }, (_, i) => String(i + 1));
  // Linea real = lo gastado con fecha hasta hoy (las cuotas cuentan desde el 1). Lo que tiene fecha posterior
  // (un fijo que se debita el 28, una compra cargada a futuro) va en la proyeccion, en su dia. Antes se sumaba
  // todo "hoy" y el cruce del presupuesto saltaba al dia de hoy cada vez que abrias la app (Facu, 27-sep).
  const hastaHoy = isCur ? dia : days;
  const cumReal = agg => { let a = 0; return labels.map((_, i) => { if (i + 1 > hastaHoy) return null; a += agg.byDay[i + 1] || 0; return a; }); };
  const curVals = cumReal(c);
  const avgVals = avg.vals ? avg.vals.slice(0, days) : labels.map(() => null);
  let projVals = labels.map(() => null);
  if (isCur && proj.pace != null) {
    const base = curVals[dia - 1] || 0; const fijosRest = Math.max(0, proj.fijo - c.fijo);
    let fut = 0;
    for (let i = dia - 1; i < days; i++) { if (i >= dia) fut += c.byDay[i + 1] || 0; projVals[i] = base + fut + (proj.pace + fijosRest / Math.max(1, proj.restantes)) * (i + 1 - dia); }
  }
  // cruce: el primer dia en que lo gastado (por fecha) paso el presupuesto; si todavia no, el dia en que lo pasaria
  // con lo que ya esta cargado a futuro mas el ritmo de compras. Asi el dia no cambia al abrir la app otro dia.
  let cruce = null;
  if (pres) { const iReal = curVals.findIndex(v => v != null && v >= pres); const iProj = iReal < 0 ? projVals.findIndex(v => v != null && v >= pres) : -1;
    if (iReal >= 0) cruce = { i: iReal, label: String(iReal + 1), color: 'var(--crit)', pasado: true }; else if (iProj >= 0) cruce = { i: iProj, label: String(iProj + 1), color: 'var(--warn)', pasado: false }; }
  html += `<div class="grid g-21 section">
    <div class="card"><div class="card-head"><h2>Ritmo del mes ${infoBtn('Acumulado del mes: las cuotas de compras anteriores cuentan desde el d\u00eda 1 y las compras en el d\u00eda que las hiciste. La l\u00ednea gris es tu promedio de los meses anteriores y la punteada, la proyecci\u00f3n al ritmo actual.')}</h2><span class="hint">${cruce ? `<span class="${cruce.pasado ? 'crit-text' : 'warn-text'}">${cruce.pasado ? `presupuesto cruzado el ${cruce.label}` : `a este ritmo lo cruzás el ${cruce.label}`}</span>` : ''}</span></div>
      ${ChartQ.reg(w => Charts.line({ w, labels, h: 230, cruce, tipTitle: i => `Día ${labels[i]}`, refY: margen.presupuesto || null, refLabel: margen.presupuesto ? 'Presupuesto' : '', series: [
        ...(avg.vals ? [{ name: `Promedio ${avg.n} ${avg.n === 1 ? 'mes' : 'meses'}`, color: 'var(--line-2)', values: avgVals }] : []),
        { name: D.monthName(ym).split(' ')[0], color: 'var(--accent)', values: curVals, area: true, strong: true },
        ...(isCur ? [{ name: 'Proyección', color: 'var(--accent)', values: projVals, dashed: true }] : []),
      ] }), 230)}
      ${Charts.legend([{ name: 'Este mes', color: 'var(--accent)', kind: 'line' }, ...(avg.vals ? [{ name: `Promedio (${avg.n} ${avg.n === 1 ? 'mes' : 'meses'})`, color: 'var(--line-2)', kind: 'line' }] : []), ...(isCur ? [{ name: 'Proyección', color: 'var(--accent)', kind: 'dash' }] : [])])}
    </div>
  </div>`;

  // insights + donut
  const ins = Insights.build(ym);
  const grupos = Object.entries(c.byGrupo).map(([g, v]) => ({ name: L.grupo(g).nombre, value: v, id: g })).sort((a, b) => b.value - a.value);
  // --- Donde se fue: mapa anidado (grupo = marco, categoria = bloque del tamaño de lo gastado)
  const tot = c.total || 0;
  let dondeHTML = '';
  if (grupos.length && tot > 0) {
    const gdat = grupos.map(g => ({ id: g.id, label: g.name, v: g.value, items: Object.entries(c.byCat).filter(([id]) => L.cat(id).grupo === g.id).map(([id, v]) => ({ id, label: L.cat(id).nombre, v, eleg: !L.cat(id).esencial })) }));
    dondeHTML = mapaAnidado(gdat, gdat.filter(g => g.v > 0).length > 5 ? 440 : 380);
  } else dondeHTML = empty({ kind: 'periodo', icon: 'cal', head: `Sin gastos en ${D.monthName(ym)}`, sub: 'Cuando cargues gastos, acá ves en qué se fue la plata.' });
  html += `<div class="grid g-21 section">
    <div class="card"><div class="card-head"><h2>Lectura del mes</h2><span class="hint">Alertas y patrones calculados sobre tus datos</span></div>${renderInsights(ins)}</div>
    <div class="card"><div class="card-head"><h2>Dónde se fue ${infoBtn('Cada marco es un grupo (Comida, Movilidad…) y cada bloque adentro, una categoría: el tamaño es lo que gastaste y cuanto más claro, más pesó. Tocá un bloque para ver esos gastos.')}</h2><span class="hint">${D.monthName(ym)}</span></div>${dondeHTML}</div>
  </div>`;

  // horizonte
  const hz = E.horizonte(D.thisMonth(), 12); const alerta = (Number(state.settings.alertaCuotasPct) || 60) / 100;
  html += `<div class="grid g-2 section">
    <div class="card"><div class="card-head"><h2>Próximos 12 meses</h2><span class="hint">Fijos + cuotas ya comprometidos vs presupuesto</span></div>
      ${ChartQ.reg(w => Charts.stacked({ w, h: 230, labels: hz.map(h => D.monthName(h.ym, true)), series: [{ name: 'Fijos', color: 'var(--c1)', values: hz.map(h => h.fijos) }, { name: 'Cuotas', color: 'var(--c4)', values: hz.map(h => h.cuotas) }], line: { name: 'Presupuesto', color: 'var(--ink-2)', values: hz.map(h => h.presupuesto || null) }, thresholdPct: alerta }), 230)}
      ${Charts.legend([{ name: 'Fijos', color: 'var(--c1)' }, { name: 'Cuotas', color: 'var(--c4)' }, { name: 'Presupuesto', color: 'var(--ink-2)', kind: 'dash' }, { name: `Alerta ${M.pct(alerta)}`, color: 'var(--warn)', kind: 'dash' }])}
    </div>
  </div>`;

  // últimas compras (solo lo cargado a mano en el mes visto: sin fijos ni cuotas)
  const last = state.movimientos.filter(m => !m.recId && m.fecha.startsWith(ym)).slice().sort((a, b) => b.fecha.localeCompare(a.fecha) || (b.id > a.id ? 1 : -1));
  html += `<div class="card section"><div class="card-head"><h2>Últimas compras</h2><div class="row" style="gap:8px"><span class="hint">Sin fijos ni cuotas</span><button class="btn ghost sm" data-go="movimientos">Ver todo el mes ${G.to}</button></div></div>${renderMovTable(last, { compact: true })}</div>`;
  return html;
}

function renderMargen(mg, proj) {
  if (!mg.presupuesto) return empty({ kind: 'setup', icon: 'chart', head: 'Falta tu presupuesto mensual', sub: 'Definilo y Gastos te avisa cuánto te queda por día y cuándo lo vas a cruzar.', btn: 'Definir presupuesto', go: 'config' });
  const isCur = mg.ym === D.thisMonth();
  const rows = [
    ['Presupuesto del mes', mg.presupuesto, 'in'],
    ['Fijos', -mg.fijos, 'var(--c1)'],
    ['Cuotas del mes', -mg.cuotas, 'var(--c4)'],
    [isCur ? 'Compras hasta hoy' : 'Compras', -mg.compras, 'var(--c7)'],
  ];
  let acc = 0; const maxV = Math.max(mg.presupuesto, mg.fijos + mg.cuotas + mg.compras, 1);
  const wf = rows.map(([l, v, color]) => { let left, width; if (color === 'in') { left = 0; width = v / maxV * 100; acc = v; } else { const from = acc; acc += v; left = Math.max(0, acc) / maxV * 100; width = (Math.max(from, 0) - Math.max(acc, 0)) / maxV * 100; } return `<div class="wf"><span>${l}</span><div class="bar"><i style="left:${left}%;width:${width}%;background:${color === 'in' ? 'var(--line-2)' : color}"></i></div><span class="n">${v < 0 ? '−' : ''}${M.f(Math.abs(v))}</span></div>`; }).join('');
  return `<div style="font-family:var(--font-display);font-size:30px;font-weight:900;letter-spacing:-.03em;font-variant-numeric:tabular-nums;color:${mg.queda < 0 ? 'var(--crit-text)' : 'var(--ink)'}">${M.f(mg.queda)}</div>
    <p class="small muted aclara" style="margin:2px 0 12px">${mg.queda < 0 ? 'Ya te pasaste del presupuesto del mes.' : isCur ? `Podés gastar hasta ahí en lo que queda de ${D.monthName(mg.ym).split(' ')[0]}.` : 'Lo que quedó del presupuesto después de fijos, cuotas y compras.'}</p>
    <div class="waterfall">${wf}<div class="wf total"><span>Queda</span><div class="bar"><i style="left:0;width:${clamp(Math.max(0, mg.queda) / maxV * 100, 0, 100)}%;background:var(--accent)"></i></div><span class="n">${M.f(mg.queda)}</span></div></div>
    ${isCur && proj && proj.pace != null ? `<div class="callout ${mg.quedaProj < 0 ? 'crit' : ''}" style="margin-top:12px">Al ritmo actual (${M.f(proj.pace)}/día en compras) cerrás el mes ${mg.quedaProj < 0 ? `<b>${M.f(-mg.quedaProj)}</b> por encima del presupuesto.` : `con <b>${M.f(mg.quedaProj)}</b> sin usar.`}</div>` : ''}
    ${mg.ingreso ? `<p class="small muted" style="margin-top:10px">Sueldo ${M.f(mg.ingreso)} − presupuesto ${M.f(mg.presupuesto)} = <b>${M.f(mg.ahorro)}</b> para invertir / ahorrar.</p>` : ''}`;
}

function renderInsights(list) {
  if (!list.length) return empty({ kind: 'periodo', icon: 'list', head: 'Todo en orden', sub: 'Cuando algo se salga de lo normal lo vas a ver acá.' });
  return list.map(i => `<div class="insight ${i.level}"><div class="ic">${ICONS[i.icon] || ICONS.spark}</div><div><div class="t">${esc(i.title)}</div><p>${esc(i.text)}${i.view ? ` <a href="#" data-go="${i.view}">Ver ${G.to}</a>` : ''}${i.action === 'detectar' ? ` <a href="#" data-act="detectar">Revisar ${G.to}</a>` : ''}</p></div></div>`).join('');
}

/** Arranque: sin sueldo, sin movimientos y sin fijos la app muestra el onboarding y nada mas. */
const sinDatos = () => !state.settings.ingreso && !state.movimientos.length && !state.recurrentes.length;

const TARJETAS_PRESET = [
  { nombre: 'Visa BBVA', banco: 'BBVA', cierre: 28, vencimiento: 10 },
  { nombre: 'Mercado Pago', banco: 'MP', cierre: 27, vencimiento: 5 },
  { nombre: 'Visa Galicia', banco: 'Galicia', cierre: 20, vencimiento: 5 },
  { nombre: 'Visa Santander', banco: 'Santander', cierre: 22, vencimiento: 8 },
  { nombre: 'Visa Macro', banco: 'Macro', cierre: 25, vencimiento: 10 },
];

/** Lee lo que haya en pantalla al borrador antes de re-renderizar: el paso cambia la vista entera. */
function obLeer() {
  const ob = ui.ob; if (!ob) return;
  const ing = $('#ob-ingreso'); if (ing) ob.ingreso = M.parse(ing.value);
  const dia = $('#ob-dia'); if (dia) ob.diaCobro = clamp(Number(dia.value) || 10, 1, 31);
  const r = $('#ob-pres-range'); if (r) ob.presuPct = Number(r.value);
  $$('.ob-card').forEach((row, i) => {
    const t = ob.tarjetas[i]; if (!t) return;
    const n = row.querySelector('[data-f="nombre"]'), c = row.querySelector('[data-f="cierre"]'), v = row.querySelector('[data-f="venc"]');
    if (n) t.nombre = n.value;
    if (c) t.cierre = clamp(Number(c.value) || t.cierre, 1, 31);
    if (v) t.vencimiento = clamp(Number(v.value) || t.vencimiento, 1, 31);
  });
}
/** El slider se mueve sin re-renderizar: solo cambian tres textos. */
function obPresu() {
  const ob = ui.ob; if (!ob) return;
  const monto = Math.round(ob.ingreso * ob.presuPct / 100);
  const m = $('#ob-pres-monto'), pc = $('#ob-pres-pct'), iv = $('#ob-pres-inv');
  if (m) m.textContent = M.f(monto);
  if (pc) pc.textContent = `${ob.presuPct} % del sueldo`;
  if (iv) iv.textContent = `Te quedar\u00edan ${M.f(Math.max(0, ob.ingreso - monto))} por mes para invertir`;
  const r = $('#ob-pres-range'); if (r) r.style.setProperty('--p', `${Math.round((ob.presuPct - 30) / 50 * 100)}%`);
}

/** Tres pasos, no nueve campos: con el sueldo solo la app ya funciona, el resto puede esperar.
 *  El dolar MEP no se pregunta: lo trae dolarapi. */
function viewOnboarding() {
  const ob = ui.ob || (ui.ob = { paso: 1, ingreso: 0, diaCobro: 31, presuPct: 50, tarjetas: [] });
  const paso = ob.paso;
  const barra = `<div class="ob-steps">${[1, 2, 3].map(n => `<i class="${n <= paso ? 'on' : ''}"${n < paso ? ` data-act="ob-paso" data-id="${n}" style="cursor:pointer"` : ''}></i>`).join('')}</div>`;
  let cuerpo = '';

  if (paso === 1) {
    cuerpo = `<div class="eyebrow">Paso 1 de 3</div>
      <h1>\u00bfCu\u00e1nto cobr\u00e1s por mes?</h1>
      <p class="ob-sub">Neto, lo que te entra. Es lo \u00fanico que la app necesita para arrancar.</p>
      <div class="ob-amt"><span class="cur">$</span><input class="ob-big" id="ob-ingreso" inputmode="numeric" placeholder="2.500.000" value="${ob.ingreso ? fmtARS.format(ob.ingreso) : ''}"></div>
      <div class="eyebrow" style="margin-top:22px">Qu\u00e9 d\u00eda lo cobr\u00e1s</div>
      <div class="choice" style="margin-top:8px">
        <button type="button" data-act="ob-cobro" data-id="ultimo" class="${ob.diaCobro >= 28 ? 'on' : ''}">El \u00faltimo d\u00eda</button>
        <button type="button" data-act="ob-cobro" data-id="otro" class="${ob.diaCobro < 28 ? 'on' : ''}">Otro d\u00eda</button>
      </div>
      ${ob.diaCobro < 28 ? `<div class="field" style="margin-top:10px;max-width:130px"><label>D\u00eda del mes</label><input class="input sm" id="ob-dia" inputmode="numeric" value="${ob.diaCobro}"></div>` : ''}
      <p class="ob-nota">Ese d\u00eda la app te pregunta cu\u00e1nto cobraste y recalcula todo.</p>
      <div class="row between" style="margin-top:22px;gap:10px">
        <button class="btn" data-act="demo">Probar con datos de ejemplo</button>
        <button class="btn primary" data-act="ob-paso" data-id="2">Seguir</button>
      </div>`;
  } else if (paso === 2) {
    const monto = Math.round(ob.ingreso * ob.presuPct / 100);
    cuerpo = `<div class="eyebrow">Paso 2 de 3</div>
      <h1>\u00bfCu\u00e1nto quer\u00e9s gastar?</h1>
      <p class="ob-sub">Mov\u00e9 la barra. Lo que no gast\u00e1s es lo que te queda para invertir.</p>
      <div class="row between" style="align-items:baseline;margin-top:20px">
        <span class="ob-num" id="ob-pres-monto">${M.f(monto)}</span>
        <span class="ob-pct" id="ob-pres-pct">${ob.presuPct} % del sueldo</span>
      </div>
      <input type="range" id="ob-pres-range" min="30" max="80" step="1" value="${ob.presuPct}" style="margin-top:6px;--p:${Math.round((ob.presuPct - 30) / 50 * 100)}%">
      <div class="row" style="gap:0;margin-top:4px"><span class="dot info"></span><span class="small muted" id="ob-pres-inv">Te quedar\u00edan ${M.f(Math.max(0, ob.ingreso - monto))} por mes para invertir</span></div>
      <p class="ob-nota">Despu\u00e9s lo cambi\u00e1s cuando quieras desde Ajustes.</p>
      <div class="row between" style="margin-top:22px;gap:10px">
        <button class="btn ghost" data-act="ob-paso" data-id="1">Atr\u00e1s</button>
        <button class="btn primary" data-act="ob-paso" data-id="3">Seguir</button>
      </div>`;
  } else {
    const puesta = n => ob.tarjetas.some(t => t.preset === n);
    cuerpo = `<div class="eyebrow">Paso 3 de 3</div>
      <h1>\u00bfCon qu\u00e9 pag\u00e1s?</h1>
      <p class="ob-sub">Eleg\u00ed las tuyas. El cierre y el vencimiento vienen puestos y los pod\u00e9s corregir.</p>
      <div class="chips" style="margin-top:16px">
        ${TARJETAS_PRESET.map(t => `<button type="button" data-act="ob-card" data-id="${esc(t.nombre)}" class="${puesta(t.nombre) ? 'on' : ''}">${esc(t.nombre)}</button>`).join('')}
        <button type="button" data-act="ob-card" data-id="otra">+ Otra</button>
      </div>
      ${ob.tarjetas.length ? `<div style="margin-top:14px">${ob.tarjetas.map((t, i) => `<div class="ob-card">
        <input class="input sm" data-f="nombre" value="${esc(t.nombre)}" placeholder="Nombre de la tarjeta">
        <label>cierra<input class="input sm" data-f="cierre" inputmode="numeric" value="${t.cierre}"></label>
        <label>vence<input class="input sm" data-f="venc" inputmode="numeric" value="${t.vencimiento}"></label>
        <button class="mini-btn" data-act="ob-card-del" data-id="${i}" title="Quitar">${ICONS.trash}</button>
      </div>`).join('')}</div>` : ''}
      <p class="ob-nota">Con el cierre real, cada compra cae en el resumen que le toca.</p>
      <div class="row between" style="margin-top:22px;gap:10px">
        <button class="btn ghost" data-act="ob-fin" data-id="skip">Saltear, agrego despu\u00e9s</button>
        <button class="btn primary" data-act="ob-fin" data-id="ok">Listo</button>
      </div>`;
  }

  return `<div class="onboard fade">${barra}<div class="card">${cuerpo}</div>
    <p class="small muted" style="margin-top:14px;text-align:center">Todo queda en tu tel\u00e9fono. Pod\u00e9s cambiarlo desde Ajustes.</p></div>`;
}

/** Movimientos en mobile: encabezado de dia, descripcion con sus tags, categoria y medio abajo,
 *  monto a la derecha. Las filas de cuota pesan menos: no son una compra de hoy, son el eco de
 *  una compra vieja. Las acciones salen de la fila (en una lista de 48 movimientos eran 144 botones):
 *  tocar abre el detalle, que ya trae borrar y duplicar. */
function renderMovLista(rows, opts, key) {
  const DIAS = ['Domingo', 'Lunes', 'Martes', 'Mi\u00e9rcoles', 'Jueves', 'Viernes', 'S\u00e1bado'];
  const porDia = !opts.compact && key === 'fecha';
  let html = '<div class="mlist">';
  rows.forEach((m, i) => {
    if (porDia && (i === 0 || rows[i - 1].fecha !== m.fecha)) {
      const totDia = sum(rows.filter(x => x.fecha === m.fecha).map(E.rowAmount));
      const nDia = rows.filter(x => x.fecha === m.fecha).length;
      html += `<div class="mday"><span class="eyebrow">${DIAS[D.dow(m.fecha)].slice(0, 3)} ${m.fecha.slice(8, 10)}</span>${nDia > 1 ? `<b>${M.f(totDia)}</b>` : ''}</div>`;
    }
    const ars = E.rowAmount(m), total = M.toARS(m.monto, m.moneda), enCuotas = (m.cuotas || 1) > 1;
    const tags = [];
    if (m.cuotaRow) tags.push(`cuota ${m.cuotaIdx}/${m.cuotaN}`);
    else if (enCuotas) tags.push(`1/${m.cuotas} cuotas`);
    if (m.recId) tags.push('fijo');
    if (m.virtual) tags.push('estimado');
    const act = m.virtual ? `data-act="confirmar" data-id="${m.id}"`
      : m.cuotaRow ? `data-act="edit" data-id="${esc(m.origId)}"` : `data-act="edit" data-id="${esc(m.id)}"`;
    const sub = [L.cat(m.catId).nombre, medioLabel(m), ...tags.filter(t => t !== 'estimado')];
    if (m.moneda === 'USD') sub.push(`US$ ${fmtAcc(m.monto)}`);
    if (!porDia) sub.unshift(D.fmt(m.fecha));
    // el "(6 cuotas)" del nombre ya esta en la linea gris
    const nombre = String(m.desc || '').replace(/,\s*\d+\s*cuotas?\)/i, ')').replace(/\s*\(\s*\d+\s*cuotas?\s*\)\s*$/i, '');
    html += `<div class="mv ${m.cuotaRow ? 'cuota' : ''}${m.virtual ? ' virtual' : ''}" ${act}>
      <div style="min-width:0">
        <div class="m1"><b>${esc(nombre)}</b></div>
        <div class="m2">${sub.map(x => esc(x)).join(' \u00b7 ')}</div>
      </div>
      <div class="mm">${m.virtual ? '\u2248 ' : ''}${M.f(ars)}${enCuotas && !m.cuotaRow ? `<span class="sub">total ${M.f(total)}</span>` : ''}</div>
    </div>`;
  });
  return html + '</div>';
}

/* ---------- MOVIMIENTOS ---------- */
function renderMovTable(movs, opts = {}) {
  if (!movs.length) return opts.compact
    ? empty({ kind: 'periodo', icon: 'cal', head: `Sin compras en ${D.monthName(ui.mes).split(' ')[0]}`, sub: 'Las compras sueltas del mes aparecen acá, sin los fijos ni las cuotas.' })
    : empty({ kind: 'filtro', icon: 'search', head: 'Ningún movimiento coincide', sub: 'Probá ampliando el período o sacando alguna categoría.', btn: 'Limpiar filtros', action: 'clear-filters', ghost: true });
  const s = ui.sort; const key = s.key;
  const val = m => key === 'monto' ? E.rowAmount(m) : key === 'cat' ? L.cat(m.catId).nombre : key === 'nec' ? (m.necesidad || 1) : key === 'desc' ? norm(m.desc) : m.fecha + (m.id || '');
  const rows = opts.compact ? movs : movs.slice().sort((a, b) => { const va = val(a), vb = val(b); return (va > vb ? 1 : va < vb ? -1 : 0) * s.dir; });
  // en 390 px la tabla de siete columnas no entra: hoy se resolvia escondiendo columnas,
  // o sea que la tabla existia para no mostrarse. En mobile es una lista.
  if (window.innerWidth <= 700) return renderMovLista(rows, opts, key);
  const th = (k, label, cls = '') => opts.compact ? `<th class="${cls}">${label}</th>` : `<th class="${cls} ${key === k ? 'sorted' : ''}" data-sort="${k}">${label}${key === k ? (s.dir > 0 ? ' ' + G.up : ' ' + G.down) : ''}</th>`;
  return `<div class="table-wrap"><table class="responsive ${!opts.compact && key === 'fecha' ? 'grouped' : ''}"><thead><tr>${th('fecha', 'Fecha')}${th('desc', 'Descripción')}${th('cat', 'Categoría')}<th>Medio</th>${th('nec', 'Nec.')}${th('monto', 'Monto', 'r')}<th></th></tr></thead><tbody>
  ${rows.map((m, i) => { const ars = E.rowAmount(m); const dayHead = !opts.compact && key === 'fecha' && (i === 0 || rows[i - 1].fecha !== m.fecha) ? `<tr class="day"><td colspan="7">${['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'][D.dow(m.fecha)]} ${D.fmt(m.fecha)}<span>${M.f(sum(rows.filter(x => x.fecha === m.fecha).map(E.rowAmount)))}</span></td></tr>` : ''; const total = M.toARS(m.monto, m.moneda); const cuotas = (m.cuotas || 1) > 1; const t = L.tarjeta(m.tarjetaId); const pago = m.medio === 'tarjeta' && t && !m.cuotaRow ? E.primerPago(m) : null;
    return dayHead + `<tr class="${m.virtual ? 'virtual' : ''} ${m.cuotaRow ? 'cuota' : ''}" data-id="${m.id}">
      <td class="keep mono muted fecha" style="white-space:nowrap">${D.fmt(m.fecha)}</td>
      <td class="keep"><div class="mrow"><div><b style="font-weight:500">${esc(m.desc)}</b>${m.cuotaRow ? ` <span class="tag" title="Cuota de una compra anterior">cuota ${m.cuotaIdx}/${m.cuotaN}</span>` : cuotas ? ` <span class="tag">1/${m.cuotas} cuotas</span>` : ''}${m.recId ? ` <span class="tag" title="Gasto fijo">${m.virtual ? 'fijo estimado' : 'fijo'}</span>` : ''}<span class="sub">${m.cuotaRow ? `Compra del ${D.fmt(state.movimientos.find(x => x.id === m.origId)?.fecha || m.fecha, { year: true })} · ${medioLabel(m)}` : pago ? `Resumen ${D.monthName(pago, true)}` : medioLabel(m)}${m.moneda === 'USD' ? ` · ${M.orig(m)}` : ''}${m.notas && !m.cuotaRow ? ` · ${esc(m.notas)}` : ''}</span></div><div class="mob">${necBadge(m.necesidad)}<span class="mono">${M.f(ars)}</span></div></div></td>
      <td>${catChip(m.catId)}</td><td class="small">${esc(medioLabel(m))}</td><td>${necBadge(m.necesidad)}</td>
      <td class="amount r">${M.f(ars)}${cuotas && !m.cuotaRow ? `<span class="sub">total ${M.f(total)}</span>` : ''}</td>
      <td class="r" style="white-space:nowrap">${m.virtual ? `<button class="btn sm" data-act="confirmar" data-id="${m.id}" title="Cargar el monto real de este mes">Confirmar</button>` : m.cuotaRow ? `<span class="row-actions"><button class="mini-btn" data-act="edit" data-id="${m.origId}" title="Ver la compra original">${ICONS.edit}</button></span>` : `<span class="row-actions"><button class="mini-btn" data-act="edit" data-id="${m.id}" title="Editar">${ICONS.edit}</button><button class="mini-btn" data-act="dup" data-id="${m.id}" title="Duplicar">${ICONS.copy}</button><button class="mini-btn" data-act="del" data-id="${m.id}" title="Borrar">${ICONS.trash}</button></span>`}</td></tr>`; }).join('')}
  </tbody></table></div>`;
}

/** Arriba de la lista de Gastos: velocimetro de cuanto fue innecesario, top 3 categorias y a donde se va la plata.
 *  Todo sale de "¿Hacia falta?" de cada gasto (se sugiere por la categoria y se puede cambiar a mano). */
function gastosAnalisis(c) {
  const tot = c.total || 0; if (tot <= 0) return '';
  const byNec = { 1: 0, 2: 0, 3: 0 }; for (const m of c.movs) byNec[m.necesidad || 1] += E.rowAmount(m);
  const pIn = byNec[3] / tot;
  // velocimetro: 0 = nada innecesario, 100 = todo innecesario
  const R = 78, cx = 95, cy = 88; const ang = p => Math.PI * (1 - p); const pt = (p, r = R) => [cx + r * Math.cos(ang(p)), cy - r * Math.sin(ang(p))];
  const arc = (p0, p1) => { const [x0, y0] = pt(p0), [x1, y1] = pt(p1); return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${R} ${R} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`; };
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(p => { const [a1, b1] = pt(p, R - 14), [a2, b2] = pt(p, R - 8); return `<line x1="${a1.toFixed(1)}" y1="${b1.toFixed(1)}" x2="${a2.toFixed(1)}" y2="${b2.toFixed(1)}" class="vt"/>`; }).join('');
  const [nx, ny] = pt(Math.min(1, pIn), R - 22);
  const velo = `<svg viewBox="0 0 190 100" class="velo"><path d="${arc(0, 1)}" class="vb"/>${pIn > 0.002 ? `<path d="${arc(0, Math.min(1, pIn))}" class="vf"/>` : ''}${ticks}
    <line x1="${cx}" y1="${cy}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" class="vn"/><circle cx="${cx}" cy="${cy}" r="5" class="vc"/>
    </svg>`;
  // 1) macro: grupos en tarjetas (tono por tamaño) con aviso si ya pasaron su promedio de 3 meses
  const grupos = Object.entries(c.byGrupo).filter(([, v]) => v > 0).map(([g, v]) => ({ g: L.grupo(g), v, avg: sum(state.categorias.filter(k => L.grupo(k.grupo).id === g).map(k => E.promedioCat(k.id, ui.mes, 3))) })).sort((a, b) => b.v - a.v);
  const gmx = grupos.length ? grupos[0].v : 1;
  const gTile = x => { const d = x.avg > 0 ? x.v - x.avg : null; const alto = d != null && d > Math.max(1000, x.avg * 0.1); const bajo = d != null && d < -Math.max(1000, x.avg * 0.1);
    return `<div class="gt ${ui.gaGrupo === x.g.id ? 'on' : ''}" data-act="ga-grupo" data-id="${esc(x.g.id)}" style="background:rgba(255,255,255,${(0.05 + 0.20 * Math.pow(x.v / gmx, 0.8)).toFixed(3)})"><span class="n">${esc(x.g.nombre)}</span><b>${M.c(x.v)}</b><span class="p">${M.pct(x.v / tot, 0)} del mes</span><span class="p">${alto ? `<em class="neg">+${M.c(d)} vs promedio</em>` : bajo ? `<em class="pos">−${M.c(-d)} vs promedio</em>` : 'en tu promedio'}</span></div>`; };
  // grupo abierto: sus categorias debajo de su fila de tarjetas (1er toque abre, 2do toque va a los gastos)
  const gAb = grupos.find(x => x.g.id === ui.gaGrupo);
  const detalle = x => { const cs = Object.entries(c.byCat).filter(([id, v]) => v > 0 && L.grupo(L.cat(id).grupo).id === x.g.id).map(([id, v]) => ({ cat: L.cat(id), v, avg: E.promedioCat(id, ui.mes, 3) })).sort((a, b) => b.v - a.v); const cm = cs.length ? cs[0].v : 1;
    return `<div class="gt-det"><div class="gt-dh"><b>${esc(x.g.nombre)}</b><span>tocá una categoría para ver sus gastos · el grupo otra vez para cerrar</span></div>${cs.map(k => { const d = k.avg > 0 ? k.v - k.avg : null; const dd = d != null && Math.abs(d) > Math.max(1000, k.avg * 0.1) ? ` · <em class="${d > 0 ? 'neg' : 'pos'}">${d > 0 ? '+' : '−'}${M.c(Math.abs(d))}</em>` : '';
      return `<div class="dv" data-act="ver-cat" data-id="${esc(k.cat.id)}"><div class="dv1"><span>${esc(k.cat.nombre)}</span><b>${M.c(k.v)}</b></div><div class="dv2"><span class="dvb"><i style="width:${Math.max(2, k.v / cm * 100).toFixed(1)}%;background:rgba(255,255,255,${(0.18 + 0.62 * Math.pow(k.v / cm, 0.8)).toFixed(3)})"></i></span><em>${M.pct(k.v / x.v, 0)}${dd}</em></div></div>`; }).join('')}</div>`; };
  let tiles = ''; grupos.forEach((x, i) => { tiles += gTile(x); const finFila = i % 2 === 1 || i === grupos.length - 1; if (finFila && gAb && [grupos[i], grupos[i - (i % 2)]].includes(gAb)) tiles += detalle(gAb); });
  const macro = `<div class="card ga-g"><div class="ga-t">Por grupo ${infoBtn('Cuánto se fue en cada grupo este mes. En rojo, lo que ya gastaste de más contra tu promedio de los últimos 3 meses; en verde, lo que vas por debajo. Tocá un grupo para ver en qué categorías se fue (otra vez para cerrarlo) y una categoría para ver sus gastos.')}</div><div class="gts">${tiles}</div></div>`;
  // 3) ¿hacia falta?: compacto, una linea con un mini velocimetro
  const neces = `<div class="card ga-nec"><div class="ga-nec-b">${velo}<div class="vl1"><div><b class="in">${M.pct(pIn, 0)} innecesario</b> · ${M.c(byNec[3])} ${infoBtn('Sale de lo que marcás en cada gasto (Necesario, Útil o Innecesario). Al cargar se sugiere según la categoría y lo podés cambiar.')}</div><div class="vl2">Necesario ${M.c(byNec[1])} · Útil ${M.c(byNec[2])}</div></div></div></div>`;
  // 2) micro: top 3 categorias y el resto en lista (sin repetir el top)
  const cats = Object.entries(c.byCat).map(([id, v]) => ({ cat: L.cat(id), v })).filter(x => x.v > 0).sort((a, b) => b.v - a.v);
  const top = cats.slice(0, 3);
  const top3 = `<div class="ga-top">${top.map((x, i) => `<div class="card ga-tc" data-act="ver-cat" data-id="${esc(x.cat.id)}"><span class="r">${i + 1}</span><span class="n">${esc(x.cat.nombre)}</span><b>${M.c(x.v)}</b><em>${M.pct(x.v / tot, 0)} del mes</em></div>`).join('')}</div>`;
  const mx = cats.length ? cats[0].v : 1; const resto = cats.slice(3); const todas = !!ui.gastosTodas; const lista = todas ? resto : resto.slice(0, 6);
  const tono = v => (0.18 + 0.62 * Math.pow(v / mx, 0.8)).toFixed(3);
  const donde = !resto.length ? '' : `<div class="card ga-dv"><div class="ga-t">Y el resto</div>${lista.map(x => `<div class="dv" data-act="ver-cat" data-id="${esc(x.cat.id)}"><div class="dv1"><span>${esc(x.cat.nombre)}</span><b>${M.c(x.v)}</b></div><div class="dv2"><span class="dvb"><i style="width:${Math.max(2, x.v / mx * 100).toFixed(1)}%;background:rgba(255,255,255,${tono(x.v)})"></i></span><em>${M.pct(x.v / tot, 0)}</em></div></div>`).join('')}
    ${resto.length > 6 ? `<button type="button" class="dv-mas" data-act="gastos-todas">${todas ? 'ver menos' : `ver las ${resto.length}`}</button>` : ''}</div>`;
  return `<div class="ga">${macro}<div class="ga-t ga-sep">Por categoría</div>${top3}${donde}${neces}</div>`;
}
/** Mes | Año arriba de Gastos */
function gastosModo() { return `<div class="seg gm-seg"><button type="button" class="${ui.gAnio ? '' : 'on'}" data-act="g-modo" data-id="mes">Mes</button><button type="button" class="${ui.gAnio ? 'on' : ''}" data-act="g-modo" data-id="anio">Año</button></div>`; }
/** Gastos del año entero (Facu: ver el año junto, y 2025, 2026, 2027...) */
function viewGastosAnio() {
  const anio = ui.gAnio; const a = E.anual(anio); const prev = E.anual(String(Number(anio) - 1));
  const usd = x => x != null ? fmtU(x, 0) : '\u2014';
  if (!a.meses) return gastosModo() + `<div class="card">${empty({ kind: 'periodo', icon: 'cal', head: `Sin gastos en ${anio}`, sub: 'Cambiá de año con las flechas de arriba.' })}</div>`;
  const vsPrev = prev.meses && prev.promMesUSD && a.promMesUSD ? a.promMesUSD / prev.promMesUSD - 1 : null;
  const labels = a.porMes.map(x => D.monthName(x.ym, true));
  const chart = ChartQ.reg(w => Charts.stacked({ w, h: 220, labels, series: [{ name: 'Gasto del mes', color: 'var(--accent)', values: a.porMes.map(x => x.mes) }, ...(a.viajes ? [{ name: 'Viajes', color: 'var(--c4)', values: a.porMes.map(x => x.viaje) }] : [])] }), 220)
    + Charts.legend([{ name: 'Gasto del mes', color: 'var(--accent)' }, ...(a.viajes ? [{ name: 'Viajes', color: 'var(--c4)' }] : [])]);
  const cats = Object.entries(a.byCat).sort((x, y) => y[1] - x[1]); const tot = a.mensual || 1;
  const catRows = cats.slice(0, 12).map(([k, v]) => `<div class="list-item"><div><b style="font-weight:500">${esc(L.cat(k).nombre)}</b><span class="sub small muted">${M.pct(v / tot)} del a\u00f1o</span></div><span class="amount">${M.f(v)}</span></div>`).join('');
  const vjs = E.viajes().filter(v => v.anio === anio);
  return gastosModo() + `<div class="gh-top"><div class="gh-big">${M.f(a.total)}</div><div class="gh-sub">${anio} \u00b7 ${a.meses} mes${a.meses === 1 ? '' : 'es'}${a.totalUSD != null ? ` \u00b7 ${usd(a.totalUSD)}` : ''}</div>
      <div class="gh-stats"><div><span>Meses</span><b>$ ${abrevARS(a.mensual)}</b></div><div><span>Viajes</span><b>$ ${abrevARS(a.viajes)}</b></div><div><span>Por mes</span><b>${a.mesesReg ? `$ ${abrevARS(a.promMes)}` : '\u2014'}</b></div></div>
      <div class="small muted" style="margin-top:6px">${a.mesesReg ? `Promedio por mes sin viajes: ${M.f(a.promMes)}${a.promMesUSD != null ? ` (${usd(a.promMesUSD)})` : ''} \u00b7 con ${a.mesesReg} mes${a.mesesReg === 1 ? '' : 'es'} cargado${a.mesesReg === 1 ? '' : 's'} completo${a.mesesReg === 1 ? '' : 's'}` : 'Todav\u00eda no hay meses cargados completos (5 gastos o m\u00e1s) para sacar un promedio'}${vsPrev != null ? ` \u00b7 <span class="${vsPrev > 0 ? 'neg' : 'pos'}">${vsPrev > 0 ? '+' : '\u2212'}${M.pct(Math.abs(vsPrev))} en d\u00f3lares vs ${Number(anio) - 1}</span>` : ''}</div></div>
    <div class="card section"><div class="card-head"><h2>Mes a mes</h2><span class="hint">tocá Mes arriba para ver el detalle</span></div>${chart}</div>
    <div class="card section"><div class="card-head"><h2>En qué se fue</h2><span class="hint">sin viajes</span></div>${catRows}</div>
    ${vjs.length ? `<div class="card section"><div class="card-head"><h2>Viajes de ${anio}</h2></div>${vjs.map(viajeItem).join('')}</div>` : ''}`;
}
function viewMovimientos() {
  if (ui.gAnio) return viewGastosAnio();
  const ym = ui.mes; const f = ui.filtros; const c = E.consumo(ym);
  let movs = c.movs;
  if (f.q) { const q = norm(f.q); movs = movs.filter(m => norm(m.desc).includes(q) || norm(m.notas || '').includes(q)); }
  if (f.cat) movs = movs.filter(m => m.catId === f.cat);
  if (f.grupo) movs = movs.filter(m => L.cat(m.catId).grupo === f.grupo);
  if (f.medio) movs = movs.filter(m => f.medio.startsWith('t:') ? m.tarjetaId === f.medio.slice(2) : m.medio === f.medio);
  if (f.nec) movs = movs.filter(m => String(m.necesidad || 1) === f.nec);
  if (f.tipo === 'fijos') movs = movs.filter(m => m.recId); else if (f.tipo === 'variables') movs = movs.filter(m => !m.recId && !m.cuotaRow); else if (f.tipo === 'cuotas') movs = movs.filter(m => m.cuotaRow || (m.cuotas || 1) > 1);
  const total = sum(movs.map(E.rowAmount)); const innec = sum(movs.filter(m => (m.necesidad || 1) === 3).map(E.rowAmount));
  const sel = (id, opts, cur, ph) => `<select class="input sm" data-filter="${id}"><option value="">${ph}</option>${opts.map(o => `<option value="${o[0]}" ${cur === o[0] ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`;
  const compras = sum(movs.filter(m => !m.recId && !m.cuotaRow && !((m.cuotas || 1) > 1)).map(E.rowAmount));
  const cuotas = sum(movs.filter(m => m.cuotaRow || (m.cuotas || 1) > 1).map(E.rowAmount));
  const fijos = sum(movs.filter(m => m.recId).map(E.rowAmount));
  const kARS = v => `$ ${abrevARS(v)}`;
  return `${gastosModo()}<div class="gh-top"><div class="gh-big">${M.f(total)}</div><div class="gh-sub">${movs.length} movimiento${movs.length === 1 ? '' : 's'}${Object.values(f).some(Boolean) ? ' con los filtros' : ` en ${D.monthName(ym).split(' ')[0]}`} ${infoBtn('Cada mes muestra sus compras, sus fijos y las cuotas de compras anteriores que caen en \u00e9l (el monto de la cuota, no el total). Los montos con \u2248 en amarillo son fijos estimados: tocalos para confirmar el monto real.')}</div></div>
    ${(() => { // filtro activo: se ve arriba y se saca con un toque (antes habia que bajar hasta los chips)
      const et = []; if (f.grupo) et.push(L.grupo(f.grupo).nombre); if (f.cat) et.push(L.cat(f.cat).nombre); if (f.q) et.push(`"${f.q}"`); if (f.tipo) et.push({ fijos: 'Fijos', variables: 'Compras', cuotas: 'Cuotas' }[f.tipo] || f.tipo); if (f.medio) et.push(f.medio.startsWith('t:') ? (L.tarjeta(f.medio.slice(2)) || {}).nombre || 'Tarjeta' : (MEDIOS[f.medio] || f.medio)); if (f.nec) et.push(NECESIDAD[f.nec] || '');
      return et.length ? `<div class="gh-filtro"><span>${et.map(esc).join(' \u00b7 ')}</span><button type="button" data-act="clear-filters">Ver todo</button></div>` : ''; })()}
    <div class="gh-stats"><div><span>Compras</span><b>${kARS(compras)}</b></div><div><span>Cuotas</span><b>${kARS(cuotas)}</b></div><div><span>Fijos</span><b>${kARS(fijos)}</b></div></div>
    ${Object.values(f).some(Boolean) ? '' : gastosAnalisis(c)}
    <div class="gh-list">
    ${(() => {
      const chip = (k, v, label) => `<button type="button" data-act="filtro" data-id="${k}:${v}" class="${(f[k] || '') === v ? 'on' : ''}">${esc(label)}</button>`;
      return `<div class="chips filtros">
        <input class="input sm" placeholder="Buscar…" data-filter="q" value="${esc(f.q || '')}">
        ${chip('tipo', '', 'Todo')}${chip('tipo', 'variables', 'Compras')}${chip('tipo', 'fijos', 'Fijos')}${chip('tipo', 'cuotas', 'Cuotas')}
        ${chip('nec', '3', 'Innecesario')}
        ${sel('cat', state.categorias.map(c => [c.id, c.nombre]), f.cat, 'Categoría')}
        ${sel('medio', [['tarjeta', 'Tarjeta (todas)'], ...state.tarjetas.map(t => ['t:' + t.id, t.nombre]), ['debito', 'Débito'], ['efectivo', 'Efectivo'], ['transferencia', 'Transferencia / MP']], f.medio, 'Medio de pago')}
        ${Object.values(f).some(Boolean) ? '<button type="button" class="limpiar" data-act="clear-filters">Limpiar</button>' : ''}
      </div>`;
    })()}
    ${renderMovTable(movs)}
    ${Object.values(f).some(Boolean) ? '' : viajesDelMes(c)}
  </div>${Object.values(f).some(Boolean) ? '' : viajesCard()}`;
}
/** gastos de viajes que caen este mes: aparte, no suman al gasto del mes (van al viaje y al año) */
function viajesDelMes(c) {
  if (!c.viajeMovs.length) return '';
  const porV = {}; for (const m of c.viajeMovs) (porV[m.viajeId] = porV[m.viajeId] || []).push(m);
  return Object.entries(porV).map(([id, ms]) => { const v = L.viaje(id); return `<div class="vj-mes"><div class="vj-h" data-act="viaje" data-id="${id}"><span>${ICONS.plane || '\u2708'} <b>${esc(v.nombre)}</b>${v.desde ? ` \u00b7 ${D.fmt(v.desde)}${v.hasta && v.hasta !== v.desde ? ` al ${D.fmt(v.hasta)}` : ''}` : ''}</span><span class="mono">${M.f(sum(ms.map(E.rowAmount)))}</span></div><div class="vj-sub">Viaje: no suma al gasto de este mes, s\u00ed al del a\u00f1o</div>${renderMovTable(ms)}</div>`; }).join('');
}

/* ---------- CUOTAS Y FIJOS ---------- */
function viewCuotas() {
  const ym = D.thisMonth(); const next = D.addMonths(ym, 1);
  const hz = E.horizontePago(ym, 12); /* por mes de PAGO: cuota k cae el mes que vence su resumen */ const alerta = (Number(state.settings.alertaCuotasPct) || 60) / 100;
  const act = E.cuotasActivas(ym); const fNext = hz[1];
  const restante = sum(act.map(a => a.restante));
  const recs = state.recurrentes.slice().sort((a, b) => M.toARS(b.monto, b.moneda) - M.toARS(a.monto, a.moneda));
  const fijosMes = sum(recs.filter(r => r.activo !== false).map(r => M.toARS(r.monto, r.moneda)));
  // --- 2 tarjetas + grafico tocable: cada barra abre las cuotas y fijos de ese mes (sin tabla de 12 filas)
  const kARS = v => `$ ${abrevARS(v)}`;
  const ultima = act.length ? act.map(a => (E.data().pieces.find(p => p.m === a.m && p.idx === a.n) || {}).mesPago || a.last).sort().pop() : null;
  let html = `<div class="grid g-kpi">
    ${kpi({ label: `${D.monthName(next).split(' ')[0].replace(/^./, c => c.toUpperCase())} ya comprometido`, value: M.f(fNext.comprometido), cls: 'hero', stats: [
      { k: 'Fijos', v: kARS(fNext.fijos) }, { k: 'Cuotas', v: kARS(fNext.cuotas) },
      { k: 'Presup.', v: fNext.presupuesto ? M.pct(fNext.pct, 0) : '\u2014', cls: fNext.presupuesto ? (fNext.pct > alerta ? 'neg' : fNext.pct > 0.3 ? 'mid' : 'pos') : '' }] })}
    ${kpi({ label: 'Deuda en cuotas', value: M.f(restante), stats: [
      { k: 'Planes', v: String(act.length) }, { k: 'Por mes', v: kARS(sum(act.map(a => a.cuota))) },
      { k: 'Termina', v: ultima ? D.monthName(ultima, true) : '\u2014' }] })}
  </div>`;
  const sel = clamp(Number.isInteger(ui.cqMes) ? ui.cqMes : 1, 0, hz.length - 1); const hs = hz[sel];
  const cuotasMes = E.pagosCuotas(hs.ym);
  const nombreSinCuotas = d => String(d || '').replace(/,\s*\d+\s*cuotas?\)/i, ')').replace(/\s*\(\s*\d+\s*cuotas?\s*\)\s*$/i, '');
  html += `<div class="card section"><div class="card-head"><h2>Pr\u00f3ximos 12 meses</h2><span class="hint">lo que pag\u00e1s cada mes \u00b7 toc\u00e1 uno</span></div>
    ${ChartQ.reg(w => Charts.stacked({ w, h: 230, act: 'cq-mes', highlight: sel, labels: hz.map(h => D.monthName(h.ym, true)), series: [{ name: 'Fijos', color: 'var(--c1)', values: hz.map(h => h.fijos) }, { name: 'Cuotas', color: 'var(--c4)', values: hz.map(h => h.cuotas) }], line: { name: 'Presupuesto', color: 'var(--ink-2)', values: hz.map(h => h.presupuesto || null) }, thresholdPct: alerta }), 250)}
    ${Charts.legend([{ name: 'Fijos', color: 'var(--c1)' }, { name: 'Cuotas', color: 'var(--c4)' }, { name: 'Presupuesto', color: 'var(--ink-2)', kind: 'dash' }])}
    <div class="cq-det">
      <div class="cq-det-h"><b>En ${D.monthName(hs.ym).split(' ')[0]} pag\u00e1s</b><span class="mono">${M.f(hs.comprometido)}</span>${hs.presupuesto ? `<span class="${hs.pct > alerta ? 'neg' : hs.pct > 0.3 ? 'mid' : 'pos'}">${M.pct(hs.pct, 0)}</span>` : ''}</div>
      <div class="cq-det-sub">libre ${M.f(hs.libre)} \u00b7 fijos ${M.f(hs.fijos)}</div>
      ${cuotasMes.length ? cuotasMes.map(a => `<div class="cq-det-r"><span>${esc(nombreSinCuotas(a.m.desc))}<i>cuota ${a.idx} de ${a.n}${a.idx === a.n ? ' \u00b7 \u00faltima' : ''}</i></span><b class="mono">${M.f(a.cuota)}</b></div>`).join('') : '<div class="cq-det-sub">No pag\u00e1s cuotas ese mes.</div>'}
    </div>
  </div>`;
  html += `<div class="grid g-2 section">
    <div class="card"><div class="card-head"><h2>Cuotas en curso</h2><span class="hint">${act.length} planes</span></div>
      ${act.length ? act.map(a => { const pagadas = a.pagadas; const ult = (E.data().pieces.find(p => p.m === a.m && p.idx === a.n) || {}).mesPago || a.last; return `<div class="cq-i" data-act="edit" data-id="${esc(a.m.id)}"><div class="l1"><b>${esc(String(a.m.desc || '').replace(/,\s*\d+\s*cuotas?\)/i, ')').replace(/\s*\(\s*\d+\s*cuotas?\s*\)\s*$/i, ''))}</b><span class="mm">${M.f(a.cuota)}</span></div><div class="l2"><span>${esc(medioLabel(a.m))} \u00b7 ${pagadas ? `pagaste ${pagadas} de ${a.n}` : `1.\u00aa de ${a.n} en el pr\u00f3ximo resumen`} \u00b7 termina ${D.monthName(ult, true)}</span><span>/mes</span></div><div class="l3"><i style="width:${Math.round(pagadas / a.n * 100)}%"></i></div><div class="l4">faltan ${M.f(a.restante)}</div></div>`; }).join('') : empty({ kind: 'periodo', icon: 'cal', head: 'Sin cuotas en curso', sub: 'Las compras en cuotas aparecen ac\u00e1 con cu\u00e1nto falta.' })}
    </div>
    <div class="card"><div class="card-head"><h2>Simulador: ¿me conviene sacar cuotas?</h2></div>
      <div class="form-grid">
        <div class="field"><label>Monto total</label><input class="input" id="sim-monto" inputmode="numeric" placeholder="600.000"></div>
        <div class="field"><label>Cuotas</label><input class="input" id="sim-cuotas" inputmode="numeric" value="6"></div>
        <div class="field"><label>Tarjeta</label><select class="input" id="sim-tarjeta">${state.tarjetas.map(t => `<option value="${t.id}">${esc(t.nombre)}</option>`).join('')}<option value="">Débito / contado</option></select></div>
        <div class="field"><label>Mes de compra</label><input class="input" id="sim-mes" type="month" value="${ym}"></div>
      </div>
      <div class="row" style="margin-top:12px"><button class="btn primary" data-act="simular">Simular</button><span class="small muted">Compara contra lo que ya tenés comprometido.</span></div>
      <div id="sim-out" class="section"></div>
    </div>
  </div>`;
  const det = Smart.detectarRecurrentes();
  html += `<div class="card section"><div class="card-head"><h2>Gastos fijos y suscripciones</h2><button class="btn sm" data-act="new-rec">${ICONS.plus} Nuevo fijo</button></div>
    ${det.length ? `<div class="callout amber" style="margin-bottom:12px"><b>Se repiten todos los meses:</b> ${det.map(d => `<button class="btn sm" style="margin:3px 4px 0 0" data-act="rec-from" data-id="${d.m.id}">${esc(d.desc)} · ~${M.c(d.avg)}</button>`).join('')}<div class="small muted" style="margin-top:6px">Tocá uno para convertirlo en gasto fijo y que entre en el pronóstico.</div></div>` : ''}
    ${recs.length ? `<div class="table-wrap"><table class="responsive"><thead><tr><th>Concepto</th><th>Categoría</th><th>Medio</th><th>Día</th><th class="r">Monto / mes</th><th></th></tr></thead><tbody>${recs.map(r => `<tr data-rec="${r.id}" style="cursor:pointer;${r.activo === false ? 'opacity:.5' : ''}">
      <td class="keep"><div class="mrow"><div><b style="font-weight:500">${esc(r.desc)}</b>${r.activo === false ? ' <span class="tag">pausado</span>' : ''}<span class="sub">${L.cat(r.catId).nombre} · ${medioLabel(r)} · día ${r.dia || 1}${r.hasta ? ` · hasta ${D.monthName(r.hasta, true)}` : ''}</span></div><div class="mob"><span class="mono">${M.f(M.toARS(r.monto, r.moneda))}</span></div></div></td>
      <td>${catChip(r.catId)}</td><td class="small">${esc(medioLabel(r))}</td><td class="mono">${r.dia || 1}</td><td class="amount r">${M.f(M.toARS(r.monto, r.moneda))}${r.moneda === 'USD' ? `<span class="sub">${M.orig(r)}</span>` : ''}</td>
      <td class="r" style="white-space:nowrap"><span class="row-actions"><button class="mini-btn" data-act="edit-rec" data-id="${r.id}" title="Editar">${ICONS.edit}</button><button class="mini-btn" data-act="toggle-rec" data-id="${r.id}" title="${r.activo === false ? 'Reactivar' : 'Pausar'}">${ICONS.clock}</button><button class="mini-btn" data-act="del-rec" data-id="${r.id}" title="Borrar">${ICONS.trash}</button></span></td></tr>`).join('')}</tbody></table></div>` : empty({ kind: 'setup', icon: 'list', head: 'Todavía no cargaste gastos fijos', sub: 'Alquiler, seguro, suscripciones. Una vez cargados el pronóstico los descuenta solo.', btn: 'Agregar gasto fijo', action: 'new-rec' })}
  </div>`;
  return html;
}

function renderSimulacion(res, monto) {
  if (!res.length) return '';
  const peor = res.slice().sort((a, b) => b.pct - a.pct)[0]; const alertas = res.filter(r => r.alerta);
  return `<div class="callout ${alertas.length ? 'crit' : ''}" style="margin-bottom:10px">${alertas.length ? `<b>Ojo:</b> ${alertas.length} de ${res.length} meses quedarían con más de ${M.pct((state.settings.alertaCuotasPct || 60) / 100)} del presupuesto comprometido. El peor es ${D.monthName(peor.ym)} con ${M.pct(peor.pct)}.` : `<b>Entra cómodo.</b> El mes más cargado sería ${D.monthName(peor.ym)} con ${M.pct(peor.pct)} del presupuesto comprometido.`}</div>
  <div class="sim-result"><div class="box"><div class="l">Cuota mensual</div><div class="v">${M.f(res[0].cuota)}</div></div><div class="box"><div class="l">Última cuota</div><div class="v">${D.monthName(res[res.length - 1].ym, true)}</div></div><div class="box"><div class="l">Libre en el peor mes</div><div class="v" style="color:${peor.libre < 0 ? 'var(--crit-text)' : 'inherit'}">${M.f(peor.libre)}</div></div></div>
  <div class="table-wrap" style="margin-top:10px"><table><thead><tr><th>Mes</th><th class="r">Antes</th><th class="r">Con la compra</th><th class="r">% ingreso</th></tr></thead><tbody>${res.map(r => `<tr><td>${D.monthName(r.ym, true)}</td><td class="amount r">${M.f(r.antes)}</td><td class="amount r">${M.f(r.despues)}</td><td class="r"><span class="pill ${r.alerta ? 'crit' : r.pct > 0.25 ? 'warn' : 'good'}">${M.pct(r.pct)}</span></td></tr>`).join('')}</tbody></table></div>`;
}
