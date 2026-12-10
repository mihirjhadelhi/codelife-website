// Shared site script: used by index, blog, blog-detail, privacy-policy and admin.

// ---------- Mobile navigation ----------
const navToggle = document.getElementById('navToggle');
const navMenu = document.getElementById('navMenu');

const closeMenu = () => {
    if (!navToggle || !navMenu) return;
    navMenu.classList.remove('active');
    navToggle.classList.remove('active');
    navToggle.setAttribute('aria-expanded', 'false');
};

if (navToggle && navMenu) {
    navToggle.addEventListener('click', () => {
        const open = navMenu.classList.toggle('active');
        navToggle.classList.toggle('active', open);
        navToggle.setAttribute('aria-expanded', String(open));
    });

    navMenu.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeMenu();
    });

    document.addEventListener('click', (e) => {
        if (!navMenu.contains(e.target) && !navToggle.contains(e.target)) closeMenu();
    });
}

// ---------- Header shadow on scroll ----------
const navbar = document.querySelector('.navbar');
const onScrollHeader = () => {
    if (navbar) navbar.classList.toggle('scrolled', window.scrollY > 10);
};
window.addEventListener('scroll', onScrollHeader, { passive: true });
onScrollHeader();

// ---------- Pre-fill the contact subject from CTA links ----------
const subjectInput = document.getElementById('subject');
document.querySelectorAll('a[data-subject]').forEach(link => {
    link.addEventListener('click', () => {
        if (!subjectInput) return;
        if (!subjectInput.value || subjectInput.dataset.prefilled === 'true') {
            subjectInput.value = link.dataset.subject;
            subjectInput.dataset.prefilled = 'true';
        }
    });
});
if (subjectInput) {
    subjectInput.addEventListener('input', () => { subjectInput.dataset.prefilled = 'false'; });
}

// ---------- Contact form ----------
const contactForm = document.getElementById('contactForm');
// Same origin when served by server.js; fall back to the local server when opened as a file.
const API_BASE_URL = window.location.protocol.startsWith('http') ? '/api' : 'http://localhost:3000/api';

const showFormMessage = (el, type, title, text) => {
    el.className = `form-message ${type}`;
    el.replaceChildren();

    const icon = document.createElement('div');
    icon.className = 'message-icon';
    icon.textContent = type === 'success' ? '✓' : '!';

    const content = document.createElement('div');
    content.className = 'message-content';
    const h3 = document.createElement('h3');
    h3.textContent = title;
    const p = document.createElement('p');
    p.textContent = text;
    content.append(h3, p);

    el.append(icon, content);
    el.style.display = 'flex';
    el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
};

if (contactForm) {
    contactForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const submitButton = document.getElementById('submitBtn');
        const formMessage = document.getElementById('formMessage');

        if (!contactForm.checkValidity()) {
            const firstInvalid = contactForm.querySelector(':invalid');
            showFormMessage(formMessage, 'error', 'A few details are missing',
                'Please fill in every field and use a valid email address.');
            if (firstInvalid) firstInvalid.focus();
            return;
        }

        const originalText = submitButton.textContent;
        const formData = {
            name: document.getElementById('name').value.trim(),
            email: document.getElementById('email').value.trim(),
            subject: document.getElementById('subject').value.trim(),
            message: document.getElementById('message').value.trim()
        };

        submitButton.disabled = true;
        submitButton.textContent = 'Sending...';
        formMessage.style.display = 'none';

        try {
            const response = await fetch(`${API_BASE_URL}/contact`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });

            const contentType = response.headers.get('content-type') || '';
            if (!contentType.includes('application/json')) {
                throw new Error('The server returned an unexpected response.');
            }
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || data.error || 'Failed to send message.');
            }

            showFormMessage(formMessage, 'success', 'Thank you for reaching out!',
                "We've received your message and will get back to you within one business day.");
            contactForm.reset();
            if (subjectInput) subjectInput.dataset.prefilled = 'false';
        } catch (error) {
            console.error('Error sending message:', error);
            const network = /fetch|NetworkError/i.test(error.message);
            showFormMessage(formMessage, 'error', 'Something went wrong',
                (network ? 'We could not reach the server. ' : `${error.message} `) +
                'Please try again, or email us at contact@codelife.biz.');
        } finally {
            submitButton.textContent = originalText;
            submitButton.disabled = false;
        }
    });
}

// ---------- Scroll reveal ----------
const revealEls = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window && revealEls.length) {
    const revealObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
                revealObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

    // Stagger items that share a parent (cards, steps, industries)
    revealEls.forEach(el => {
        const siblings = Array.from(el.parentElement.children).filter(c => c.classList.contains('reveal'));
        const index = siblings.indexOf(el);
        if (siblings.length > 2 && index > 0) el.style.transitionDelay = `${Math.min(index, 7) * 70}ms`;
        revealObserver.observe(el);
    });
} else {
    revealEls.forEach(el => el.classList.add('is-visible'));
}

// ---------- Active nav link while scrolling (home page) ----------
const sections = document.querySelectorAll('main section[id], main[id]');
const sectionLinks = document.querySelectorAll('.nav-link[href^="#"]');

if (sections.length && sectionLinks.length) {
    const setActive = () => {
        const offset = (navbar ? navbar.offsetHeight : 0) + 120;
        let current = 'home';
        sections.forEach(section => {
            if (section.id !== 'home' && window.scrollY >= section.offsetTop - offset) current = section.id;
        });
        sectionLinks.forEach(link => {
            link.classList.toggle('active', link.getAttribute('href') === `#${current}`);
        });
    };
    window.addEventListener('scroll', setActive, { passive: true });
    setActive();
}
