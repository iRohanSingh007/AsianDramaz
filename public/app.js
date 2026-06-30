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
  window.scrollTo(0, 0);
  $$('.nav-link').forEach(l => l.classList.remove('active'));
  if (page === 'home') $$('.nav-link')[0].classList.add('active');
}

// Router
function parsePath(path) {
  if (path === '/' || path === '') return { page: 'home' };
  const dramaMatch = path.match(/^\/drama\/([^/]+)\/episode\/(\d+)$/);
  if (dramaMatch) return { page: 'player', slug: dramaMatch[1], episode: parseInt(dramaMatch[2]) };
  const detailMatch = path.match(/^\/drama\/([^/]+)$/);
  if (detailMatch) return { page: 'drama', slug: detailMatch[1] };
  if (path.startsWith('/search')) return { page: 'search' };
  return { page: 'home' };
}

function navigate(path, push = false) {
  const route = parsePath(path);
  if (push) history.pushState({}, '', path);

  if (route.page === 'home') {
    showPage('home');
    loadHome();
  } else if (route.page === 'drama') {
    showPage('drama');
    loadDrama(route.slug);
  } else if (route.page === 'player') {
    showPage('player');
    loadDramaForPlayer(route.slug, route.episode);
  } else if (route.page === 'search') {
    showPage('search');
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
  navigate('/search?q=' + encodeURIComponent(q), true);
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
      <div class="carousel-item" onclick="navigate('/drama/${item.slug}', true)">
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
      <div class="trending-item" onclick="navigate('/drama/${item.slug}', true)">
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
  card.onclick = () => navigate('/drama/' + item.slug, true);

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
async function loadDrama(slug) {
  showLoading();
  try {
    const drama = await fetchDrama(slug);
    currentDrama = drama;
    renderDrama(drama);
  } catch (e) {
    console.error('Failed to load drama:', e);
  }
  hideLoading();
}

// Player (loads drama then plays specific episode)
async function loadDramaForPlayer(slug, epNum) {
  showLoading();
  try {
    if (!currentDrama || currentDrama.slug !== slug) {
      const drama = await fetchDrama(slug);
      currentDrama = drama;
    }
    const epIndex = (currentDrama.episodes || []).findIndex(e => e.number === epNum);
    if (epIndex !== -1) {
      playEpisode(epIndex, 0, false);
    } else if (currentDrama.episodes && currentDrama.episodes.length > 0) {
      playEpisode(0, 0, false);
    }
  } catch (e) {
    console.error('Failed to load drama for player:', e);
  }
  hideLoading();
}

function renderDrama(drama) {
  const container = $('#drama-detail');

  const genres = (drama.genres || []).map(g =>
    `<span class="genre-tag">${g.name}</span>`
  ).join('');

  const episodes = drama.episodes || [];
  const altNames = (drama.altNames || []).filter(Boolean);
  const rating = drama.rating;
  const releaseDate = drama.releaseDate ? new Date(drama.releaseDate).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) : null;

  container.innerHTML = `
    <div class="drama-header">
      <div class="drama-poster">
        <img src="${drama.image}" alt="${drama.name}">
        ${drama.coverImage ? `<img src="${drama.coverImage}" alt="${drama.name} cover" style="margin-top:12px;border-radius:12px;">` : ''}
      </div>
      <div class="drama-info">
        <h1>${drama.name}</h1>
        ${altNames.length > 0 ? `<p class="alt-names">${altNames.join(' / ')}</p>` : ''}
        <div class="drama-meta">
          ${drama.country ? `<span>${drama.country}</span>` : ''}
          ${drama.releaseYear ? `<span>${drama.releaseYear}</span>` : ''}
          ${drama.status ? `<span class="status-badge ${drama.status.toLowerCase()}">${drama.status}</span>` : ''}
          ${drama.type ? `<span class="type-badge">${drama.type}</span>` : ''}
          ${drama.runtime ? `<span>${drama.runtime}</span>` : ''}
          ${drama.networks ? `<span>${drama.networks}</span>` : ''}
        </div>
        ${rating ? `
          <div class="rating-box">
            <span class="rating-score">${rating.value}</span>
            <span class="rating-max">/ ${rating.bestRating}</span>
          </div>
        ` : ''}
        <div class="genre-tags">${genres}</div>
        ${drama.description ? `<p class="drama-description">${drama.description}</p>` : ''}
        ${drama.directors ? `<p class="drama-extra"><strong>Director:</strong> ${drama.directors}</p>` : ''}
        ${drama.casts && drama.casts.length > 0 ? `<p class="drama-extra"><strong>Cast:</strong> ${Array.isArray(drama.casts) ? drama.casts.join(', ') : drama.casts}</p>` : ''}
        ${releaseDate ? `<p class="drama-extra"><strong>Release Date:</strong> ${releaseDate}</p>` : ''}
      </div>
    </div>
    ${episodes.length > 0 ? `
      <div class="episodes-section">
        <h2>Episodes (${episodes.length})</h2>
        <div class="episode-grid">
          ${episodes.map((ep, i) => `
            <button class="episode-btn" onclick="navigate('/drama/${drama.slug}/episode/${ep.number}', true)">${ep.number}</button>
          `).join('')}
        </div>
      </div>
    ` : `
      <div class="episodes-section">
        <p style="color:var(--text-secondary);">No episodes available</p>
      </div>
    `}
  `;
}

function playEpisode(index, sourceIdx = 0, pushState = true) {
  if (!currentDrama || !currentDrama.episodes) return;
  currentEpisode = index;
  currentSourceIndex = sourceIdx;
  const ep = currentDrama.episodes[index];
  const streamUrls = ep.streamUrls || [];

  if (pushState) {
    navigate(`/drama/${currentDrama.slug}/episode/${ep.number}`, true);
    showPage('player');
  }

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
      <button class="source-btn ${i === sourceIdx ? 'active' : ''}" onclick="switchSource(${index}, ${i})">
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
    <button class="ep-nav-btn ${i === index ? 'active' : ''}" onclick="navigate('/drama/${currentDrama.slug}/episode/${e.number}', true)">Ep ${e.number}</button>
  `).join('');

  setTimeout(() => {
    const activeBtn = nav.querySelector('.active');
    if (activeBtn) activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, 100);
}

function switchSource(epIndex, sourceIdx) {
  playEpisode(epIndex, sourceIdx, false);
}

// Init
document.addEventListener('DOMContentLoaded', () => {
  initSearch();

  window.addEventListener('popstate', () => {
    const route = parsePath(location.pathname);
    if (route.page === 'home') {
      showPage('home');
      loadHome();
    } else if (route.page === 'drama') {
      showPage('drama');
      loadDrama(route.slug);
    } else if (route.page === 'player') {
      showPage('player');
      loadDramaForPlayer(route.slug, route.episode);
    } else if (route.page === 'search') {
      showPage('search');
    }
  });

  navigate(location.pathname || '/');
});

// Expose to window
window.navigate = navigate;
window.switchSource = switchSource;
window.goToSlide = goToSlide;
window.doSearch = doSearch;
