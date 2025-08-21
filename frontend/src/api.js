/**
 * Network Layer for XMAIL API
 */
export class XmailService {
  constructor({ apiBase, siteId, apiKey, visitorId }) {
    if (!apiBase || !siteId || !apiKey || !visitorId) {
      throw new Error('apiBase, siteId, apiKey, and visitorId are required.');
    }
    this.apiBase = apiBase;
    this.siteId = siteId;
    this.apiKey = apiKey;
    this.visitorId = visitorId;
  }

  // Gets all APPROVED public messages
  async getPublicMessages() {
    const response = await fetch(`${this.apiBase}/messages?siteId=${this.siteId}`);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return response.json();
  }

  // Gets the current user's own messages (all statuses)
  async getPrivateMessages() {
    const response = await fetch(`${this.apiBase}/messages/private?siteId=${this.siteId}&visitorId=${this.visitorId}`);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return response.json();
  }

  async postMessage({ text, metadata, recaptchaToken }) {
    if (!text || !text.trim()) {
      throw new Error('Message text cannot be empty.');
    }

    const response = await fetch(`${this.apiBase}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-KEY': this.apiKey,
      },
      body: JSON.stringify({
        text: text.trim(),
        visitorId: this.visitorId, // Include the visitorId
        recaptchaToken,
        metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error || 'Failed to post message.');
    }

    return response.json();
  }
}
