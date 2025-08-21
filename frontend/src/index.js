import { XmailService } from './api.js';
import { XmailWidget } from './ui.js';

function getOrCreateVisitorId() {
  const STORAGE_KEY = 'xmail_visitor_id';
  let visitorId = localStorage.getItem(STORAGE_KEY);
  if (!visitorId) {
    // Simple UUID v4 generator
    visitorId = ([1e7]+-1e3+-4e3+-8e3+-1e11).replace(/[018]/g, c =>
      (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)
    );
    localStorage.setItem(STORAGE_KEY, visitorId);
  }
  return visitorId;
}

// Directly attach the public interface to the window object
window.XmailComments = {
  init: function(options) {
    try {
      const visitorId = getOrCreateVisitorId();

      // 1. Initialize the Network Layer
      const service = new XmailService({
        apiBase: options.apiBase,
        siteId: options.siteId,
        apiKey: options.apiKey,
        visitorId: visitorId, // Pass the visitorId
      });

      // 2. Initialize the UI Layer with the service
      const widget = new XmailWidget(options.selector, service);

      // 3. Render the widget
      widget.render();

    } catch (error) {
      console.error("Failed to initialize XMAIL Comments:", error);
    }
  },
};
