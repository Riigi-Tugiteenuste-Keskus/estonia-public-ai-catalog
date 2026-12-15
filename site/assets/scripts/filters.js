/** Keeps a filter form and the page address in step, so that a filtered view can be shared. */

/**
 * Shows the parameters of an address in a control. Radio buttons are ticked one by one, because browsers
 * do not agree on what an empty value does to a whole group.
 *
 * @param {{ name: string, type: string, value: string, checked?: boolean }} control
 * @param {URLSearchParams} parameters
 */
export function fill(control, parameters) {
  const value = parameters.get(control.name) ?? '';
  if (control.type === 'checkbox') control.checked = parameters.getAll(control.name).includes(control.value);
  else if (control.type === 'radio') control.checked = control.value === value;
  else control.value = value;
}

export const toQuery = (values) =>
  new URLSearchParams(Object.entries(values).filter(([, value]) => value)).toString();

/**
 * @param {HTMLFormElement} form
 * @param {(values: Record<string, string>) => void} apply Called at the start and after every change.
 * @param {() => void} [prepare] Called before the values are read, to switch off fields that do not count.
 */
export function bindFilters(form, apply, prepare = () => {}) {
  const controls = [...form.elements].filter((control) => control.name);
  const names = [...new Set(controls.map((control) => control.name))];
  const clear = document.querySelector('#clear');

  const read = () => {
    prepare();
    const data = new FormData(form);
    return Object.fromEntries(names.map((name) => [name, String(data.get(name) ?? '').trim()]));
  };

  const fillFromAddress = () => {
    const parameters = new URLSearchParams(location.search);
    for (const control of controls) fill(control, parameters);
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
    show(values);
    const query = toQuery(values);
    try {
      history.replaceState(null, '', query ? `?${query}` : location.pathname);
    } catch {
      // Safari refuses more than 100 changes of the address in 30 seconds. The results are shown anyway.
    }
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
