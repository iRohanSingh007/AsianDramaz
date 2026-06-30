let currentDrama = null;
let currentEpisode = 0;
let currentSourceIndex = 0;
let carouselIndex = 0;
let carouselInterval = null;

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

function showLoading() { $('#loading').classList.remove('hidden'); }
function hideLoading() { $('#loading').classList.add('hidden'); }

function showPage(page) {
  $$('.page').forEach(p => p.classList.remove('active'));
  $(`#${page}-page`).classList.add('active');
  $$('.nav-link').forEach(l => l.classList.remove('active'));
  if (page === 'home') $$('.nav-link')[0].classList.add('active');
}

// Router
function navigate(path) {
  if (path === '/' || path === '') {
    showPage('home');
    loadHome();
  } else if (path.startsWith('/drama/')) {
    const slug = path.replace('/drama/', '').replace('/episode-*', '');
    showPage('drama');
    loadDrama(slug);
  }
}

// Fetch helpers
async function fetchHome(page = 1) {
  const res = await fetch(`/api/home?page=${page}`);
  return res.json();
}

async function fetchDrama(slug) {
  const res = await fetch(`/api/drama?slug=${slug}`);
  return res.json();
}

async function fetchSearch(q) {
  const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
  return res.json();
}

// Search
let searchTimeout = null;

function initSearch() {
  const input = $('#search-input');
  const btn = $('#search-btn');

  btn.onclick = () => doSearch(input.value.trim());
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') doSearch(input.value.trim());
  });
  input.addEventListener('input', () => {
    clearTimeout(searchTimeout);
    const q = input.value.trim();
    if (q.length >= 2) {
      searchTimeout = setTimeout(() => doSearch(q), 400);
    }
  });
}

async function doSearch(q) {
  if (!q) return;
  showLoading();
  showPage('search');
  try {
    const data = await fetchSearch(q);
    renderSearchResults(q, data.body || []);
  } catch (e) {
    console.error('Search failed:', e);
  }
  hideLoading();
}

function renderSearchResults(query, results) {
  $('#search-title').textContent = `Results for "${query}" (${results.length})`;
  const grid = $('#search-results');
  grid.innerHTML = '';
  if (results.length === 0) {
    grid.innerHTML = '<p style="color:var(--text-secondary);padding:24px;">No results found</p>';
    return;
  }
  results.forEach(item => grid.appendChild(createDramaCard(item)));
}

// Home
async function loadHome() {
  showLoading();
  try {
    const page1 = await fetchHome(1);
    renderHome(page1);
  } catch (e) {
    console.error('Failed to load home:', e);
  }
  hideLoading();
}

function renderHome(data) {
  const carouselSection = $('#carousel-section');
  const contentSections = $('#content-sections');
  carouselSection.innerHTML = '';
  contentSections.innerHTML = '';

  data.forEach(section => {
    if (section.type === 'carousel') {
      renderCarousel(carouselSection, section.data);
    } else if (section.type === 'recents') {
      renderSection(contentSections, 'Latest Updates', section.data, true);
    } else if (section.type === 'trending') {
      renderTrending(contentSections, section.data);
    } else if (section.type === 'categories') {
      renderCategories(contentSections, section.data);
    } else if (section.title) {
      renderSection(contentSections, section.title, section.data, false);
    }
  });

  loadMoreHomePages();
}

async function loadMoreHomePages() {
  for (let p = 2; p <= 5; p++) {
    try {
      const pageData = await fetchHome(p);
      pageData.forEach(section => {
        if (section.title && section.data && section.data.length > 0) {
          renderSection($('#content-sections'), section.title, section.data, false);
        }
      });
    } catch (e) { break; }
  }
}

function renderCarousel(container, items) {
  container.innerHTML = `
    <div class="carousel-container">
      <button class="carousel-btn prev">&lsaquo;</button>
      <div class="carousel-track" id="carousel-track"></button>
      <button class="carousel-btn next">&rsaquo;</button>
    </div>
    <div class="carousel-dots" id="carousel-dots"></div>
  `;

  const track = $('#carousel-track');
  const dots = $('#carousel-dots');

  items.forEach((item, i) => {
    track.innerHTML += `
      <div class="carousel-item" onclick="openDrama('${item.slug}')">
        <img src="${item.img}" alt="${item.name}" loading="lazy">
        <div class="carousel-overlay">
          <h2>${item.name}</h2>
        </div>
      </div>
    `;
    dots.innerHTML += `<div class="carousel-dot ${i === 0 ? 'active' : ''}" onclick="goToSlide(${i})"></div>`;
  });

  carouselIndex = 0;
  startCarousel(items.length);
}

function startCarousel(total) {
  if (carouselInterval) clearInterval(carouselInterval);
  carouselInterval = setInterval(() => {
    carouselIndex = (carouselIndex + 1) % total;
    updateCarousel(total);
  }, 5000);

  $('.carousel-btn.prev').onclick = () => {
    carouselIndex = (carouselIndex - 1 + total) % total;
    updateCarousel(total);
    resetCarouselInterval(total);
  };
  $('.carousel-btn.next').onclick = () => {
    carouselIndex = (carouselIndex + 1) % total;
    updateCarousel(total);
    resetCarouselInterval(total);
  };
}

function resetCarouselInterval(total) {
  if (carouselInterval) clearInterval(carouselInterval);
  carouselInterval = setInterval(() => {
    carouselIndex = (carouselIndex + 1) % total;
    updateCarousel(total);
  }, 5000);
}

function goToSlide(i) {
  const total = $$('.carousel-item').length;
  carouselIndex = i;
  updateCarousel(total);
  resetCarouselInterval(total);
}

function updateCarousel(total) {
  const track = $('#carousel-track');
  if (track) track.style.transform = `translateX(-${carouselIndex * 100}%)`;
  $$('.carousel-dot').forEach((d, i) => d.classList.toggle('active', i === carouselIndex));
}

function renderSection(container, title, items, horizontal) {
  const section = document.createElement('div');
  section.className = 'section';
  section.innerHTML = `<h3 class="section-title">${title}</h3>`;

  if (horizontal) {
    const scroll = document.createElement('div');
    scroll.className = 'horizontal-scroll';
    items.forEach(item => scroll.appendChild(createDramaCard(item)));
    section.appendChild(scroll);
  } else {
    const grid = document.createElement('div');
    grid.className = 'drama-grid';
    items.forEach(item => grid.appendChild(createDramaCard(item)));
    section.appendChild(grid);
  }

  container.appendChild(section);
}

function renderTrending(container, items) {
  const section = document.createElement('div');
  section.className = 'section';
  section.innerHTML = `<h3 class="section-title">Top 10 Trending Shows</h3>`;

  const list = document.createElement('div');
  list.className = 'trending-list';

  items.forEach((item, i) => {
    list.innerHTML += `
      <div class="trending-item" onclick="openDrama('${item.slug}')">
        <div class="trending-rank">${i + 1}</div>
        <img src="${item.image}" alt="${item.name}" loading="lazy">
        <div class="trending-info">
          <h4>${item.name}</h4>
          <p>${item.country || ''} ${item.status ? '• ' + item.status : ''}</p>
        </div>
      </div>
    `;
  });

  section.appendChild(list);
  container.appendChild(section);
}

function renderCategories(container, items) {
  const section = document.createElement('div');
  section.className = 'section';
  section.innerHTML = `<h3 class="section-title">Browse</h3>`;

  const pills = document.createElement('div');
  pills.className = 'category-pills';

  items.forEach(item => {
    const pill = document.createElement('div');
    pill.className = 'category-pill';
    pill.textContent = item.name;
    pill.onclick = () => filterByCategory(item.id, item.type);
    pills.appendChild(pill);
  });

  section.appendChild(pills);
  container.appendChild(section);
}

function filterByCategory(id, type) {
  // placeholder for category filter
}

function createDramaCard(item) {
  const card = document.createElement('div');
  card.className = 'drama-card';
  card.onclick = () => openDrama(item.slug);

  const img = item.image || item.img || '';
  const status = item.status || '';
  const year = item.releaseYear || '';

  card.innerHTML = `
    <img src="${img}" alt="${item.name}" loading="lazy">
    <div class="drama-card-info">
      <div class="drama-card-title">${item.name}</div>
      <div class="drama-card-meta">
        ${status ? `<span class="status-badge ${status.toLowerCase()}">${status}</span>` : ''}
        ${year ? `<span>${year}</span>` : ''}
      </div>
    </div>
  `;
  return card;
}

// Drama Detail
async function openDrama(slug) {
  showLoading();
  showPage('drama');
  try {
    const drama = await fetchDrama(slug);
    currentDrama = drama;
    renderDrama(drama);
  } catch (e) {
    console.error('Failed to load drama:', e);
  }
  hideLoading();
}

function renderDrama(drama) {
  const container = $('#drama-detail');

  const genres = (drama.genres || []).map(g =>
    `<span class="genre-tag">${g.name}</span>`
  ).join('');

  const episodes = drama.episodes || [];

  container.innerHTML = `
    <div class="drama-header">
      <div class="drama-poster">
        <img src="${drama.image}" alt="${drama.name}">
      </div>
      <div class="drama-info">
        <h1>${drama.name}</h1>
        <div class="drama-meta">
          ${drama.country ? `<span>${drama.country}</span>` : ''}
          ${drama.releaseYear ? `<span>${drama.releaseYear}</span>` : ''}
          ${drama.status ? `<span class="status-badge ${drama.status.toLowerCase()}">${drama.status}</span>` : ''}
          ${drama.type ? `<span>${drama.type}</span>` : ''}
        </div>
        <div class="genre-tags">${genres}</div>
      </div>
    </div>
    <div class="episodes-section">
      <h2>Episodes (${episodes.length})</h2>
      <div class="episode-grid">
        ${episodes.map((ep, i) => `
          <button class="episode-btn" onclick="playEpisode(${i})">${ep.number}</button>
        `).join('')}
      </div>
    </div>
  `;
}

function playEpisode(index, sourceIdx = 0) {
  if (!currentDrama || !currentDrama.episodes) return;
  currentEpisode = index;
  currentSourceIndex = sourceIdx;
  const ep = currentDrama.episodes[index];
  const streamUrls = ep.streamUrls || [];

  showPage('player');
  $('#player-title').textContent = `${currentDrama.name} - Episode ${ep.number}`;

  const frame = $('#player-frame');
  if (streamUrls.length > 0) {
    const url = streamUrls[sourceIdx] ? streamUrls[sourceIdx].url.trim() : streamUrls[0].url.trim();
    frame.innerHTML = url ? `<iframe src="${url}" allowfullscreen></iframe>` : '<p style="color:#888;text-align:center;padding:40px;">No stream available</p>';
  } else {
    frame.innerHTML = '<p style="color:#888;text-align:center;padding:40px;">No stream available</p>';
  }

  // Source buttons
  const sourceNav = $('#source-nav');
  if (streamUrls.length > 1) {
    sourceNav.innerHTML = streamUrls.map((s, i) => `
      <button class="source-btn ${i === sourceIdx ? 'active' : ''}" onclick="playEpisode(${index}, ${i})">
        ${s.source || 'Source ' + (i + 1)}
      </button>
    `).join('');
    sourceNav.style.display = 'flex';
  } else {
    sourceNav.innerHTML = '';
    sourceNav.style.display = 'none';
  }

  // Episode nav
  const nav = $('#episode-nav');
  nav.innerHTML = currentDrama.episodes.map((e, i) => `
    <button class="ep-nav-btn ${i === index ? 'active' : ''}" onclick="playEpisode(${i})">Ep ${e.number}</button>
  `).join('');

  // Scroll active into view
  setTimeout(() => {
    const activeBtn = nav.querySelector('.active');
    if (activeBtn) activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, 100);
}

// Back button
document.addEventListener('DOMContentLoaded', () => {
  $('#back-btn').onclick = () => {
    showPage('drama');
    $('#player-frame').innerHTML = '';
  };

  initSearch();

  // Handle browser back/forward
  window.addEventListener('popstate', () => {
    navigate(location.pathname);
  });

  // Initial load
  navigate(location.pathname || '/');
});

// Expose to window
window.openDrama = openDrama;
window.playEpisode = playEpisode;
window.goToSlide = goToSlide;
window.doSearch = doSearch;
