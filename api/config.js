// Vercel function: GET /api/config
// Gives the browser the public ad IDs. Set them as env vars in the hosting panel.
module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.status(200).json({
    siteUrl: process.env.SITE_URL || '',
    adsenseClient: process.env.ADSENSE_CLIENT_ID || '',
    googleAdsId: process.env.GOOGLE_ADS_ID || '',
  });
};
