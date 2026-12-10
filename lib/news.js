// Shared news logic. Used by the local Express server and by the Vercel functions.

const BASE_URL = process.env.NEWSDATA_BASE_URL || 'https://newsdata.io/api/2/news';
const DEFAULT_COUNTRY = process.env.DEFAULT_COUNTRY || 'in';
const DEFAULT_LANGUAGE = process.env.DEFAULT_LANGUAGE || 'en';
const CACHE_MS = (Number(process.env.CACHE_MINUTES) || 10) * 60 * 1000;

const ALLOWED = ['q', 'category', 'country', 'language', 'page'];

// Simple in-memory cache: protects the daily API quota.
const cache = new Map();

function buildParams(query) {
  const params = new URLSearchParams();
  for (const key of ALLOWED) {
    const value = query[key];
    if (typeof value === 'string' && value.trim()) params.set(key, value.trim());
  }
  if (!params.has('country') && !params.has('q')) params.set('country', DEFAULT_COUNTRY);
  if (!params.has('language')) params.set('language', DEFAULT_LANGUAGE);
  return params;
}

function mapArticles(results) {
  const seen = new Set();
  return (results || [])
    .filter((a) => a.title && (a.link || a.url))
    .filter((a) => {
      const key = a.title.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((a) => {
      const description = a.description || a.meta_description || '';
      return {
        id: a.article_id || a.id,
        title: a.title,
        description: /ONLY AVAILABLE/i.test(description) ? '' : description,
        link: a.link || a.url,
        image: a.image_url || a.media?.image_url || '',
        source: a.source_name || a.source?.name || a.source_id || '',
        category: Array.isArray(a.category) ? a.category[0] : a.category || '',
        publishedAt: a.pubDate || a.published_at || '',
      };
    });
}

// Returns { ok, status, data } so both Express and the serverless functions can use it.
async function getNews(query = {}) {
  const apiKey = process.env.NEWSDATA_API_KEY;
  if (!apiKey) {
    return { ok: false, status: 500, data: { error: 'Server is missing NEWSDATA_API_KEY.' } };
  }

  const params = buildParams(query);
  const cacheKey = params.toString();

  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.time < CACHE_MS) {
    return { ok: true, status: 200, data: { ...hit.data, cached: true } };
  }

  params.set('apikey', apiKey);

  try {
    const upstream = await fetch(`${BASE_URL}?${params.toString()}`);
    const json = await upstream.json().catch(() => ({}));

    if (!upstream.ok || json.status === 'error') {
      const message = json?.results?.message || json?.message || `NewsData.io returned ${upstream.status}`;
      return {
        ok: false,
        status: upstream.status >= 400 ? upstream.status : 502,
        data: { error: message },
      };
    }

    const data = {
      articles: mapArticles(json.results),
      nextPage: json.nextPage || json.next_page || null,
      total: json.totalResults ?? json.total_results ?? null,
    };
    cache.set(cacheKey, { time: Date.now(), data });
    return { ok: true, status: 200, data };
  } catch (err) {
    console.error('Upstream error:', err.message);
    return {
      ok: false,
      status: 502,
      data: { error: 'Could not reach NewsData.io. Check your internet connection and try again.' },
    };
  }
}

module.exports = { getNews, mapArticles, buildParams };
