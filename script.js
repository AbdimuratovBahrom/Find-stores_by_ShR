
// Транслитерация
const uz_cyr_to_lat = {
  'а':'a','А':'A','б':'b','Б':'B','в':'v','В':'V','г':'g','Г':'G','д':'d','Д':'D',
  'е':'e','Е':'E','ё':'yo','Ё':'Yo','ж':'j','Ж':'J','з':'z','З':'Z','и':'i','И':'I',
  'й':'y','Й':'Y','к':'k','К':'K','л':'l','Л':'L','м':'m','М':'M','н':'n','Н':'N',
  'о':'o','О':'O','п':'p','П':'P','р':'r','Р':'R','с':'s','С':'S','т':'t','Т':'T',
  'у':'u','У':'U','ф':'f','Ф':'F','х':'x','Х':'X','ц':'ts','Ц':'Ts','ч':'ch','Ч':'Ch',
  'ш':'sh','Ш':'Sh','щ':'sh','Щ':'Sh','ъ':"'",'Ъ':"'",'ы':'i','Ы':'I','ь':'','Ь':'',
  'э':'e','Э':'E','ю':'yu','Ю':'Yu','я':'ya','Я':'Ya','ғ':"g'",'Ғ':"G'",'қ':'q','Қ':'Q',
  'ҳ':'h','Ҳ':'H','ў':"o'",'Ў':"O'"
};

function transliterate(text) {
  return text.split('').map(c => uz_cyr_to_lat[c] || c).join('');
}

let data = [];
let dataLoadError = false;

// ── Источник данных: приложение abusaxiy ───────────────────────────────
// Данные берутся из const DATA в abusaxiy/js/script.js, чтобы правки в
// abusaxiy сразу появлялись здесь. Если загрузить не удалось — используется
// локальная резервная копия data.json.
const ABUSAXIY_SCRIPT_URL = 'https://abdimuratovbahrom.github.io/abusaxiy/js/script.js';

function cleanText(s) {
  return String(s ?? '').replace(/\s+/g, ' ').trim();
}

// Определяет блок по пути (для резервной копии data.json, где блока нет)
function blockFromPath(path) {
  const m = path.match(/([123])-блок/);
  if (m) return m[1] + '-блок';
  return 'Другое';
}

// Приводит записи к виду [{block, path, shops}]: убирает лишние пробелы и
// пустые названия, объединяет записи с одинаковым путём, удаляет повторы.
function normalizeEntries(entries) {
  const byKey = new Map();
  for (const entry of entries) {
    if (!entry || typeof entry.path !== 'string' || !Array.isArray(entry.shops)) continue;
    const path = cleanText(entry.path);
    if (!path) continue;
    const block = entry.block || blockFromPath(path);
    const key = block + '|' + path;
    if (!byKey.has(key)) byKey.set(key, { block, path, shops: [] });
    const shops = byKey.get(key).shops;
    for (const shop of entry.shops) {
      const s = cleanText(shop);
      if (s && !shops.includes(s)) shops.push(s);
    }
  }
  return [...byKey.values()];
}

// Достаёт объект DATA из текста abusaxiy/js/script.js
function parseAbusaxiyData(source) {
  const match = source.match(/const\s+DATA\s*=\s*(\{[\s\S]*?\n\});/);
  if (!match) throw new Error('DATA not found in abusaxiy script');
  const DATA = new Function('"use strict"; return (' + match[1] + ');')();
  const entries = [];
  for (const [block, section] of Object.entries(DATA)) {
    if (section && Array.isArray(section.paths)) {
      for (const p of section.paths) entries.push({ ...p, block });
    }
  }
  return normalizeEntries(entries);
}

async function loadAbusaxiyData() {
  const res = await fetch(ABUSAXIY_SCRIPT_URL, { cache: 'no-cache' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const entries = parseAbusaxiyData(await res.text());
  if (entries.length === 0) throw new Error('abusaxiy DATA is empty');
  return entries;
}

async function loadLocalData() {
  const res = await fetch('data.json', { cache: 'no-cache' });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return normalizeEntries(await res.json());
}

async function loadData() {
  try {
    return await loadAbusaxiyData();
  } catch (e) {
    console.warn('Не удалось загрузить данные abusaxiy, используется data.json:', e);
    return await loadLocalData();
  }
}
let currentLang = localStorage.getItem('shr_lang') || 'ru';
let t = translations[currentLang];

// ── Цветные чипы пути (та же схема, что и в abusaxiy) ──────────────────
function getChipType(part) {
  if (/^ТП-/i.test(part))             return 'tp';
  if (/^(Т1|Т2)$/i.test(part))        return 'transformer';
  if (/^ВРУ/i.test(part))             return 'vru';
  if (/^ЩР|^[Шш]ит/i.test(part))     return 'shr';
  if (/^ЯРВ|^АВР/i.test(part))       return 'yarv';
  if (/^ШО-/i.test(part))             return 'sho';
  if (/блок/i.test(part))             return 'block';
  if (/[Рр]яд/i.test(part))          return 'row';
  return 'default';
}

// ── Тема (авто по ОС + переключатель, персист в localStorage) ─────────
function applyTheme(theme) {
  const btn = document.getElementById('themeToggle');
  if (theme === 'dark' || theme === 'light') {
    document.documentElement.setAttribute('data-theme', theme);
  } else {
    document.documentElement.removeAttribute('data-theme');
  }
  const isDark = theme === 'dark' || (!theme && window.matchMedia('(prefers-color-scheme: dark)').matches);
  if (btn) btn.textContent = isDark ? '☀️' : '🌙';
}

// ── Недавние запросы ────────────────────────────────────────────────────
function getRecentSearches() {
  try { return JSON.parse(localStorage.getItem('shr_recent_searches') || '[]'); }
  catch { return []; }
}
function addRecentSearch(query) {
  if (!query) return;
  let list = getRecentSearches().filter(q => q !== query);
  list.unshift(query);
  list = list.slice(0, 5);
  localStorage.setItem('shr_recent_searches', JSON.stringify(list));
  renderRecentSearches();
}
function renderRecentSearches() {
  const el = document.getElementById('recentSearches');
  if (!el) return;
  const list = getRecentSearches();
  el.innerHTML = list.map(q =>
    `<button type="button" class="ds-recent-chip" data-q="${q.replace(/"/g, '&quot;')}">${q}</button>`
  ).join('');
  el.querySelectorAll('.ds-recent-chip').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById('searchInput').value = btn.dataset.q;
      document.getElementById('clearBtn').style.display = 'block';
      performSearch();
    });
  });
}

// Нормализация для поиска (убираем всё лишнее)
function normalizeForSearch(str) {
  return str
    .toLowerCase()
    .replace(/[\s\-–—−•·.,;:!?()]+/g, '')   // все разделители → ''
    .replace(/ё/g, 'е')
    .replace(/ъ/g, "'")
    .replace(/ь/g, "")
    .trim();
}

// Обновление кнопок в зависимости от языка
function updateQuickButtons() {
  const container = document.getElementById('quickActions');
  if (!container) return;

  container.innerHTML = '';

  let buttonsConfig = [];

  if (currentLang === 'uz_latn') {
    buttonsConfig = [
      { display: 'ShR ', insert: 'ShR ' },
      { display: 'ShO-', insert: 'ShO-' },
      { display: 'Ryad ', insert: 'Ryad ' }
    ];
  } else {
    buttonsConfig = [
      { display: 'ЩР ', insert: 'ЩР ' },
      { display: 'ШО-', insert: 'ШО-' },
      { display: 'Ряд ', insert: 'Ряд ' }
    ];
  }

  buttonsConfig.forEach(config => {
    const btn = document.createElement('button');
    btn.className = 'chip-btn';
    btn.textContent = config.display;
    btn.onclick = () => addPrefix(config.insert);
    container.appendChild(btn);
  });
}

// Инициализация
document.addEventListener('DOMContentLoaded', async () => {
  document.querySelectorAll('.ds-lang-btn[data-lang]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.lang === currentLang);
    btn.addEventListener('click', () => changeLanguage(btn.dataset.lang));
  });
  applyTranslations();
  updateQuickButtons();
  renderRecentSearches();

  applyTheme(localStorage.getItem('shr_theme'));
  document.getElementById('themeToggle').addEventListener('click', () => {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark'
      || (!document.documentElement.getAttribute('data-theme') && window.matchMedia('(prefers-color-scheme: dark)').matches);
    const next = isDark ? 'light' : 'dark';
    localStorage.setItem('shr_theme', next);
    applyTheme(next);
  });

  try {
    data = await loadData();
  } catch (e) {
    dataLoadError = true;
    document.getElementById('resultsContainer').innerHTML = `<p style="color:red; text-align:center;">${t.error}</p>`;
  }

  document.getElementById('searchInput').addEventListener('keypress', e => {
    if (e.key === 'Enter') performSearch();
  });

  document.getElementById('searchInput').addEventListener('input', function() {
    document.getElementById('clearBtn').style.display = this.value ? 'block' : 'none';
  });
});

function applyTranslations() {
  t = translations[currentLang];
  document.getElementById('title').textContent = '⚡ ' + t.title;
  document.getElementById('searchInput').placeholder = t.placeholder;
  document.querySelector('.search-btn').textContent = t.search_btn;
  // Убрали перезапись .chip-btn — теперь они только через updateQuickButtons
}

function changeLanguage(lang) {
  currentLang = lang;
  localStorage.setItem('shr_lang', lang);
  document.querySelectorAll('.ds-lang-btn[data-lang]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.lang === lang);
  });
  applyTranslations();
  updateQuickButtons();
  if (lastSearch) renderResults(); else performSearch();
}

function addPrefix(text) {
  const input = document.getElementById('searchInput');
  input.value = text;
  input.focus();
  document.getElementById('clearBtn').style.display = 'block';
}

function clearSearch() {
  document.getElementById('searchInput').value = '';
  document.getElementById('clearBtn').style.display = 'none';
  document.getElementById('resultsContainer').innerHTML = '';
}

// ── Поиск ───────────────────────────────────────────────────────────────
// Если запрос полностью совпадает с узлом пути (ЩР17, ШО-5, Ряд 10) или с
// номером магазина (25), показываются только точные совпадения: ЩР1 не
// находит ЩР10–ЩР19, ШО-5 не находит ШО-5g, 25 не находит 125.
// Если точных совпадений нет — поиск по части текста, как раньше.

const BLOCK_ORDER = ['1-блок', '2-блок', '3-блок', 'Гипермаркет', 'Специфические объекты', 'Другое'];
let lastSearch = null;        // { query, groups, mode }
let activeBlockFilter = 'all';

// Обе формы текста: кириллица и латиница (пользователь может писать как угодно)
function searchForms(str) {
  return [normalizeForSearch(str), normalizeForSearch(transliterate(str))];
}

function matchesExact(forms, q) { return forms.includes(q); }

// Варианты названия узла для точного поиска:
//  «АВР(ЩР5)»  → ещё «ЩР5» (то, что в скобках, и части через «/»);
//  «ШО-5g», «ШО-5(1)», «ШО-5(2)» → ещё «ШО-5» (без g и без (1)/(2)).
// Поэтому «ЩР-5» находит и АВР(ЩР5), а «ШО-5» — и ШО-5g, ШО-5(1), ШО-5(2),
// но не ЩР15 и не ШО-50.
function nodeKeys(node) {
  const pieces = new Set([node]);
  for (const m of node.matchAll(/\(([^()]*)\)/g)) pieces.add(m[1]);
  for (const p of [...pieces]) for (const part of p.split('/')) pieces.add(part);
  const keys = new Set();
  for (const raw of pieces) {
    const p = raw.trim();
    if (!p) continue;
    const variants = [p];
    const noNum = p.replace(/\s*\(\d+\)$/, '');
    if (noNum !== p) variants.push(noNum);
    for (const v of [...variants]) {
      const noG = v.replace(/(\d)g$/i, '$1');
      if (noG !== v) variants.push(noG);
    }
    for (const v of variants) for (const f of searchForms(v)) if (f) keys.add(f);
  }
  return [...keys];
}
function matchesPart(forms, q) { return forms.some(f => f.includes(q)); }

function escapeHTML(str) {
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function displayText(str) {
  return currentLang === 'uz_latn' ? transliterate(str) : str;
}

function blockLabel(block) {
  return (t.blocks && t.blocks[block]) || displayText(block);
}

// Последний узел «ШО-…» в пути, иначе последний узел
function shoOf(path) {
  const parts = path.split('>').map(p => p.trim()).filter(Boolean);
  const sho = [...parts].reverse().find(p => /^ШО-/i.test(p));
  return sho || parts[parts.length - 1] || '';
}

function findResults(rawQuery) {
  const q1 = normalizeForSearch(rawQuery);
  const q2 = normalizeForSearch(transliterate(rawQuery));
  const qs = [...new Set([q1, q2])].filter(Boolean);
  if (qs.length === 0) return { mode: 'none', items: [] };

  const prepared = data.map(item => ({
    item,
    nodeForms: item.path.split('>').map(p => p.trim()).filter(Boolean).map(nodeKeys),
    shopForms: item.shops.map(searchForms)
  }));

  for (const [mode, fn] of [['exact', matchesExact], ['part', matchesPart]]) {
    let nodeHit = false;
    const items = prepared.filter(p => {
      const byNode = qs.some(q => p.nodeForms.some(f => fn(f, q)));
      const byShop = qs.some(q => p.shopForms.some(f => fn(f, q)));
      if (byNode) nodeHit = true;
      return byNode || byShop;
    });
    if (items.length) return { mode, items: items.map(p => p.item), qs, shopOnly: !nodeHit };
  }
  return { mode: 'none', items: [], qs };
}

function isHit(text, res, isNode) {
  const forms = isNode && res.mode === 'exact' ? nodeKeys(text) : searchForms(text);
  return res.qs.some(q => res.mode === 'exact' ? matchesExact(forms, q) : matchesPart(forms, q));
}

function groupByBlock(items) {
  const map = new Map();
  for (const it of items) {
    if (!map.has(it.block)) map.set(it.block, []);
    map.get(it.block).push(it);
  }
  const order = b => { const i = BLOCK_ORDER.indexOf(b); return i < 0 ? 99 : i; };
  return [...map.entries()].sort((a, b) => order(a[0]) - order(b[0]));
}

// Ряд из пути («Ряд 10», «Ряд E»); в разных рядах одинаковые номера — разные магазины
function rowOf(path) {
  const m = path.match(/Ряд\s*([^>]+)/i);
  return m ? m[1].trim() : '';
}

function countStats(groups) {
  let lines = 0;
  const shos = new Set();
  const shops = new Set();
  for (const [block, items] of groups) {
    for (const it of items) {
      lines++;
      const row = rowOf(it.path);
      shos.add(block + '|' + row + '|' + shoOf(it.path));
      for (const s of it.shops) shops.add(block + '|' + row + '|' + s);
    }
  }
  return { lines, sho: shos.size, shops: shops.size };
}

function performSearch() {
  const rawQuery = document.getElementById('searchInput').value.trim();
  const container = document.getElementById('resultsContainer');

  if (dataLoadError) {
    container.innerHTML = `<div class="ds-empty"><span class="ds-empty-icon">⚠️</span>${t.error}</div>`;
    return;
  }

  if (!rawQuery) {
    container.innerHTML = '';
    lastSearch = null;
    return;
  }

  const res = findResults(rawQuery);
  if (res.items.length === 0) {
    container.innerHTML = `<div class="ds-empty"><span class="ds-empty-icon">🙈</span>${t.no_results}</div>`;
    lastSearch = null;
    addRecentSearch(rawQuery);
    return;
  }

  activeBlockFilter = 'all';
  lastSearch = { query: rawQuery, res, groups: groupByBlock(res.items) };
  renderResults();
  addRecentSearch(rawQuery);
}

function visibleGroups() {
  if (!lastSearch) return [];
  return lastSearch.groups.filter(([b]) => activeBlockFilter === 'all' || b === activeBlockFilter);
}

function renderResults() {
  const container = document.getElementById('resultsContainer');
  if (!lastSearch) { container.innerHTML = ''; return; }
  const { query, res, groups } = lastSearch;
  const shown = visibleGroups();
  const st = countStats(shown);

  let html = `<div class="summary-card">
    <div class="summary-main">${res.shopOnly
      ? `${t.shop_found.replace('{q}', `<b>${escapeHTML(query)}</b>`)}: ${st.lines} ${t.sum_lines}`
      : `<b>${escapeHTML(query)}</b>: ${st.lines} ${t.sum_lines} · ${st.sho} ${t.sum_sho} · ${st.shops} ${t.sum_shops}`}</div>
    ${res.mode === 'part' ? `<div class="summary-note">${t.part_note}</div>` : ''}
    <div class="summary-actions">
      <button type="button" class="ds-btn pdf-btn" id="pdfBtn">🖨 ${t.pdf_btn}</button>
    </div>`;

  if (groups.length > 1) {
    html += `<div class="block-filter">`;
    html += `<button type="button" class="block-chip${activeBlockFilter === 'all' ? ' active' : ''}" data-block="all">${t.all_blocks}</button>`;
    for (const [block, items] of groups) {
      html += `<button type="button" class="block-chip${activeBlockFilter === block ? ' active' : ''}" data-block="${escapeHTML(block)}">${escapeHTML(blockLabel(block))} (${items.length})</button>`;
    }
    html += `</div>`;
  }
  html += `</div>`;

  for (const [block, items] of shown) {
    const bs = countStats([[block, items]]);
    html += `<h2 class="block-head">${escapeHTML(blockLabel(block))} <span class="block-count">${bs.lines} ${t.sum_lines} · ${bs.shops} ${t.sum_shops}</span></h2>`;
    for (const it of items) {
      const parts = it.path.split('>').map(p => p.trim()).filter(Boolean);
      const pathHtml = parts.map(part => {
        const cls = 'path-step chip-' + getChipType(part) + (isHit(part, res, true) ? ' highlight' : '');
        return `<span class="${cls}">${escapeHTML(displayText(part))}</span>`;
      }).join('<span class="arrow">➤</span>');
      const shopsHtml = it.shops.map(shop =>
        `<span class="shop-badge${isHit(shop, res) ? ' highlight' : ''}">${escapeHTML(displayText(shop))}</span>`
      ).join(' ');
      html += `<div class="result-card">
        <div class="path-display">${pathHtml}</div>
        <div class="shops-list"><small>${t.stores_label} (${it.shops.length}):</small><br>${shopsHtml}</div>
      </div>`;
    }
  }

  container.innerHTML = html;
  container.querySelectorAll('.block-chip').forEach(btn => {
    btn.addEventListener('click', () => { activeBlockFilter = btn.dataset.block; renderResults(); });
  });
  document.getElementById('pdfBtn').addEventListener('click', printResults);
}

// ── PDF / печать: чёрно-белый лист в стиле листов ШО ─────────────────────
function printResults() {
  if (!lastSearch) return;
  const shown = visibleGroups();
  const st = countStats(shown);
  const today = new Date().toLocaleDateString('ru-RU');
  let body = `<h1>${escapeHTML(lastSearch.query)}</h1>
    <div class="sub">${st.lines} ${t.sum_lines} · ${st.sho} ${t.sum_sho} · ${st.shops} ${t.sum_shops} · ${today}</div>`;
  for (const [block, items] of shown) {
    body += `<h2 class="bh">${escapeHTML(blockLabel(block))}</h2>`;
    for (const it of items) {
      const nodes = it.path.split('>').map(p => p.trim()).filter(Boolean);
      body += `<div class="line"><div class="path">${nodes.map((n, i) =>
        `<span class="n${i === nodes.length - 1 ? ' last' : ''}">${escapeHTML(displayText(n))}</span>`).join('<span class="a">→</span>')}</div>
        <h3>${t.stores_label} (${it.shops.length})</h3>
        <p class="list">${it.shops.map(s => escapeHTML(displayText(s))).join(', ')}</p></div>`;
    }
  }
  const doc = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${escapeHTML(lastSearch.query)}</title>
<style>
@page{size:A4;margin:12mm 14mm}
body{font-family:'DejaVu Sans',Arial,sans-serif;color:#000;margin:0}
h1{font-size:24px;margin:0 0 4px}.sub{font-size:14px;margin-bottom:14px}
h2.bh{font-size:19px;margin:18px 0 8px;border-bottom:2px solid #000;padding-bottom:3px}
.line{padding:10px 0;border-bottom:1px solid #000;break-inside:avoid}
.path{display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:14px}
.n{padding:3px 9px;border:1.5px solid #000;border-radius:8px}.n.last{border-width:2.5px;font-weight:bold}
h3{font-size:15px;margin:8px 0 4px}.list{font-size:16px;line-height:1.5;margin:0}
</style></head><body>${body}<script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>`;
  const w = window.open('', '_blank');
  if (!w) { alert(t.popup_blocked); return; }
  w.document.open();
  w.document.write(doc);
  w.document.close();
}
