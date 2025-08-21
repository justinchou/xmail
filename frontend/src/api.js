/**
 * Network Layer for XMAIL API
 */
export class XmailService {
  constructor({ apiBase, siteId, apiKey }) {
    if (!apiBase || !siteId || !apiKey) {
      throw new Error('apiBase, siteId, and apiKey are required.');
    }
    this.apiBase = apiBase;
    this.siteId = siteId;
    this.apiKey = apiKey;
  }

  async getMessages() {
    const response = await fetch(`${this.apiBase}/messages?siteId=${this.siteId}`);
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
