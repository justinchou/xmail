const XmailComments = {
    config: {
        siteId: null,
        apiKey: null,
        selector: null,
        recaptchaSiteKey: null,
        enableRecaptcha: false, // New: reCAPTCHA toggle
    },

    init: function(options) {
        this.config.apiBase = options.apiBase || 'http://localhost:3000/api';
        this.config.siteId = options.siteId;
        this.config.apiKey = options.apiKey;
        this.config.selector = options.selector;
        this.config.recaptchaSiteKey = options.recaptchaSiteKey;
        this.config.enableRecaptcha = options.enableRecaptcha === true; // New: Get from options

        if (!this.config.siteId || !this.config.apiKey || !this.config.selector) {
            console.error("XmailComments: siteId, apiKey, and selector are required.");
            return;
        }

        const container = document.querySelector(this.config.selector);
        if (container) {
            this.renderUI(container);
            this.addEventListeners();
            this.fetchComments();

            if (this.config.enableRecaptcha && this.config.recaptchaSiteKey) { // Check enableRecaptcha
                this.loadRecaptchaScript();
            }
        } else {
            console.error(`XmailComments: Element with selector '${this.config.selector}' not found.`);
        }
    },

    loadRecaptchaScript: function() {
        const script = document.createElement('script');
        script.src = `https://www.google.com/recaptcha/api.js?render=${this.config.recaptchaSiteKey}`;
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);

        script.onload = () => {
            grecaptcha.ready(() => {
                // reCAPTCHA is ready
            });
        };
    },

    renderUI: function(container) {
        container.innerHTML = `
            <div class="xmail-comments-container">
                <h3>Leave a Comment</h3>
                <div id="xmail-comments-list" class="xmail-comments-list"></div>
                <hr>
                <div class="xmail-comment-form">
                    <textarea id="xmail-comment-input" placeholder="Write your comment..."></textarea>
                    <button id="xmail-submit-comment">Submit</button>
                    ${(this.config.enableRecaptcha && this.config.recaptchaSiteKey) ? '<div id="recaptcha-badge" class="grecaptcha-badge" data-sitekey="' + this.config.recaptchaSiteKey + '" data-size="invisible"></div>' : ''}
                </div>
            </div>
        `;
    },

    addEventListeners: function() {
        document.getElementById('xmail-submit-comment').addEventListener('click', () => {
            this.postComment();
        });
    },

    fetchComments: async function() {
        try {
            const response = await fetch(`${this.config.apiBase}/messages?siteId=${this.config.siteId}`);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            const messages = await response.json();
            console.log('Fetched messages:', messages); // DEBUG LOG 1

            const commentsList = document.getElementById('xmail-comments-list');
            console.log('Comments list element:', commentsList); // DEBUG LOG 2

            commentsList.innerHTML = '';

            if (messages.length === 0) {
                commentsList.innerHTML = '<p>No comments yet. Be the first!</p>';
            } else {
                messages.forEach(msg => {
                    console.log('Processing message:', msg); // DEBUG LOG 3
                    const commentDiv = document.createElement('div');
                    commentDiv.className = 'xmail-comment';
                    commentDiv.textContent = `${new Date(msg.createdAt).toLocaleString()}: ${msg.text}`;
                    commentsList.appendChild(commentDiv);
                });
            }
        } catch (error) {
            console.error('Error fetching comments:', error);
            const commentsList = document.getElementById('xmail-comments-list');
            commentsList.innerHTML = '<p>Could not load comments.</p>';
        }
    },

    postComment: async function() {
        const input = document.getElementById('xmail-comment-input');
        const text = input.value.trim();
        if (!text) return;

        let recaptchaToken = null;
        if (this.config.enableRecaptcha && this.config.recaptchaSiteKey) { // Check enableRecaptcha
            try {
                recaptchaToken = await grecaptcha.execute(this.config.recaptchaSiteKey, { action: 'submit_comment' });
            } catch (error) {
                console.error('reCAPTCHA execution failed:', error);
                alert('reCAPTCHA verification failed. Please try again.');
                return;
            }
        }

        try {
            const response = await fetch(`${this.config.apiBase}/messages`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-API-KEY': this.config.apiKey,
                },
                body: JSON.stringify({ text: text, recaptchaToken: recaptchaToken }),
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || 'Failed to post comment.');
            }

            input.value = '';
            this.fetchComments();
        } catch (error) {
            console.error('Error posting comment:', error);
            alert(`Error: ${error.message}`);
        }
    }
};