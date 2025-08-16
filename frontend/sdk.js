// Xmail Comments SDK
const XmailComments = {
    config: {
        apiBase: 'http://localhost:3000/api',
        siteId: null,
        apiKey: null,
        selector: null,
    },

    init: function(options) {
        this.config.siteId = options.siteId;
        this.config.apiKey = options.apiKey;
        this.config.selector = options.selector;

        if (!this.config.siteId || !this.config.apiKey || !this.config.selector) {
            console.error("XmailComments: siteId, apiKey, and selector are required.");
            return;
        }

        const container = document.querySelector(this.config.selector);
        if (container) {
            this.renderUI(container);
            this.addEventListeners();
            this.fetchComments();
        } else {
            console.error(`XmailComments: Element with selector '${this.config.selector}' not found.`);
        }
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
            const commentsList = document.getElementById('xmail-comments-list');
            commentsList.innerHTML = ''; // Clear old comments

            if (messages.length === 0) {
                commentsList.innerHTML = '<p>No comments yet. Be the first!</p>';
            } else {
                messages.forEach(msg => {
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

        try {
            const response = await fetch(`${this.config.apiBase}/messages`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-API-KEY': this.config.apiKey,
                },
                body: JSON.stringify({ text: text }),
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || 'Failed to post comment.');
            }

            input.value = '';
            this.fetchComments(); // Refresh comments list
        } catch (error) {
            console.error('Error posting comment:', error);
            alert(`Error: ${error.message}`);
        }
    }
};