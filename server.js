const express = require('express');
const axios = require('axios');
const cheerio = require('cheerio');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(express.json());
app.use(cors());

// Serve static frontend files from 'public' folder
app.use(express.static(path.join(__dirname, 'public')));

app.post('/api/audit', async (req, res) => {
  const { url } = req.body;

  // 1. Validate URL format
  if (!url) {
    return res.status(400).json({ error: 'URL is required' });
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(url);
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      throw new Error('Invalid protocol');
    }
  } catch (err) {
    return res.status(400).json({ error: 'Invalid URL format. Must start with http:// or https://' });
  }

  const startTime = Date.now();

  try {
    // Fetch page with a 8-second timeout and user-agent to avoid blocks
    const response = await axios.get(parsedUrl.toString(), {
      timeout: 8000,
      maxRedirects: 5,
      headers: {
        'User-Agent': 'PagePulseBot/1.0 (+https://digitalheroesco.com)'
      },
      validateStatus: () => true // Allow handling non-200 statuses gracefully
    });

    const responseTime = Date.now() - startTime;
    const httpStatus = response.status;

    // 2. Check for non-HTML responses
    const contentType = response.headers['content-type'] || '';
    if (!contentType.includes('text/html')) {
      return res.status(415).json({
        error: `Unsupported Media Type: Expected HTML, got ${contentType || 'unknown'}`
      });
    }

    // 3. Parse HTML via Cheerio
    const html = response.data;
    const $ = cheerio.load(html);

    const title = $('title').first().text().trim() || 'No title found';
    const metaDescription = $('meta[name="description"]').attr('content') || 'No meta description found';
    const h1Count = $('h1').length;

    // Count images missing alt text or where alt is empty string
    let missingAltCount = 0;
    $('img').each((_, el) => {
      const alt = $(el).attr('alt');
      if (alt === undefined || alt.trim() === '') {
        missingAltCount++;
      }
    });

    // Approximate word count from body text
    const bodyText = $('body').text().replace(/\s+/g, ' ').trim();
    const wordCount = bodyText ? bodyText.split(' ').length : 0;

    return res.json({
      url: parsedUrl.toString(),
      httpStatus,
      responseTimeMs: responseTime,
      title,
      metaDescription,
      h1Count,
      imagesMissingAlt: missingAltCount,
      wordCount
    });

  } catch (err) {
    // Handle network failures, DNS resolution errors, or timeouts
    if (err.code === 'ECONNABORTED' || err.code === 'ETIMEDOUT') {
      return res.status(504).json({ error: 'Gateway Timeout: The target website took too long to respond.' });
    }
    if (err.code === 'ENOTFOUND' || err.code === 'EAI_AGAIN') {
      return res.status(502).json({ error: 'Bad Gateway: Could not resolve domain name.' });
    }
    return res.status(500).json({ error: `Failed to fetch URL: ${err.message}` });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Page Pulse server running on port ${PORT}`);
});