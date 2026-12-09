const fs = require('fs');
const { convertPage, rewriteDirectoryLinks } = require('../helpers/convert-page');
const { createTurndownService } = require('../helpers/turndown-config');
const { generateLlmsTxt } = require('../helpers/llms-txt');
const { generateToonSitemaps } = require('../helpers/toon-format');
const { generateFeedIndex } = require('../helpers/rss-feed');

const SITE_DIR = 'target/site/_site';

async function generateMarkdown() {
  const turndownService = createTurndownService();
  const processedPages = [];

  const glob = require('glob');

  const htmlFiles = glob.sync(`${SITE_DIR}/**/*.html`);

  let processedCount = 0;

  console.log(`Found ${htmlFiles.length} HTML files to process`);

  for (const htmlFile of htmlFiles) {
    try {
      const htmlContent = fs.readFileSync(htmlFile, 'utf8');
      const pagePath = htmlFile.replace(SITE_DIR, '');
      const { markdown } = convertPage(htmlContent, turndownService, pagePath);

      if (markdown === null) {
        continue;
      }

      const mdFile = htmlFile.replace(/\.html$/, '.md');
      fs.writeFileSync(mdFile, markdown, 'utf8');

      const urlPath = htmlFile.replace(SITE_DIR, '').replace('.html', '.md');
      processedPages.push(urlPath);

      processedCount++;
    } catch (error) {
      console.error(`Error processing ${htmlFile}:`, error.message);
    }
  }

  console.log(`\nSuccessfully generated ${processedCount} Markdown files`);

  const mirrors = new Set(processedPages);
  for (const urlPath of processedPages) {
    const mdFile = `${SITE_DIR}${urlPath}`;
    const markdown = fs.readFileSync(mdFile, 'utf8');
    const rewritten = rewriteDirectoryLinks(markdown, urlPath, p => mirrors.has(p));
    if (rewritten !== markdown) {
      fs.writeFileSync(mdFile, rewritten, 'utf8');
    }
  }

  generateLlmsTxt(processedPages);

  fs.copyFileSync(`${SITE_DIR}/llms.txt`, `${SITE_DIR}/index.md`);
  console.log('Copied llms.txt as /index.md (homepage Markdown)');

  await generateToonSitemaps();

  await generateFeedIndex();
}

module.exports = generateMarkdown;
