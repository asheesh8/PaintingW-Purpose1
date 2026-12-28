// www.pwpvt.com/review sends people to Painting With Purpose's Google review form.
// The short link is what goes in the review request texts. (A vercel.json redirect can't hold
// this Google URL, because Vercel reads the ":" in it as a route parameter.)
const GOOGLE_REVIEW_URL = process.env.GOOGLE_REVIEW_URL
  || 'https://www.google.com/maps/place//data=!4m3!3m2!1s0x4cca7b364038afbd:0xb705952d390337b8!12e1?source=g.page.m.ia._&laa=nmx-review-solicitation-ia2';

module.exports = function handler(req, res) {
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.writeHead(302, { Location: GOOGLE_REVIEW_URL });
  res.end();
};
