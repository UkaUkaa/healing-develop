/**
 * "Про центр" page content: what an editor can change in "Сторінки → Про центр".
 * Layout stays in src/pages/about/index.astro. Texts understand the same marks as the home page
 * (*акцент*, {лікарів}, {напрямів}, {телефон} — see src/lib/rich.ts).
 */
export interface AboutContent {
  hero: { title: string; lead: string; note: string; image: string | null };
  /** `text`: paragraphs separated by an empty line. */
  history: { show: boolean; title: string; text: string; faces: string[] };
  directions: { show: boolean; title: string; columns: { title: string; items: { label: string; href: string }[] }[] };
  infra: { show: boolean; title: string; items: { icon: string; t: string; d: string; href: string }[] };
  approach: { show: boolean; title: string; items: { t: string; d: string }[] };
  partner: { show: boolean; name: string; text: string };
  kids: { show: boolean; title: string; lead: string; image: string | null; href: string };
  contacts: { title: string };
}

export const DEFAULT_ABOUT: AboutContent = {
  hero: {
    title: 'Повний цикл медичної допомоги — *в одному центрі*',
    lead: '«ХІЛІНГ» — сучасний приватний медичний центр у Житомирі для дорослих і дітей. Поєднуємо досвід українських і європейських лікарів, сучасні технології та доказову медицину.',
    note: 'Від точної діагностики до хірургічного лікування, стаціонарного перебування та подальшого відновлення.',
    image: 'site/building-wide.jpg',
  },
  history: {
    show: true,
    title: 'Від ортопедії та нейрохірургії — до багатопрофільного центру',
    text: '«ХІЛІНГ» розвивався на основі сильних напрямів ортопедії, травматології та нейрохірургії. Сьогодні це багатопрофільний медичний центр, який відповідає сучасним стандартам медицини та потребам пацієнтів Житомира і Житомирської області.\n\nУ центрі працює мультидисциплінарна команда — {лікарів} лікарів, профілі яких є на сайті. Лікарі регулярно оперують у європейських клініках і впроваджують сучасні методики у щоденну практику в Житомирі.',
    faces: ['iasincuk-mikola-mikolaiovic', 'orlov-mikola-pavlovic', 'kondratenko-irena-eduardivna', 'borodenko-olga-iuriyivna', 'galamai-pavlo-volodimirovic'],
  },
  directions: {
    show: true,
    title: 'Що доступно в центрі',
    columns: [
      {
        title: 'Діагностика',
        items: [
          { label: 'МРТ — головний мозок, хребет, суглоби, внутрішні органи', href: '/services/mrt-3t/' },
          { label: 'Рентген з мінімальним променевим навантаженням', href: '/services/x-ray/' },
          { label: 'УЗД без черг і тривалого очікування', href: '/services/ultrasound/' },
          { label: 'Електроенцефалографія — функціональний стан мозку', href: '/services/eeg/' },
          { label: 'Електронейроміографія — нервово-м’язова провідність', href: '/services/enmg/' },
        ],
      },
      {
        title: 'Лікування та хірургія',
        items: [
          { label: 'Ортопедія і травматологія, ендопротезування, артроскопія', href: '/services/orthopedics/' },
          { label: 'Нейрохірургія — хребет і нервова система', href: '/services/neurosurgery/' },
          { label: 'Неврологія, ревматологія, флебологія', href: '/services/neurology/' },
          { label: 'Кардіологія, гастроентерологія, пульмонологія', href: '/services/cardiology/' },
          { label: 'Дерматологія, отоларингологія, фтизіатрія', href: '/services/dermatology/' },
        ],
      },
      {
        title: 'Дітям',
        items: [
          { label: 'Педіатрія та неонатологія — від народження до підліткового віку', href: '/services/pediatrics/' },
          { label: 'Дитяча хірургія — консультації та спостереження', href: '/services/pediatric-surgery/' },
          { label: 'Дитяча неврологія та ортопедія', href: '/services/pediatric-neurology/' },
          { label: 'Дитяча гастроентерологія та психологія', href: '/services/pediatric-gastroenterology/' },
          { label: 'Логопедія та дефектологія', href: '/services/speech-therapy/' },
        ],
      },
    ],
  },
  infra: {
    show: true,
    title: 'Діагностика, операція і стаціонар — *без переїздів між клініками*',
    items: [
      { icon: 'bed', t: 'Власний стаціонар', d: 'Для післяопераційного та планового лікування, з постійним медичним супроводом.', href: '' },
      { icon: 'scalpel', t: 'Сучасні операційні', d: 'Операційні європейського рівня — для нейрохірургії, ортопедії та судинної хірургії.', href: '' },
      { icon: 'car', t: 'Власний реанімобіль', d: 'Транспортування тяжкохворих пацієнтів по Україні та за кордон.', href: '/services/medical-transport/' },
      { icon: 'scan', t: 'Діагностика експертного класу', d: 'Два МР-томографи Siemens, цифровий рентген AGFA, УЗД, ЕЕГ, ЕНМГ, ендоскопія.', href: '/services/#diagnostics' },
    ],
  },
  approach: {
    show: true,
    title: 'Для пацієнта важлива не лише точна діагностика, а й довіра',
    items: [
      { t: 'Відкрите та чесне спілкування з лікарем', d: 'Чіткі, обґрунтовані плани лікування без зайвих процедур.' },
      { t: 'Зрозуміле пояснення кожного етапу', d: 'Що відбуватиметься на обстеженні й у лікуванні та які подальші кроки.' },
      { t: 'Підтримка до завершення лікування', d: 'Від першої консультації — комфортні умови перебування та постійний медичний супровід.' },
    ],
  },
  partner: {
    show: true,
    name: 'Clinic Bel Etage, Дюссельдорф, Німеччина',
    text: 'Високоспеціалізований центр, що проводить складні ортопедичні, травматологічні та нейрохірургічні операції, зокрема малоінвазивні втручання на хребті та суглобах. Для пацієнтів «ХІЛІНГ» доступні онлайн-консультації без виїзду за кордон та оперативні втручання на базі клініки в Німеччині.',
  },
  kids: {
    show: true,
    title: 'Окремий дитячий напрям',
    lead: 'Педіатр, неонатолог і дитячі спеціалісти: хірург, невролог, ортопед, гастроентеролог, психолог та логопед.',
    image: 'site/kids-center-sign.jpg',
    href: '/services/pediatrics/',
  },
  contacts: { title: 'Дві адреси в Житомирі' },
};

import { mergeSections } from './home';
export const mergeAbout = (saved?: Partial<AboutContent> | null) => mergeSections(DEFAULT_ABOUT, saved);
