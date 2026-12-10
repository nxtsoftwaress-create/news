// Vercel function: GET /api/news
const { getNews } = require('../lib/news');

module.exports = async (req, res) => {
  const result = await getNews(req.query || {});
  res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=600');
  res.status(result.status).json(result.data);
};
