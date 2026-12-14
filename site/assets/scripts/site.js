/** Behaviour shared by all pages: the menu on small screens and copy buttons. */

const toggle = document.querySelector('.global-nav__toggle');
const menu = document.querySelector('.global-nav');

function setMenu(open) {
  toggle.setAttribute('aria-expanded', String(open));
  menu.toggleAttribute('data-open', open);
}

toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
menu.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  setMenu(false);
  toggle.focus();
});

/** Tells screen readers about a result that others see on the button. */
const status = document.createElement('p');
status.className = 'visually-hidden';
status.setAttribute('role', 'status');
document.querySelector('main').append(status);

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

/** Copies text and confirms it on the button for a moment. */
export async function copyText(text, button) {
  const result = await copyToClipboard(text);
  const { label = [...button.childNodes], timer } = confirming.get(button) ?? {};
  clearTimeout(timer);
  button.replaceChildren(result);
  status.textContent = result;
  const restore = () => {
    button.replaceChildren(...label);
    status.textContent = '';
    confirming.delete(button);
  };
  confirming.set(button, { label, timer: setTimeout(restore, CONFIRMATION_MS) });
}

for (const block of document.querySelectorAll('[data-copy]')) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'code__copy';
  button.textContent = 'Copy';
  button.addEventListener('click', () => copyText(block.querySelector('code').textContent, button));
  block.append(button);
}
