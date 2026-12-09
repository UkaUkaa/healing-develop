/**
 * A list in the admin panel whose lines are reordered by dragging or with arrows, edited in place,
 * added and marked for removal — all applied by one "Зберегти" (service categories, doctor groups).
 * The markup of a line comes from src/components/admin/CategoryRow.astro.
 */
export function initEditableList(form: HTMLFormElement) {
  const list = form.querySelector<HTMLElement>('[data-list]')!;
  const order = form.querySelector<HTMLInputElement>('[name=order]')!;
  const dirtyNote = document.querySelector<HTMLElement>('[data-dirty]')!;
  const rowsOf = () => [...list.querySelectorAll<HTMLElement>(':scope > [data-cat]')];

  let dirty = false;
  const changed = () => { dirty = true; dirtyNote.hidden = false; };
  const sync = () => { order.value = rowsOf().map((r) => r.dataset.cat).join(','); };
  form.addEventListener('input', changed);
  form.addEventListener('submit', () => { dirty = false; });
  window.addEventListener('beforeunload', (e) => { if (dirty) e.preventDefault(); });

  // The line shows what is typed in its fields.
  list.addEventListener('input', (e) => {
    const el = e.target as HTMLInputElement;
    const row = el.closest<HTMLElement>('[data-cat]');
    if (!row) return;
    if (el.matches('[data-title-input]')) row.querySelector('[data-title]')!.textContent = el.value.trim() || 'Без назви';
    if (el.matches('[data-menu-input]')) row.querySelector<HTMLElement>('[data-menu-off]')!.hidden = el.checked;
  });

  const flash = (row: HTMLElement) => { row.classList.add('is-moved'); setTimeout(() => row.classList.remove('is-moved'), 900); };

  list.addEventListener('click', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-move], [data-remove], [data-restore]');
    const row = el?.closest<HTMLElement>('[data-cat]');
    if (!el || !row) return;
    // These sit inside <summary>: the press must not open or close the line.
    e.preventDefault();
    if (el.dataset.move) {
      const rows = rowsOf();
      const to = rows.indexOf(row) + Number(el.dataset.move);
      if (to < 0 || to >= rows.length) return;
      if (el.dataset.move === '-1') rows[to].before(row); else rows[to].after(row);
      flash(row);
      el.focus();
    } else if ('remove' in el.dataset) {
      if ('new' in row.dataset) row.remove();
      else {
        const moveTo = row.querySelector<HTMLSelectElement>('select[name^=moveto_]');
        if (moveTo && !moveTo.value) { moveTo.focus(); moveTo.setCustomValidity(form.dataset.moveText ?? 'Оберіть, куди перенести'); moveTo.reportValidity(); moveTo.setCustomValidity(''); return; }
        row.classList.add('is-deleted');
        row.querySelector<HTMLInputElement>('[data-delete]')!.value = '1';
        row.querySelector('details')!.open = false;
      }
    } else {
      row.classList.remove('is-deleted');
      row.querySelector<HTMLInputElement>('[data-delete]')!.value = '';
    }
    sync();
    changed();
  });

  // ——— Dragging a line by its grip ———
  let dragged: HTMLElement | null = null;
  list.addEventListener('pointerdown', (e) => {
    const grip = (e.target as HTMLElement).closest('[data-grip]');
    for (const r of rowsOf()) r.draggable = false;
    if (grip) grip.closest<HTMLElement>('[data-cat]')!.draggable = true;
  });
  list.addEventListener('dragstart', (e) => {
    dragged = (e.target as HTMLElement).closest<HTMLElement>('[data-cat]');
    if (!dragged?.draggable) { dragged = null; return; }
    e.dataTransfer!.effectAllowed = 'move';
    e.dataTransfer!.setData('text/plain', dragged.dataset.cat ?? '');
    requestAnimationFrame(() => dragged?.classList.add('is-dragging'));
  });
  list.addEventListener('dragover', (e) => {
    if (!dragged) return;
    e.preventDefault();
    const over = (e.target as HTMLElement).closest<HTMLElement>('[data-cat]');
    if (!over || over === dragged || over.parentElement !== list) return;
    const box = over.getBoundingClientRect();
    if (e.clientY < box.top + box.height / 2) over.before(dragged); else over.after(dragged);
  });
  list.addEventListener('dragend', () => {
    if (!dragged) return;
    dragged.classList.remove('is-dragging');
    dragged.draggable = false;
    flash(dragged);
    dragged = null;
    sync();
    changed();
  });

  // ——— A new line: open, at the end, saved together with everything else ———
  let fresh = rowsOf().filter((r) => 'new' in r.dataset).length;
  const template = document.querySelector<HTMLTemplateElement>('#cat-new')!;
  form.querySelector('[data-add]')!.addEventListener('click', () => {
    if (rowsOf().filter((r) => !r.classList.contains('is-deleted')).length >= Number(form.dataset.max)) {
      alert(form.dataset.maxText ?? `Не більше ${form.dataset.max}.`);
      return;
    }
    let key = `new${++fresh}`;
    while (list.querySelector(`[data-cat="${key}"]`)) key = `new${++fresh}`;
    const holder = document.createElement('ul');
    holder.innerHTML = template.innerHTML.replaceAll('__KEY__', key);
    const row = holder.firstElementChild as HTMLElement;
    list.append(row);
    sync();
    changed();
    row.querySelector<HTMLInputElement>('[data-title-input]')!.focus();
    row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
}
