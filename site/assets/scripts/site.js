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

/** Copies text and confirms it on the button for two seconds. */
export async function copyText(text, button) {
  const label = [...button.childNodes];
  const result = await navigator.clipboard.writeText(text).then(
    () => 'Copied',
    () => 'Select and copy',
  );
  button.replaceChildren(result);
  status.textContent = result;
  setTimeout(() => {
    button.replaceChildren(...label);
    status.textContent = '';
  }, 2000);
}

for (const block of document.querySelectorAll('[data-copy]')) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'code__copy';
  button.textContent = 'Copy';
  button.addEventListener('click', () => copyText(block.querySelector('code').textContent, button));
  block.append(button);
}
