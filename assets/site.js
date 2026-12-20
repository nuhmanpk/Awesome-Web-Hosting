const $ = selector => document.querySelector(selector);
const icon = name => '<svg aria-hidden="true"><use href="assets/icons.svg#' + name + '"/></svg>';
const categories = {
  'Static Site Hosting': ['Static sites', 'globe'],
  'Full-Stack Platforms': ['Full-stack', 'layers'],
  'Serverless & Edge': ['Serverless', 'zap'],
  'VPS & Cloud Infrastructure': ['VPS & Cloud', 'cloud'],
  'No-Code & Low-Code Builders': ['No-code', 'blocks'],
  'Indie & Hobby Projects': ['Indie & Hobby', 'flask-conical']
};
const brands = {
  'Vercel': ['vercel', '#101014'], 'Cloudflare Pages': ['cloudflare', '#f58220'],
  'Netlify': ['netlify', '#00b8b0'], 'GitHub Pages': ['github', '#15141a'],
  'Render': ['render', '#101014'], 'Firebase': ['firebase', '#ff9900'],
  'Cloudflare Workers': ['cloudflare', '#f58220'], 'Google Cloud': ['googlecloud', '#4285f4'],
  'GitLab Pages': ['gitlab', '#f76020'], 'Codeberg Pages': ['codeberg', '#2185d0'],
  'DigitalOcean App Platform': ['digitalocean', '#0080ff'], 'Kinsta Static Hosting': ['kinsta', '#5638cb'],
  'Prisma': ['prisma', '#162139'], 'Vultr': ['vultr', '#007bfc'],
  'Wix': ['wix', '#121212'], 'Read the Docs': ['readthedocs', '#333']
};
const providers = [];
const checks = new Map();
const search = $('input');
let category = '';
let checkedAt = '';
let view = read('view') === 'list' ? 'list' : 'grid';
const saved = new Set(JSON.parse(read('saved') || '[]'));

function read(key) {
  try { return localStorage.getItem('awh.' + key); } catch { return null; }
}
function store(key, value) {
  try { localStorage.setItem('awh.' + key, value); } catch { /* Session only */ }
}

function parseDirectory(markdown) {
  const picks = markdown.split('## 📚')[0];
  for (const section of markdown.split(/^## /m)) {
    if (!/^\|\s*Service\s*\|\s*Description\s*\|/im.test(section)) continue;
    const group = section.split('\n')[0].replace(/^[^\p{L}\d]+/u, '').trim();
    const rows = /^\|\s*\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)\s*\|([^|]+)\|([^|]+)\|/gm;
    for (const [, name, url, description, tier] of section.matchAll(rows)) {
      const rank = picks.indexOf('](' + url + ')');
      providers.push({
        name, url, group, description: description.trim(), tier: tier.replaceAll('**', '').trim(),
        rank: rank < 0 ? Infinity : rank,
        keywords: [name, url, group, description, tier, categories[group]?.[0]].join(' ').toLowerCase()
      });
    }
  }
  if (!providers.length) throw new Error('No hosting tables found');
}

function parseChecks(markdown) {
  checkedAt = markdown.match(/Last checked \*\*(.+?)\*\*/)?.[1] || '';
  const rows = /^\| \[.+?\]\((https?:\/\/[^\s)]+)\) \| [^|]*?([a-z]+) \| `(.*?)` \|$/gim;
  for (const [, url, status, code] of markdown.matchAll(rows)) {
    checks.set(url, {status, code});
  }
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function addFilter(group) {
  const [label, symbol] = group ? categories[group] || [group, 'layers'] : ['All', 'layout-grid'];
  const button = element('button', '');
  button.innerHTML = icon(symbol);
  button.append(label);
  button.dataset.group = group;
  button.onclick = () => {
    category = group;
    render();
  };
  $('#filters').append(button);
}

function makeCard(provider, showStatus) {
  const {name, url, group, description, tier} = provider;
  const card = element('article', '');
  const head = element('div', '', 'head');
  const logo = element('span', name[0], 'logo');
  const brand = brands[name];
  if (brand) {
    logo.innerHTML = icon(brand[0]);
    logo.classList.add('solid');
    logo.style.color = brand[1];
  }
  const link = element('a', name);
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.insertAdjacentHTML('beforeend', icon('arrow-up-right'));
  const title = element('h3', '');
  title.append(link);
  const save = element('button', '');
  save.innerHTML = icon('bookmark');
  save.setAttribute('aria-label', 'Save ' + name);
  save.setAttribute('aria-pressed', saved.has(url));
  save.onclick = () => {
    if (saved.has(url)) saved.delete(url);
    else saved.add(url);
    store('saved', JSON.stringify([...saved]));
    if (location.hash === '#saved') render();
    else save.setAttribute('aria-pressed', saved.has(url));
  };
  head.append(logo, title, save);
  const details = element('div', '', 'details');
  details.append(element('p', description));
  const offer = element('p', '', 'tier');
  offer.innerHTML = icon('circle-check');
  offer.append(tier);
  details.append(offer);
  const foot = element('div', '', 'foot');
  foot.append(element('span', categories[group]?.[0] || group, 'tag'));
  const check = checks.get(url);
  const status = check?.status || 'Not checked';
  const badge = element('span', status, 'status');
  badge.dataset.status = status;
  if (check) {
    badge.title = checkedAt + ' · HTTP ' + check.code;
    if (showStatus) badge.append(' · ' + check.code);
  }
  foot.append(badge);
  card.append(head, details, foot);
  return card;
}

function render() {
  const mode = ['#status', '#saved'].includes(location.hash) ? location.hash : '#directory';
  for (const link of document.querySelectorAll('nav a')) {
    if (link.hash === mode) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  for (const button of document.querySelectorAll('[data-group]')) {
    button.setAttribute('aria-pressed', button.dataset.group === category);
  }
  for (const button of document.querySelectorAll('[data-view]')) {
    button.setAttribute('aria-pressed', button.dataset.view === view);
  }
  const terms = search.value.toLowerCase().trim().split(/\s+/);
  const filtered = providers.filter(p =>
    (!category || category === p.group) && (mode !== '#saved' || saved.has(p.url)) &&
    terms.every(term => p.keywords.includes(term))
  );
  const sort = $('select').value;
  filtered.sort((a, b) => {
    if (sort === 'featured') {
      if (mode === '#status') return Number(checks.get(a.url)?.status === 'Online') - Number(checks.get(b.url)?.status === 'Online');
      return a.rank - b.rank;
    }
    return a.name.localeCompare(b.name) * (sort === 'az' ? 1 : -1);
  });
  const heading = mode === '#saved' ? 'Saved providers' : mode === '#status' ? 'Hosting status' :
    search.value ? 'Search results' : categories[category]?.[0] || category || 'All providers';
  $('h2').replaceChildren(heading, element('span', filtered.length));
  $('option').textContent = mode === '#status' ? 'Issues first' : 'Featured';
  $('#report').hidden = mode !== '#status';
  $('#report').textContent = checkedAt ?
    'Last checked ' + checkedAt + '. Checks measure homepage reachability only. Blocked sites refused the automated check.' :
    'Status report unavailable.';
  $('#results').className = view;
  $('#results').replaceChildren(...filtered.map(p => makeCard(p, mode === '#status')));
  $('#empty').hidden = filtered.length !== 0;
  $('#empty p').textContent = mode === '#saved' && !saved.size ?
    'Use the bookmark button to save providers on this device.' : 'No providers match your filters.';
}

function reset() {
  category = '';
  search.value = '';
  render();
}

function theme(dark) {
  document.body.classList.toggle('dark', dark);
  $('#theme').innerHTML = icon(dark ? 'sun' : 'moon');
}
theme(read('theme') === 'dark');
$('#theme').onclick = () => {
  const dark = !document.body.classList.contains('dark');
  theme(dark);
  store('theme', dark ? 'dark' : 'light');
};
$('#empty button').onclick = () => {
  location.hash = 'directory';
  reset();
};
window.onhashchange = reset;
search.oninput = render;
$('select').onchange = render;
for (const button of document.querySelectorAll('[data-view]')) {
  button.onclick = () => {
    view = button.dataset.view;
    store('view', view);
    render();
  };
}
document.addEventListener('keydown', event => {
  if (event.key === '/' && !event.metaKey && !event.ctrlKey && document.activeElement !== search) {
    event.preventDefault();
    search.focus();
  }
});

async function load(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(path);
  return response.text();
}
async function init() {
  const [readme, status] = await Promise.all([load('README.md'), load('STATUS.md').catch(() => '')]);
  parseDirectory(readme);
  parseChecks(status);
  $('#total').textContent = providers.length;
  addFilter('');
  new Set(providers.map(p => p.group)).forEach(addFilter);
  $('#notice').hidden = true;
  render();
}
init().catch(error => {
  console.error(error);
  $('#notice').innerHTML = 'Directory unavailable. <a href="https://github.com/nuhmanpk/Awesome-Web-Hosting">Browse on GitHub</a>';
});
