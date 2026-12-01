const fs = require('fs');
const path = require('path');
const xml2js = require('xml2js');

const SITE_DIR = 'target/site/_site';

async function generateToonSitemaps() {
  const parser = new xml2js.Parser();
  const glob = require('glob');

  console.log('\nGenerating toon format sitemaps...');

  const sitemapFiles = glob.sync(`${SITE_DIR}/sitemap*.xml`);

  if (sitemapFiles.length === 0) {
    console.log('No sitemap XML files found, skipping toon conversion');
    return;
  }

  for (const xmlPath of sitemapFiles) {
    const sitemapFile = path.basename(xmlPath);
    const toonPath = xmlPath.replace(/\.xml$/, '.md');

    try {
      const xmlContent = fs.readFileSync(xmlPath, 'utf8');
      const result = await parser.parseStringPromise(xmlContent);

      let toonContent = '';

      if (result.sitemapindex) {
        const sitemaps = result.sitemapindex.sitemap || [];
        toonContent = `sitemaps[${sitemaps.length}]{loc}:\n`;
        for (const sitemap of sitemaps) {
          let loc = sitemap.loc ? sitemap.loc[0] : '';
          loc = loc.replace(/\.xml$/, '.md');
          toonContent += `  ${loc}\n`;
        }
      } else if (result.urlset) {
        const urls = result.urlset.url || [];
        toonContent = `urls[${urls.length}]{loc,lastmod}:\n`;
        for (const url of urls) {
          let loc = url.loc ? url.loc[0] : '';
          const lastmod = url.lastmod ? url.lastmod[0] : '';
          loc = loc.replace(/\.html$/, '.md');
          toonContent += `  ${loc},${lastmod}\n`;
        }
      }

      fs.writeFileSync(toonPath, toonContent, 'utf8');
      console.log(`Generated ${sitemapFile.replace('.xml', '.md')}`);
    } catch (error) {
      console.error(`Error generating toon sitemap for ${sitemapFile}:`, error.message);
    }
  }

  console.log(`Toon format sitemaps generation complete - ${sitemapFiles.length} files converted`);
}

module.exports = { generateToonSitemaps };
