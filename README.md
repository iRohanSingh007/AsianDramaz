# AsianDramaz

A modern Asian drama streaming platform built with Node.js and Express.

## Features

- Browse latest Asian dramas from multiple countries
- Search functionality with real-time results
- Drama detail pages with episode listings
- Built-in video player with multiple source support
- Responsive design for mobile and desktop
- Dark theme with modern UI

## Tech Stack

- **Backend**: Node.js, Express
- **Frontend**: HTML, CSS, JavaScript
- **API**: AsiaFlix API

## Installation

1. Clone the repository:
```bash
git clone https://github.com/yourusername/AsianDramaz.git
cd AsianDramaz
```

2. Install dependencies:
```bash
npm install
```

3. Start the server:
```bash
npm start
```

4. Open your browser and visit `http://localhost:3000`

## API

This project uses the AsiaFlix API to fetch drama data. The API endpoints are:

- `GET /api/home` - Fetch homepage content
- `GET /api/drama?slug=<slug>` - Fetch drama details
- `GET /api/search?q=<query>` - Search for dramas

## License

MIT
