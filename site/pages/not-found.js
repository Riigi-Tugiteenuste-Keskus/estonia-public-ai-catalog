import { SITE_URL } from '../../lib/repository.js';
import { html } from '../html.js';
import { layout } from '../layout.js';

/** GitHub Pages shows this page at any unknown address, so its links start from the domain. */
export const renderNotFound = () => {
  const root = new URL(SITE_URL).pathname;
  return layout({
    path: '404.html',
    root,
    title: 'Page not found',
    description: 'The address does not exist in the catalog.',
    content: html`<section class="tile tile--light">
<h1>Page not found</h1>
<p class="lead">The address may have changed. Search the catalog for the entry.</p>
<form class="hero__search" action="${root}catalog/" role="search">
<label class="visually-hidden" for="query">Search the catalog</label>
<input class="search" id="query" name="q" type="search" autocomplete="off">
<button class="button" type="submit">Search</button>
</form>
</section>`,
  });
};
