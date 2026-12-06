/**
 * Heading texts of the built-in list pages and "Контакти" — edited in "Сторінки".
 * Everything else on these pages is built from doctors, services, news and the site settings.
 * Texts understand the marks from src/lib/rich.ts ({лікарів}, {спеціалістів}, {послуг}, {телефон}, *акцент*).
 */
export interface PageHead { title: string; lead?: string; note?: string; extra?: string }

interface HeadSpec { defaults: PageHead; labels: { lead?: string; note?: string; extra?: string } }

export const HEADS: Record<string, HeadSpec> = {
  '/services/': {
    defaults: { title: 'Послуги та напрями', lead: '{послуг} напрямів — від МРТ і аналізів до операцій на хребті та дитячих спеціалістів. Знайдіть послугу за назвою або оберіть категорію.' },
    labels: { lead: 'Вступ під заголовком' },
  },
  '/doctors/': {
    defaults: { title: 'Лікарі центру', lead: '{лікарів} {спеціалістів} — від нейрохірургів і кардіохірурга до педіатра та логопеда. Оберіть напрям або знайдіть лікаря за прізвищем.' },
    labels: { lead: 'Вступ під заголовком' },
  },
  '/news/': { defaults: { title: 'Новини' }, labels: {} },
  '/promo/': {
    defaults: {
      title: 'Акції',
      lead: 'Чинні спеціальні пропозиції центру. Умови кожної акції — на її сторінці.',
      note: 'Зараз чинних акцій немає. Актуальні ціни — на сторінках [послуг](/services/).',
    },
    labels: { lead: 'Вступ під заголовком', note: 'Текст, коли чинних акцій немає' },
  },
  '/contacts/': {
    defaults: {
      title: 'Контакти',
      lead: 'Дві адреси в Житомирі. Під час запису адміністратор підкаже, за якою адресою приймає потрібний лікар або проводиться обстеження.',
      note: 'Перелік послуг за кожною адресою наведено лише там, де це прямо зазначено на чинному сайті центру. Для інших напрямів адресу уточнюйте під час запису.',
      extra: 'Записатися онлайн',
    },
    labels: { lead: 'Вступ під заголовком', note: 'Примітка під адресами', extra: 'Заголовок форми запису внизу' },
  },
};
