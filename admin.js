// Admin API Base URL
// Same origin when served by server.js; local server when opened as a file.
// (Named differently from script.js's API_BASE_URL: both load on the same page.)
const ADMIN_API_URL = window.location.protocol.startsWith('http') ? '/api' : 'http://localhost:3000/api';

// Authentication
const AUTH_TOKEN_KEY = 'admin_auth_token';

// Check authentication on page load
document.addEventListener('DOMContentLoaded', () => {
    checkAuthentication();
});

// Check if user is authenticated
async function checkAuthentication() {
    const token = localStorage.getItem(AUTH_TOKEN_KEY);
    
    if (!token) {
        showLoginModal();
        return;
    }

    // Verify token with server
    try {
        const response = await fetch(`${ADMIN_API_URL}/auth/verify`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            }
        });

        if (response.ok) {
            showAdminContent();
            loadAdminPosts();
        } else {
            localStorage.removeItem(AUTH_TOKEN_KEY);
            showLoginModal();
        }
    } catch (error) {
        console.error('Auth verification error:', error);
        localStorage.removeItem(AUTH_TOKEN_KEY);
        showLoginModal();
    }
}

// Show login modal
function showLoginModal() {
    document.getElementById('loginModal').style.display = 'flex';
    document.getElementById('adminContent').style.display = 'none';
}

// Show admin content
function showAdminContent() {
    document.getElementById('loginModal').style.display = 'none';
    document.getElementById('adminContent').style.display = 'block';
}

// Login form submission
const loginForm = document.getElementById('loginForm');
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const username = document.getElementById('username').value;
        const password = document.getElementById('password').value;
        const errorDiv = document.getElementById('loginError');

        try {
            const response = await fetch(`${ADMIN_API_URL}/auth/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ username, password })
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({ message: 'Server error occurred' }));
                errorDiv.textContent = errorData.message || `Server error: ${response.status}`;
                errorDiv.style.display = 'block';
                return;
            }

            const data = await response.json();

            if (data.token) {
                localStorage.setItem(AUTH_TOKEN_KEY, data.token);
                errorDiv.style.display = 'none';
                showAdminContent();
                loadAdminPosts();
            } else {
                errorDiv.textContent = data.message || 'Invalid username or password';
                errorDiv.style.display = 'block';
            }
        } catch (error) {
            console.error('Login error:', error);
            let errorMessage = 'Error connecting to server. ';
            
            if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
                errorMessage += 'Make sure the backend server is running on http://localhost:3000. ';
                errorMessage += 'If opening the file directly, use a local server instead (see README.md).';
            } else {
                errorMessage += error.message;
            }
            
            errorDiv.textContent = errorMessage;
            errorDiv.style.display = 'block';
        }
    });
}

// Logout
const logoutBtn = document.getElementById('logoutBtn');
if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
        localStorage.removeItem(AUTH_TOKEN_KEY);
        showLoginModal();
        document.getElementById('loginForm').reset();
    });
}

// Get auth token for API requests
function getAuthToken() {
    return localStorage.getItem(AUTH_TOKEN_KEY);
}

// Blog form submission
const blogForm = document.getElementById('blogForm');
if (blogForm) {
    blogForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const formData = {
            title: document.getElementById('title').value,
            author: document.getElementById('author').value,
            excerpt: document.getElementById('excerpt').value,
            content: document.getElementById('content').value,
            category: document.getElementById('category').value || null,
            imageUrl: document.getElementById('imageUrl').value || null
        };

        try {
            const token = getAuthToken();
            if (!token) {
                alert('You must be logged in to create a blog post');
                showLoginModal();
                return;
            }

            const response = await fetch(`${ADMIN_API_URL}/posts`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`
                },
                body: JSON.stringify(formData)
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.message || 'Failed to create blog post');
            }

            const result = await response.json();
            alert('Blog post created successfully!');
            blogForm.reset();
            loadAdminPosts();
        } catch (error) {
            console.error('Error creating blog post:', error);
            alert('Error creating blog post: ' + error.message);
        }
    });
}

// Reset form
const resetForm = document.getElementById('resetForm');
if (resetForm) {
    resetForm.addEventListener('click', () => {
        blogForm.reset();
    });
}

// Load admin posts list
async function loadAdminPosts() {
    const adminPostsList = document.getElementById('adminPostsList');
    if (!adminPostsList) return;

    try {
        const token = getAuthToken();
        const headers = {
            'Content-Type': 'application/json'
        };
        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }

        const response = await fetch(`${ADMIN_API_URL}/posts`, {
            headers: headers
        });
        if (!response.ok) throw new Error('Failed to load posts');
        
        const posts = await response.json();
        
        if (posts.length === 0) {
            adminPostsList.innerHTML = '<div class="empty-state">No blog posts yet. Create your first post above!</div>';
            return;
        }

        adminPostsList.innerHTML = posts.map(post => `
            <div class="admin-post-item">
                <div class="admin-post-info">
                    <h3>${post.title}</h3>
                    <p>By ${post.author} • ${formatDate(post.createdAt)}</p>
                </div>
                <div class="admin-post-actions">
                    <button class="btn btn-primary btn-small" onclick="viewPost('${post.id}')">View</button>
                    <button class="btn btn-danger btn-small" onclick="deletePost('${post.id}')">Delete</button>
                </div>
            </div>
        `).join('');
    } catch (error) {
        console.error('Error loading posts:', error);
        adminPostsList.innerHTML = '<div class="empty-state">Error loading posts. Please try again later.</div>';
    }
}

// Delete post
async function deletePost(postId) {
    if (!confirm('Are you sure you want to delete this blog post?')) {
        return;
    }

    try {
        const token = getAuthToken();
        if (!token) {
            alert('You must be logged in to delete a blog post');
            showLoginModal();
            return;
        }

        const response = await fetch(`${ADMIN_API_URL}/posts/${postId}`, {
            method: 'DELETE',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.message || 'Failed to delete post');
        }

        alert('Blog post deleted successfully!');
        loadAdminPosts();
    } catch (error) {
        console.error('Error deleting post:', error);
        alert('Error deleting post: ' + error.message);
    }
}

// View post
function viewPost(postId) {
    window.open(`blog-detail.html?id=${postId}`, '_blank');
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

// Note: loadAdminPosts is called after successful authentication


