(() => {
  'use strict';

  const images = {};
  const $ = selector => document.querySelector(selector);
  const root = document.documentElement;
  const screens = {
    login: ['Login', 'One sign-on action anchors the page. The globe appears here only, with pause and rotation controls close at hand.', 'A single sign-on button alongside a globe.'],
    tools: ['Tools', 'Tools and apps share a card layout. Favorites keep just the icon and name. Search covers both sections.', 'A search field, a short row of favorites and a grid of tools.'],
    admin: ['Analytics', 'Keep filters close to the numbers they affect. Compact controls leave room to compare trends and follow a result into a log.', 'Site activity with filters, a time series and ranked results.']
  };
  const swatches = ['canvas', 'panel', 'line', 'ink', 'secondary', 'accent',
    'focus', 'point', 'favorite', 'success', 'warning', 'danger'];

  function showScreen() {
    const scene = $('#examples [aria-pressed=true]').dataset.scene;
    const [title, caption, alt] = screens[scene];
    const key = root.dataset.theme + '-' + scene;
    $('#screen').src = images[key] || 'examples/' + key + '.jpg';
    $('#screen').alt = title + ' in ' + root.dataset.theme + ' mode. ' + alt;
    $('#source').textContent = 'Atlas · ' + title;
    $('#caption').textContent = caption;
  }

  function palette() {
    const style = getComputedStyle(root);
    $('#swatches').replaceChildren(...swatches.map(role => {
      const sample = document.createElement('div');
      sample.className = 'swatch';
      const tile = document.createElement('span');
      tile.style.backgroundColor = 'var(--st-' + role + ')';
      const label = document.createElement('strong');
      label.textContent = role[0].toUpperCase() + role.slice(1);
      const code = document.createElement('code');
      code.textContent = style.getPropertyValue('--st-' + role).trim();
      sample.append(tile, label, code);
      return sample;
    }));
  }

  for (const selector of ['#theme', '#examples']) {
    const group = $(selector);
    group.addEventListener('click', event => {
      const target = event.target.closest('button');
      if (!target) return;
      for (const button of group.querySelectorAll('button')) {
        button.setAttribute('aria-pressed', String(button === target));
      }
      if (target.dataset.mode) {
        root.dataset.theme = target.dataset.mode;
        palette();
      }
      showScreen();
    });
  }
  palette();
  showScreen();

  $('#enlarge').addEventListener('click', () => {
    $('#zoom img').src = $('#screen').src;
    $('#zoom img').alt = $('#screen').alt;
    $('#zoom').showModal();
  });
  $('#dismiss').addEventListener('click', () => $('#zoom').close());

  const query = $('#query');
  const list = $('#sampleList');
  const tool = $('#tool');
  const catalog = [
    {name: 'JSON Formatter', description: 'Indent JSON and check its syntax.', category: 'Data', icon: 'data', keywords: 'prettify validate'},
    {name: 'CSV Viewer', description: 'Inspect rows and compare columns.', category: 'Reports', icon: 'reports', keywords: 'spreadsheet values'}
  ];
  const favorites = new Set();
  let active;

  function toggleFavorite(item) {
    if (favorites.has(item)) favorites.delete(item);
    else favorites.add(item);
    const saved = favorites.has(item);
    item.star.setAttribute('aria-pressed', String(saved));
    const focusTarget = document.activeElement === item.star ? item.star : item.article.querySelector('.tool-card');
    filterTools();
    focusTarget.focus({preventScroll: true});
    $('#saved').textContent = item.name + (saved ? ' added to Favorites.' : ' removed from Favorites.');
  }

  for (const item of catalog) {
    const article = document.createElement('article');
    article.innerHTML = `
      <button class="tool-card">
        <span class="tile-icon ${item.icon}"><svg aria-hidden="true"><use href="#icon-${item.icon}"/></svg></span>
        <span class="item">${item.name}</span><span class="desc">${item.description}</span>
        <span class="tag">${item.category}</span>
      </button>
      <button class="star" aria-label="Favorite ${item.name}" aria-pressed="false">
        <svg aria-hidden="true"><use href="#star"/></svg>
      </button>`;
    item.star = article.querySelector('.star');
    item.star.addEventListener('click', () => toggleFavorite(item));
    article.querySelector('.tool-card').addEventListener('click', () => {
      active = item;
      $('#toolTitle').textContent = item.name;
      $('#toolInfo').textContent = item.description;
      $('#save').textContent = favorites.has(item) ? 'Remove from Favorites' : 'Add to Favorites';
      tool.returnValue = '';
      tool.showModal();
    });
    item.article = article;
    item.terms = [item.name, item.description, item.category, item.keywords].join(' ').toLowerCase();
  }
  tool.addEventListener('close', () => {
    if (tool.returnValue === 'save') toggleFavorite(active);
  });

  function filterTools() {
    const term = query.value.trim().toLowerCase();
    const matches = catalog.filter(item => item.terms.includes(term));
    const pinned = matches.filter(item => favorites.has(item));
    $('#pinned').hidden = !pinned.length;
    $('#favorites').replaceChildren(...pinned.map(item => item.article));
    list.replaceChildren(...matches.filter(item => !favorites.has(item)).map(item => item.article));
    $('#saved').textContent = term
      ? matches.length + (matches.length === 1 ? ' matching tool.' : ' matching tools.')
      : 'Try “data” or a term with no matches.';
    if (matches.length) return;
    list.innerHTML = '<div class="empty">No tools match your search.<button class="inline">Clear search</button></div>';
    list.querySelector('button').addEventListener('click', () => {
      query.value = '';
      filterTools();
      query.focus();
    });
  }
  query.addEventListener('input', filterTools);
  query.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing) return;
    // Consume the key before moving focus so it cannot also submit the dialog.
    event.preventDefault();
    $('.tool-card')?.click();
  });
  document.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k' && !$('dialog[open]')) {
      event.preventDefault();
      query.focus();
      query.select();
    }
  });
  filterTools();

  const result = $('#result');
  const report = $('#results');
  function showReport() {
    if (result.value === 'zero') {
      report.innerHTML = '<div class="empty">No runs in this period.</div>';
    } else if (result.value === 'failed') {
      report.innerHTML = '<div class="empty">Activity could not be loaded.<button class="compact">Retry</button></div>';
      report.querySelector('button').addEventListener('click', () => {
        result.value = 'ready';
        showReport();
        result.focus();
      });
    } else {
      const delay = result.value === 'stale' ? '<p>Updates delayed. Last updated at 14:30 UTC.</p>' : '';
      report.innerHTML = delay + `
        <table aria-label="Sample tool runs">
          <thead><tr><th scope="col">Time (UTC)</th><th scope="col">Tool</th><th scope="col">Result</th></tr></thead>
          <tbody>
            <tr><td>14:28</td><td>JSON Formatter</td><td style="color:var(--st-success)">Succeeded</td></tr>
            <tr><td>14:16</td><td>CSV Viewer</td><td style="color:var(--st-warning)">Denied</td></tr>
            <tr><td>14:02</td><td>JSON Formatter</td><td style="color:var(--st-danger)">Failed</td></tr>
          </tbody>
        </table>`;
    }
  }
  result.addEventListener('change', showReport);
  showReport();

  const links = [...document.querySelectorAll('nav a')];
  function currentSection() {
    const bottom = window.scrollY + innerHeight >= root.scrollHeight - 2;
    const selected = bottom ? links.at(-1) : links.filter(link => $(link.hash).getBoundingClientRect().top <= 120).at(-1);
    for (const link of links) {
      if (link === selected) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  window.addEventListener('scroll', currentSection, {passive: true});
  window.addEventListener('resize', currentSection);
  currentSection();
})();
