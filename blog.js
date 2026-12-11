// Blog API Base URL
// Same origin when served by server.js; local server when opened as a file.
// (Named differently from script.js's API_BASE_URL: both load on the same page.)
const BLOG_API_URL = window.location.protocol.startsWith('http') ? '/api' : 'http://localhost:3000/api';

// Load blog posts
async function loadBlogPosts() {
    const blogPostsContainer = document.getElementById('blogPosts');
    if (!blogPostsContainer) return;

    try {
        const response = await fetch(`${BLOG_API_URL}/posts`);
        if (!response.ok) throw new Error('Failed to load blog posts');
        
        const posts = await response.json();
        
        if (posts.length === 0) {
            blogPostsContainer.innerHTML = '<div class="empty-state">No blog posts yet. Check back soon!</div>';
            return;
        }

        blogPostsContainer.innerHTML = posts.map(post => `
            <div class="blog-card" onclick="viewBlogPost('${post.id}')">
                ${post.imageUrl ? `<img src="${post.imageUrl}" alt="${post.title}" class="blog-card-image">` : '<div class="blog-card-image"></div>'}
                <div class="blog-card-content">
                    ${post.category ? `<span class="blog-card-category">${post.category}</span>` : ''}
                    <h3 class="blog-card-title">${post.title}</h3>
                    <p class="blog-card-excerpt">${post.excerpt}</p>
                    <div class="blog-card-meta">
                        <span class="blog-card-author">By ${post.author}</span>
                        <span class="blog-card-date">${formatDate(post.createdAt)}</span>
                    </div>
                </div>
            </div>
        `).join('');
    } catch (error) {
        console.error('Error loading blog posts:', error);
        blogPostsContainer.innerHTML = '<div class="empty-state">Error loading blog posts. Please try again later.</div>';
    }
}

// Load single blog post
async function loadBlogPostDetail() {
    const blogPostContainer = document.getElementById('blogPostDetail');
    if (!blogPostContainer) return;

    const urlParams = new URLSearchParams(window.location.search);
    const postId = urlParams.get('id');

    if (!postId) {
        blogPostContainer.innerHTML = '<div class="empty-state">Blog post not found.</div>';
        return;
    }

    try {
        const response = await fetch(`${BLOG_API_URL}/posts/${postId}`);
        if (!response.ok) throw new Error('Failed to load blog post');
        
        const post = await response.json();
        
        blogPostContainer.innerHTML = `
            ${post.imageUrl ? `<img src="${post.imageUrl}" alt="${post.title}" class="blog-detail-image">` : '<div class="blog-detail-image"></div>'}
            ${post.category ? `<span class="blog-detail-category">${post.category}</span>` : ''}
            <h1 class="blog-detail-title">${post.title}</h1>
            <div class="blog-detail-meta">
                <span class="blog-detail-author">By ${post.author}</span>
                <span class="blog-detail-date">${formatDate(post.createdAt)}</span>
            </div>
            <div class="blog-detail-content">${post.content}</div>
        `;

        // Update page title
        document.title = `${post.title} | Codelife Blog`;
    } catch (error) {
        console.error('Error loading blog post:', error);
        blogPostContainer.innerHTML = '<div class="empty-state">Error loading blog post. Please try again later.</div>';
    }
}

// View blog post
function viewBlogPost(postId) {
    window.location.href = `blog-detail.html?id=${postId}`;
}

// Format date
function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });
}

// Initialize based on current page
document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('blogPosts')) {
        loadBlogPosts();
    } else if (document.getElementById('blogPostDetail')) {
        loadBlogPostDetail();
    }
});


