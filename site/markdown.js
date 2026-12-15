import path from 'node:path';
import { Marked } from 'marked';
import { viewUrl } from '../lib/repository.js';
import { slugify } from '../lib/text.js';
import { codeBlock } from './components.js';
import { escapeHtml } from './html.js';

const ENTRY_FILE = /^data\/entries\/[^/]+\/([^/]+)\.json$/;
const GUIDE_FILE = /^docs\/([^/]+)\.md$/;
const TOPIC_FILE = /^catalog\/([^/]+)\.md$/;

/** Turns a link between repository files into a link on the site, or to GitHub for files without a page. */
function resolveLink(href, { source, root, guides = [] }) {
  if (/^(https?:\/\/|mailto:|#)/.test(href)) return href;
  const [file, anchor] = href.split('#');
  const target = path.posix.join(path.posix.dirname(source), file);
  const suffix = anchor ? `#${anchor}` : '';

  const entry = target.match(ENTRY_FILE);
  if (entry) return `${root}catalog/${entry[1]}/${suffix}`;
  const guide = target.match(GUIDE_FILE);
  if (guide && guides.includes(guide[1])) return `${root}guides/${guide[1]}/${suffix}`;
  const topic = target.match(TOPIC_FILE);
  if (topic) return topic[1] === 'README' ? `${root}catalog/` : `${root}catalog/?topic=${topic[1]}`;
  return viewUrl(target) + suffix;
}

/** The links of a cell that has nothing else, apart from commas between them. Otherwise an empty list. */
function linksOfCell({ tokens }) {
  const links = tokens.filter(({ type }) => type === 'link');
  const others = tokens.filter(({ type, raw }) => type !== 'link' && raw !== ', ');
  return others.length === 0 ? links : [];
}

/**
 * Leaves raw HTML in guides unrecognised, so that it is escaped and shown like any other text.
 * Escaping it in the renderer is not enough, because marked prints the text inside some tags as it is.
 */
const WITHOUT_HTML = { html: () => undefined, tag: () => undefined };

/**
 * Renders a guide from the repository.
 *
 * @param {string} markdown
 * @param {{ source: string, root: string, guides?: string[] }} options Path of the file, the relative path
 *   to the site root, and the names of the documents that have a page on the site.
 * @returns {{ title: string, intro: string, body: string, sections: { id: string, title: string }[] }}
 */
export function renderGuide(markdown, options) {
  const sections = [];
  const used = new Set();
  let subject = '';
  const marked = new Marked({
    tokenizer: WITHOUT_HTML,
    renderer: {
      heading({ tokens, depth, text }) {
        const title = toPlainText(text);
        const anchor = slugify(title);
        // GitHub tells headings with the same text apart in this way, so links work in both places.
        let id = anchor;
        for (let number = 1; used.has(id); number += 1) id = `${anchor}-${number}`;
        used.add(id);
        if (depth === 2) sections.push({ id, title });
        subject = title;
        return `<h${depth} id="${escapeHtml(id)}">${this.parser.parseInline(tokens)}</h${depth}>\n`;
      },
      link({ href, tokens }) {
        return `<a href="${escapeHtml(resolveLink(href, options))}">${this.parser.parseInline(tokens)}</a>`;
      },
      /** Guides have no pictures, so only the description of one is shown. */
      image({ text }) {
        return escapeHtml(text);
      },
      code({ text }) {
        return `${codeBlock(text)}\n`;
      },
      // The roles repeat the meaning of the elements, because browsers drop it when the style sheet
      // shows the rows of a table as blocks on small screens.
      table(token) {
        const text = (tokens) => this.parser.parseInline(tokens);
        const align = (cell) => (cell.align === 'right' ? ' class="number"' : '');
        const header = token.header.map(
          (cell) => `<th scope="col" role="columnheader"${align(cell)}>${text(cell.tokens)}</th>`,
        );
        const rows = token.rows.map((row) =>
          row.map((cell, position) => {
            const links = linksOfCell(cell);
            const name = links.length > 0 ? ' class="links"' : align(cell);
            const content =
              links.length > 0 ? links.map((link) => text([link])).join(' ') : text(cell.tokens);
            return `<td role="cell" data-column="${escapeHtml(toPlainText(token.header[position].text))}"${name}>${content}</td>`;
          }),
        );
        const columns = token.header.map((cell) => toPlainText(cell.text)).join(', ');
        const label = escapeHtml(subject ? `${subject}: ${columns}` : columns);
        return `<section class="table" tabindex="0" aria-label="Table, ${label}"><table role="table">
<thead role="rowgroup"><tr role="row">${header.join('')}</tr></thead>
<tbody role="rowgroup">${rows.map((cells) => `<tr role="row">${cells.join('')}</tr>`).join('\n')}</tbody></table></section>\n`;
      },
    },
  });

  const [, title, rest] = markdown.match(/^# (.+)\n([\s\S]*)$/);
  const [intro] = rest.trim().split('\n\n');
  const body = marked.parse(rest.replace(/^<!-- \/?generated:\w+ -->$/gm, ''));
  return { title, intro, body, sections };
}

export const toPlainText = (markdown) =>
  markdown
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[`*]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
