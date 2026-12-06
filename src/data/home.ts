/**
 * Home page content: what an editor can change in "Сторінки → Головна".
 * The layout of every section stays in its component; only texts, photos, lists and links live here.
 *
 * Small marks understood in titles and leads (see src/lib/rich.ts):
 *   *текст*            — highlighted with the accent colour
 *   {лікарів}          — number of doctors on the site
 *   {напрямів}         — number of services
 *   {телефон}          — main phone from the site settings
 */
export interface HomeLink { label: string; href: string }

export interface HomeContent {
  hero: { kicker: string; title: string; lead: string; chips: HomeLink[]; cta: string; phoneNote: string; doctors: string[] };
  facts: { show: boolean; items: { k: string; t: string; href: string }[] };
  directions: { show: boolean; title: string; lead: string };
  diagnostics: {
    show: boolean; title: string; lead: string;
    units: { href: string; tag: string; title: string; image: string | null; alt: string; specs: { k: string; v: string }[]; where: string }[];
    more: { t: string; d: string; href: string }[];
  };
  guide: { show: boolean };
  doctors: { show: boolean; title: string; lead: string; list: string[] };
  about: { show: boolean; title: string; lead: string; image: string | null; caption: string; points: { icon: string; t: string; d: string }[] };
  kids: { show: boolean; title: string; lead: string; image: string | null };
  how: { show: boolean; title: string; cta: string; steps: { t: string; d: string }[] };
  reviews: { show: boolean; title: string; lead: string };
  news: { show: boolean; title: string };
  booking: { title: string; lead: string };
}

export type HomeSection = keyof HomeContent;

/** Icons an editor can pick for the "Про центр" points. */
export const HOME_ICONS = [
  { value: 'scalpel', label: 'Операція' },
  { value: 'bed', label: 'Стаціонар' },
  { value: 'car', label: 'Автомобіль' },
  { value: 'globe', label: 'Світ' },
  { value: 'doc', label: 'Документ' },
  { value: 'scan', label: 'Діагностика' },
  { value: 'stethoscope', label: 'Лікар' },
  { value: 'child', label: 'Дитина' },
  { value: 'shield', label: 'Захист' },
  { value: 'clock', label: 'Час' },
  { value: 'check', label: 'Позначка' },
] as const;

export const DEFAULT_HOME: HomeContent = {
  hero: {
    kicker: 'Медичний центр «ХІЛІНГ» у Житомирі',
    title: 'Від першої консультації — *до одужання та відновлення*',
    lead: 'МРТ 3 Тесла, {напрямів} напрямів для дорослих і дітей, власні операційні та стаціонар. {лікарів} лікарів за двома адресами — на Великій Бердичівській і Чуднівському шосе.',
    chips: [
      { label: 'МРТ', href: '/services/mrt-3t/' },
      { label: 'УЗД', href: '/services/ultrasound/' },
      { label: 'Невролог', href: '/services/neurology/' },
      { label: 'Ортопед', href: '/services/orthopedics/' },
      { label: 'Педіатр', href: '/services/pediatrics/' },
    ],
    cta: 'Записатися на прийом',
    phoneNote: 'запис і консультації',
    doctors: ['orlov-mikola-pavlovic', 'kolesnik-inna-mikolayivna', 'xabarov-volodimir-georgiiovic'],
  },
  facts: {
    show: true,
    items: [
      { k: '3 Тесла', t: 'МРТ SIEMENS MAGNETOM Verio', href: '/services/mrt-3t/' },
      { k: '24/7', t: 'Чуднівське шосе, 1 — цілодобово, без вихідних', href: '/contacts/' },
      { k: 'Стаціонар', t: 'Власні операційні та стаціонар для планового й післяопераційного лікування', href: '/about/' },
      { k: 'UA + EU', t: 'Перевезення лежачих пацієнтів по Україні та за кордон', href: '/services/medical-transport/' },
    ],
  },
  directions: {
    show: true,
    title: 'Що можна зробити в центрі',
    lead: 'Від обстеження до операції — без пошуку інших клінік. Оберіть напрям або скористайтеся пошуком у [каталозі послуг](/services/).',
  },
  diagnostics: {
    show: true,
    title: 'Два томографи Siemens і повний набір *базових обстежень*',
    lead: 'Обстеження можна пройти за направленням іншого лікаря або в межах консультації в центрі. Під час запису адміністратор пояснить, чи потрібна підготовка.',
    units: [
      {
        href: '/services/mrt-3t/', tag: 'Високопольна МРТ', title: 'МРТ 3 Тесла',
        image: 'services/mrt-3t-cover.jpg', alt: 'Магнітно-резонансний томограф',
        specs: [
          { k: 'Модель', v: 'SIEMENS MAGNETOM Verio' },
          { k: 'Тунель', v: '70 см, Open Bore' },
          { k: 'Контраст', v: 'Доступні дослідження з контрастуванням' },
        ],
        where: 'вул. Велика Бердичівська, 77',
      },
      {
        href: '/services/mrt-1-5t/', tag: 'МРТ та КТ', title: 'МРТ 1,5 Тесла',
        image: 'site/mri-1-5t.jpg', alt: 'Магнітно-резонансний томограф з коротким тунелем',
        specs: [
          { k: 'Модель', v: 'Siemens MAGNETOM Espree' },
          { k: 'Тунель', v: '125 см завдовжки, 70 см у діаметрі' },
          { k: 'Результат', v: 'Протягом однієї доби' },
        ],
        where: 'Чуднівське шосе, 1 · КТ — м. Малин',
      },
    ],
    more: [
      { href: '/services/x-ray/', t: 'Цифровий рентген', d: 'AGFA DX-D 600 · опис до 20 хвилин' },
      { href: '/services/ultrasound/', t: 'УЗД', d: 'Органи, судини, суглоби, щитоподібна залоза' },
      { href: '/services/endoscopy/', t: 'Ендоскопія', d: 'Гастроскопія та колоноскопія, зокрема уві сні' },
      { href: '/services/enmg/', t: 'ЕНМГ та ЕЕГ', d: 'Нерви, м’язи та функція головного мозку' },
    ],
  },
  guide: { show: true },
  doctors: {
    show: true,
    title: 'Лікарі, яких ви побачите на прийомі',
    lead: 'У центрі працюють лікарі з багаторічним досвідом; більшість — члени всеукраїнських та міжнародних асоціацій. На сайті — профілі всіх {лікарів} спеціалістів.',
    list: [
      'matviicuk-anatolii-ivanovic', 'iasincuk-mikola-mikolaiovic', 'skil-ivan-oleksiiovic', 'kondratenko-irena-eduardivna',
      'kolesnik-inna-mikolayivna', 'docenko-svitlana-oleksandrivna', 'galamai-pavlo-volodimirovic', 'voloshhuk-daria-valentinivna',
    ],
  },
  about: {
    show: true,
    title: 'Центр, що виріс з ортопедії, травматології та нейрохірургії',
    lead: 'Сьогодні «ХІЛІНГ» — багатопрофільний приватний центр для дорослих і дітей. Тут можна пройти повний цикл допомоги: від точної діагностики до хірургічного лікування, стаціонару та відновлення.',
    image: 'site/building-square.jpg',
    caption: 'Медичний центр «ХІЛІНГ», Житомир',
    points: [
      { icon: 'scalpel', t: 'Операційні та стаціонар', d: 'Власний стаціонар для планового й післяопераційного лікування, постійний медичний супровід.' },
      { icon: 'car', t: 'Реанімобіль', d: 'Власний автомобіль для транспортування тяжкохворих пацієнтів по Україні та за кордон.' },
      { icon: 'globe', t: 'Європейська практика', d: 'Лікарі регулярно оперують у європейських клініках; партнер — Clinic Bel Etage (Дюссельдорф, Німеччина).' },
      { icon: 'doc', t: 'Зрозумілий план лікування', d: 'Пояснення кожного етапу обстеження й лікування — без зайвих процедур.' },
    ],
  },
  kids: {
    show: true,
    title: '«Здорова дитина» — окремий дитячий напрям',
    lead: 'Педіатр і дитячі спеціалісти в одному місці: від планового огляду немовляти до занять з логопедом. Приймають на вул. Велика Бердичівська, 77.',
    image: 'site/kids-center-sign.jpg',
  },
  how: {
    show: true,
    title: 'Як записатися — три кроки',
    cta: 'Записатися онлайн',
    steps: [
      { t: 'Залиште заявку або зателефонуйте', d: 'Онлайн-форма або телефон {телефон}. Якщо не знаєте, який лікар потрібен, — так і напишіть.' },
      { t: 'Адміністратор передзвонить', d: 'Одразу після отримання заявки: допоможе обрати спеціаліста, адресу та зручний час, підкаже, чи потрібна підготовка.' },
      { t: 'Візьміть документи на прийом', d: 'Висновки лікарів, виписки, результати аналізів та знімки, якщо вони є. Нові обстеження без потреби робити не потрібно.' },
    ],
  },
  reviews: {
    show: true,
    title: 'Відгуки пацієнтів — у Google Картах',
    lead: 'Враження пацієнтів зібрані окремо для кожної адреси. Якщо ви вже були в центрі, залиште свій відгук — він допоможе іншим зробити вибір.',
  },
  news: { show: true, title: 'Що нового в центрі' },
  booking: {
    title: 'Запис на прийом',
    lead: 'Залиште заявку — адміністратор зателефонує одразу після її отримання та допоможе обрати лікаря і зручний час візиту.',
  },
};

/** Saved content over the defaults, section by section — a section added later simply keeps its default. */
export function mergeSections<T extends object>(defaults: T, saved?: Partial<T> | null): T {
  const out = structuredClone(defaults) as unknown as Record<string, object>;
  for (const key of Object.keys(out)) {
    const part = (saved as Record<string, object> | null | undefined)?.[key];
    if (part && typeof part === 'object') out[key] = { ...out[key], ...part };
  }
  return out as unknown as T;
}
export const mergeHome = (saved?: Partial<HomeContent> | null) => mergeSections(DEFAULT_HOME, saved);
