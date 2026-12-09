const { parse } = require('node-html-parser');

/**
 * Converts the main content of one rendered HTML page to Markdown.
 *
 * The Citrus Jekyll site wraps content in an <article> element. Doc pages have
 * their content directly in <article>, blog/news posts wrap it in
 * <div class="post-content">.
 *
 * Pages without an <article> (home page, section landing pages) are skipped.
 */
function convertPage(htmlContent, turndownService, pagePath) {
  const root = parse(htmlContent);

  const articles = root.querySelectorAll('article');
  if (articles.length === 0) {
    return { markdown: null };
  }

  const parts = [];
  for (const article of articles) {
    trimBlogPost(article);

    const elementsToRemove = article.querySelectorAll(
      'nav, header, footer, .improve, .post-category, a.permalink'
    );
    elementsToRemove.forEach(el => el.remove());

    parts.push(turndownService.turndown(article.innerHTML));
  }

  let markdown = parts.join('\n\n---\n\n');

  const site = 'https://citrusframework.org';

  markdown = markdown.replace(/\[([^\]]+)\]\(([^)\s]*?)\.html(#[^)]*)?\)/g, (match, text, href, fragment = '') => {
    try {
      const resolved = new URL(href + '.html', site + pagePath);
      if (resolved.origin !== site) return match;
      return `[${text}](${resolved.href.replace(/\.html$/, '.md')}${fragment})`;
    } catch {
      return match;
    }
  });

  markdown = markdown.replace(/(https:\/\/citrusframework\.org\/[^)\s]*?)\.html/g, '$1.md');

  return { markdown };
}

/**
 * Folds blog post metadata (date, author, category) into one line under the title,
 * and removes the chrome (category badges, permalink anchors).
 */
function trimBlogPost(article) {
  const postContent = article.querySelector('.post-content');
  if (!postContent) return;

  const postDate = article.querySelector('.post-date');
  const postAuthor = article.querySelector('.post-author');

  const date = postDate ? postDate.text.trim() : '';
  const author = postAuthor ? postAuthor.text.trim() : '';

  const byline = [date, author].filter(Boolean).join(' — ');

  article.querySelectorAll('.post-meta, .post-category, a.permalink').forEach(el => el.remove());

  const title = article.querySelector('h2');
  if (byline && title) {
    title.insertAdjacentHTML('afterend', `<p>${byline}</p>`);
  }
}

/**
 * Points directory-style links at their Markdown mirror where one exists.
 */
function rewriteDirectoryLinks(markdown, pagePath, hasMirror) {
  const site = 'https://citrusframework.org';
  return markdown.replace(/\]\(([^)\s]*\/)(#[^)\s]*)?\)/g, (match, target, fragment = '') => {
    let resolved;
    try {
      resolved = new URL(target, site + pagePath);
    } catch {
      return match;
    }
    if (resolved.origin !== site || !hasMirror(`${resolved.pathname}index.md`)) {
      return match;
    }
    return `](${resolved.origin}${resolved.pathname}index.md${fragment})`;
  });
}

module.exports = { convertPage, rewriteDirectoryLinks };
