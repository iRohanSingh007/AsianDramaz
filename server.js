const express = require('express');
const fetch = require('node-fetch');
const path = require('path');

const app = express();
const PORT = 3000;

const API_BASE = 'https://api.asiaflix.net/v1';
const HEADERS = {
  'Accept': 'application/json, text/plain, */*',
  'Origin': 'https://asiaflix.net',
  'Referer': 'https://asiaflix.net/home',
  'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36',
  'x-access-control': 'web'
};

app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/home', async (req, res) => {
  try {
    const page = req.query.page || 1;
    const response = await fetch(`${API_BASE}/home?page=${page}`, { headers: HEADERS });
    const data = await response.json();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch homepage data' });
  }
});

app.get('/api/drama', async (req, res) => {
  try {
    const slug = req.query.slug;
    if (!slug) return res.status(400).json({ error: 'Slug required' });
    const response = await fetch(`${API_BASE}/drama/detail?slug=${slug}`, { headers: HEADERS });
    const data = await response.json();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch drama data' });
  }
});

app.get('/api/search', async (req, res) => {
  try {
    const q = req.query.q;
    if (!q) return res.status(400).json({ error: 'Query required' });
    const response = await fetch(`${API_BASE}/drama/search?q=${encodeURIComponent(q)}`, { headers: HEADERS });
    const data = await response.json();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'Failed to search' });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`AsianDramaz running at http://localhost:${PORT}`);
});
