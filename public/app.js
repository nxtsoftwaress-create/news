const CATEGORIES = [
  ['top', 'Top stories'], ['world', 'World'], ['business', 'Business'], ['technology', 'Technology'],
  ['sports', 'Sports'], ['entertainment', 'Entertainment'], ['health', 'Health'], ['science', 'Science'], ['politics', 'Politics']
];
const state = { category: 'top', q: '', nextPage: null, loading: false, first: true };
const $ = (id) => document.getElementById(id);
const SITE = location.origin;

// In-feed ad (Top stories only). Fill these two values from the code AdSense
// gives you, then the in-feed unit appears after the 3rd story card.
// Empty values = no in-feed box is shown.
const INFEED_SLOT = '';
const INFEED_LAYOUT_KEY = '';
const INFEED_CLIENT = 'ca-pub-4371881667479894';

function pageUrl() {
  const u = new URL('/', SITE);
  if (state.q) u.searchParams.set('q', state.q);
  else if (state.category !== 'top') u.searchParams.set('category', state.category);
  return u.toString();
}

// Keeps the title, description, canonical and share tags in step with the view.
function setMeta(selector, value) {
  const el = document.querySelector(selector);
  if (el) el.setAttribute('content', value);
}
function updateSeo() {
  const label = CATEGORIES.find((c) => c[0] === state.category)[1];
  const topic = state.q ? '"' + state.q + '"' : label;
  const title = topic + ' news — NXT News';
  const desc = 'Latest ' + topic + ' news headlines, updated through the day. Read the top stories and more on NXT News.';
  document.title = title;
  setMeta('meta[name="description"]', desc);
  setMeta('meta[property="og:title"]', title);
  setMeta('meta[property="og:description"]', desc);
  setMeta('meta[name="twitter:title"]', title);
  setMeta('meta[name="twitter:description"]', desc);
  const url = pageUrl();
  $('canonical').href = url;
  $('ogurl').setAttribute('content', url);
}

function setSiteJsonLd() {
  const el = $('site-jsonld');
  if (!el) return;
  const data = JSON.parse(el.textContent);
  data.url = SITE + '/';
  if (data.potentialAction) data.potentialAction.target = SITE + '/?q={search_term_string}';
  el.textContent = JSON.stringify(data);
}

// Tells search engines which stories the page shows right now.
function setFeedJsonLd(articles) {
  let el = $('feed-jsonld');
  if (!el) {
    el = document.createElement('script');
    el.type = 'application/ld+json';
    el.id = 'feed-jsonld';
    document.head.appendChild(el);
  }
  el.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: document.title,
    itemListElement: articles.slice(0, 20).map((a, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: safeUrl(a.link),
      name: a.title,
    })),
  });
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function safeUrl(u) { return /^https?:\/\//i.test(u) ? u : '#'; }

function ago(s) {
  if (!s) return '';
  const t = new Date(s.replace(' ', 'T') + 'Z');
  if (isNaN(t)) return '';
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return m + ' min ago';
  if (m < 1440) return Math.round(m / 60) + ' h ago';
  return Math.round(m / 1440) + ' d ago';
}

function metaLine(a) {
  return `<div class="meta">${a.source ? '<b>' + esc(a.source) + '</b> · ' : ''}${esc(ago(a.publishedAt))}</div>`;
}

function leadHtml(a) {
  const img = a.image ? `style="background-image:url('${esc(a.image)}')"` : '';
  return `<article class="lead">
    <div class="img" ${img}></div>
    <div class="txt">
      ${metaLine(a)}
      <a href="${esc(safeUrl(a.link))}" target="_blank" rel="noopener noreferrer"><h2>${esc(a.title)}</h2></a>
      ${a.description ? `<p>${esc(a.description.slice(0, 220))}${a.description.length > 220 ? '…' : ''}</p>` : ''}
    </div>
  </article>`;
}

function inFeedHtml() {
  if (!INFEED_SLOT || !INFEED_LAYOUT_KEY) return '';
  return `<div class="ad ad-infeed" id="ad-infeed">
    <ins class="adsbygoogle"
         style="display:block"
         data-ad-format="fluid"
         data-ad-layout-key="${INFEED_LAYOUT_KEY}"
         data-ad-client="${INFEED_CLIENT}"
         data-ad-slot="${INFEED_SLOT}"></ins>
  </div>`;
}

function pushInFeed() {
  const ins = document.querySelector('#ad-infeed ins.adsbygoogle');
  if (!ins || ins.dataset.adStatus) return;
  (window.adsbygoogle = window.adsbygoogle || []).push({});
}

function cardHtml(a) {
  const thumb = a.image ? `<div class="thumb" style="background-image:url('${esc(a.image)}')"></div>` : '';
  return `<article class="card">${thumb}
    <div class="body">
      ${metaLine(a)}
      <a class="stretch" href="${esc(safeUrl(a.link))}" target="_blank" rel="noopener noreferrer"><h3>${esc(a.title)}</h3></a>
      ${a.description ? `<p>${esc(a.description)}</p>` : ''}
    </div>
  </article>`;
}

function setStatus(msg, isError) {
  const s = $('status');
  s.textContent = msg || '';
  s.className = 'status' + (isError ? ' error' : '');
}

async function load(reset) {
  if (state.loading) return;
  state.loading = true;
  if (reset) { $('feed').innerHTML = ''; state.nextPage = null; state.first = true; $('more').hidden = true; }
  setStatus('Loading stories…');

  const params = new URLSearchParams({ country: $('country').value, language: $('language').value });
  if (state.q) params.set('q', state.q);
  else if (state.category !== 'top') params.set('category', state.category);
  else params.set('category', 'top');
  if (state.nextPage) params.set('page', state.nextPage);

  try {
    const res = await fetch('/api/news?' + params);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Request failed');

    const articles = data.articles || [];
    if (!articles.length && state.first) { setStatus('No stories found. Try another category or search term.'); }
    else {
      setStatus('');
      let list = articles;
      let html = '';
      const isTopFeed = state.first && state.category === 'top' && !state.q;
      if (state.first) { html += leadHtml(list[0]); list = list.slice(1); html += '<div class="grid" id="grid">'; }
      const cards = list.map(cardHtml);
      // Top stories only: put the in-feed ad after the 3rd story card.
      if (isTopFeed && INFEED_SLOT && INFEED_LAYOUT_KEY && cards.length > 3) {
        cards.splice(3, 0, inFeedHtml());
      }
      html += cards.join('');
      if (state.first) { html += '</div>'; $('feed').innerHTML = html; pushInFeed(); }
      else $('grid').insertAdjacentHTML('beforeend', html);
      state.first = false;
    }
    state.nextPage = data.nextPage;
    $('more').hidden = !data.nextPage;
    if (articles.length) setFeedJsonLd(articles);
  } catch (e) {
    setStatus(e.message + ' — check your API key and daily limit.', true);
  } finally {
    state.loading = false;
  }
}

function setHeading() {
  $('heading').textContent = state.q ? `Results for "${state.q}"` : CATEGORIES.find((c) => c[0] === state.category)[1];
  updateSeo();
}

function buildNav() {
  $('cats').innerHTML = CATEGORIES.map(([id, label]) =>
    `<button type="button" data-id="${id}" aria-pressed="${id === state.category}">${label}</button>`).join('');
}

$('cats').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  state.category = b.dataset.id; state.q = ''; $('q').value = '';
  buildNav(); setHeading(); load(true);
});
$('searchform').addEventListener('submit', (e) => {
  e.preventDefault();
  state.q = $('q').value.trim(); setHeading(); load(true);
});
$('country').addEventListener('change', () => load(true));
$('language').addEventListener('change', () => load(true));
$('more').addEventListener('click', () => load(false));

buildNav(); setSiteJsonLd(); setHeading(); load(true);

// Ads load only when the server has an AdSense or Google Ads ID.
(async function initAds() {
  let cfg = {};
  try { cfg = await (await fetch('/api/config')).json(); } catch { return; }

  if (cfg.googleAdsId) {
    const g = document.createElement('script');
    g.async = true;
    g.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(cfg.googleAdsId);
    document.head.appendChild(g);
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', cfg.googleAdsId);
  }

  // The AdSense loader and the ad boxes live in index.html. Here we only fill
  // in a client ID when the page did not have one.
  if (!cfg.adsenseClient) return;
  document.querySelectorAll('.adsbygoogle').forEach((ins) => {
    if (!ins.getAttribute('data-ad-client')) ins.setAttribute('data-ad-client', cfg.adsenseClient);
  });
})();
