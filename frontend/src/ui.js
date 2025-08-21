/**
 * UI Layer for XMAIL Widget
 */
export class XmailWidget {
  constructor(selector, service) {
    this.container = document.querySelector(selector);
    if (!this.container) {
      throw new Error(`Element with selector '${selector}' not found.`);
    }
    this.service = service;
  }

  render() {
    this.container.innerHTML = `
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
          </div>
      </div>
    `;
    this.addEventListeners();
    this.refreshComments();
  }

  addEventListeners() {
    this.container.querySelector('#xmail-submit-comment').addEventListener('click', async () => {
      const textInput = this.container.querySelector('#xmail-comment-input');
      const emailInput = this.container.querySelector('#xmail-email-input');
      const phoneInput = this.container.querySelector('#xmail-phone-input');
      const addressInput = this.container.querySelector('#xmail-address-input');
      const metadataInput = this.container.querySelector('#xmail-metadata-input');

      const metadata = {};
      if (emailInput && emailInput.value.trim()) metadata.email = emailInput.value.trim();
      if (phoneInput && phoneInput.value.trim()) metadata.phone = phoneInput.value.trim();
      if (addressInput && addressInput.value.trim()) metadata.address = addressInput.value.trim();
      if (metadataInput && metadataInput.value.trim()) {
        try {
          metadata.custom = JSON.parse(metadataInput.value.trim());
        } catch (e) {
          alert('Invalid JSON in Custom Data field.');
          return;
        }
      }

      try {
        await this.service.postMessage({ text: textInput.value, metadata });
        textInput.value = ''; // Clear main input
        this.refreshComments();
      } catch (error) {
        console.error('Error posting comment:', error);
        alert(`Error: ${error.message}`);
      }
    });
  }

  async refreshComments() {
    const commentsList = this.container.querySelector('#xmail-comments-list');
    try {
      const messages = await this.service.getMessages();
      commentsList.innerHTML = '';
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
      commentsList.innerHTML = '<p>Could not load comments.</p>';
    }
  }
}
