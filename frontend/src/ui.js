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
    this._injectStyles();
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
          this.showToast('Invalid JSON in Custom Data field.', 'error');
          return;
        }
      }

      try {
        // The service now includes visitorId automatically
        await this.service.postMessage({ text: textInput.value, metadata });
        this.showToast('Comment submitted successfully! It will appear after approval.', 'success');
        // Clear all inputs on success
        textInput.value = '';
        emailInput.value = '';
        phoneInput.value = '';
        addressInput.value = '';
        metadataInput.value = '';
        this.refreshComments();
      } catch (error) {
        console.error('Error posting comment:', error);
        this.showToast(`Error: ${error.message}`, 'error');
      }
    });
  }

  async refreshComments() {
    const commentsList = this.container.querySelector('#xmail-comments-list');
    try {
      // Fetch both public and private messages in parallel
      const [publicMessages, privateMessages] = await Promise.all([
        this.service.getPublicMessages(),
        this.service.getPrivateMessages(),
      ]);

      // Merge and de-duplicate messages
      const allMessages = new Map();
      publicMessages.forEach(msg => allMessages.set(msg.id, msg));
      privateMessages.forEach(msg => allMessages.set(msg.id, msg)); // Overwrites public with private if ID is the same

      const uniqueMessages = Array.from(allMessages.values());
      uniqueMessages.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)); // Sort by newest first

      commentsList.innerHTML = '';
      if (uniqueMessages.length === 0) {
        commentsList.innerHTML = '<p>No comments yet. Be the first!</p>';
      } else {
        uniqueMessages.forEach(msg => {
          const commentDiv = document.createElement('div');
          commentDiv.className = 'xmail-comment';
          
          let statusIndicator = '';
          if (msg.status === 'PENDING') {
            statusIndicator = '<span>(Pending approval)</span>';
          } else if (msg.status === 'REJECTED') {
            statusIndicator = '<span>(Rejected)</span>';
          }

          commentDiv.innerHTML = `${new Date(msg.createdAt).toLocaleString()}: ${msg.text} ${statusIndicator}`;
          commentsList.appendChild(commentDiv);
        });
      }
    } catch (error) {
      console.error('Error fetching comments:', error);
      commentsList.innerHTML = '<p>Could not load comments.</p>';
    }
  }

  showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `xmail-toast xmail-toast-${type}`;
    toast.textContent = message;

    document.body.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('xmail-toast-fade-out');
      setTimeout(() => {
        toast.remove();
      }, 500);
    }, 3000);
  }

  _injectStyles() {
    const style = document.createElement('style');
    style.textContent = `
      .xmail-toast {
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        border-radius: 5px;
        color: #fff;
        font-family: sans-serif;
        z-index: 9999;
        box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        opacity: 1;
        transition: opacity 0.5s, top 0.5s;
      }
      .xmail-toast-success {
        background-color: #28a745;
      }
      .xmail-toast-error {
        background-color: #dc3545;
      }
      .xmail-toast-fade-out {
        opacity: 0;
        top: -50px;
      }
      .xmail-comment span {
        font-style: italic;
        color: #888;
        font-size: 0.9em;
        margin-left: 8px;
      }
    `;
    document.head.appendChild(style);
  }
}
