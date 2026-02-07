# CodeLife Technologies Website

A modern website for CodeLife Technologies with a full-featured blog system.

## Features

- **Homepage** - Company information, services, and contact details
- **Blog** - Dynamic blog with listing and detail pages
- **Admin Panel** - Create, view, and manage blog posts
- **Backend API** - RESTful API for blog management

## Setup Instructions

### 1. Install Dependencies

```bash
npm install
```

### 2. Start the Backend Server

```bash
npm start
```

For development with auto-reload:

```bash
npm run dev
```

The server will run on `http://localhost:3000`

### 3. Open the Website

Simply open `index.html` in your web browser, or use a local server:

```bash
# Using Python
python -m http.server 8000

# Using Node.js (http-server)
npx http-server
```

Then visit `http://localhost:8000`

## Project Structure

```
website/
├── index.html          # Homepage
├── blog.html           # Blog listing page
├── blog-detail.html     # Blog post detail page
├── admin.html          # Admin panel for blog management
├── styles.css          # Main stylesheet
├── blog.css            # Blog-specific styles
├── script.js           # Main JavaScript
├── blog.js             # Blog frontend functionality
├── admin.js            # Admin panel functionality
├── server.js           # Backend API server
├── package.json        # Node.js dependencies
└── data/               # Data storage (created automatically)
    └── posts.json      # Blog posts storage
```

## API Endpoints

- `GET /api/posts` - Get all blog posts
- `GET /api/posts/:id` - Get a single blog post
- `POST /api/posts` - Create a new blog post
- `PUT /api/posts/:id` - Update a blog post
- `DELETE /api/posts/:id` - Delete a blog post
- `GET /api/health` - Health check

## Authentication

The admin panel is protected with username and password authentication.

**Default Credentials:**
- Username: `admin`
- Password: `admin123`

**⚠️ Important:** Change these credentials in production by setting environment variables:
```bash
ADMIN_USERNAME=your_username
ADMIN_PASSWORD=your_secure_password
```

Or modify the credentials directly in `server.js`:
```javascript
const ADMIN_USERNAME = 'your_username';
const ADMIN_PASSWORD = 'your_secure_password';
```

## Usage

### Creating a Blog Post

1. Open `admin.html` in your browser
2. **Login** with your username and password
3. Fill in the form:
   - Title (required)
   - Author (required)
   - Excerpt (required)
   - Content (required)
   - Category (optional)
   - Featured Image URL (optional)
3. Click "Create Blog Post"

### Viewing Blog Posts

- Visit `blog.html` to see all blog posts
- Click on any post to view the full article

## Technologies Used

- HTML5
- CSS3
- JavaScript (Vanilla)
- Node.js
- Express.js
- JSON file storage

## Notes

- Make sure the backend server is running before using the blog features
- Blog data is stored in `data/posts.json`
- The API uses CORS to allow frontend requests


