(function () {
  const L = d3.formatLocale({ decimal: ',', thousands: ' ', grouping: [3], currency: ['', ' €'], percent: ' %' });
  const F = {
    eur0: L.format('$,.0f'),
    eur2: L.format('$,.2f'),
    tar: (v) => L.format(',.4f')(v) + ' €/kWh',
    tar4: L.format(',.4f'),
    int: L.format(',.0f'),
    dec1: L.format(',.1f'),
    dec2: L.format(',.2f'),
    dec4: L.format(',.4f'),
    pct1: L.format('.1%'),
    pct2: L.format('.2%'),
    kwh: (v) => L.format(',.0f')(v) + ' kWh',
    t2: (v) => L.format(',.2f')(v) + ' t',
    ano: (v) => 'Ano ' + v,
    num: (v) => (Math.abs(v) >= 100 ? L.format(',.2~f')(v) : L.format(',.4~f')(v)),
  };
  F.short = (v) => {
    const a = Math.abs(v);
    if (a >= 1e6) return L.format(',.1~f')(v / 1e6) + 'M';
    if (a >= 1e3) return L.format(',.0f')(v / 1e3) + 'k';
    return L.format(',.2~f')(v);
  };
  F.eurShort = (v) => F.short(v) + ' €';
  F.pctShort = L.format('.0%');

  function empty(v) {
    return v === null || v === undefined || v === '' || (typeof v === 'number' && !isFinite(v));
  }
  function fmt(key, v) {
    if (empty(v)) return '—';
    if (typeof v !== 'number') return String(v);
    return (F[key] || F.num)(v);
  }
  function fmtVal(v, u) {
    if (empty(v)) return '—';
    if (typeof v !== 'number') return String(v);
    if (u && u.indexOf('%') === 0) return F.pct2(v);
    if (u === '€' || u === '€/ano') return F.eur0(v);
    if (u === '€/kWh') return F.tar4(v);
    return F.num(v);
  }
  function fmtUnit(v, u) {
    if (empty(v)) return '—';
    if (typeof v !== 'number') return String(v);
    if (u === '%') return F.pct2(v);
    if (u === '€') return F.eur0(v);
    if (u === '€/ano') return F.eur0(v) + '/ano';
    if (u === '€/kWh') return F.tar(v);
    return F.num(v) + (u ? ' ' + u : '');
  }

  function parseWhere(s) {
    const out = [];
    (s || '').split('&').forEach((p) => {
      const i = p.indexOf('=');
      if (i > 0) out.push([decodeURIComponent(p.slice(0, i)), decodeURIComponent(p.slice(i + 1))]);
    });
    return out;
  }
  function findRow(rows, where) {
    const w = parseWhere(where);
    return rows.find((r) => w.every(([k, v]) => r[k] !== null && r[k] !== undefined && String(r[k]) === v));
  }

  function ready(el, ids) {
    const ds = ids.map((id) => dash.data(id));
    const bad = ds.find((d) => d.status !== 'ok');
    if (bad) {
      el.replaceChildren();
      if (bad.status === 'loading') {
        el.classList.add('dash-skeleton');
      } else {
        el.classList.remove('dash-skeleton');
        const p = document.createElement('p');
        p.className = 'fv-msg';
        p.textContent = bad.status === 'error' || bad.status === 'missing' ? 'Não foi possível carregar estes dados.' : '—';
        el.append(p);
      }
      return null;
    }
    el.classList.remove('dash-skeleton');
    return ds.map((d) => d.data);
  }
  function rowMsg(tbody, n, text) {
    tbody.replaceChildren();
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = n;
    td.className = 'fv-msg';
    td.textContent = text;
    tr.append(td);
    tbody.append(tr);
  }
  function readyTable(tbody, ids, ncols) {
    const ds = ids.map((id) => dash.data(id));
    const bad = ds.find((d) => d.status !== 'ok');
    if (bad) {
      rowMsg(tbody, ncols, bad.status === 'loading' ? 'A carregar…' : bad.status === 'error' || bad.status === 'missing' ? 'Não foi possível carregar estes dados.' : '—');
      return null;
    }
    return ds.map((d) => d.data);
  }

  function colorAt(i) {
    const c = dash.colors || [];
    return 'var(--fv-c' + (i % 8) + ', ' + (c.length ? c[i % c.length] : 'currentColor') + ')';
  }

  function legend(root, items, off, onToggle) {
    const lg = root.append('div').attr('class', 'fv-legend');
    items.forEach((s) => {
      const b = lg.append('button').attr('type', 'button').attr('class', 'fv-leg' + (off && off.has(s.name) ? ' is-off' : ''));
      b.append('span').attr('class', 'fv-sw' + (s.dash ? ' fv-sw-dash' : '')).style('background', s.dash ? null : s.color).style('border-color', s.color);
      b.append('span').text(s.name);
      if (off && onToggle) {
        b.attr('aria-pressed', off.has(s.name) ? 'false' : 'true');
        b.on('click', () => {
          if (off.has(s.name)) off.delete(s.name);
          else off.add(s.name);
          onToggle();
        });
      } else b.attr('tabindex', -1);
    });
    return lg;
  }

  function frame(root, W, H, label) {
    const wrap = root.append('div').attr('class', 'fv-frame');
    const svg = wrap.append('svg').attr('width', W).attr('height', H).attr('role', 'img').attr('aria-label', label || '');
    const tip = wrap.append('div').attr('class', 'fv-tip').attr('hidden', '');
    return { wrap, svg, tip };
  }
  function showTip(f, W, px, py, title, lines) {
    f.tip.selectAll('*').remove();
    f.tip.append('div').attr('class', 'fv-tip-h').text(title);
    lines.forEach((l) => {
      const d = f.tip.append('div').attr('class', 'fv-tip-l');
      if (l.color) d.append('span').attr('class', 'fv-sw').style('background', l.color).style('border-color', l.color);
      d.append('span').text(l.text);
    });
    f.tip.attr('hidden', null);
    const tw = f.tip.node().offsetWidth;
    let left = px + 14;
    if (left + tw > W) left = px - tw - 14;
    if (left < 0) left = 0;
    f.tip.style('left', left + 'px').style('top', Math.max(0, py - 12) + 'px');
  }
  function hideTip(f) {
    f.tip.attr('hidden', '');
  }

  function yAxisLeft(g, y, ticks, tf) {
    const ax = g.append('g').attr('class', 'fv-axis').call(d3.axisLeft(y).ticks(ticks).tickFormat(tf).tickSize(0).tickPadding(6));
    ax.select('.domain').remove();
    let w = 0;
    ax.selectAll('text').each(function () {
      w = Math.max(w, this.getComputedTextLength());
    });
    return { ax, w: w + 10 };
  }

  function lineChart(el, o) {
    const off = el.__off || (el.__off = new Set());
    el.replaceChildren();
    const root = d3.select(el);
    if (o.series.length > 1) legend(root, o.series, off, () => lineChart(el, o));
    const W = Math.max(260, el.clientWidth);
    const H = o.h || 280;
    const f = frame(root, W, H, o.label);
    const vis = o.series.filter((s) => !off.has(s.name));
    const allX = o.series.flatMap((s) => s.values.map((d) => d.x));
    const allY = vis.flatMap((s) => s.values.map((d) => d.y)).filter((v) => typeof v === 'number');
    const xd = d3.extent(allX);
    let y0 = d3.min(allY) ?? 0;
    let y1 = d3.max(allY) ?? 1;
    if (o.zero !== false) {
      y0 = Math.min(0, y0);
      y1 = Math.max(0, y1);
    }
    if (y0 === y1) y1 = y0 + 1;
    const mb = 26;
    const y = d3.scaleLinear().domain([y0, y1]).nice().range([H - mb, 10]);
    const tc = Math.max(3, Math.round(H / 60));
    const g = f.svg.append('g');
    const grid = g.append('g').attr('class', 'fv-grid');
    const ya = yAxisLeft(g, y, tc, o.yFmt || F.short);
    const ml = ya.w + 4;
    const mr = 18;
    ya.ax.attr('transform', `translate(${ml - 4},0)`);
    grid.selectAll('line').data(y.ticks(tc)).join('line').attr('x1', ml).attr('x2', W - mr).attr('y1', (d) => y(d)).attr('y2', (d) => y(d));
    if (y.domain()[0] < 0) g.append('line').attr('class', 'fv-zero').attr('x1', ml).attr('x2', W - mr).attr('y1', y(0)).attr('y2', y(0));
    const x = d3.scaleLinear().domain(xd).range([ml, W - mr]);
    const xt = o.xTicks || x.ticks(Math.max(2, Math.min(xd[1] - xd[0], Math.floor((W - ml - mr) / 44))));
    g.append('g').attr('class', 'fv-axis').attr('transform', `translate(0,${H - mb})`).call(d3.axisBottom(x).tickValues(xt).tickFormat(o.xFmt || d3.format('d')).tickSizeOuter(0));
    if (o.refs) o.refs.forEach((r) => {
      if (r.x === undefined || r.x === null) return;
      g.append('line').attr('class', 'fv-ref').attr('x1', x(r.x)).attr('x2', x(r.x)).attr('y1', 10).attr('y2', H - mb);
      const t = g.append('text').attr('class', 'fv-reflabel').attr('x', x(r.x) + 4).attr('y', 20).text(r.label);
      if (x(r.x) + 4 + t.node().getComputedTextLength() > W - mr) t.attr('x', x(r.x) - 4).attr('text-anchor', 'end');
    });
    const line = d3.line().defined((d) => typeof d.y === 'number').x((d) => x(d.x)).y((d) => y(d.y));
    vis.forEach((s) => {
      g.append('path').attr('class', 'fv-line').attr('d', line(s.values)).style('stroke', s.color).style('stroke-dasharray', s.dash || null);
      if (s.values.length <= 30) g.append('g').selectAll('circle').data(s.values.filter((d) => typeof d.y === 'number')).join('circle').attr('class', 'fv-dot').attr('r', 2.5).attr('cx', (d) => x(d.x)).attr('cy', (d) => y(d.y)).style('fill', s.color);
    });
    const rule = g.append('line').attr('class', 'fv-rule').attr('y1', 10).attr('y2', H - mb).attr('hidden', '');
    const xsU = Array.from(new Set(allX)).sort((a, b) => a - b);
    g.append('rect').attr('class', 'fv-hit').attr('x', ml).attr('y', 0).attr('width', Math.max(0, W - mr - ml)).attr('height', H - mb)
      .on('pointermove', (ev) => {
        const [px, py] = d3.pointer(ev, f.wrap.node());
        const xv0 = x.invert(px);
        const xv = xsU.reduce((a, b) => (Math.abs(b - xv0) < Math.abs(a - xv0) ? b : a), xsU[0]);
        rule.attr('hidden', null).attr('x1', x(xv)).attr('x2', x(xv));
        const lines = vis.map((s) => {
          const d = s.values.find((p) => p.x === xv);
          return { color: s.color, text: s.name + ': ' + (d ? (o.tipFmt || o.yFmt || F.num)(d.y) : '—') };
        });
        showTip(f, W, px, py, (o.tipTitle || F.ano)(xv), lines);
      })
      .on('pointerleave', () => {
        rule.attr('hidden', '');
        hideTip(f);
      });
  }

  function barChart(el, o) {
    const off = el.__off || (el.__off = new Set());
    el.replaceChildren();
    const root = d3.select(el);
    if (o.series.length > 1) legend(root, o.series, off, () => barChart(el, o));
    const W = Math.max(260, el.clientWidth);
    const H = o.h || 280;
    const f = frame(root, W, H, o.label);
    const vis = o.series.filter((s) => !off.has(s.name));
    const rows = o.rows.map((r) => {
      const c = { __cat: r.__cat };
      o.series.forEach((s) => (c[s.key] = typeof r[s.key] === 'number' ? r[s.key] : 0));
      return c;
    });
    const st = d3.stack().keys(vis.map((s) => s.key)).offset(d3.stackOffsetDiverging)(rows);
    let y0 = 0;
    let y1 = 0;
    st.forEach((layer) => layer.forEach((d) => {
      y0 = Math.min(y0, d[0], d[1]);
      y1 = Math.max(y1, d[0], d[1]);
    }));
    if (y0 === y1) y1 = 1;
    const mb = 26;
    const y = d3.scaleLinear().domain([y0, y1]).nice().range([H - mb, 10]);
    const tc = Math.max(3, Math.round(H / 60));
    const g = f.svg.append('g');
    const grid = g.append('g').attr('class', 'fv-grid');
    const ya = yAxisLeft(g, y, tc, o.yFmt || F.short);
    const ml = ya.w + 4;
    const mr = 10;
    ya.ax.attr('transform', `translate(${ml - 4},0)`);
    grid.selectAll('line').data(y.ticks(tc)).join('line').attr('x1', ml).attr('x2', W - mr).attr('y1', (d) => y(d)).attr('y2', (d) => y(d));
    const cats = rows.map((r) => r.__cat);
    const x = d3.scaleBand().domain(cats).range([ml, W - mr]).padding(0.22);
    const every = Math.max(1, Math.ceil((cats.length * 30) / Math.max(1, W - ml - mr)));
    g.append('g').attr('class', 'fv-axis').attr('transform', `translate(0,${H - mb})`)
      .call(d3.axisBottom(x).tickValues(cats.filter((c, i) => i % every === 0)).tickFormat(o.xFmt || ((d) => d)).tickSizeOuter(0));
    st.forEach((layer, li) => {
      const s = vis[li];
      g.append('g').selectAll('rect').data(layer).join('rect').attr('class', 'fv-bar')
        .attr('x', (d) => x(d.data.__cat)).attr('width', x.bandwidth())
        .attr('y', (d) => y(Math.max(d[0], d[1]))).attr('height', (d) => Math.abs(y(d[0]) - y(d[1])))
        .style('fill', (d) => (s.negColor && d[1] - d[0] !== 0 && d.data[s.key] < 0 ? s.negColor : s.color));
    });
    g.append('line').attr('class', 'fv-zero').attr('x1', ml).attr('x2', W - mr).attr('y1', y(0)).attr('y2', y(0));
    g.append('g').selectAll('rect').data(rows).join('rect').attr('class', 'fv-hit')
      .attr('x', (d) => x(d.__cat) - (x.step() * x.paddingInner()) / 2).attr('width', x.step()).attr('y', 0).attr('height', H - mb)
      .on('pointermove', (ev, d) => {
        const [px, py] = d3.pointer(ev, f.wrap.node());
        const lines = vis.map((s) => ({ color: s.color, text: s.name + ': ' + (o.tipFmt || o.yFmt || F.num)(d[s.key]) }));
        showTip(f, W, px, py, (o.tipTitle || ((c) => String(c)))(d.__cat), lines);
      })
      .on('pointerleave', () => hideTip(f));
  }

  function hbar(el, o) {
    el.replaceChildren();
    const root = d3.select(el);
    if (o.series.length > 1) legend(root, o.series, null, null);
    const W = Math.max(260, el.clientWidth);
    const bh = o.barH || 26;
    const gap = 10;
    const H = o.rows.length * (bh + gap) + 8;
    const f = frame(root, W, H, o.label);
    const g = f.svg.append('g');
    const labels = g.append('g');
    let lw = 0;
    o.rows.forEach((r, i) => {
      const t = labels.append('text').attr('class', 'fv-catlabel').attr('x', 0).attr('y', i * (bh + gap) + bh / 2 + 4).text(r.__cat);
      lw = Math.max(lw, t.node().getComputedTextLength());
    });
    lw = Math.min(lw, W * 0.45);
    labels.selectAll('text').each(function () {
      const t = d3.select(this);
      let s = t.text();
      while (this.getComputedTextLength() > lw && s.length > 3) {
        s = s.slice(0, -2);
        t.text(s + '…');
      }
    });
    const totals = o.rows.map((r) => d3.sum(o.series, (s) => r[s.key] || 0));
    const valFmt = o.fmt || F.num;
    let vw = 0;
    totals.forEach((t) => {
      const tt = g.append('text').attr('class', 'fv-vallabel').text(valFmt(t));
      vw = Math.max(vw, tt.node().getComputedTextLength());
      tt.remove();
    });
    const x0 = lw + 10;
    const x = d3.scaleLinear().domain([0, d3.max(totals) || 1]).range([x0, Math.max(x0 + 20, W - vw - 10)]);
    o.rows.forEach((r, i) => {
      let acc = 0;
      const yy = i * (bh + gap);
      o.series.forEach((s) => {
        const v = r[s.key] || 0;
        if (v > 0) g.append('rect').attr('class', 'fv-bar').attr('x', x(acc)).attr('y', yy).attr('height', bh).attr('width', Math.max(0, x(acc + v) - x(acc))).style('fill', s.color);
        acc += v;
      });
      g.append('text').attr('class', 'fv-vallabel').attr('x', x(acc) + 6).attr('y', yy + bh / 2 + 4).text(valFmt(totals[i]));
      g.append('rect').attr('class', 'fv-hit').attr('x', 0).attr('y', yy).attr('width', W).attr('height', bh)
        .on('pointermove', (ev) => {
          const [px, py] = d3.pointer(ev, f.wrap.node());
          showTip(f, W, px, py, r.__title || r.__cat, o.series.filter((s) => r[s.key]).map((s) => ({ color: s.color, text: s.name + ': ' + valFmt(r[s.key]) })));
        })
        .on('pointerleave', () => hideTip(f));
    });
  }

  function donut(el, o) {
    el.replaceChildren();
    const root = d3.select(el).append('div').attr('class', 'fv-donut');
    const W = Math.max(200, el.clientWidth);
    const S = Math.min(220, W);
    const f = frame(root, S, S, o.label);
    const r = S / 2;
    const g = f.svg.append('g').attr('transform', `translate(${r},${r})`);
    const pie = d3.pie().sort(null).value((d) => d.value)(o.items);
    const arc = d3.arc().innerRadius(r * 0.6).outerRadius(r - 2).padAngle(0.01);
    g.selectAll('path').data(pie).join('path').attr('d', arc).style('fill', (d) => d.data.color)
      .on('pointermove', (ev, d) => {
        const [px, py] = d3.pointer(ev, f.wrap.node());
        showTip(f, S, px, py, d.data.name, [{ color: d.data.color, text: o.fmt(d.data.value) + (d.data.sub ? ' · ' + d.data.sub : '') }]);
      })
      .on('pointerleave', () => hideTip(f));
    if (o.center) {
      g.append('text').attr('class', 'fv-donut-v').attr('text-anchor', 'middle').attr('y', 2).text(o.center);
      if (o.centerSub) g.append('text').attr('class', 'fv-donut-s').attr('text-anchor', 'middle').attr('y', 20).text(o.centerSub);
    }
    const ul = root.append('ul').attr('class', 'fv-donut-leg');
    o.items.forEach((it) => {
      const li = ul.append('li');
      li.append('span').attr('class', 'fv-sw').style('background', it.color).style('border-color', it.color);
      const t = li.append('div');
      t.append('div').attr('class', 'fv-dl-n').text(it.name);
      const v = t.append('div').attr('class', 'fv-dl-v');
      const a = v.append('span').text(o.fmt(it.value));
      if (it.mark) Object.entries(it.mark).forEach(([k, val]) => a.attr(k, val));
      if (it.sub) {
        v.append('span').text(' · ');
        const b = v.append('span').text(it.sub);
        if (it.subMark) Object.entries(it.subMark).forEach(([k, val]) => b.attr(k, val));
      }
    });
  }

  function heatmap(el, o) {
    el.replaceChildren();
    const root = d3.select(el);
    const W = Math.max(260, el.clientWidth);
    const ch = o.cellH || 54;
    const mt = 22;
    const H = mt + o.ys.length * ch + 4;
    const f = frame(root, W, H, o.label);
    const g = f.svg.append('g');
    let lw = 0;
    o.ys.forEach((yv, i) => {
      const t = g.append('text').attr('class', 'fv-catlabel').attr('x', 0).attr('y', mt + i * ch + ch / 2 + 4).text(o.yFmt(yv));
      lw = Math.max(lw, t.node().getComputedTextLength());
    });
    const x0 = lw + 10;
    const cw = (W - x0) / o.xs.length;
    o.xs.forEach((xv, j) => g.append('text').attr('class', 'fv-catlabel').attr('text-anchor', 'middle').attr('x', x0 + j * cw + cw / 2).attr('y', 14).text(o.xFmt(xv)));
    const vals = [];
    o.ys.forEach((yv) => o.xs.forEach((xv) => {
      const c = o.get(xv, yv);
      if (c && typeof c.v === 'number') vals.push(Math.abs(c.v - (o.mid || 0)));
    }));
    const mx = d3.max(vals) || 1;
    o.ys.forEach((yv, i) => o.xs.forEach((xv, j) => {
      const c = o.get(xv, yv);
      const v = c ? c.v : null;
      const cx = x0 + j * cw;
      const cy = mt + i * ch;
      const d = typeof v === 'number' ? v - (o.mid || 0) : 0;
      g.append('rect').attr('class', 'fv-cell' + (c && c.hl ? ' is-hl' : '')).attr('x', cx + 2).attr('y', cy + 2).attr('width', Math.max(0, cw - 4)).attr('height', ch - 4).attr('rx', 4)
        .style('fill', d >= 0 ? 'var(--color-ok)' : 'var(--color-bad)').style('fill-opacity', 0.12 + 0.6 * (Math.abs(d) / mx));
      g.append('text').attr('class', 'fv-cellv').attr('text-anchor', 'middle').attr('x', cx + cw / 2).attr('y', cy + ch / 2 + 5).text(o.fmt(v));
      g.append('rect').attr('class', 'fv-hit').attr('x', cx).attr('y', cy).attr('width', cw).attr('height', ch)
        .on('pointermove', (ev) => {
          const [px, py] = d3.pointer(ev, f.wrap.node());
          showTip(f, W, px, py, c ? c.title : '', c ? c.lines : []);
        })
        .on('pointerleave', () => hideTip(f));
    }));
  }

  function tbody(el, rows, cols, key, opts) {
    opts = opts || {};
    el.replaceChildren();
    let last;
    rows.forEach((r) => {
      if (opts.group && r[opts.group] !== last) {
        last = r[opts.group];
        const tr = document.createElement('tr');
        tr.className = 'fv-group';
        const td = document.createElement('td');
        td.colSpan = cols.length;
        td.textContent = last || '';
        tr.append(td);
        el.append(tr);
      }
      const tr = document.createElement('tr');
      tr.setAttribute('data-key', encodeURIComponent(String(r[key])));
      if (opts.rowClass) {
        const c = opts.rowClass(r);
        if (c) tr.className = c;
      }
      cols.forEach((c) => {
        const td = document.createElement('td');
        if (c.num) td.className = 'fv-num';
        if (c.cls) td.className += ' ' + c.cls;
        const v = c.get ? c.get(r) : r[c.key];
        if (c.link && typeof v === 'string' && /^https?:\/\//.test(v)) {
          const a = document.createElement('a');
          a.href = v;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.textContent = v.replace(/^https?:\/\//, '').slice(0, 48) + (v.length > 56 ? '…' : '');
          td.append(a);
        } else td.textContent = c.f ? c.f(v, r) : fmt(c.fmt, v);
        tr.append(td);
      });
      el.append(tr);
    });
    if (!rows.length) rowMsg(el, cols.length, opts.emptyText || 'Sem linhas.');
  }

  window.FV = { F, fmt, fmtVal, fmtUnit, parseWhere, findRow, ready, readyTable, colorAt, lineChart, barChart, hbar, donut, heatmap, tbody, legend };
  window.FVS = { modeloMetric: 'producao', cenMetric: 'tir', cenCapex: '87000', tarTipo: 'fundacao', dilCrit: '', dilArea: '', premSec: '' };
})();
