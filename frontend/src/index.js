import { XmailService } from './api.js';
import { XmailWidget } from './ui.js';

// Directly attach the public interface to the window object
window.XmailComments = {
  init: function(options) {
    try {
      // 1. Initialize the Network Layer
      const service = new XmailService({
        apiBase: options.apiBase,
        siteId: options.siteId,
        apiKey: options.apiKey,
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