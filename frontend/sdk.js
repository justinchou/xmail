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
                    <input type="email" id="xmail-email-input" placeholder="Your Email (optional)">
                    <input type="tel" id="xmail-phone-input" placeholder="Your Phone (optional)">
                    <input type="text" id="xmail-address-input" placeholder="Your Address (optional)">
                    <textarea id="xmail-comment-input" placeholder="Write your message..."></textarea>
                    <textarea id="xmail-metadata-input" placeholder="Custom Data (JSON, optional)" rows="4"></textarea>
                    <button id="xmail-submit-comment">Submit</button>
                    ${(this.config.enableRecaptcha && this.config.recaptchaSiteKey) ? '<div id="recaptcha-badge" class="grecaptcha-badge" data-sitekey="' + this.config.recaptchaSiteKey + '" data-size="invisible"></div>' : ''}
                </div>
            </div>
        `;
    },

    addEventListeners: function() {
        document.getElementById('xmail-submit-comment').addEventListener('click', () => {
            const textInput = document.getElementById('xmail-comment-input');
            const emailInput = document.getElementById('xmail-email-input');
            const phoneInput = document.getElementById('xmail-phone-input');
            const addressInput = document.getElementById('xmail-address-input');
            const metadataInput = document.getElementById('xmail-metadata-input');

            const commentData = {
                text: textInput.value,
            };

            if (emailInput && emailInput.value.trim()) {
                commentData.email = emailInput.value.trim();
            }
            if (phoneInput && phoneInput.value.trim()) {
                commentData.phone = phoneInput.value.trim();
            }
            if (addressInput && addressInput.value.trim()) {
                commentData.address = addressInput.value.trim();
            }
            if (metadataInput && metadataInput.value.trim()) {
                try {
                    commentData.customMetadata = JSON.parse(metadataInput.value.trim());
                } catch (e) {
                    alert('Invalid JSON in Custom Data field. Please enter valid JSON.');
                    console.error('Invalid JSON in metadata input:', e);
                    return; // Stop submission if JSON is invalid
                }
            }

            this.postComment(commentData);

            // Clear optional fields after submission
            if (emailInput) emailInput.value = '';
            if (phoneInput) phoneInput.value = '';
            if (addressInput) addressInput.value = '';
            if (metadataInput) metadataInput.value = '';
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

    postComment: async function(commentData) { // Accept commentData object
        const text = commentData.text ? commentData.text.trim() : '';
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

        // Construct metadata object
        const metadata = {};
        for (const key in commentData) {
            if (key !== 'text') { // Exclude 'text' from metadata
                metadata[key] = commentData[key];
            }
        }

        try {
            const response = await fetch(`${this.config.apiBase}/messages`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-API-KEY': this.config.apiKey,
                },
                body: JSON.stringify({
                    text: text,
                    recaptchaToken: recaptchaToken,
                    metadata: Object.keys(metadata).length > 0 ? metadata : undefined, // Include metadata if not empty
                }),
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || 'Failed to post comment.');
            }

            // Clear input only if it's the default UI
            const input = document.getElementById('xmail-comment-input');
            if (input) {
                input.value = '';
            }
            this.fetchComments();
        } catch (error) {
            console.error('Error posting comment:', error);
            alert(`Error: ${error.message}`);
        }
    }
};