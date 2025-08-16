// A simple placeholder for the SDK
console.log("Xmail Comments SDK loaded.");

const XmailComments = {
    init: function(options) {
        console.log("Initializing comments for site:", options.siteId);
        const container = document.querySelector(options.selector);
        if (container) {
            container.innerHTML = `
                <h2>Leave a Comment</h2>
                <div class="comments-container">
                    <div id="comments-list"></div>
                    <hr>
                    <textarea id="comment-input" placeholder="Write your comment..."></textarea>
                    <button id="submit-comment">Submit</button>
                </div>
            `;
            this.fetchComments();

            document.getElementById('submit-comment').addEventListener('click', () => {
                this.postComment();
            });
        }
    },
    fetchComments: async function() {
        try {
            const response = await fetch('http://localhost:3000/messages');
            const messages = await response.json();
            const commentsList = document.getElementById('comments-list');
            commentsList.innerHTML = ''; // Clear old comments
            messages.forEach(msg => {
                const commentDiv = document.createElement('div');
                commentDiv.className = 'comment';
                commentDiv.textContent = `${new Date(msg.timestamp).toLocaleString()}: ${msg.text}`;
                commentsList.appendChild(commentDiv);
            });
        } catch (error) {
            console.error('Error fetching comments:', error);
        }
    },
    postComment: async function() {
        const input = document.getElementById('comment-input');
        const text = input.value.trim();
        if (!text) return;

        try {
            await fetch('http://localhost:3000/messages', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ text: text }),
            });
            input.value = '';
            this.fetchComments(); // Refresh comments list
        } catch (error) {
            console.error('Error posting comment:', error);
        }
    }
};