import { editUrl } from '../../lib/repository.js';
import { html, raw } from '../html.js';
import { layout } from '../layout.js';
import { renderGuide, toPlainText } from '../markdown.js';

/** Order of the guides on the site. Development notes stay on GitHub. */
export const GUIDES = [
  'data-portal-mcp',
  'data-source-comparison',
  'agents-and-authority',
  'eesti-ai-projects',
  'dataset-register',
  'ai-use-cases',
  'data-model',
  'glossary',
  'accessibility',
];

export const readGuide = (slug, markdown) => ({
  slug,
  ...renderGuide(markdown, { source: `docs/${slug}.md`, root: '../../', guides: GUIDES }),
});

const SUMMARY_LENGTH = 220;

/** The first sentences of the guide, as many as fit on a card. */
function summaryOf(guide) {
  let summary = '';
  for (const sentence of toPlainText(guide.intro).split(/(?<=\.)\s/)) {
    if (summary && summary.length + sentence.length > SUMMARY_LENGTH) break;
    summary = summary ? `${summary} ${sentence}` : sentence;
  }
  return summary;
}

export const renderGuidesOverview = (guides) =>
  layout({
    path: 'guides/',
    title: 'Guides',
    description:
      'How to connect an AI client to Estonian public data, what agents may do, and how to read the registers.',
    content: html`<section class="tile tile--parchment tile--compact">
<h1>Guides</h1>
<ul class="cards cards--two">
${guides.map(
  (guide) => html`<li class="card card--topic">
<h2 class="card__title"><a href="${guide.slug}/">${guide.title}</a></h2>
<p class="card__text">${summaryOf(guide)}</p>
</li>
`,
)}</ul>
</section>`,
  });

export const renderGuidePage = (guide) =>
  layout({
    path: `guides/${guide.slug}/`,
    title: guide.title,
    description: summaryOf(guide),
    trail: [['guides/', 'Guides']],
    content: html`<article class="tile tile--light tile--compact guide">
<h1>${guide.title}</h1>
${
  guide.sections.length > 2 &&
  html`<nav class="guide__contents" aria-label="On this page"><ul>${guide.sections.map(({ id, title }) => html`<li><a href="#${id}">${title}</a></li>`)}</ul></nav>`
}
<div class="prose">
${raw(guide.body)}
</div>
<p class="guide__edit"><a href="${editUrl(`docs/${guide.slug}.md`)}">Edit this page on GitHub</a></p>
</article>`,
  });
