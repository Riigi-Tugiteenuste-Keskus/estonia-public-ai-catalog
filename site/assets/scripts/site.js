/** Behaviour shared by all pages: the menu on small screens and copy buttons. */

const toggle = document.querySelector('.global-nav__toggle');
const menu = document.querySelector('.global-nav');

function setMenu(open) {
  toggle.setAttribute('aria-expanded', String(open));
  menu.toggleAttribute('data-open', open);
}

toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
menu.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !menu.hasAttribute('data-open')) return;
  setMenu(false);
  toggle.focus();
});

/** Tells screen readers about a result that others see on the button. */
const status = document.createElement('p');
status.className = 'visually-hidden';
status.setAttribute('role', 'status');
document.querySelector('main').append(status);

/** A screen reader does not repeat a text that stays the same, so the text is taken away first. */
function announce(text) {
  status.textContent = '';
  requestAnimationFrame(() => {
    status.textContent = text;
  });
}

const CONFIRMATION_MS = 5000;

/** Buttons that show a confirmation now, with the label and the timer that restores it. */
const confirming = new Map();

/** Browsers offer the clipboard only on secure pages, and can refuse to use it. */
async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return 'Copied';
  } catch {
    return 'Select and copy';
  }
}

export async function copyText(text, button) {
  const result = await copyToClipboard(text);
  const { label = [...button.childNodes], timer } = confirming.get(button) ?? {};
  clearTimeout(timer);
  button.replaceChildren(result);
  announce(result);
  const restore = () => {
    button.replaceChildren(...label);
    confirming.delete(button);
    if (confirming.size === 0) status.textContent = '';
  };
  confirming.set(button, { label, timer: setTimeout(restore, CONFIRMATION_MS) });
}

const blocks = [...document.querySelectorAll('[data-copy]')];

/**
 * A few words that tell the copy buttons of a page apart for people who do not see where they stand: the
 * label of a block, or its place among the blocks.
 */
function nameOf(block) {
  const label = block.querySelector('.code__label')?.textContent;
  if (label) return `: ${label}`;
  if (blocks.length === 1) return '';
  const kind = block.dataset.copy ? 'address' : 'code';
  return ` ${kind} ${blocks.indexOf(block) + 1} of ${blocks.length}`;
}

for (const block of blocks) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'code__copy';
  button.textContent = 'Copy';
  const name = nameOf(block);
  if (name) {
    const hint = document.createElement('span');
    hint.className = 'visually-hidden';
    hint.textContent = name;
    button.append(hint);
  }
  const text = () => block.dataset.copy || block.querySelector('code').textContent;
  button.addEventListener('click', () => copyText(text(), button));
  block.append(button);
}
