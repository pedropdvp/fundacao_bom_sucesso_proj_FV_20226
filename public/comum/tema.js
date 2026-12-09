// Botão Claro/Escuro: só põe classes no .fv e aria no botão; a escolha fica guardada neste navegador.
(function () {
  const KEY = 'fv-tema';
  const root = document.querySelector('.fv');
  const btn = document.getElementById('fv-tema');
  if (!root || !btn) return;
  function isDark() {
    const m = getComputedStyle(root).color.match(/[\d.]+/g);
    if (!m || m.length < 3) return false;
    return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2] > 128;
  }
  function sync() {
    const dark = isDark();
    btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
    btn.setAttribute('aria-label', dark ? 'Mudar para modo claro' : 'Mudar para modo escuro');
  }
  function apply(t) {
    root.classList.toggle('fv-tema-claro', t === 'claro');
    root.classList.toggle('fv-tema-escuro', t === 'escuro');
    document.documentElement.style.background = t === 'escuro' ? '#0d1624' : t === 'claro' ? '#f8f9fa' : '';
    document.body.style.background = document.documentElement.style.background;
    sync();
  }
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) { saved = null; }
  // data-tema-padrao="escuro" no .fv define o modo usado enquanto o visitante não escolher outro
  if (saved !== 'claro' && saved !== 'escuro') saved = root.getAttribute('data-tema-padrao');
  if (saved === 'claro' || saved === 'escuro') apply(saved); else sync();
  setTimeout(sync, 600);
  btn.addEventListener('pointerenter', sync);
  btn.addEventListener('focus', sync);
  btn.addEventListener('click', () => {
    const next = isDark() ? 'claro' : 'escuro';
    apply(next);
    try { localStorage.setItem(KEY, next); } catch (e) { /* sem armazenamento: fica só nesta visita */ }
  });
  try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => setTimeout(sync, 60)); } catch (e) { /* sem matchMedia */ }
})();
