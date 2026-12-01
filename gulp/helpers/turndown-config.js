const TurndownService = require('turndown');
const turndownPluginGfm = require('turndown-plugin-gfm');

function createTurndownService() {
  const turndownService = new TurndownService({
    headingStyle: 'atx',
    codeBlockStyle: 'fenced',
    bulletListMarker: '-',
    emDelimiter: '_',
  });

  turndownService.use(turndownPluginGfm.gfm);

  turndownService.addRule('removeIcons', {
    filter: function (node) {
      if (node.classList) {
        return node.classList.contains('anchor') ||
               (node.tagName === 'I' && node.classList.contains('fa'));
      }
      return false;
    },
    replacement: function () {
      return '';
    }
  });

  turndownService.addRule('iframeLink', {
    filter: 'iframe',
    replacement: function (content, node) {
      const src = node.getAttribute('src');
      if (!src) return '';
      return `[${node.getAttribute('title') || 'Embedded content'}](${src})`;
    }
  });

  return turndownService;
}

module.exports = { createTurndownService };
