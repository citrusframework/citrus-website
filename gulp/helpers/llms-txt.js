const fs = require('fs');
const path = require('path');

const SITE_DIR = 'target/site/_site';

function generateLlmsTxt(pages) {
  const templatePath = path.join(__dirname, '../../llms-txt-template.md');
  const template = fs.readFileSync(templatePath, 'utf8');

  fs.writeFileSync(`${SITE_DIR}/llms.txt`, template, 'utf8');
  console.log('Generated /llms.txt');
}

module.exports = { generateLlmsTxt };
