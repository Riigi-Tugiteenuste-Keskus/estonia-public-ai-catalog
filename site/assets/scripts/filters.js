/** Keeps a filter form and the page address in step, so that a filtered view can be shared. */

/**
 * @param {HTMLFormElement} form
 * @param {(values: Record<string, string>) => void} apply Called at the start and after every change.
 */
export function bindFilters(form, apply) {
  const names = [...new Set([...form.elements].map((element) => element.name).filter(Boolean))];
  const clear = document.querySelector('#clear');

  const read = () => {
    const data = new FormData(form);
    return Object.fromEntries(names.map((name) => [name, String(data.get(name) ?? '').trim()]));
  };

  const fillFromAddress = () => {
    const parameters = new URLSearchParams(location.search);
    for (const name of names) {
      const control = form.elements[name];
      if (control.type === 'checkbox') control.checked = parameters.has(name);
      else control.value = parameters.get(name) ?? '';
    }
    // An unknown value would leave a group of radio buttons or a list without a choice.
    for (const list of form.querySelectorAll('select')) if (list.selectedIndex < 0) list.selectedIndex = 0;
    for (const option of form.querySelectorAll('input[type="radio"][value=""]')) {
      if (!form.querySelector(`input[name="${option.name}"]:checked`)) option.checked = true;
    }
  };

  const show = (values) => {
    clear.hidden = Object.values(values).every((value) => !value);
    apply(values);
  };

  const update = () => {
    const values = read();
    const parameters = new URLSearchParams(Object.entries(values).filter(([, value]) => value));
    const query = parameters.toString();
    history.replaceState(null, '', query ? `?${query}` : location.pathname);
    show(values);
  };

  fillFromAddress();
  show(read());

  form.addEventListener('input', update);
  form.addEventListener('submit', (event) => event.preventDefault());
  form.addEventListener('reset', () => setTimeout(update));
  addEventListener('popstate', () => {
    fillFromAddress();
    show(read());
  });
}
