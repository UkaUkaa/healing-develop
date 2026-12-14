/** Booking forms: phone mask, validation, doctor filtering, dialog opening with context. */
import { submitBooking } from './submit';
import { track } from '../track';

const PHONE_PREFIX = '+38 (0';

/** Formats digits as +38 (0XX) XXX-XX-XX. Accepts input with or without country code. */
export function formatPhone(raw: string): string {
  let d = raw.replace(/\D/g, '');
  if (d.startsWith('380')) d = d.slice(3);
  else if (d.startsWith('38')) d = d.slice(2);
  if (d.startsWith('0')) d = d.slice(1);
  d = d.slice(0, 9);
  if (!d.length) return '';
  let out = PHONE_PREFIX + d.slice(0, 2);
  if (d.length >= 2) out += ') ' + d.slice(2, 5);
  if (d.length > 5) out += '-' + d.slice(5, 7);
  if (d.length > 7) out += '-' + d.slice(7, 9);
  return out;
}
const phoneDigits = (v: string) => {
  const d = v.replace(/\D/g, '');
  return d.startsWith('380') ? d.slice(3) : d.startsWith('38') ? d.slice(2) : d.replace(/^0/, '');
};

/** Built-in fields, and the extra ones from the admin panel ("extra_0", …). */
type FieldName = string;

function validate(form: HTMLFormElement): Partial<Record<FieldName, string>> {
  const fd = new FormData(form);
  const errors: Partial<Record<FieldName, string>> = {};
  // Required extra fields: the same check and wording as on the server (src/server/booking.ts).
  form.querySelectorAll<HTMLElement>('[data-field][data-required]').forEach((field) => {
    const name = field.dataset.field!;
    if (String(fd.get(name) ?? '').trim()) return;
    const kind = field.dataset.kind;
    errors[name] = kind === 'check' ? 'Позначте, щоб продовжити.' : kind === 'select' ? 'Оберіть варіант.' : 'Заповніть це поле.';
  });
  const name = String(fd.get('name') ?? '').trim();
  if (!name) errors.name = 'Вкажіть, як до вас звертатися.';
  else if (name.length < 2 || !/^[\p{L}\s'’ʼ.-]+$/u.test(name)) errors.name = 'Ім’я має містити лише літери.';
  const digits = phoneDigits(String(fd.get('phone') ?? ''));
  if (!digits) errors.phone = 'Вкажіть номер телефону для зворотного дзвінка.';
  else if (digits.length !== 9) errors.phone = 'Номер неповний: потрібно 10 цифр, наприклад +38 (067) 123-45-67.';
  if (!fd.get('service')) errors.service = 'Оберіть напрям або «Не знаю — допоможіть обрати».';
  if (!fd.get('consent')) errors.consent = 'Потрібна згода на обробку даних, щоб ми могли вам зателефонувати.';
  return errors;
}

function setFieldError(field: HTMLElement, msg?: string) {
  const errEl = field.querySelector<HTMLElement>('[data-error]');
  const control = field.querySelector<HTMLInputElement | HTMLSelectElement>('input, select, textarea');
  field.toggleAttribute('data-invalid', Boolean(msg));
  if (msg) control?.setAttribute('aria-invalid', 'true');
  else control?.removeAttribute('aria-invalid');
  if (errEl) {
    errEl.textContent = msg ?? '';
    errEl.hidden = !msg;
  }
}

function showErrors(form: HTMLFormElement, errors: Partial<Record<FieldName, string>>) {
  form.querySelectorAll<HTMLElement>('[data-field]').forEach((field) => {
    setFieldError(field, errors[field.dataset.field as FieldName]);
  });
}

// Full doctor option list per select (rebuilt on filter — `hidden` on <option> is ignored by iOS Safari).
const allDoctorOptions = new WeakMap<HTMLSelectElement, HTMLOptionElement[]>();

function doctorOptions(doctor: HTMLSelectElement) {
  if (!allDoctorOptions.has(doctor)) {
    // One shared list for every form on the page (rendered once in BookingDialog)
    const tpl = document.querySelector<HTMLTemplateElement>('#doctor-options');
    const opts = tpl
      ? Array.from(tpl.content.querySelectorAll('option')).map((o) => o.cloneNode(true) as HTMLOptionElement)
      : Array.from(doctor.options).filter((o) => o.value);
    allDoctorOptions.set(doctor, opts);
  }
  return allDoctorOptions.get(doctor)!;
}

function filterDoctors(form: HTMLFormElement) {
  const service = form.querySelector<HTMLSelectElement>('[data-service-select]');
  const doctor = form.querySelector<HTMLSelectElement>('[data-doctor-select]');
  if (!service || !doctor) return;
  const slug = service.value;
  const current = doctor.value;
  // No service / "unsure": everyone. Otherwise only doctors linked to the service (+ a doctor chosen from their profile).
  const matching = doctorOptions(doctor).filter((opt) => {
    const linked = (opt.dataset.services ?? '').split(' ').filter(Boolean);
    return !slug || slug === 'unsure' || linked.includes(slug) || opt.value === doctor.dataset.locked;
  });
  doctor.replaceChildren(doctor.options[0] ?? new Option('Будь-який лікар', ''), ...matching);
  doctor.value = matching.some((o) => o.value === current) ? current : '';
  doctor.closest<HTMLElement>('[data-field="doctor"]')!.hidden = matching.length === 0;
}

function applyPreset(form: HTMLFormElement, service?: string | null, doctorSlug?: string | null) {
  const serviceSel = form.querySelector<HTMLSelectElement>('[data-service-select]');
  const doctorSel = form.querySelector<HTMLSelectElement>('[data-doctor-select]');
  if (doctorSel) {
    delete doctorSel.dataset.locked;
    doctorSel.value = '';
  }
  if (serviceSel) serviceSel.value = '';
  if (doctorSlug && doctorSel) {
    const opt = doctorOptions(doctorSel).find((o) => o.value === doctorSlug);
    if (opt) {
      doctorSel.dataset.locked = doctorSlug;
      const linked = (opt.dataset.services ?? '').split(' ').filter(Boolean);
      if (serviceSel) serviceSel.value = service ?? linked[0] ?? 'unsure';
      filterDoctors(form);
      doctorSel.value = doctorSlug;
      return;
    }
  }
  if (service && serviceSel && Array.from(serviceSel.options).some((o) => o.value === service)) serviceSel.value = service;
  filterDoctors(form);
}

function resetForm(form: HTMLFormElement) {
  form.reset();
  showErrors(form, {});
  form.querySelector('[data-comment]')?.classList.remove('is-open');
  form.querySelector('[data-comment-toggle]')?.setAttribute('aria-expanded', 'false');
  const fields = form.querySelector<HTMLElement>('[data-booking-fields]')!;
  const success = form.querySelector<HTMLElement>('[data-booking-success]')!;
  fields.hidden = false;
  success.hidden = true;
}

function enhanceForm(form: HTMLFormElement) {
  const phone = form.querySelector<HTMLInputElement>('[data-phone-mask]');
  phone?.addEventListener('input', () => {
    const before = phone.value;
    phone.value = formatPhone(before);
  });
  phone?.addEventListener('focus', () => {
    if (!phone.value) phone.value = PHONE_PREFIX;
  });
  phone?.addEventListener('blur', () => {
    if (phone.value === PHONE_PREFIX) phone.value = '';
  });

  const serviceSel = form.querySelector<HTMLSelectElement>('[data-service-select]');
  serviceSel?.addEventListener('change', () => {
    const doctorSel = form.querySelector<HTMLSelectElement>('[data-doctor-select]');
    if (doctorSel) delete doctorSel.dataset.locked;
    filterDoctors(form);
  });

  const commentBox = form.querySelector<HTMLElement>('[data-comment]');
  form.querySelector<HTMLButtonElement>('[data-comment-toggle]')?.addEventListener('click', (e) => {
    commentBox?.classList.add('is-open');
    (e.currentTarget as HTMLElement).setAttribute('aria-expanded', 'true');
    form.querySelector<HTMLTextAreaElement>('textarea')?.focus();
  });

  // Live re-validation, only for fields the user has already been told about
  const revalidate = (e: Event) => {
    const field = (e.target as HTMLElement).closest<HTMLElement>('[data-field][data-invalid]');
    if (!field) return;
    const name = field.dataset.field as FieldName;
    setFieldError(field, validate(form)[name]);
  };
  form.addEventListener('input', revalidate);
  form.addEventListener('change', revalidate);

  form.querySelector('[data-booking-reset]')?.addEventListener('click', () => {
    resetForm(form);
    form.querySelector<HTMLInputElement>('input[name="name"]')?.focus();
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const errors = validate(form);
    showErrors(form, errors);
    const status = form.querySelector<HTMLElement>('[data-status]')!;
    // The first field with a problem, in the order the visitor sees them.
    const firstInvalid = [...form.querySelectorAll<HTMLElement>('[data-field]')].map((f) => f.dataset.field!).find((n) => errors[n]);
    if (firstInvalid) {
      status.textContent = `Перевірте форму: ${Object.keys(errors).length} ${Object.keys(errors).length === 1 ? 'поле потребує' : 'поля потребують'} уваги.`;
      form.querySelector<HTMLElement>(`[data-field="${firstInvalid}"] input, [data-field="${firstInvalid}"] select`)?.focus();
      return;
    }

    const btn = form.querySelector<HTMLButtonElement>('[data-submit]')!;
    const label = btn.querySelector<HTMLElement>('[data-submit-label]')!;
    const fd = new FormData(form);
    const serviceSel = form.querySelector<HTMLSelectElement>('[data-service-select]')!;
    const doctorSel = form.querySelector<HTMLSelectElement>('[data-doctor-select]');
    const serviceTitle = serviceSel.selectedOptions[0]?.textContent?.trim() ?? '';
    const doctorName = doctorSel?.value ? doctorSel.selectedOptions[0]?.textContent?.split(' — ')[0]?.trim() : undefined;

    btn.setAttribute('aria-busy', 'true');
    btn.disabled = true;
    label.textContent = 'Надсилаємо…';
    status.textContent = 'Надсилаємо заявку…';

    const result = await submitBooking({
      name: String(fd.get('name')).trim(),
      phone: `+380${phoneDigits(String(fd.get('phone')))}`,
      service: String(fd.get('service')),
      doctor: doctorSel?.value || undefined,
      comment: String(fd.get('comment') ?? '').trim() || undefined,
      consent: Boolean(fd.get('consent')),
      website: String(fd.get('website') ?? ''),
      ...Object.fromEntries([...fd].filter(([k]) => k.startsWith('extra_')).map(([k, v]) => [k, String(v).trim()])),
      page: location.pathname,
      source: form.dataset.source,
    });

    btn.removeAttribute('aria-busy');
    btn.disabled = false;
    label.textContent = 'Надіслати заявку';

    if (!result.ok) {
      // The server found something the browser check missed — show it next to the fields.
      if (result.errors) showErrors(form, result.errors);
      status.textContent = result.message;
      const err = form.querySelector<HTMLElement>('[data-field="consent"] [data-error]');
      if (err) {
        err.textContent = result.message;
        err.hidden = false;
      }
      return;
    }

    if (!result.demo) track('booking_sent', { service: String(fd.get('service')), page: location.pathname });
    // Success view. In demo mode nothing has left the browser; the copy says so explicitly.
    const fields = form.querySelector<HTMLElement>('[data-booking-fields]')!;
    const success = form.querySelector<HTMLElement>('[data-booking-success]')!;
    const summary = success.querySelector<HTMLElement>('[data-success-summary]')!;
    const title = success.querySelector<HTMLElement>('[data-success-title]')!;
    const firstName = String(fd.get('name')).trim().split(/\s+/)[0];
    title.textContent = result.demo ? `${firstName}, форму заповнено правильно` : `Дякуємо, ${firstName}! Заявку отримано`;
    summary.replaceChildren();
    const rows: [string, string][] = [['Напрям', serviceTitle]];
    if (doctorName) rows.push(['Лікар', doctorName]);
    rows.push(['Телефон', String(fd.get('phone'))]);
    rows.forEach(([k, v]) => {
      const dt = document.createElement('dt');
      dt.textContent = k;
      const dd = document.createElement('dd');
      dd.textContent = v;
      summary.append(dt, dd);
    });
    success.querySelector<HTMLElement>('[data-demo-note]')!.hidden = !result.demo;
    success.querySelector<HTMLElement>('[data-live-note]')!.hidden = result.demo;
    fields.hidden = true;
    success.hidden = false;
    success.focus();
    // Clear values right away — nothing is kept in the page either.
    form.reset();
  });
}

function initDialog() {
  const dialog = document.querySelector<HTMLDialogElement>('[data-booking-dialog]');
  if (!dialog || typeof dialog.showModal !== 'function') return;
  const form = dialog.querySelector<HTMLFormElement>('[data-booking-form]')!;
  const context = dialog.querySelector<HTMLElement>('[data-booking-context]')!;
  let opener: HTMLElement | null = null;

  document.addEventListener('click', (e) => {
    const trigger = (e.target as HTMLElement).closest<HTMLAnchorElement>('[data-book]');
    if (!trigger || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    opener = trigger;
    resetForm(form);
    applyPreset(form, trigger.dataset.service, trigger.dataset.doctor);
    form.dataset.source = trigger.dataset.source ?? '';

    const serviceSel = form.querySelector<HTMLSelectElement>('[data-service-select]')!;
    const doctorSel = form.querySelector<HTMLSelectElement>('[data-doctor-select]');
    const parts: string[] = [];
    if (trigger.dataset.doctor && doctorSel?.value) parts.push(doctorSel.selectedOptions[0].textContent!.split(' — ')[0].trim());
    else if (trigger.dataset.service && serviceSel.value) parts.push(serviceSel.selectedOptions[0].textContent!.trim());
    context.textContent = parts.length ? `Ви записуєтесь: ${parts.join(', ')}` : '';
    context.hidden = !parts.length;

    dialog.showModal();
    document.documentElement.style.overflow = 'hidden';
    requestAnimationFrame(() => dialog.querySelector<HTMLInputElement>('input[name="name"]')?.focus());
  });

  dialog.querySelector('[data-dialog-close]')?.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => {
    document.documentElement.style.overflow = '';
    opener?.focus();
  });
}

export function initBooking() {
  document.querySelectorAll<HTMLFormElement>('[data-booking-form]').forEach((form) => {
    enhanceForm(form);
    // Inline forms: preset from data attributes or the URL (/appointment/?service=…&doctor=…)
    if (!form.closest('[data-booking-dialog]')) {
      const params = new URLSearchParams(location.search);
      applyPreset(form, form.dataset.presetService || params.get('service'), form.dataset.presetDoctor || params.get('doctor'));
    }
  });
  initDialog();
}
