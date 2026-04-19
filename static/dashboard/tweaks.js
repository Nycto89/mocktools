/* SecOps Center — Tweaks panel (variant / density / accent) */

const TWEAKS = { variant: 'a', density: 'balanced', accent: 'default' };

function applyTweaks(state) {
  document.body.setAttribute('data-variant', state.variant || 'a');

  const pads = { compact: '14px', balanced: '24px', spacious: '32px' };
  const gaps = { compact: '8px',  balanced: '14px', spacious: '18px' };
  document.body.style.setProperty('--card-pad', pads[state.density] || '24px');
  document.body.style.setProperty('--gap',      gaps[state.density] || '14px');

  const hues = { default: null, blue: 250, amber: 75, magenta: 330 };
  const hue = hues[state.accent || 'default'];
  if (hue !== null && hue !== undefined) {
    document.body.style.setProperty('--accent',     `oklch(0.76 0.14 ${hue})`);
    document.body.style.setProperty('--accent-dim', `oklch(0.76 0.14 ${hue} / 0.14)`);
    document.body.style.setProperty('--soc-accent', `oklch(0.76 0.14 ${hue})`);
  } else {
    document.body.style.removeProperty('--accent');
    document.body.style.removeProperty('--accent-dim');
    document.body.style.removeProperty('--soc-accent');
  }

  document.querySelectorAll('[data-tweak]').forEach(grp => {
    const key = grp.dataset.tweak;
    const val = state[key] || (key === 'variant' ? 'a' : key === 'density' ? 'balanced' : 'default');
    grp.querySelectorAll('.tweak-opt').forEach(b => b.classList.toggle('on', b.dataset.val === val));
  });
}

function toggleTweaks() {
  const panel = document.getElementById('tweaks-panel');
  if (panel) panel.classList.toggle('open');
}

document.querySelectorAll('[data-tweak]').forEach(grp => {
  grp.addEventListener('click', e => {
    const b = e.target.closest('.tweak-opt');
    if (!b) return;
    TWEAKS[grp.dataset.tweak] = b.dataset.val;
    applyTweaks(TWEAKS);
    try { localStorage.setItem('secops-tweaks', JSON.stringify(TWEAKS)); } catch {}
  });
});

try {
  const saved = localStorage.getItem('secops-tweaks');
  if (saved) Object.assign(TWEAKS, JSON.parse(saved));
} catch {}
applyTweaks(TWEAKS);

function showToast(msg) {
  const t = document.getElementById('soc-toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => t.classList.remove('show'), 1600);
}
