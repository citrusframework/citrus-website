const fs = require('fs');
const xml2js = require('xml2js');

const SITE_DIR = 'target/site/_site';

async function generateFeedIndex() {
  const parser = new xml2js.Parser();
  const xmlPath = `${SITE_DIR}/feed.xml`;
  const mdPath = `${SITE_DIR}/feed.md`;

  console.log('\nGenerating toon format for Atom feed...');

  try {
    if (!fs.existsSync(xmlPath)) {
      console.log('No feed.xml found, skipping');
      return;
    }

    const xmlContent = fs.readFileSync(xmlPath, 'utf8');
    const result = await parser.parseStringPromise(xmlContent);

    let toonContent = '';

    if (result.feed && result.feed.entry) {
      const entries = result.feed.entry;
      toonContent = `# Citrus Framework Blog\n\n`;
      toonContent += `Blog posts and release announcements for the Citrus integration testing framework.\n\n`;
      toonContent += `posts[${entries.length}]{title,link,published}:\n`;

      for (const entry of entries) {
        const title = entry.title ? entry.title[0] : '';
        const entryTitle = typeof title === 'string' ? title : (title._ || '');
        const links = entry.link || [];
        const link = links.find(l => l.$ && l.$.rel === 'alternate');
        const href = link ? link.$.href : (links[0] && links[0].$ ? links[0].$.href : '');
        const published = entry.published ? entry.published[0] : '';

        let mdLink = href;
        if (mdLink.endsWith('/')) {
          mdLink = mdLink + 'index.md';
        } else {
          mdLink = mdLink.replace(/\.html$/, '.md');
        }

        toonContent += `  ${entryTitle}|${mdLink}|${published}\n`;
      }
    }

    fs.writeFileSync(mdPath, toonContent, 'utf8');
    console.log('Feed toon format generation complete');
  } catch (error) {
    console.error(`Error generating toon format for feed:`, error.message);
  }
}

module.exports = { generateFeedIndex };
