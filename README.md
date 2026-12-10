# NXT News

A news feed web app. It shows live headlines from the NewsData.io API, with category, country and language filters.

Live site: https://news-app-beige-six-22.vercel.app

## Run locally

1. Copy `.env.example` to `.env` and add your NewsData.io key.
2. Install and start:

```bash
npm install
npm start
```

The app opens on `http://localhost:3000` (the `PORT` value in `.env`).

## Env vars

| Name | What it does |
| --- | --- |
| `NEWSDATA_API_KEY` | Your NewsData.io key. Kept on the server only. |
| `PORT` | Local port. A port you pass wins over this. |
| `SITE_URL` | Public URL of the site. |
| `ADSENSE_CLIENT_ID` | AdSense publisher ID (`ca-pub-...`) for the ad slots. |
| `GOOGLE_ADS_ID` | Google Ads conversion ID (`AW-...`). |

## Layout

- `server.js` - local Express server.
- `lib/news.js` - shared API logic and cache.
- `api/` - Vercel functions: `news`, `health`, `config`.
- `public/` - page, `robots.txt` and `sitemap.xml`.
