// Relatório V03 — drawings. Values come from "tabelas" (the report's tables, cell by cell), text from "texto",
// the investor's cash flows from "cf_investidor" (Excel V03, Cenarios_GC) and the mind map outline from "mindmap".
window.FVD = { incl: 'c3', tarIdx: 'prop', sens: 'c2', anexo: 'energia', poup: 'c2', capex: '1' };
// Table numbers in the "tabelas" dataset
const TB = { bal: 3, incl: 8, tar: [13, 14, 15], sens: 17, poup: 18, cieg: 19, co2: 20, opc: 21, risco: 23, anexo: 27 };

// "193.738,00 kWh" → 193738 ; "5,94%" → 0.0594 ; "−846,66 €" → -846.66
window.ptNum = function (s) {
  if (s == null) return null;
  const t = String(s).replace(/−/g, '-');
  const m = t.match(/-?\d[\d.]*(,\d+)?/);
  if (!m) return null;
  let v = Number(m[0].replace(/\./g, '').replace(',', '.'));
  if (/%/.test(t.slice(m.index + m[0].length, m.index + m[0].length + 3))) v = v / 100;
  return Number.isFinite(v) ? v : null;
};
const ptNum = window.ptNum;
function tab(rows, n) {
  return rows.filter((r) => Number(r.tabela) === n).sort((a, b) => Number(a.linha) - Number(b.linha));
}
const isYear = (r) => /^\d+$/.test(String(r.c0).trim());

// Number of contract clauses per risk level (Tabela 23, column "Nível")
dash.calc('niveis_risco', {
  title: 'Cláusulas por nível de risco',
  description: 'Contagem das cláusulas da matriz de risco do Contrato (Tabela 23) por nível.',
  inputs: ['tabelas'],
  fn: (tabelas) => ['Alto', 'Médio', 'Baixo'].map((nivel) => ({
    nivel,
    clausulas: tabelas.filter((r) => Number(r.tabela) === 23 && String(r.c2).trim() === nivel).length,
  })),
});

// ---------- generic tables ----------
dash.draw('tab', (el) => {
  const n = Number(el.getAttribute('data-tab'));
  const table = el.closest('table');
  const ncols = table ? table.querySelectorAll('thead th').length : 1;
  const got = FV.readyTable(el, ['tabelas'], ncols);
  if (!got) return;
  const cols = [];
  for (let c = 0; c < ncols; c++) cols.push({ key: 'c' + c, f: (v) => (v == null ? '' : String(v)) });
  FV.tbody(el, tab(got[0], n), cols, 'id');
});

// ---------- single cells (KPI cards) ----------
dash.draw('cell', (el) => {
  const d = dash.data('tabelas');
  if (d.status !== 'ok') { el.textContent = '—'; return; }
  const id = (el.getAttribute('data-where') || '').replace(/^id=/, '');
  const f = el.getAttribute('data-field') || 'c1';
  const r = d.data.find((x) => x.id === id);
  el.textContent = r && r[f] != null ? String(r[f]) : '—';
});

// ---------- report text (paragraphs, notes, lists and highlighted boxes) ----------
function putText(node, text) {
  String(text || '').split('\n').forEach((line, i) => {
    if (i) node.append(document.createElement('br'));
    line.split(/(https?:\/\/[^\s<>"]+)/).forEach((part) => {
      if (/^https?:\/\//.test(part)) {
        const link = document.createElement('a');
        link.href = part;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = part;
        node.append(link);
      } else if (part) node.append(document.createTextNode(part));
    });
  });
}
dash.draw('txt', (el) => {
  const d = dash.data('texto');
  if (d.status !== 'ok') { el.textContent = '—'; return; }
  const sec = el.getAttribute('data-sec');
  const a = Number(el.getAttribute('data-from'));
  const b = Number(el.getAttribute('data-to'));
  const rows = d.data.filter((r) => r.secao === sec && Number(r.ordem) >= a && Number(r.ordem) <= b).sort((x, y) => Number(x.ordem) - Number(y.ordem));
  el.replaceChildren();
  let list = null;
  rows.forEach((r) => {
    if (r.tipo === 'ul' || r.tipo === 'ol') {
      if (!list || list.tagName.toLowerCase() !== r.tipo) {
        list = document.createElement(r.tipo);
        list.className = 'fv-doc-list';
        el.append(list);
      }
      const li = document.createElement('li');
      putText(li, r.texto);
      list.append(li);
      return;
    }
    list = null;
    if (r.tipo === 'callout') {
      const box = document.createElement('aside');
      box.className = 'fv-callout';
      const lines = String(r.texto || '').split('\n').map((s) => s.trim()).filter(Boolean);
      const h = document.createElement('div');
      h.className = 'fv-callout-h';
      h.textContent = lines.shift() || '';
      box.append(h);
      lines.forEach((l) => {
        const p = document.createElement('p');
        putText(p, l);
        box.append(p);
      });
      el.append(box);
      return;
    }
    const p = document.createElement('p');
    p.className = r.tipo === 'nota' ? 'fv-note' : r.tipo === 'li2' ? 'fv-p fv-ind' : r.tipo === 'tit' ? 'fv-p fv-tit' : r.tipo === 'url' ? 'fv-p fv-ind fv-url' : 'fv-p';
    putText(p, r.texto);
    el.append(p);
  });
});

// ---------- Cap. 4 — Figura 1, balanço energético do ano 1 ----------
dash.draw('ch_balanco', (el) => {
  const got = FV.ready(el, ['tabelas']);
  if (!got) return;
  const t = tab(got[0], TB.bal);
  const prod = t.find((r) => /^Produção/.test(r.c0));
  const auto = t.find((r) => /^Autoconsumo/.test(r.c0));
  const exc = t.find((r) => /^Excedente/.test(r.c0));
  const com = t.find((r) => /comunidade/.test(r.c0));
  const rede = t.find((r) => /rede/.test(r.c0));
  const cons = t.find((r) => /^Consumo total/.test(r.c0));
  el.replaceChildren();
  const grid = d3.select(el).append('div').attr('class', 'fv-two');
  const a = grid.append('div');
  const b = grid.append('div');
  a.append('div').attr('class', 'fv-mini-h').text('Destino da produção da UPAC');
  b.append('div').attr('class', 'fv-mini-h').text('Origem do consumo da Fundação');
  const P = ptNum(prod && prod.c1) || 1;
  const C = ptNum(cons && cons.c1) || 1;
  FV.donut(a.append('div').node(), {
    label: 'Destino da produção fotovoltaica do ano 1',
    fmt: FV.F.kwh,
    center: FV.F.short(P),
    centerSub: 'kWh produzidos',
    items: [auto, exc].filter(Boolean).map((r, i) => ({ name: r.c0, value: ptNum(r.c1) || 0, color: i ? 'var(--cds-chart-muted)' : FV.colorAt(0), sub: FV.F.pct1((ptNum(r.c1) || 0) / P) })),
  });
  FV.donut(b.append('div').node(), {
    label: 'Origem do consumo da Fundação no ano 1',
    fmt: FV.F.kwh,
    center: FV.F.short(C),
    centerSub: 'kWh consumidos',
    items: [auto, com, rede].filter(Boolean).map((r, i) => ({ name: r.c0, value: ptNum(r.c1) || 0, color: FV.colorAt(i === 0 ? 0 : i + 1), sub: FV.F.pct1((ptNum(r.c1) || 0) / C) })),
  });
});

// ---------- Cap. 6 — Figura 2, projeção física (Anexo A) ----------
dash.draw('ch_producao', (el) => {
  const got = FV.ready(el, ['tabelas']);
  if (!got) return;
  const t = tab(got[0], TB.anexo).filter(isYear);
  const ser = [['c9', 'Produção FV'], ['c10', 'Excedente cedido'], ['c2', 'Autoconsumo UPAC'], ['c8', 'Consumo da rede'], ['c5', 'Energia da comunidade']];
  FV.lineChart(el, {
    label: 'Produção, excedente, autoconsumo, rede e comunidade, anos 1 a 25',
    yFmt: FV.F.short,
    tipFmt: FV.F.kwh,
    tipTitle: FV.F.ano,
    h: 300,
    series: ser.map(([k, nm], i) => ({ name: nm, color: FV.colorAt(i), values: t.map((r) => ({ x: ptNum(r.c0), y: ptNum(r[k]) })) })),
  });
});

// ---------- Cap. 6 — Figura 3, inclinação ----------
dash.draw('ch_inclinacao', (el) => {
  const got = FV.ready(el, ['tabelas']);
  if (!got) return;
  const c = FVD.incl;
  const t = tab(got[0], TB.incl).filter((r) => /^[AB] /.test(r.c0));
  const lbl = { c3: 'Ano 1', c4: 'Ano 25', c5: 'Total 25 anos' }[c];
  FV.hbar(el, {
    label: 'Produção por cenário de inclinação, ' + lbl,
    fmt: (v) => FV.F.dec1(v) + ' MWh',
    series: [{ key: 'v', name: lbl, color: FV.colorAt(0) }],
    rows: t.map((r) => ({ __cat: r.c0 + ' (' + r.c1 + ')', __title: r.c0 + ' — perda ' + r.c2, v: ptNum(r[c]) })),
  });
});

// ---------- Cap. 7 — Figura 4, tarifas ----------
dash.draw('ch_tarifas', (el) => {
  const got = FV.ready(el, ['tabelas']);
  if (!got) return;
  const c = FVD.tarIdx;
  const names = ['Greenvolt (autoconsumo)', 'Comunidade (outras UPAC)', 'Rede de referência'];
  let series;
  if (c === 'prop') {
    const t = tab(got[0], TB.anexo).filter(isYear);
    series = [['c1', 0], ['c4', 1], ['c7', 2]].map(([k, i]) => ({ name: names[i], color: FV.colorAt(i), values: t.map((r) => ({ x: ptNum(r.c0), y: ptNum(r[k]) })) }));
  } else {
    series = TB.tar.map((n, i) => ({ name: names[i], color: FV.colorAt(i), values: tab(got[0], n).map((r) => ({ x: ptNum(r.c0), y: ptNum(r[c]) })) }));
  }
  FV.lineChart(el, {
    label: 'Tarifas unitárias por ano no cenário escolhido',
    yFmt: FV.F.tar4,
    tipFmt: FV.F.tar,
    tipTitle: FV.F.ano,
    zero: false,
    series,
  });
});

// ---------- Cap. 8 — Figura 5, cash flow acumulado do investidor ----------
dash.draw('ch_cf', (el) => {
  const got = FV.ready(el, ['cf_investidor']);
  if (!got) return;
  const cap = Number(FVD.capex);
  const rows = got[0].filter((r) => Math.abs(Number(r.capex_eur_wp) - cap) < 1e-9);
  const fr = Array.from(new Set(rows.map((r) => Number(r.fracao_membros)))).sort((a, b) => a - b);
  FV.lineChart(el, {
    label: 'Cash flow acumulado do investidor, anos 0 a 25',
    yFmt: FV.F.eurShort,
    tipFmt: FV.F.eur0,
    tipTitle: FV.F.ano,
    h: 300,
    series: fr.map((f, i) => ({
      name: FV.F.pct1(f).replace(',0', '') + ' do excedente a membros',
      color: FV.colorAt(i),
      values: rows.filter((r) => Number(r.fracao_membros) === f).sort((a, b) => a.ano - b.ano).map((r) => ({ x: Number(r.ano), y: Number(r.cash_flow_acumulado) })),
    })),
  });
});

// ---------- Cap. 8 — sensibilidade do investidor ----------
const TAXA_DESCONTO = 0.06; // taxa de desconto do relatório (referência da cor da TIR)
dash.draw('ch_sens', (el) => {
  const got = FV.ready(el, ['tabelas']);
  if (!got) return;
  const c = FVD.sens;
  const t = tab(got[0], TB.sens).map((r) => ({ r, capex: ptNum(r.c0), fr: ptNum(r.c1) }));
  const M = {
    c2: { f: FV.F.pct2, mid: TAXA_DESCONTO, name: 'TIR (referência: taxa de desconto de 6%)' },
    c3: { f: FV.F.eur0, mid: 0, name: 'VAL a 6%' },
    c4: { f: FV.F.eur0, mid: 0, name: 'Cash flow líquido 25 anos' },
    c5: { f: FV.F.pct1, mid: 0, name: 'ROI simples' },
  }[c];
  const xs = Array.from(new Set(t.map((d) => d.fr))).sort((a, b) => a - b);
  const ys = Array.from(new Set(t.map((d) => d.capex))).sort((a, b) => a - b);
  FV.heatmap(el, {
    label: M.name + ' por CAPEX e fração do excedente vendida a membros',
    xs,
    ys,
    xFmt: (v) => FV.F.pct1(v).replace(',0', '') + ' a membros',
    yFmt: (v) => FV.F.dec2(v) + ' €/Wp',
    fmt: (v) => (typeof v === 'number' ? M.f(v) : '—'),
    mid: M.mid,
    get: (x, y) => {
      const d = t.find((q) => q.fr === x && q.capex === y);
      if (!d) return null;
      return {
        v: ptNum(d.r[c]),
        hl: Math.abs(d.capex - 1) < 1e-9 && Math.abs(d.fr - 0.5) < 1e-9,
        title: 'CAPEX ' + d.r.c0 + ' · ' + d.r.c1 + ' do excedente a membros',
        lines: [{ text: 'TIR: ' + d.r.c2 }, { text: 'VAL 6%: ' + d.r.c3 }, { text: 'CF líquido: ' + d.r.c4 }, { text: 'ROI: ' + d.r.c5 }],
      };
    },
  });
});

// ---------- Cap. 8 — Figura 6, poupança da Fundação por cenário ----------
dash.draw('ch_poupanca', (el) => {
  const got = FV.ready(el, ['tabelas']);
  if (!got) return;
  const c = FVD.poup;
  const lbl = { c1: 'Poupança ano 1', c2: 'Acumulada 25 anos', c3: 'Média anual', c4: 'VAL 6%' }[c];
  FV.hbar(el, {
    label: lbl + ' por cenário de indexação e comparabilidade',
    fmt: FV.F.eur0,
    barH: 22,
    series: [{ key: 'v', name: lbl, color: FV.colorAt(1) }],
    rows: tab(got[0], TB.poup).map((r) => ({ __cat: r.c0, __title: r.c0, v: ptNum(r[c]) })),
  });
});

// ---------- Cap. 10 — linha do tempo CIEG ----------
dash.draw('ch_cieg', (el) => {
  const got = FV.ready(el, ['tabelas']);
  if (!got) return;
  const t = tab(got[0], TB.cieg).map((r) => {
    const m = String(r.c0).match(/(\d+)\s*[–-]\s*(\d+)/);
    return m ? { r, a: +m[1], b: +m[2] } : null;
  }).filter(Boolean);
  el.replaceChildren();
  const W = Math.max(260, el.clientWidth);
  const H = 92;
  const wrap = d3.select(el).append('div').attr('class', 'fv-frame');
  const svg = wrap.append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', 'Períodos da isenção de CIEG ao longo dos 25 anos');
  const x = d3.scaleLinear().domain([0.5, 25.5]).range([4, W - 4]);
  t.forEach((d, i) => {
    const g = svg.append('g');
    g.append('rect').attr('x', x(d.a - 0.5)).attr('y', 8).attr('width', Math.max(0, x(d.b + 0.5) - x(d.a - 0.5) - 2)).attr('height', 34).attr('rx', 4)
      .style('fill', i === 0 ? FV.colorAt(1) : 'var(--cds-chart-muted)');
    g.append('text').attr('class', 'fv-vallabel').attr('x', x(d.a - 0.5) + 8).attr('y', 30).text(d.r.c0)
      .attr('data-source', 'tabelas').attr('data-field', 'c0').attr('data-where', 'id=' + d.r.id);
  });
  const ax = svg.append('g').attr('class', 'fv-axis').attr('transform', 'translate(0,50)');
  ax.call(d3.axisBottom(x).tickValues([1, 5, 7, 8, 10, 15, 20, 25]).tickFormat((v) => 'Ano ' + v).tickSizeOuter(0));
  if (W < 520) ax.selectAll('text').filter((v) => v === 7 || v === 8).remove();
});

// ---------- Cap. 11 — CO₂ ----------
const PROPOSTA_CO2 = 51; // tCO₂/ano indicadas na Proposta V2 (referência citada no relatório)
dash.draw('ch_co2', (el) => {
  const got = FV.ready(el, ['tabelas']);
  if (!got) return;
  const rows = tab(got[0], TB.co2).map((r) => ({ __cat: r.c0, apa: ptNum(r.c1) }));
  rows.push({ __cat: 'Valor da Proposta V2', prop: PROPOSTA_CO2 });
  FV.hbar(el, {
    label: 'Emissões evitadas no ano 1 segundo cada fator',
    fmt: (v) => FV.F.dec2(v) + ' t',
    series: [{ key: 'apa', name: 'Fatores APA', color: FV.colorAt(1) }, { key: 'prop', name: 'Proposta V2 (não validada)', color: 'var(--cds-chart-muted)' }],
    rows,
  });
});

// ---------- Cap. 12 — Figura 7, valor compensatório e opção de compra ----------
dash.draw('ch_opcao', (el) => {
  const got = FV.ready(el, ['tabelas']);
  if (!got) return;
  const t = tab(got[0], TB.opc).filter(isYear);
  FV.lineChart(el, {
    label: 'Valor compensatório (Anexo V e Proposta V2) e valor atual dos benefícios da compra, por ano',
    yFmt: FV.F.eurShort,
    tipFmt: FV.F.eur0,
    tipTitle: FV.F.ano,
    h: 300,
    refs: [{ x: 5, label: 'Opção a partir do ano 5' }],
    series: [['c1', 'Anexo V do Contrato'], ['c2', 'Proposta V2'], ['c3', 'Valor atual dos benefícios da compra']].map(([k, nm], i) => ({
      name: nm,
      color: FV.colorAt(i),
      dash: i === 1 ? '5 4' : null,
      values: t.map((r) => ({ x: ptNum(r.c0), y: ptNum(r[k]) })),
    })),
  });
});

// ---------- Cap. 12 — cláusulas por nível de risco ----------
dash.draw('ch_risco', (el) => {
  const got = FV.ready(el, ['niveis_risco']);
  if (!got) return;
  const cor = { Alto: 'var(--color-bad)', Médio: 'var(--color-warn, #ed6c02)', Baixo: 'var(--color-ok)' };
  const tot = d3.sum(got[0], (r) => r.clausulas) || 1;
  FV.donut(el, {
    label: 'Cláusulas do Contrato por nível de risco',
    fmt: (v) => FV.F.int(v) + ' cláusulas',
    center: FV.F.int(tot),
    centerSub: 'cláusulas',
    items: got[0].map((r) => ({ name: 'Risco ' + r.nivel.toLowerCase(), value: r.clausulas, color: cor[r.nivel], sub: FV.F.pct1(r.clausulas / tot), mark: { 'data-source': 'niveis_risco', 'data-field': 'clausulas', 'data-where': 'nivel=' + r.nivel } })),
  });
});

// ---------- Anexo A — tabela anual ----------
dash.draw('ch_anexo', (el) => {
  const got = FV.ready(el, ['tabelas']);
  if (!got) return;
  const t = tab(got[0], TB.anexo).filter(isYear);
  const v = FVD.anexo;
  if (v === 'tarifas') {
    FV.lineChart(el, {
      label: 'Tarifas por ano: Greenvolt, comunidade e rede',
      yFmt: FV.F.tar4,
      tipFmt: FV.F.tar,
      tipTitle: FV.F.ano,
      zero: false,
      series: [['c1', 'Greenvolt'], ['c4', 'Comunidade'], ['c7', 'Rede']].map(([k, nm], i) => ({ name: nm, color: FV.colorAt(i), values: t.map((r) => ({ x: ptNum(r.c0), y: ptNum(r[k]) })) })),
    });
    return;
  }
  const ser = v === 'energia'
    ? [['c2', 'Autoconsumo UPAC'], ['c10', 'Excedente cedido']]
    : [['c3', 'Poupança autoconsumo'], ['c6', 'Poupança comunidade']];
  FV.barChart(el, {
    label: v === 'energia' ? 'Destino da produção FV por ano (kWh)' : 'Poupança anual da Fundação por ano (€)',
    yFmt: v === 'energia' ? FV.F.short : FV.F.eurShort,
    tipFmt: v === 'energia' ? FV.F.kwh : FV.F.eur2,
    tipTitle: FV.F.ano,
    series: ser.map(([k, nm], i) => ({ key: k, name: nm, color: i === 1 && v === 'energia' ? 'var(--cds-chart-muted)' : FV.colorAt(i) })),
    rows: t.map((r) => {
      const o = { __cat: ptNum(r.c0) };
      ser.forEach(([k]) => (o[k] = ptNum(r[k])));
      return o;
    }),
  });
});

// ---------- Mind map — leitura ramo a ramo ----------
dash.draw('mm_outline', (el) => {
  const d = dash.data('mindmap');
  if (d.status !== 'ok') { el.textContent = '—'; return; }
  const rows = d.data.slice().sort((a, b) => Number(a.ordem) - Number(b.ordem));
  el.replaceChildren();
  const ramos = d3.groups(rows, (r) => r.ramo);
  ramos.forEach(([ramo, its], i) => {
    const c = document.createElement('div');
    c.className = 'fv-card fv-mm-ramo';
    c.style.setProperty('--mm-c', FV.colorAt(i));
    const n = document.createElement('div');
    n.className = 'fv-chap-n';
    n.textContent = 'Ramo ' + (i + 1);
    const h = document.createElement('h3');
    h.textContent = ramo;
    c.append(n, h);
    d3.groups(its, (r) => r.grupo).forEach(([grupo, items]) => {
      const g = document.createElement('div');
      g.className = 'fv-mm-g';
      g.textContent = grupo;
      const ul = document.createElement('ul');
      ul.className = 'fv-mm-items';
      items.forEach((r) => {
        const li = document.createElement('li');
        li.textContent = r.item;
        li.setAttribute('data-source', 'mindmap');
        li.setAttribute('data-field', 'item');
        li.setAttribute('data-where', 'ordem=' + r.ordem);
        ul.append(li);
      });
      c.append(g, ul);
    });
    const a = document.createElement('a');
    a.className = 'fv-mm-link';
    a.href = '#' + its[0].capitulo;
    a.setAttribute('data-tab', its[0].capitulo);
    a.textContent = 'Ver no relatório: ' + its[0].capitulo_titulo + ' →';
    c.append(a);
    el.append(c);
  });
});

// ---------- Navigation and controls (listeners only) ----------
(function () {
  const secs = Array.from(document.querySelectorAll('.fv-main > .fv-sec'));
  const navs = Array.from(document.querySelectorAll('.fv-nav-i[data-tab]'));
  function open(id, setLink) {
    if (!secs.some((s) => s.id === id)) return false;
    secs.forEach((s) => (s.hidden = s.id !== id));
    navs.forEach((a) => a.setAttribute('aria-selected', a.getAttribute('data-tab') === id ? 'true' : 'false'));
    if (setLink && dash.setLink) dash.setLink(id);
    const top = document.getElementById('topo');
    if (setLink && top && top.scrollIntoView) top.scrollIntoView({ block: 'start' });
    return true;
  }
  const root = document.querySelector('.fv') || document;
  root.addEventListener('click', (ev) => {
    const a = ev.target.closest && ev.target.closest('[data-tab]');
    if (a && open(a.getAttribute('data-tab'), true)) ev.preventDefault();
  });
  const h = (location.hash || '').replace('#', '');
  if (h) open(h, false);

  const bind = (sel, key, draw) => {
    document.querySelectorAll(sel).forEach((s) => {
      s.value = FVD[key];
      s.addEventListener('change', () => {
        FVD[key] = s.value;
        dash.draw(draw);
      });
    });
  };
  bind('#incl-metric', 'incl', 'ch_inclinacao');
  bind('#tar-idx', 'tarIdx', 'ch_tarifas');
  bind('#sens-metric', 'sens', 'ch_sens');
  bind('#anexo-vista', 'anexo', 'ch_anexo');
  bind('#poup-metric', 'poup', 'ch_poupanca');
  bind('#cf-capex', 'capex', 'ch_cf');

  // Mind map: fit to width / real size
  const fit = document.getElementById('mm-fit');
  const zoom = document.getElementById('mm-zoom');
  const imgFit = document.getElementById('mm-img-fit');
  const imgFull = document.getElementById('mm-img-full');
  const box = document.getElementById('mm-box');
  function mm(z) {
    if (imgFit) imgFit.hidden = z;
    if (imgFull) imgFull.hidden = !z;
    if (box) box.classList.toggle('is-zoom', z);
    if (fit) fit.setAttribute('aria-pressed', z ? 'false' : 'true');
    if (zoom) zoom.setAttribute('aria-pressed', z ? 'true' : 'false');
  }
  if (fit) fit.addEventListener('click', () => mm(false));
  if (zoom) zoom.addEventListener('click', () => mm(true));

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
