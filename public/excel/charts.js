// V03 — Excel Analise_Fotovoltaica_Fundacao_Restelo_Tabela_25_Anos_V03.xlsx
Object.assign(window.FVS, { modeloMetric: 'producao', cenMetric: 'tir', cenCapex: '1', verifEstado: '', contratoNivel: '', dilCrit: '', dilArea: '', premSec: '' });

const ESTADOS = ['Coerente', 'Incongruente', 'Não reproduzível', 'Omissão', 'A demonstrar', 'A clarificar', 'Não indicado'];
function estadoGrupo(e) {
  const s = String(e || '');
  return ESTADOS.find((k) => s.indexOf(k) === 0) || 'Outro';
}
const NIVEIS = ['Alto', 'Médio', 'Baixo'];

// ---------- Calculations ----------
dash.calc('payback_gc', {
  inputs: ['modelo'],
  title: 'Payback do investidor (ano)',
  description: 'Primeiro ano em que o cash flow acumulado do investidor (proxy Greenvolt) é igual ou superior a zero.',
  fn: (modelo) => {
    const r = modelo.find((row) => Number(row.ano) > 0 && Number(row.cf_gc_acum) >= 0);
    return r ? Number(r.ano) : null;
  },
});

dash.calc('energia_ano1', {
  inputs: ['modelo'],
  title: 'Destino da produção FV no ano 1',
  description: 'Autoconsumo da Fundação e excedente cedido ao Promotor no ano 1, com a quota de cada um na produção.',
  fn: (modelo) => {
    const r = modelo.find((row) => Number(row.ano) === 1);
    if (!r) return [];
    const p = Number(r.producao);
    return [
      { parte: 'Autoconsumo da Fundação', kwh: r.autoconsumo, quota: r.autoconsumo / p },
      { parte: 'Excedente cedido ao Promotor', kwh: r.excedente, quota: r.excedente / p },
    ];
  },
});

dash.calc('consumo_ano1', {
  inputs: ['modelo'],
  title: 'Origem do consumo da Fundação no ano 1',
  description: 'Autoconsumo da UPAC, energia recebida da comunidade e consumo da rede, com a quota de cada um no consumo total.',
  fn: (modelo) => {
    const r = modelo.find((row) => Number(row.ano) === 1);
    if (!r) return [];
    const c = Number(r.consumo);
    return [
      { parte: 'Autoconsumo da UPAC', kwh: r.autoconsumo, quota: r.autoconsumo / c },
      { parte: 'Energia da comunidade', kwh: r.comunidade, quota: r.comunidade / c },
      { parte: 'Consumo da rede', kwh: r.rede, quota: r.rede / c },
    ];
  },
});

dash.calc('cen_gc_acum', {
  inputs: ['cen_gc'],
  title: 'Cash flow acumulado por cenário do investidor',
  description: 'Soma corrida dos cash flows anuais (ano 0 a 25) de cada cenário de CAPEX e fração do excedente vendida a membros.',
  fn: (cen_gc) => {
    const out = [];
    cen_gc.forEach((c) => {
      let acc = 0;
      for (let y = 0; y <= 25; y++) {
        acc += Number(c['ano_' + y]) || 0;
        out.push({ id: c.id, capex_wp: c.capex_wp, fracao: c.fracao, ano: y, acum: acc });
      }
    });
    return out;
  },
});

dash.calc('verif_estado', {
  inputs: ['verificacao'],
  title: 'Pontos verificados por estado',
  description: 'Número de pontos da sheet Verificacao_Proposta em cada estado (agrupado pela primeira palavra do estado), com o total.',
  fn: (verificacao) => {
    const order = ['Coerente', 'Incongruente', 'Não reproduzível', 'Omissão', 'A demonstrar', 'A clarificar', 'Não indicado', 'Outro'];
    const m = new Map();
    verificacao.forEach((v) => {
      const s = String(v.estado || '');
      const g = order.find((k) => s.indexOf(k) === 0) || 'Outro';
      m.set(g, (m.get(g) || 0) + 1);
    });
    const rows = order.filter((k) => m.has(k)).map((k) => ({ estado: k, n: m.get(k) }));
    rows.push({ estado: 'Total', n: verificacao.length });
    return rows;
  },
});

dash.calc('contrato_nivel', {
  inputs: ['contrato'],
  title: 'Cláusulas do contrato por nível de risco',
  description: 'Contagem das cláusulas analisadas por nível de risco para a Fundação, com o total.',
  fn: (contrato) => {
    const order = ['Alto', 'Médio', 'Baixo'];
    const rows = order.map((n) => ({ nivel: n, n: contrato.filter((c) => c.nivel === n).length }));
    rows.push({ nivel: 'Total', n: contrato.length });
    return rows;
  },
});

dash.calc('opcao_cria_valor', {
  inputs: ['opcao'],
  title: 'Primeiro ano em que comprar a UPAC cria valor',
  description: 'Primeiro ano em que o valor atual dos benefícios restantes supera o preço de opção do Anexo V.',
  fn: (opcao) => {
    const r = opcao.find((row) => typeof row.va_menos_preco === 'number' && row.va_menos_preco > 0);
    return r ? Number(r.ano) : null;
  },
});

dash.calc('dil_contagem', {
  inputs: ['diligencia'],
  title: 'Verificações de diligência por área e criticidade',
  description: 'Número de verificações em cada área, por nível de criticidade.',
  fn: (diligencia) => {
    const m = new Map();
    diligencia.forEach((d) => {
      const k = d.area + '|' + d.criticidade;
      m.set(k, (m.get(k) || 0) + 1);
    });
    return Array.from(m, ([k, n]) => ({ area: k.split('|')[0], criticidade: k.split('|')[1], n }));
  },
});

dash.calc('dil_por_crit', {
  inputs: ['diligencia'],
  title: 'Verificações por criticidade',
  description: 'Contagem de verificações por nível de criticidade, com o total.',
  fn: (diligencia) => {
    const order = ['Crítica', 'Alta', 'Média'];
    const rows = order.map((c) => ({ criticidade: c, n: diligencia.filter((d) => d.criticidade === c).length }));
    rows.push({ criticidade: 'Total', n: diligencia.length });
    return rows;
  },
});

// ---------- Generic drawings ----------
dash.draw('val', (el) => {
  const ids = (el.getAttribute('data-source') || '').split(' ').filter(Boolean);
  const d = dash.data(ids[0]);
  if (d.status !== 'ok') {
    el.textContent = '—';
    el.classList.toggle('dash-skeleton', d.status === 'loading');
    return;
  }
  el.classList.remove('dash-skeleton');
  const field = el.getAttribute('data-field');
  let v;
  let row;
  if (!field) v = d.data;
  else {
    const rows = Array.isArray(d.data) ? d.data : [];
    const w = el.getAttribute('data-where');
    row = w ? FV.findRow(rows, w) : rows[Number(el.getAttribute('data-row') || 0)];
    v = row ? row[field] : null;
  }
  const f = el.getAttribute('data-fmt');
  el.textContent = f === 'unit' ? FV.fmtUnit(v, row && row.unidade) : FV.fmt(f, v);
  if (el.hasAttribute('data-signed')) {
    el.classList.toggle('fv-bad', typeof v === 'number' && v < 0);
    el.classList.toggle('fv-ok', typeof v === 'number' && v >= 0);
  }
});

dash.draw('nota', (el) => {
  const d = dash.data('notas');
  if (d.status !== 'ok') {
    el.textContent = '—';
    el.classList.toggle('dash-skeleton', d.status === 'loading');
    return;
  }
  el.classList.remove('dash-skeleton');
  const r = d.data.find((n) => n.id === el.getAttribute('data-note'));
  el.textContent = r ? r.texto : '—';
});

dash.draw('cmp_tir', (el) => {
  const a = dash.data('resumo');
  const b = dash.data('premissas');
  if (a.status !== 'ok' || b.status !== 'ok') {
    el.textContent = '—';
    return;
  }
  const tir = (a.data.find((r) => r.id === 'tir_gc') || {}).valor;
  const tx = (b.data.find((r) => r.id === 'p34') || {}).valor;
  if (typeof tir !== 'number' || typeof tx !== 'number') {
    el.textContent = '—';
    return;
  }
  el.textContent = tir < tx ? 'abaixo' : tir > tx ? 'acima' : 'igual à';
});

dash.draw('conclusoes', (el) => {
  const d = dash.data('notas');
  el.replaceChildren();
  if (d.status !== 'ok') return;
  d.data.filter((n) => n.tipo === 'conclusao').forEach((n) => {
    const li = document.createElement('li');
    li.textContent = String(n.texto).replace(/^\d+\.\s*/, '');
    el.append(li);
  });
});

function donutFrom(el, calcId, label, centerVal, centerSub, mutedLast) {
  const got = FV.ready(el, [calcId]);
  if (!got) return;
  const parts = got[0];
  FV.donut(el, {
    label,
    fmt: FV.F.kwh,
    center: FV.F.short(centerVal),
    centerSub,
    items: parts.map((p, i) => ({
      name: p.parte,
      value: p.kwh,
      color: mutedLast && i === parts.length - 1 ? 'var(--cds-chart-muted)' : FV.colorAt(i),
      sub: FV.F.pct1(p.quota),
    })),
  });
}

// ---------- Visão geral ----------
dash.draw('g_prod', (el) => {
  const got = FV.ready(el, ['energia_ano1']);
  if (!got) return;
  const total = d3.sum(got[0], (p) => p.kwh);
  donutFrom(el, 'energia_ano1', 'Destino da produção FV do ano 1', total, 'kWh no ano 1', true);
});

dash.draw('g_cons', (el) => {
  const got = FV.ready(el, ['consumo_ano1']);
  if (!got) return;
  const total = d3.sum(got[0], (p) => p.kwh);
  donutFrom(el, 'consumo_ano1', 'Origem do consumo da Fundação no ano 1', total, 'kWh consumidos', true);
});

dash.draw('g_acum', (el) => {
  const got = FV.ready(el, ['modelo', 'payback_gc']);
  if (!got) return;
  const [modelo, pb] = got;
  FV.lineChart(el, {
    label: 'Cash flow acumulado do investidor e poupança acumulada da Fundação, anos 0 a 25',
    yFmt: FV.F.eurShort,
    tipFmt: FV.F.eur0,
    h: 300,
    refs: [{ x: pb, label: 'Payback investidor' }],
    series: [
      { name: 'Cash flow acumulado do investidor', color: FV.colorAt(0), values: modelo.map((r) => ({ x: Number(r.ano), y: r.cf_gc_acum })) },
      { name: 'Poupança acumulada da Fundação', color: FV.colorAt(1), values: modelo.map((r) => ({ x: Number(r.ano), y: r.poup_acum })) },
    ],
  });
});

dash.draw('g_poup', (el) => {
  const got = FV.ready(el, ['modelo']);
  if (!got) return;
  FV.barChart(el, {
    label: 'Poupança anual da Fundação por origem, anos 1 a 25',
    yFmt: FV.F.eurShort,
    tipFmt: FV.F.eur0,
    tipTitle: FV.F.ano,
    series: [
      { key: 'poup_aut', name: 'Poupança no autoconsumo', color: FV.colorAt(1) },
      { key: 'poup_com', name: 'Poupança na energia da comunidade', color: FV.colorAt(2) },
    ],
    rows: got[0].filter((r) => Number(r.ano) > 0).map((r) => Object.assign({ __cat: Number(r.ano) }, r)),
  });
});

function drawGcHeat(el, metric) {
  const got = FV.ready(el, ['cen_gc', 'premissas']);
  if (!got) return;
  const [cen, prem] = got;
  const pv = (id) => (prem.find((r) => r.id === id) || {}).valor;
  const taxa = pv('p34');
  const capexC = pv('p36');
  const fracC = pv('p44');
  const M = {
    tir: { f: FV.F.pct2, mid: typeof taxa === 'number' ? taxa : 0, name: 'TIR do investidor' },
    val: { f: FV.F.eur0, mid: 0, name: 'VAL à taxa de desconto' },
    cf_acum: { f: FV.F.eur0, mid: 0, name: 'Cash flow acumulado 25 anos' },
    roi: { f: FV.F.pct1, mid: 0, name: 'ROI simples 25 anos' },
  }[metric];
  const xs = Array.from(new Set(cen.map((c) => c.fracao))).sort((a, b) => a - b);
  const ys = Array.from(new Set(cen.map((c) => c.capex_wp))).sort((a, b) => a - b);
  FV.heatmap(el, {
    label: M.name + ' por CAPEX e fração do excedente vendida a membros',
    xs,
    ys,
    xFmt: (v) => FV.F.pctShort(v) + ' a membros',
    yFmt: (v) => FV.F.dec2(v) + ' €/Wp',
    fmt: (v) => (typeof v === 'number' ? M.f(v) : '—'),
    mid: M.mid,
    get: (x, y) => {
      const c = cen.find((r) => r.fracao === x && r.capex_wp === y);
      if (!c) return null;
      return {
        v: c[metric],
        hl: c.capex_wp === capexC && c.fracao === fracC,
        title: c.descricao,
        lines: [
          { text: 'TIR: ' + FV.F.pct2(c.tir) },
          { text: 'VAL: ' + FV.F.eur0(c.val) },
          { text: 'Cash flow acum.: ' + FV.F.eur0(c.cf_acum) },
          { text: 'ROI simples: ' + FV.F.pct1(c.roi) },
        ],
      };
    },
  });
}
dash.draw('g_heat_tir', (el) => drawGcHeat(el, 'tir'));

dash.draw('g_fund', drawFundHbar);
dash.draw('cf_hbar', drawFundHbar);
function drawFundHbar(el) {
  const got = FV.ready(el, ['cen_fund']);
  if (!got) return;
  FV.hbar(el, {
    label: 'Poupança acumulada da Fundação em 25 anos por cenário de indexação',
    fmt: FV.F.eur0,
    barH: 22,
    series: [{ key: 'acum', name: 'Poupança acumulada 25 anos', color: FV.colorAt(1) }],
    rows: got[0].map((r) => ({ __cat: r.descricao, acum: r.acum })),
  });
}

// ---------- Resumo ----------
dash.draw('resumo_tb', (el) => {
  const got = FV.readyTable(el, ['resumo'], 3);
  if (!got) return;
  FV.tbody(el, got[0], [
    { key: 'indicador' },
    { key: 'valor', num: true, f: (v, r) => FV.fmtVal(v, r.unidade) },
    { key: 'unidade' },
  ], 'id', { group: 'secao' });
});

// ---------- Premissas ----------
dash.draw('prem_sec', (sel) => {
  const d = dash.data('premissas');
  const secs = d.status === 'ok' ? Array.from(new Set(d.data.map((r) => r.secao))) : [];
  sel.replaceChildren(new Option('Todas as secções', ''), ...secs.map((s) => new Option(s, s)));
  sel.value = FVS.premSec;
  sel.onchange = () => {
    FVS.premSec = sel.value;
    dash.draw('prem_tb');
  };
});

dash.draw('prem_tb', (el) => {
  const got = FV.readyTable(el, ['premissas'], 4);
  if (!got) return;
  const rows = got[0].filter((r) => !FVS.premSec || r.secao === FVS.premSec);
  FV.tbody(el, rows, [
    { key: 'parametro' },
    { key: 'valor', num: true, link: true, get: (r) => (r.valor !== null && r.valor !== undefined ? r.valor : r.valor_texto), f: (v, r) => FV.fmtVal(v, r.unidade) },
    { key: 'unidade' },
    { key: 'nota', cls: 'fv-note' },
  ], 'id', { group: 'secao' });
});

dash.draw('prem_tar', (el) => {
  const got = FV.ready(el, ['premissas']);
  if (!got) return;
  const p = got[0];
  const pick = (id, name) => {
    const r = p.find((x) => x.id === id) || {};
    return { __cat: name, __title: r.parametro, v: r.valor };
  };
  FV.hbar(el, {
    label: 'Tarifas contratuais e de referência em euros por kWh',
    fmt: FV.F.tar,
    series: [{ key: 'v', name: 'Tarifa', color: FV.colorAt(0) }],
    rows: [pick('p25', 'Energia da UPAC'), pick('p26', 'Outras UPAC'), pick('p27', 'UPAC do mesmo grupo'), pick('p28', 'Membros (CG25.1)'), pick('p29', 'Rede (referência)')],
  });
});

dash.draw('prem_energia', (el) => {
  const got = FV.ready(el, ['premissas']);
  if (!got) return;
  const p = got[0];
  const val = (id) => (p.find((x) => x.id === id) || {}).valor || 0;
  FV.hbar(el, {
    label: 'Balanço energético anual da Proposta V2, em kWh',
    fmt: FV.F.kwh,
    series: [
      { key: 'a', name: 'Autoconsumo da UPAC', color: FV.colorAt(0) },
      { key: 'b', name: 'Energia da comunidade', color: FV.colorAt(2) },
      { key: 'c', name: 'Consumo da rede', color: 'var(--cds-chart-muted)' },
      { key: 'e', name: 'Excedente cedido ao Promotor', color: FV.colorAt(3) },
    ],
    rows: [
      { __cat: 'Consumo da Fundação', a: val('p15'), b: val('p16'), c: val('p17') },
      { __cat: 'Produção da UPAC', a: val('p15'), e: val('p22') },
    ],
  });
});

// ---------- Modelo 25 anos ----------
const MODELO_FMT = {
  degradacao: 'dec4', producao: 'kwh', consumo: 'kwh', autoconsumo: 'kwh', comunidade: 'kwh', rede: 'kwh', excedente: 'kwh',
  tar_gv: 'tar', tar_com: 'tar', tar_rede: 'tar', custo_sem: 'eur0', custo_com: 'eur0', poup_aut: 'eur0', poup_com: 'eur0',
  poup_total: 'eur0', poup_acum: 'eur0', pag_promotor: 'eur0', rec_aut: 'eur0', rec_membros: 'eur0', rec_mercado: 'eur0',
  custos_op: 'eur0', inversor: 'eur0', cf_gc: 'eur0', cf_gc_acum: 'eur0', co2_fe2023: 't2', co2_media5: 't2',
};
const MODELO_KEYS = ['ano'].concat(Object.keys(MODELO_FMT));
const SHORT = { eur0: FV.F.eurShort, kwh: FV.F.short, tar: FV.F.tar4, t2: FV.F.dec1, dec4: FV.F.dec2 };
const TABLE_FMT = { kwh: FV.F.dec2, tar: FV.F.tar4, t2: FV.F.dec2, eur0: FV.F.eur2, dec4: FV.F.dec4 };
function modeloCols() {
  return MODELO_KEYS.map((k) => ({
    key: k,
    num: true,
    f: k === 'ano' ? (v) => String(v) : (v) => (typeof v === 'number' ? (TABLE_FMT[MODELO_FMT[k]] || FV.F.num)(v) : FV.fmt(null, v)),
  }));
}

dash.draw('mod_metric', (el) => {
  const got = FV.ready(el, ['modelo']);
  if (!got) return;
  const k = FVS.modeloMetric;
  const fk = MODELO_FMT[k] || 'num';
  const opt = document.querySelector('#modelo-metric option[value="' + k + '"]');
  const name = opt ? opt.textContent : k;
  FV.barChart(el, {
    label: name + ' por ano, anos 0 a 25',
    yFmt: SHORT[fk] || FV.F.short,
    tipFmt: (v) => FV.fmt(fk, v),
    tipTitle: FV.F.ano,
    series: [{ key: k, name, color: FV.colorAt(0), negColor: 'var(--cds-chart-status-critical)' }],
    rows: got[0].map((r) => Object.assign({ __cat: Number(r.ano) }, r)),
  });
});

dash.draw('mod_energia', (el) => {
  const got = FV.ready(el, ['modelo']);
  if (!got) return;
  FV.barChart(el, {
    label: 'Destino da produção FV por ano, em kWh',
    yFmt: FV.F.short,
    tipFmt: FV.F.kwh,
    tipTitle: FV.F.ano,
    series: [
      { key: 'autoconsumo', name: 'Autoconsumo da Fundação', color: FV.colorAt(0) },
      { key: 'excedente', name: 'Excedente cedido ao Promotor', color: 'var(--cds-chart-muted)' },
    ],
    rows: got[0].filter((r) => Number(r.ano) > 0).map((r) => Object.assign({ __cat: Number(r.ano) }, r)),
  });
});

dash.draw('mod_custos', (el) => {
  const got = FV.ready(el, ['modelo']);
  if (!got) return;
  const rows = got[0].filter((r) => Number(r.ano) > 0);
  FV.lineChart(el, {
    label: 'Custo anual da energia da Fundação sem e com o projeto',
    yFmt: FV.F.eurShort,
    tipFmt: FV.F.eur0,
    h: 260,
    series: [
      { name: 'Custo sem projeto', color: FV.colorAt(3), values: rows.map((r) => ({ x: Number(r.ano), y: r.custo_sem })) },
      { name: 'Custo com projeto', color: FV.colorAt(0), values: rows.map((r) => ({ x: Number(r.ano), y: r.custo_com })) },
      { name: 'Pagamentos ao Promotor', color: FV.colorAt(4), dash: '5 4', values: rows.map((r) => ({ x: Number(r.ano), y: r.pag_promotor })) },
    ],
  });
});

dash.draw('mod_fluxos', (el) => {
  const got = FV.ready(el, ['modelo']);
  if (!got) return;
  FV.barChart(el, {
    label: 'Receitas e custos anuais do investidor (proxy Greenvolt)',
    yFmt: FV.F.eurShort,
    tipFmt: FV.F.eur0,
    tipTitle: FV.F.ano,
    series: [
      { key: 'rec_aut', name: 'Receita — autoconsumo Fundação', color: FV.colorAt(0) },
      { key: 'rec_membros', name: 'Receita — excedente a membros', color: FV.colorAt(2) },
      { key: 'rec_mercado', name: 'Receita — excedente ao mercado', color: FV.colorAt(5) },
      { key: 'op_neg', name: 'Custos operacionais', color: FV.colorAt(3) },
      { key: 'inv_neg', name: 'Substituição do inversor', color: 'var(--cds-chart-status-critical)' },
    ],
    rows: got[0].filter((r) => Number(r.ano) > 0).map((r) => ({
      __cat: Number(r.ano), rec_aut: r.rec_aut, rec_membros: r.rec_membros, rec_mercado: r.rec_mercado, op_neg: -r.custos_op, inv_neg: -r.inversor,
    })),
  });
});

dash.draw('mod_co2', (el) => {
  const got = FV.ready(el, ['modelo']);
  if (!got) return;
  const rows = got[0].filter((r) => Number(r.ano) > 0);
  FV.lineChart(el, {
    label: 'CO2e evitado por ano segundo dois fatores de emissão',
    yFmt: FV.F.dec1,
    tipFmt: FV.F.t2,
    h: 240,
    series: [
      { name: 'FE APA 2023', color: FV.colorAt(0), values: rows.map((r) => ({ x: Number(r.ano), y: r.co2_fe2023 })) },
      { name: 'Média APA 2019–2023', color: FV.colorAt(1), values: rows.map((r) => ({ x: Number(r.ano), y: r.co2_media5 })) },
    ],
  });
});

dash.draw('mod_tb', (el) => {
  const got = FV.readyTable(el, ['modelo'], MODELO_KEYS.length);
  if (!got) return;
  FV.tbody(el, got[0], modeloCols(), 'ano', { rowClass: (r) => (r.cf_gc < 0 && Number(r.ano) > 0 ? 'fv-row-warn' : '') });
});
dash.draw('mod_tot_tb', (el) => {
  const got = FV.readyTable(el, ['modelo_total'], MODELO_KEYS.length);
  if (!got) return;
  FV.tbody(el, got[0], modeloCols(), 'ano');
});

// ---------- Cenários do investidor ----------
dash.draw('cen_heat', (el) => drawGcHeat(el, FVS.cenMetric));

dash.draw('cen_lines', (el) => {
  const got = FV.ready(el, ['cen_gc_acum', 'cen_gc']);
  if (!got) return;
  const [acum, cen] = got;
  const capex = Number(FVS.cenCapex);
  const list = cen.filter((c) => c.capex_wp === capex).sort((a, b) => a.fracao - b.fracao);
  FV.lineChart(el, {
    label: 'Cash flow acumulado do investidor por fração do excedente vendida a membros, CAPEX ' + FV.F.dec2(capex) + ' €/Wp',
    yFmt: FV.F.eurShort,
    tipFmt: FV.F.eur0,
    h: 300,
    series: list.map((c, i) => ({
      name: FV.F.pctShort(c.fracao) + ' do excedente a membros',
      color: FV.colorAt(i),
      values: acum.filter((a) => a.id === c.id).map((a) => ({ x: a.ano, y: a.acum })),
    })),
  });
});

dash.draw('cen_tb', (el) => {
  const got = FV.readyTable(el, ['cen_gc'], 9);
  if (!got) return;
  FV.tbody(el, got[0], [
    { key: 'capex_wp', num: true, fmt: 'dec2' },
    { key: 'fracao', num: true, fmt: 'pctShort' },
    { key: 'descricao' },
    { key: 'tir', num: true, fmt: 'pct2' },
    { key: 'val', num: true, fmt: 'eur2' },
    { key: 'cf_acum', num: true, fmt: 'eur2' },
    { key: 'receita', num: true, fmt: 'eur2' },
    { key: 'custos', num: true, fmt: 'eur2' },
    { key: 'roi', num: true, fmt: 'pct2' },
  ], 'id', { rowClass: (r) => (r.capex_wp === 1 && r.fracao === 0.5 ? 'fv-row-hl' : '') });
});

dash.draw('cen_flux_tb', (el) => {
  const got = FV.readyTable(el, ['cen_gc'], 27);
  if (!got) return;
  const cols = [{ key: 'descricao', cls: 'fv-sticky' }];
  for (let y = 0; y <= 25; y++) cols.push({ key: 'ano_' + y, num: true, fmt: 'eur2' });
  FV.tbody(el, got[0], cols, 'id');
});

// ---------- Cenários da Fundação ----------
dash.draw('cf_lines', (el) => {
  const got = FV.ready(el, ['cen_fund']);
  if (!got) return;
  FV.lineChart(el, {
    label: 'Poupança anual da Fundação por cenário de indexação, anos 1 a 25',
    yFmt: FV.F.eurShort,
    tipFmt: FV.F.eur0,
    h: 320,
    series: got[0].map((c, i) => {
      const values = [];
      for (let y = 1; y <= 25; y++) values.push({ x: y, y: c['ano_' + y] });
      return { name: c.descricao, color: FV.colorAt(i), values };
    }),
  });
});

dash.draw('cf_tb', (el) => {
  const got = FV.readyTable(el, ['cen_fund'], 8);
  if (!got) return;
  FV.tbody(el, got[0], [
    { key: 'rede', num: true, fmt: 'pctShort' },
    { key: 'ipc', num: true, fmt: 'pctShort' },
    { key: 'acresc', num: true, fmt: 'dec2' },
    { key: 'descricao' },
    { key: 'acum', num: true, fmt: 'eur2' },
    { key: 'media', num: true, fmt: 'eur2' },
    { key: 'val', num: true, fmt: 'eur2' },
    { key: 'ano1', num: true, fmt: 'eur2' },
  ], 'id', { rowClass: (r) => (r.id === 'f1' ? 'fv-row-hl' : '') });
});

dash.draw('cf_flux_tb', (el) => {
  const got = FV.readyTable(el, ['cen_fund'], 26);
  if (!got) return;
  const cols = [{ key: 'descricao', cls: 'fv-sticky' }];
  for (let y = 1; y <= 25; y++) cols.push({ key: 'ano_' + y, num: true, fmt: 'eur2' });
  FV.tbody(el, got[0], cols, 'id');
});

// ---------- Tarifas ----------
dash.draw('tar_lines', (el) => {
  const got = FV.ready(el, ['tarifas']);
  if (!got) return;
  const rows = got[0];
  const anos = rows.map((r) => Number(r.ano));
  const s = (k, name, i, dashArr) => ({ name, color: FV.colorAt(i), dash: dashArr, values: rows.map((r) => ({ x: Number(r.ano), y: r[k] })) });
  FV.lineChart(el, {
    label: 'Projeção das tarifas por pressuposto de indexação, em euros por kWh',
    yFmt: FV.F.tar4,
    tipFmt: FV.F.tar,
    zero: false,
    xTicks: anos,
    h: 320,
    series: [
      s('gv1', 'Greenvolt — IPC 1%', 0),
      s('gv2', 'Greenvolt — IPC 2%', 0, '5 4'),
      s('gv3', 'Greenvolt — IPC 3%', 0, '2 3'),
      s('com1', 'Comunidade — IPC 1%', 2),
      s('rede3', 'Rede — 3%', 3),
      s('rede2', 'Rede — 2%', 3, '5 4'),
    ],
  });
});

dash.draw('tar_dif', (el) => {
  const got = FV.ready(el, ['tarifas']);
  if (!got) return;
  const rows = got[0];
  FV.lineChart(el, {
    label: 'Diferencial entre a tarifa da rede e a tarifa Greenvolt, em euros por kWh',
    yFmt: FV.F.tar4,
    tipFmt: FV.F.tar,
    xTicks: rows.map((r) => Number(r.ano)),
    h: 240,
    series: [
      { name: 'Rede 3% / IPC 1% (proposta)', color: FV.colorAt(1), values: rows.map((r) => ({ x: Number(r.ano), y: r.dif31 })) },
      { name: 'Indexação igual 2% / 2%', color: FV.colorAt(0), values: rows.map((r) => ({ x: Number(r.ano), y: r.dif22 })) },
    ],
  });
});

dash.draw('tar_tb', (el) => {
  const got = FV.readyTable(el, ['tarifas'], 9);
  if (!got) return;
  const cols = [{ key: 'ano', num: true, f: (v) => String(v) }];
  ['gv1', 'com1', 'rede3', 'dif31', 'rede2', 'gv2', 'dif22', 'gv3'].forEach((k) => cols.push({ key: k, num: true, fmt: 'tar4' }));
  FV.tbody(el, got[0], cols, 'ano');
});

// ---------- Verificação da proposta ----------
const ESTADO_COLOR = {
  Coerente: 'var(--color-ok)', Incongruente: 'var(--cds-chart-status-critical)', 'Não reproduzível': 'var(--color-warn)',
  'Omissão': 'var(--fv-c4, #8b5d7d)', 'A demonstrar': 'var(--cds-chart-muted)', 'A clarificar': 'var(--cds-chart-muted)', 'Não indicado': 'var(--cds-chart-muted)',
};
dash.draw('ver_chart', (el) => {
  const got = FV.ready(el, ['verif_estado']);
  if (!got) return;
  const rows = got[0].filter((r) => r.estado !== 'Total');
  FV.hbar(el, {
    label: 'Pontos verificados por estado',
    fmt: FV.F.int,
    barH: 22,
    series: rows.map((r) => ({ key: r.estado, name: r.estado, color: ESTADO_COLOR[r.estado] || 'var(--cds-chart-muted)' })),
    rows: rows.map((r) => ({ __cat: r.estado, [r.estado]: r.n })),
  });
});

dash.draw('ver_estado', (sel) => {
  const d = dash.data('verificacao');
  const vals = d.status === 'ok' ? Array.from(new Set(d.data.map((r) => estadoGrupo(r.estado)))) : [];
  vals.sort((a, b) => ESTADOS.indexOf(a) - ESTADOS.indexOf(b));
  sel.replaceChildren(new Option('Todos os estados', ''), ...vals.map((v) => new Option(v, v)));
  sel.value = FVS.verifEstado;
  sel.onchange = () => {
    FVS.verifEstado = sel.value;
    dash.draw('ver_tb');
  };
});

dash.draw('ver_tb', (el) => {
  const got = FV.readyTable(el, ['verificacao'], 7);
  if (!got) return;
  const rows = got[0].filter((r) => !FVS.verifEstado || estadoGrupo(r.estado) === FVS.verifEstado);
  FV.tbody(el, rows, [
    { key: 'n', num: true, f: (v) => String(v) },
    { key: 'item' },
    { key: 'proposta', num: true, f: (v) => FV.fmt(null, v) },
    { key: 'verificado', num: true, f: (v) => FV.fmt(null, v) },
    { key: 'diferenca', num: true, f: (v) => FV.fmt(null, v) },
    { key: 'metodo', cls: 'fv-note' },
    { key: 'estado', cls: 'fv-crit' },
  ], 'n', {
    rowClass: (r) => {
      const g = estadoGrupo(r.estado);
      return g === 'Incongruente' ? 'crit-1' : g === 'Coerente' ? 'st-ok' : 'crit-2';
    },
  });
});

dash.draw('evo_tb', (el) => {
  const got = FV.readyTable(el, ['evolucao'], 5);
  if (!got) return;
  FV.tbody(el, got[0], [
    { key: 'parametro' },
    { key: 'v1', num: true, f: (v) => (typeof v === 'number' && v < 1 ? FV.F.pct2(v) : FV.fmt(null, v)) },
    { key: 'v2', num: true, f: (v) => (typeof v === 'number' && v < 1 ? FV.F.pct2(v) : FV.fmt(null, v)) },
    { key: 'variacao', num: true, f: (v) => (typeof v === 'number' ? (v > 0 ? '+' : '') + FV.F.pct1(v) : FV.fmt(null, v)) },
    { key: 'nota', cls: 'fv-note' },
  ], 'id');
});

// ---------- Opção de compra ----------
dash.draw('op_lines', (el) => {
  const got = FV.ready(el, ['opcao']);
  if (!got) return;
  const rows = got[0];
  FV.lineChart(el, {
    label: 'Valor compensatório e de opção de compra por ano: Anexo V do Contrato e Proposta V2',
    yFmt: FV.F.eurShort,
    tipFmt: (v) => (typeof v === 'number' ? FV.F.eur0(v) : '—'),
    h: 300,
    series: [
      { name: 'Anexo V — valor compensatório', color: FV.colorAt(3), values: rows.map((r) => ({ x: Number(r.ano), y: r.anexo_comp })) },
      { name: 'Proposta V2 — valor compensatório', color: FV.colorAt(0), dash: '5 4', values: rows.map((r) => ({ x: Number(r.ano), y: r.prop_comp })) },
      { name: 'Valor atual dos benefícios restantes', color: FV.colorAt(2), values: rows.map((r) => ({ x: Number(r.ano), y: r.va_benef })) },
    ],
  });
});

dash.draw('op_bar', (el) => {
  const got = FV.ready(el, ['opcao']);
  if (!got) return;
  FV.barChart(el, {
    label: 'Valor atual dos benefícios menos o preço de opção, anos 5 a 25',
    yFmt: FV.F.eurShort,
    tipFmt: FV.F.eur0,
    tipTitle: FV.F.ano,
    h: 240,
    series: [{ key: 'va_menos_preco', name: 'Valor atual − preço de opção', color: 'var(--color-ok)', negColor: 'var(--cds-chart-status-critical)' }],
    rows: got[0].filter((r) => typeof r.va_menos_preco === 'number').map((r) => ({ __cat: Number(r.ano), va_menos_preco: r.va_menos_preco })),
  });
});

dash.draw('op_tb', (el) => {
  const got = FV.readyTable(el, ['opcao'], 11);
  if (!got) return;
  FV.tbody(el, got[0], [
    { key: 'ano', num: true, f: (v) => String(v) },
    { key: 'anexo_comp', num: true, fmt: 'eur0' },
    { key: 'anexo_opcao', num: true, fmt: 'eur0' },
    { key: 'prop_comp', num: true, fmt: 'eur0' },
    { key: 'prop_opcao', num: true, fmt: 'eur0' },
    { key: 'dif', num: true, get: (r) => (typeof r.dif === 'number' ? r.dif : r.nota), f: (v) => (typeof v === 'number' ? FV.F.eur0(v) : FV.fmt(null, v)) },
    { key: 'dif_pct', num: true, fmt: 'pct2' },
    { key: 'beneficio', num: true, fmt: 'eur2' },
    { key: 'va_benef', num: true, fmt: 'eur2' },
    { key: 'va_menos_preco', num: true, fmt: 'eur2' },
    { key: 'leitura' },
  ], 'ano', { rowClass: (r) => (typeof r.va_menos_preco === 'number' && r.va_menos_preco > 0 ? 'st-ok' : '') });
});

// ---------- Análise do contrato ----------
const NIVEL_COLOR = { Alto: 'var(--cds-chart-status-critical)', 'Médio': 'var(--color-warn)', Baixo: 'var(--cds-chart-muted)' };
dash.draw('ct_chart', (el) => {
  const got = FV.ready(el, ['contrato_nivel']);
  if (!got) return;
  const rows = got[0].filter((r) => r.nivel !== 'Total');
  FV.hbar(el, {
    label: 'Número de cláusulas por nível de risco para a Fundação',
    fmt: FV.F.int,
    barH: 22,
    series: rows.map((r) => ({ key: r.nivel, name: r.nivel, color: NIVEL_COLOR[r.nivel] })),
    rows: rows.map((r) => ({ __cat: 'Risco ' + r.nivel.toLowerCase(), [r.nivel]: r.n })),
  });
});

dash.draw('ct_nivel', (sel) => {
  sel.replaceChildren(new Option('Todos os níveis', ''), ...NIVEIS.map((v) => new Option('Risco ' + v.toLowerCase(), v)));
  sel.value = FVS.contratoNivel;
  sel.onchange = () => {
    FVS.contratoNivel = sel.value;
    dash.draw('ct_tb');
  };
});

dash.draw('ct_tb', (el) => {
  const got = FV.readyTable(el, ['contrato'], 7);
  if (!got) return;
  const rows = got[0].filter((r) => !FVS.contratoNivel || r.nivel === FVS.contratoNivel);
  FV.tbody(el, rows, [
    { key: 'n', num: true, f: (v) => String(v) },
    { key: 'clausula' },
    { key: 'tema' },
    { key: 'estabelece', cls: 'fv-note' },
    { key: 'risco', cls: 'fv-note' },
    { key: 'nivel', cls: 'fv-crit' },
    { key: 'recomendacao', cls: 'fv-note' },
  ], 'n', { rowClass: (r) => 'crit-' + (NIVEIS.indexOf(r.nivel) + 1) });
});

// ---------- Diligência ----------
const CRIT = ['Crítica', 'Alta', 'Média'];
const CRIT_COLOR = { 'Crítica': 'var(--cds-chart-status-critical)', Alta: 'var(--color-warn)', 'Média': 'var(--cds-chart-muted)' };

dash.draw('dil_crit', (sel) => {
  const d = dash.data('diligencia');
  const vals = d.status === 'ok' ? Array.from(new Set(d.data.map((r) => r.criticidade))) : [];
  vals.sort((a, b) => CRIT.indexOf(a) - CRIT.indexOf(b));
  sel.replaceChildren(new Option('Todas as criticidades', ''), ...vals.map((v) => new Option(v, v)));
  sel.value = FVS.dilCrit;
  sel.onchange = () => {
    FVS.dilCrit = sel.value;
    dash.draw('dil_tb');
  };
});

dash.draw('dil_area', (sel) => {
  const d = dash.data('diligencia');
  const vals = d.status === 'ok' ? Array.from(new Set(d.data.map((r) => r.area))) : [];
  sel.replaceChildren(new Option('Todas as áreas', ''), ...vals.map((v) => new Option(v, v)));
  sel.value = FVS.dilArea;
  sel.onchange = () => {
    FVS.dilArea = sel.value;
    dash.draw('dil_tb');
  };
});

dash.draw('dil_chart', (el) => {
  const got = FV.ready(el, ['dil_contagem']);
  if (!got) return;
  const cnt = got[0];
  const areas = Array.from(new Set(cnt.map((c) => c.area)));
  const rows = areas.map((a) => {
    const r = { __cat: a };
    CRIT.forEach((c) => {
      const m = cnt.find((x) => x.area === a && x.criticidade === c);
      r[c] = m ? m.n : 0;
    });
    return r;
  }).sort((a, b) => d3.sum(CRIT, (c) => b[c]) - d3.sum(CRIT, (c) => a[c]));
  FV.hbar(el, {
    label: 'Número de verificações de diligência por área e criticidade',
    fmt: FV.F.int,
    barH: 22,
    series: CRIT.map((c) => ({ key: c, name: c, color: CRIT_COLOR[c] })),
    rows,
  });
});

dash.draw('dil_tb', (el) => {
  const got = FV.readyTable(el, ['diligencia'], 6);
  if (!got) return;
  const rows = got[0].filter((r) => (!FVS.dilCrit || r.criticidade === FVS.dilCrit) && (!FVS.dilArea || r.area === FVS.dilArea));
  FV.tbody(el, rows, [
    { key: 'n', num: true, f: (v) => String(v) },
    { key: 'area' },
    { key: 'verificacao' },
    { key: 'responsavel' },
    { key: 'criticidade', cls: 'fv-crit' },
    { key: 'criterio', cls: 'fv-note' },
  ], 'n', { rowClass: (r) => 'crit-' + (CRIT.indexOf(r.criticidade) + 1) });
});

// ---------- Tabela anual 25 anos ----------
const ANUAL_KEYS = ['ano', 'tar_gv', 'autoconsumo', 'poup_aut', 'tar_com', 'comunidade', 'poup_com', 'tar_rede', 'rede', 'producao', 'excedente', 'poup_total', 'poup_acum'];
function anualCols() {
  return ANUAL_KEYS.map((k) => ({
    key: k,
    num: true,
    f: (v) => {
      if (k === 'ano' || typeof v !== 'number') return FV.fmt(null, v);
      if (k.indexOf('tar_') === 0) return FV.F.tar4(v);
      if (k.indexOf('poup_') === 0) return FV.F.eur2(v);
      return FV.F.dec2(v);
    },
  }));
}

const ANUAL_MINIS = [
  ['producao', 'Produção FV em 25 anos', 'kwh'],
  ['autoconsumo', 'Autoconsumo da UPAC', 'kwh'],
  ['comunidade', 'Energia da comunidade', 'kwh'],
  ['rede', 'Consumo da rede', 'kwh'],
  ['excedente', 'Excedente cedido ao Promotor', 'kwh'],
  ['poup_aut', 'Poupança no autoconsumo', 'eur0'],
  ['poup_com', 'Poupança na energia da comunidade', 'eur0'],
  ['poup_total', 'Poupança total da Fundação', 'eur0'],
];
dash.draw('an_ind', (el) => {
  const got = FV.ready(el, ['anual_total']);
  if (!got) return;
  const t = got[0][0] || {};
  el.replaceChildren();
  ANUAL_MINIS.forEach(([k, label, f]) => {
    const card = document.createElement('div');
    card.className = 'fv-mini';
    const l = document.createElement('div');
    l.className = 'fv-kpi-l';
    l.textContent = label;
    const v = document.createElement('div');
    v.className = 'fv-mini-v';
    v.textContent = FV.fmt(f, t[k]);
    card.append(l, v);
    el.append(card);
  });
});

dash.draw('an_poup', (el) => {
  const got = FV.ready(el, ['anual']);
  if (!got) return;
  FV.barChart(el, {
    label: 'Poupança anual da Fundação por origem, anos 1 a 25',
    yFmt: FV.F.eurShort,
    tipFmt: FV.F.eur0,
    tipTitle: FV.F.ano,
    series: [
      { key: 'poup_aut', name: 'Poupança no autoconsumo', color: FV.colorAt(1) },
      { key: 'poup_com', name: 'Poupança na energia da comunidade', color: FV.colorAt(2) },
    ],
    rows: got[0].map((r) => Object.assign({ __cat: Number(r.ano) }, r)),
  });
});

dash.draw('an_energia', (el) => {
  const got = FV.ready(el, ['anual']);
  if (!got) return;
  const rows = got[0];
  const s = (key, name, i, dashArr) => ({ name, color: i === null ? 'var(--cds-chart-muted)' : FV.colorAt(i), dash: dashArr, values: rows.map((r) => ({ x: Number(r.ano), y: r[key] })) });
  FV.lineChart(el, {
    label: 'Fluxos de energia anuais, em kWh',
    yFmt: FV.F.short,
    tipFmt: FV.F.kwh,
    h: 300,
    series: [
      s('producao', 'Produção FV', 0),
      s('excedente', 'Excedente cedido', null, '5 4'),
      s('autoconsumo', 'Autoconsumo da UPAC', 1),
      s('rede', 'Consumo da rede', 3),
      s('comunidade', 'Energia da comunidade', 2),
    ],
  });
});

dash.draw('an_tar', (el) => {
  const got = FV.ready(el, ['anual']);
  if (!got) return;
  const rows = got[0];
  FV.lineChart(el, {
    label: 'Tarifas por ano, em euros por kWh',
    yFmt: FV.F.tar4,
    tipFmt: FV.F.tar,
    zero: false,
    h: 260,
    series: [
      { name: 'Tarifa Greenvolt', color: FV.colorAt(0), values: rows.map((r) => ({ x: Number(r.ano), y: r.tar_gv })) },
      { name: 'Tarifa comunidade', color: FV.colorAt(2), values: rows.map((r) => ({ x: Number(r.ano), y: r.tar_com })) },
      { name: 'Tarifa rede', color: FV.colorAt(3), values: rows.map((r) => ({ x: Number(r.ano), y: r.tar_rede })) },
    ],
  });
});

dash.draw('an_tb', (el) => {
  const got = FV.readyTable(el, ['anual'], 13);
  if (!got) return;
  FV.tbody(el, got[0], anualCols(), 'ano');
});
dash.draw('an_tot_tb', (el) => {
  const got = FV.readyTable(el, ['anual_total'], 13);
  if (!got) return;
  FV.tbody(el, got[0], anualCols(), 'ano');
});

// ---------- Tabs, controls and printing (listeners only) ----------
(function () {
  const tabs = Array.from(document.querySelectorAll('.fv-tab'));
  const secs = Array.from(document.querySelectorAll('.fv-sec'));
  function open(id, setLink) {
    if (!secs.some((s) => s.id === id)) return;
    secs.forEach((s) => (s.hidden = s.id !== id));
    tabs.forEach((t) => t.setAttribute('aria-selected', t.getAttribute('data-tab') === id ? 'true' : 'false'));
    if (setLink && dash.setLink) dash.setLink(id);
  }
  tabs.forEach((t) => t.addEventListener('click', () => open(t.getAttribute('data-tab'), true)));
  const h = (location.hash || '').replace('#', '');
  if (h) open(h, false);

  const bind = (sel, key, draws) => {
    document.querySelectorAll(sel).forEach((s) => {
      s.value = FVS[key];
      s.addEventListener('change', () => {
        FVS[key] = s.value;
        draws.forEach((d) => dash.draw(d));
      });
    });
  };
  bind('#modelo-metric', 'modeloMetric', ['mod_metric']);
  bind('#cen-metric', 'cenMetric', ['cen_heat']);
  bind('#cen-capex', 'cenCapex', ['cen_lines']);

  let before = null;
  window.addEventListener('beforeprint', () => {
    if (before) return;
    before = secs.map((s) => s.hidden);
    secs.forEach((s) => (s.hidden = false));
  });
  window.addEventListener('afterprint', () => {
    if (!before) return;
    secs.forEach((s, i) => (s.hidden = before[i]));
    before = null;
  });
})();
