import { REPOSITORY_URL, SITE_URL, TITLE } from '../lib/repository.js';
import { openExternalLinksInNewTab } from './external-links.js';
import { html, raw } from './html.js';

/** The site loads nothing from other hosts and runs no inline code. */
const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self'",
  "font-src 'self'",
  "connect-src 'self'",
  "form-action 'self'",
  "base-uri 'none'",
].join('; ');

const NAVIGATION = [
  ['catalog/', 'Catalog'],
  ['catalog/?type=mcp', 'MCP servers'],
  ['registers/', 'Registers'],
  ['guides/', 'Guides'],
  ['contribute/', 'Contribute'],
];

const FOOTER = [
  [
    'Catalog',
    [
      ['catalog/', 'All entries'],
      ['catalog/?type=mcp', 'MCP servers'],
      ['catalog/?type=data', 'Data sources'],
      ['catalog/?status=pilot', 'Pilots'],
    ],
  ],
  [
    'Registers',
    [
      ['registers/datasets/', 'Datasets'],
      ['registers/data-services/', 'Data services'],
      ['registers/usage-stories/', 'Usage stories'],
      ['registers/ai-use-cases/', 'AI use cases'],
    ],
  ],
  [
    'Help',
    [
      ['guides/', 'All guides'],
      ['guides/glossary/', 'Terms and abbreviations'],
      ['guides/accessibility/', 'Accessibility'],
      ['guides/data-model/', 'Data model'],
    ],
  ],
  [
    'Downloads',
    [
      ['catalog.json', 'catalog.json'],
      ['catalog.csv', 'catalog.csv'],
      ['llms.txt', 'llms.txt'],
    ],
  ],
  [
    'Project',
    [
      [REPOSITORY_URL, 'GitHub repository'],
      [`${REPOSITORY_URL}/blob/main/CONTRIBUTING.md`, 'How to contribute'],
      [`${REPOSITORY_URL}/issues`, 'Issues'],
      [`${REPOSITORY_URL}/blob/main/LICENSE`, 'MIT licence'],
    ],
  ],
];

const isExternal = (href) => /^https?:/.test(href);

/** Relative path from a page such as "catalog/burokratt/" back to the site root. */
const rootOf = (pagePath) => '../'.repeat(pagePath.split('/').length - 1) || './';

/**
 * Wraps the content of a page in the shared document.
 *
 * @param {object} page
 * @param {string} page.path Path of the page under the site root, "" for the home page.
 * @param {string} page.title
 * @param {string} page.description
 * @param {string} [page.heading] Title in the bar under the menu, when it differs from the title of the page.
 * @param {[string, string][]} [page.trail] Links to the pages above this one as [href, label].
 * @param {string[]} [page.scripts] Extra scripts from assets/scripts.
 * @param {boolean} [page.showsAddress] The scripts change the layout by the address of the page, so the
 *   browser is asked to draw the page only after them. Otherwise the content would jump.
 * @param {object} [page.structuredData] schema.org object.
 * @param {string} [page.root] Replaces the relative root, for pages served from any address.
 * @param {unknown} page.content
 */
export function layout(page) {
  const root = page.root ?? rootOf(page.path);
  const link = (href) => (isExternal(href) ? href : `${root}${href}`);
  const heading = page.title === TITLE ? TITLE : `${page.title} | ${TITLE}`;
  const trail = page.trail
    ? page.trail.map(([href, label]) => html`<li><a href="${link(href)}">${label}</a></li>`)
    : html`<li aria-current="page">${page.heading ?? page.title}</li>`;
  /** Marks the link to this page with "page", and the link to the part of the site that it is in with "true". */
  const current = (href) =>
    page.path.startsWith(href) && html` aria-current="${href === page.path ? 'page' : 'true'}"`;
  const structuredData =
    page.structuredData &&
    raw(
      `<script type="application/ld+json">${JSON.stringify({
        '@context': 'https://schema.org',
        ...page.structuredData,
      }).replaceAll('<', '\\u003c')}</script>`,
    );

  const document = html`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${CONTENT_SECURITY_POLICY}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>${heading}</title>
<meta name="description" content="${page.description}">
<link rel="canonical" href="${SITE_URL}${page.path}">
<link rel="icon" href="${root}assets/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${root}assets/styles.css">
<meta name="theme-color" content="#000000">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${TITLE}">
<meta property="og:title" content="${page.title}">
<meta property="og:description" content="${page.description}">
<meta property="og:url" content="${SITE_URL}${page.path}">
<meta property="og:image" content="${SITE_URL}assets/social-preview.png">
<meta name="twitter:card" content="summary_large_image">
<script type="module" src="${root}assets/scripts/site.js"></script>
${(page.scripts ?? []).map((script) => html`<script type="module"${page.showsAddress && raw(' blocking="render"')} src="${root}assets/scripts/${script}"></script>\n`)}${structuredData}
</head>
<body>
<a class="skip-link" href="#main">Skip to content</a>
<header>
<nav class="global-nav" aria-label="Main">
<div class="global-nav__bar">
<a class="global-nav__home" href="${root}">${TITLE}</a>
<button class="global-nav__toggle" type="button" aria-expanded="false" aria-controls="global-nav-links">Menu</button>
<ul class="global-nav__links" id="global-nav-links">
${NAVIGATION.map(([href, label]) => html`<li><a href="${link(href)}"${current(href)}>${label}</a></li>\n`)}<li><a href="${REPOSITORY_URL}">GitHub</a></li>
</ul>
</div>
</nav>
</header>
<nav class="sub-nav" aria-label="Section">
<div class="sub-nav__bar">
<ol class="trail" aria-label="You are here">${trail}</ol>
${page.path !== 'contribute/' && html`<a class="button button--small" href="${root}contribute/">Add an entry</a>`}
</div>
</nav>
<main id="main" tabindex="-1">
${page.content}
</main>
<footer class="footer">
<div class="footer__inner">
<div class="footer__columns">
${FOOTER.map(
  ([title, links]) => html`<nav aria-label="${title}">
<h2>${title}</h2>
<ul>${links.map(([href, label]) => html`<li><a href="${link(href)}">${label}</a></li>`)}</ul>
</nav>
`,
)}</div>
<p>Maintained by Alvar Laigna in the GitHub organisation of the State Shared Service Centre. Compiled from public sources. An entry is not an endorsement, and the catalog is not an official state register.</p>
</div>
</footer>
</body>
</html>
`;
  return openExternalLinksInNewTab(document.toString());
}
