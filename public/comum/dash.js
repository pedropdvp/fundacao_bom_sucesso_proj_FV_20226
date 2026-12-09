// Pequeno adaptador que dá às páginas dos dashboards a mesma interface que tinham no claude.ai
// (dash.data, dash.draw, dash.calc, dash.colors, dash.setLink), lendo os dados de ficheiros JSON
// ao lado da página. Cada página define window.DASH_DATASETS = { id: 'data/ficheiro.json', ... }.
(function () {
  const datasets = window.DASH_DATASETS || {};
  const state = {};   // id -> { status, data }
  const calcs = {};   // id -> { inputs, fn }
  const draws = {};   // name -> fn
  const colorVar = (i) => getComputedStyle(document.querySelector('.fv') || document.documentElement).getPropertyValue('--fv-c' + i).trim();

  Object.keys(datasets).forEach((id) => (state[id] = { status: 'loading', data: null }));

  function data(id) {
    if (calcs[id]) {
      const c = calcs[id];
      const ins = c.inputs.map((k) => data(k));
      const bad = ins.find((d) => d.status !== 'ok');
      if (bad) return { status: bad.status, data: null };
      try {
        return { status: 'ok', data: c.fn.apply(null, ins.map((d) => d.data)) };
      } catch (e) {
        console.error('calc ' + id, e);
        return { status: 'error', data: null };
      }
    }
    return state[id] || { status: 'missing', data: null };
  }

  function run(name) {
    const fn = draws[name];
    if (!fn) return;
    document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => {
      try {
        fn(el);
      } catch (e) {
        console.error('draw ' + name, e);
      }
    });
  }
  function runAll() {
    Object.keys(draws).forEach(run);
  }

  const dash = {
    data,
    calc(id, def) {
      calcs[id] = def;
    },
    draw(name, fn) {
      if (typeof fn === 'function') {
        draws[name] = fn;
        run(name);
      } else run(name);
    },
    setLink(id) {
      try {
        history.replaceState(null, '', '#' + id);
      } catch (e) {
        location.hash = id;
      }
    },
    get colors() {
      return [0, 1, 2, 3, 4, 5, 6, 7].map(colorVar).filter(Boolean);
    },
  };
  window.dash = dash;

  // Load every dataset, then redraw everything
  Promise.all(Object.entries(datasets).map(([id, url]) =>
    fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      })
      .then((j) => (state[id] = { status: 'ok', data: Array.isArray(j) ? j : j && Array.isArray(j.rows) ? j.rows : j }))
      .catch((e) => {
        console.error('dataset ' + id, e);
        state[id] = { status: 'error', data: null };
      })
  )).then(runAll);

  // Charts take the width of their box: redraw when the page is resized or a hidden section is opened
  let t = null;
  window.addEventListener('resize', () => {
    clearTimeout(t);
    t = setTimeout(runAll, 150);
  });
  document.addEventListener('click', (ev) => {
    if (ev.target.closest && ev.target.closest('[data-tab]')) setTimeout(runAll, 30);
  });
  // Theme switch changes the chart colours
  const root = document.querySelector('.fv');
  if (root) new MutationObserver(() => setTimeout(runAll, 30)).observe(root, { attributes: true, attributeFilter: ['class'] });
  try {
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => setTimeout(runAll, 30));
  } catch (e) { /* sem matchMedia */ }
})();
