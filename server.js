require('dotenv').config();
const express = require('express');
const path = require('path');
const fs = require('fs');
const { getNews } = require('./lib/news');

const app = express();

// Port order: an explicit PORT you pass, then PORT in .env, then 3000.
// A PORT=0 from the shell means "any free port", so it is ignored here.
function envFilePort() {
  try {
    const match = fs.readFileSync(path.join(__dirname, '.env'), 'utf8').match(/^\s*PORT\s*=\s*(\d+)/m);
    return match ? Number(match[1]) : null;
  } catch {
    return null;
  }
}

const PORT = Number(process.env.PORT) > 0 ? Number(process.env.PORT) : envFilePort() || 3000;

if (!process.env.NEWSDATA_API_KEY) {
  console.error('Missing NEWSDATA_API_KEY. Copy .env.example to .env and add your key.');
  process.exit(1);
}

app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/health', (req, res) => res.json({ ok: true }));

app.get('/api/config', (req, res) => {
  res.json({
    siteUrl: process.env.SITE_URL || '',
    adsenseClient: process.env.ADSENSE_CLIENT_ID || '',
    googleAdsId: process.env.GOOGLE_ADS_ID || '',
  });
});

app.get('/api/news', async (req, res) => {
  const result = await getNews(req.query);
  res.status(result.status).json(result.data);
});

app.listen(PORT, () => console.log(`News app running at http://localhost:${PORT}`));
