/**
 * Service catalogue: navigation, grouping, search and cross-linking metadata.
 * Long-form page content lives in src/content/services/<slug>.json (imported from healing.zt.ua).
 */
import type { Location } from './site';

/** Built-in ids are fixed; categories added in the admin panel get an id made from their title. */
export type CategoryId = string;

export interface Category {
  id: CategoryId;
  title: string;
  /** Short name for the catalogue tabs. */
  short: string;
  description: string;
  /** Has its own column in the menu and the footer and a row on the home page. */
  menu: boolean;
}

/** What the code ships with — used until an administrator saves a list of their own. */
export const DEFAULT_CATEGORIES: readonly Readonly<Category>[] = [
  {
    id: 'diagnostics',
    title: 'Діагностика',
    short: 'Діагностика',
    description: 'МРТ 3 Тесла та 1,5 Тесла, УЗД, цифровий рентген, ЕЕГ, ЕНМГ, ендоскопія та аналізи.',
    menu: true,
  },
  {
    id: 'surgery',
    title: 'Хірургія',
    short: 'Хірургія',
    description: 'Операції на хребті, суглобах, серці та судинах, лікування варикозу. Власні операційні та стаціонар.',
    menu: true,
  },
  {
    id: 'specialists',
    title: 'Консультації спеціалістів',
    short: 'Дорослим',
    description: 'Прийом профільних лікарів: неврологія, кардіологія, гастроентерологія, ЛОР та інші напрями.',
    menu: true,
  },
  {
    id: 'kids',
    title: 'Дітям',
    short: 'Дітям',
    description: 'Напрям «Здорова дитина»: педіатрія, дитячі хірург, невролог, ортопед, гастроентеролог, психолог і логопед.',
    menu: true,
  },
  {
    id: 'support',
    title: 'Супровід',
    short: 'Супровід',
    description: 'Медичне перевезення пацієнтів по Україні та за кордон із лікарем у машині.',
    menu: false,
  },
];

/**
 * The list the site reads. An administrator can rename, reorder, add and remove categories
 * (src/server/categories.ts) — the saved list replaces the contents of this array in place.
 */
export const CATEGORIES: Category[] = DEFAULT_CATEGORIES.map((c) => ({ ...c }));

export type ServiceLayout = 'imaging' | 'diagnostic' | 'surgery' | 'consultation' | 'kids' | 'transport' | 'lab';

export interface ServiceMeta {
  slug: string;
  title: string;
  /** Short name for menus. */
  menuTitle?: string;
  category: CategoryId;
  layout: ServiceLayout;
  /** One factual sentence, derived from the source page. */
  summary: string;
  /** Extra words people type into search. */
  keywords: string[];
  /** Locations the source explicitly mentions for this service. */
  locations: Location['id'][];
  /** Key facts shown in the page header — verbatim facts from the source. */
  facts?: { label: string; value: string }[];
  related: string[];
  /** Highlight on home / mega menu. */
  featured?: boolean;
  /** Doctor slugs explicitly connected to this service on the source site. */
  doctors: string[];
}

export const SERVICES: ServiceMeta[] = [
  // ——— Diagnostics ———
  {
    slug: 'mrt-3t',
    title: 'МРТ 3 Тесла',
    menuTitle: 'МРТ 3Т',
    category: 'diagnostics',
    layout: 'imaging',
    featured: true,
    summary: 'Високопольний томограф SIEMENS MAGNETOM Verio 3T з широким тунелем 70 см — для детальних досліджень мозку, хребта, суглобів і органів.',
    keywords: ['мрт', 'томографія', 'магнітно-резонансна', '3 тесла', 'siemens', 'verio', 'мрт головного мозку', 'мрт хребта', 'мрт суглоба', 'контраст'],
    locations: ['berdychivska'],
    facts: [
      { label: 'Томограф', value: 'SIEMENS MAGNETOM Verio' },
      { label: 'Магнітне поле', value: '3 Тесла' },
      { label: 'Тунель', value: '70 см, Open Bore' },
      { label: 'Опромінення', value: 'Без рентгенівського випромінювання' },
    ],
    related: ['mrt-1-5t', 'neurology', 'neurosurgery', 'orthopedics'],
    doctors: ['kurudz-andrii-igorovic', 'zalevska-katerina-mikolayivna'],
  },
  {
    slug: 'mrt-1-5t',
    title: 'МРТ 1,5 Тесла та КТ',
    menuTitle: 'МРТ 1,5Т та КТ',
    category: 'diagnostics',
    layout: 'imaging',
    featured: true,
    summary: 'МРТ на Siemens MAGNETOM Espree 1.5T з короткими 125 см тунелем і широким діаметром 70 см; комп’ютерна томографія — у м. Малин.',
    keywords: ['мрт', 'кт', 'мскт', 'комп’ютерна томографія', 'espree', 'малин', 'томографія', 'ангіографія'],
    locations: ['chudnivske'],
    facts: [
      { label: 'Томограф', value: 'Siemens MAGNETOM Espree' },
      { label: 'Магнітне поле', value: '1,5 Тесла' },
      { label: 'Тунель', value: '125 см завдовжки, 70 см у діаметрі' },
      { label: 'Результат', value: 'Протягом однієї доби' },
    ],
    related: ['mrt-3t', 'x-ray', 'neurology'],
    doctors: ['kurudz-andrii-igorovic', 'zalevska-katerina-mikolayivna'],
  },
  {
    slug: 'ultrasound',
    title: 'Ультразвукова діагностика',
    menuTitle: 'УЗД',
    category: 'diagnostics',
    layout: 'diagnostic',
    featured: true,
    summary: 'УЗД внутрішніх органів, щитоподібної та молочних залоз, судин, суглобів і м’яких тканин для дорослих і дітей.',
    keywords: ['узд', 'ультразвук', 'дуплекс', 'доплер', 'щитоподібна', 'молочні залози', 'нирки', 'черевна порожнина', 'судини'],
    locations: ['berdychivska'],
    related: ['phlebology', 'gastroenterology', 'cardiology'],
    doctors: ['dordiuk-marina-vadimivna', 'voloshhuk-daria-valentinivna'],
  },
  {
    slug: 'x-ray',
    title: 'Цифровий рентген',
    menuTitle: 'Рентген',
    category: 'diagnostics',
    layout: 'diagnostic',
    summary: 'Рентген на цифровому апараті AGFA DX-D 600, панорамні знімки хребта та опис дослідження до 20 хвилин.',
    keywords: ['рентген', 'рентгенографія', 'знімок', 'agfa', 'панорамний', 'легені', 'флюорографія', 'перелом'],
    locations: ['berdychivska'],
    facts: [
      { label: 'Апарат', value: 'AGFA DX-D 600' },
      { label: 'Опис знімка', value: 'До 20 хвилин' },
    ],
    related: ['orthopedics', 'mrt-3t', 'pulmonology'],
    doctors: ['kurudz-andrii-igorovic', 'zalevska-katerina-mikolayivna'],
  },
  {
    slug: 'eeg',
    title: 'Електроенцефалографія (ЕЕГ)',
    menuTitle: 'ЕЕГ',
    category: 'diagnostics',
    layout: 'diagnostic',
    summary: 'Безпечне неінвазивне дослідження функціонального стану головного мозку для дітей і дорослих (до 30 років).',
    keywords: ['еег', 'енцефалограма', 'мозок', 'епілепсія', 'судоми'],
    locations: ['berdychivska'],
    related: ['neurology', 'pediatric-neurology', 'enmg'],
    doctors: [],
  },
  {
    slug: 'enmg',
    title: 'Електронейроміографія (ЕНМГ)',
    menuTitle: 'ЕНМГ',
    category: 'diagnostics',
    layout: 'diagnostic',
    summary: 'Дослідження роботи периферичних нервів і м’язів при онімінні, слабкості, поколюванні чи судомах.',
    keywords: ['енмг', 'емг', 'нерви', 'оніміння', 'тунельний синдром', 'карпальний', 'поколювання'],
    locations: ['berdychivska'],
    related: ['neurology', 'neurosurgery', 'vertebrology'],
    doctors: ['kapicon-valeriia-valeriyivna'],
  },
  {
    slug: 'endoscopy',
    title: 'Ендоскопічна діагностика',
    menuTitle: 'Ендоскопія',
    category: 'diagnostics',
    layout: 'diagnostic',
    summary: 'Гастроскопія та колоноскопія, у тому числі уві сні, з детальними інструкціями з підготовки.',
    keywords: ['ендоскопія', 'гастроскопія', 'фгдс', 'колоноскопія', 'уві сні', 'шлунок', 'кишечник'],
    locations: [],
    related: ['gastroenterology', 'pediatric-gastroenterology', 'ultrasound'],
    doctors: ['afanasjeva-lina-iuriyivna', 'sobcenko-mariia-petrivna'],
  },
  {
    slug: 'lab-tests',
    title: 'Аналізи',
    menuTitle: 'Аналізи',
    category: 'diagnostics',
    layout: 'lab',
    summary: 'Загальні, біохімічні та імунологічні дослідження, коагулограма, ліпідограма, ЕКГ і експрес-тести.',
    keywords: ['аналізи', 'аналіз крові', 'аналіз сечі', 'біохімія', 'лабораторія', 'екг', 'коагулограма', 'covid'],
    locations: [],
    related: ['cardiology', 'gastroenterology', 'infectious-diseases'],
    doctors: [],
  },

  // ——— Surgery ———
  {
    slug: 'neurosurgery',
    title: 'Нейрохірургія',
    category: 'surgery',
    layout: 'surgery',
    featured: true,
    summary: 'Хірургічне лікування гриж, стенозу, нестабільності та пухлин хребта, зокрема мікродискектомія та ендоскопічні втручання.',
    keywords: ['нейрохірург', 'грижа', 'хребет', 'мікродискектомія', 'стеноз', 'спондилолістез', 'операція на хребті'],
    locations: [],
    related: ['vertebrology', 'neurology', 'mrt-3t'],
    doctors: ['orlov-mikola-pavlovic', 'ivcenko-oleg-grigorovic', 'skil-ivan-oleksiiovic'],
  },
  {
    slug: 'orthopedics',
    title: 'Ортопедія і травматологія',
    menuTitle: 'Ортопедія і травматологія',
    category: 'surgery',
    layout: 'surgery',
    featured: true,
    summary: 'Лікування травм і захворювань суглобів: ендопротезування, артроскопія, оперативна ортопедія, ударно-хвильова терапія.',
    keywords: ['ортопед', 'травматолог', 'суглоби', 'ендопротезування', 'артроскопія', 'перелом', 'коліно', 'кульшовий', 'ухт'],
    locations: ['berdychivska'],
    related: ['x-ray', 'rheumatology', 'pediatric-orthopedics'],
    doctors: ['iasincuk-mikola-mikolaiovic', 'grinyov-igor-viktorovic', 'cmokaliuk-ivan-ivanovic', 'vasecka-nataliia-andriyivna'],
  },
  {
    slug: 'cardiovascular-surgery',
    title: 'Серцево-судинна хірургія',
    category: 'surgery',
    layout: 'surgery',
    summary: 'Консультації та операції на серці, аорті й магістральних судинах; друга думка щодо запропонованої операції.',
    keywords: ['кардіохірург', 'судинний хірург', 'шунтування', 'аорта', 'аневризма', 'сонні артерії', 'трансплантація'],
    locations: [],
    related: ['phlebology', 'cardiology', 'ultrasound'],
    doctors: ['matviicuk-anatolii-ivanovic', 'sviderskii-iurii-iuriiovic'],
  },
  {
    slug: 'phlebology',
    title: 'Флебологія',
    category: 'surgery',
    layout: 'surgery',
    summary: 'Діагностика та лікування варикозу: ЕВЕЗ, склеротерапія, мініфлебектомія.',
    keywords: ['флеболог', 'варикоз', 'вени', 'евез', 'склеротерапія', 'флебектомія', 'судинна хірургія'],
    locations: ['berdychivska'],
    related: ['cardiovascular-surgery', 'ultrasound'],
    doctors: ['galamai-pavlo-volodimirovic', 'mosiurcak-igor-ivanovic'],
  },

  // ——— Specialists ———
  {
    slug: 'neurology',
    title: 'Неврологія',
    category: 'specialists',
    layout: 'consultation',
    featured: true,
    summary: 'Допомога при болю в спині, головному болю, запамороченні, онімінні та порушеннях сну.',
    keywords: ['невролог', 'невропатолог', 'головний біль', 'запаморочення', 'оніміння', 'інсульт', 'мігрень'],
    locations: ['chudnivske'],
    related: ['enmg', 'eeg', 'vertebrology', 'mrt-3t'],
    doctors: ['kondratenko-irena-eduardivna', 'zitov-igor-andriiovic', 'kapicon-valeriia-valeriyivna'],
  },
  {
    slug: 'vertebrology',
    title: 'Вертебрологія',
    category: 'specialists',
    layout: 'consultation',
    summary: 'Лікування болю в спині, шиї та попереку, гриж і захворювань хребта.',
    keywords: ['вертебролог', 'біль у спині', 'поперек', 'шия', 'грижа', 'остеохондроз', 'сколіоз'],
    locations: [],
    related: ['neurosurgery', 'neurology', 'orthopedics'],
    doctors: ['cmokaliuk-ivan-ivanovic'],
  },
  {
    slug: 'rheumatology',
    title: 'Ревматологія',
    category: 'specialists',
    layout: 'consultation',
    summary: 'Діагностика і лікування запальних та дегенеративних захворювань суглобів, м’язів і сполучної тканини.',
    keywords: ['ревматолог', 'артрит', 'артроз', 'подагра', 'суглоби', 'запалення'],
    locations: ['chudnivske'],
    related: ['orthopedics', 'lab-tests'],
    doctors: ['griskovec-tetiana-oleksandrivna', 'dragoi-mixaela-valentinivna'],
  },
  {
    slug: 'cardiology',
    title: 'Кардіологія',
    category: 'specialists',
    layout: 'consultation',
    summary: 'Діагностика та лікування гіпертензії, аритмій, ішемічної хвороби серця; профілактичні огляди.',
    keywords: ['кардіолог', 'тиск', 'гіпертонія', 'серце', 'аритмія', 'серцебиття', 'екг'],
    locations: [],
    related: ['cardiovascular-surgery', 'ultrasound', 'lab-tests'],
    doctors: ['kolesnik-inna-mikolayivna'],
  },
  {
    slug: 'gastroenterology',
    title: 'Гастроентерологія',
    category: 'specialists',
    layout: 'consultation',
    summary: 'Консультації при болю в животі, печії, здутті та порушеннях травлення; ендоскопія в тому ж центрі.',
    keywords: ['гастроентеролог', 'шлунок', 'печія', 'гастрит', 'кишечник', 'печінка', 'здуття'],
    locations: ['berdychivska'],
    related: ['endoscopy', 'ultrasound', 'pediatric-gastroenterology'],
    doctors: ['sobcenko-mariia-petrivna'],
  },
  {
    slug: 'dermatology',
    title: 'Дерматологія',
    category: 'specialists',
    layout: 'consultation',
    summary: 'Діагностика та лікування захворювань шкіри, волосся і нігтів: висипання, акне, зміни родимок.',
    keywords: ['дерматолог', 'дерматовенеролог', 'шкіра', 'висип', 'акне', 'родимка', 'волосся'],
    locations: ['berdychivska'],
    related: ['infectious-diseases'],
    doctors: ['sicevska-iana-ivanivna', 'savluk-tetiana-sergiyivna'],
  },
  {
    slug: 'pulmonology',
    title: 'Пульмонологія та фтизіатрія',
    menuTitle: 'Пульмонологія',
    category: 'specialists',
    layout: 'consultation',
    summary: 'Допомога при тривалому кашлі, задишці та захворюваннях легень, консультації фтизіатра.',
    keywords: ['пульмонолог', 'фтизіатр', 'кашель', 'задишка', 'легені', 'бронхіт', 'астма', 'туберкульоз'],
    locations: ['berdychivska'],
    related: ['x-ray', 'infectious-diseases'],
    doctors: ['dragokupel-oleksandr-oleksandrovic'],
  },
  {
    slug: 'ent',
    title: 'Отоларингологія',
    menuTitle: 'ЛОР',
    category: 'specialists',
    layout: 'consultation',
    summary: 'Діагностика та лікування захворювань вуха, горла й носа у дорослих і дітей.',
    keywords: ['лор', 'отоларинголог', 'вухо', 'горло', 'ніс', 'гайморит', 'отит', 'мигдалики'],
    locations: ['berdychivska'],
    related: ['pediatrics', 'pulmonology'],
    doctors: ['klimenko-ganna-boleslavivna', 'kusiak-vasil-andriiovic'],
  },
  {
    slug: 'infectious-diseases',
    title: 'Інфекціологія',
    category: 'specialists',
    layout: 'consultation',
    summary: 'Діагностика й лікування інфекційних захворювань — від тривалої температури до уражень печінки та лімфовузлів.',
    keywords: ['інфекціоніст', 'температура', 'гепатит', 'інфекція', 'лімфовузли'],
    locations: ['berdychivska'],
    related: ['lab-tests', 'dermatology'],
    doctors: ['saxnevic-olga-pavlivna'],
  },
  {
    slug: 'psychiatry',
    title: 'Психіатрія',
    category: 'specialists',
    layout: 'consultation',
    summary: 'Консультації при тривозі, панічних атаках, пригніченому настрої та порушеннях сну — очно та онлайн.',
    keywords: ['психіатр', 'тривога', 'депресія', 'панічні атаки', 'безсоння', 'онлайн консультація'],
    locations: [],
    related: ['neurology', 'child-psychology'],
    doctors: ['ponomarcuk-tetiana-leonidivna', 'lenartovic-ganna-anatoliyivna'],
  },

  // ——— Kids ———
  {
    slug: 'pediatrics',
    title: 'Педіатрія «Здорова дитина»',
    menuTitle: 'Педіатрія',
    category: 'kids',
    layout: 'kids',
    featured: true,
    summary: 'Медичний супровід дітей від народження до підліткового віку та координація з дитячими спеціалістами.',
    keywords: ['педіатр', 'дитячий лікар', 'неонатолог', 'здорова дитина', 'діти', 'немовля'],
    locations: ['berdychivska'],
    related: ['pediatric-neurology', 'pediatric-orthopedics', 'speech-therapy'],
    doctors: ['borodenko-olga-iuriyivna'],
  },
  {
    slug: 'pediatric-surgery',
    title: 'Дитяча хірургія',
    category: 'kids',
    layout: 'kids',
    summary: 'Консультації та лікування вроджених і набутих хірургічних станів, гриж, травм у дітей.',
    keywords: ['дитячий хірург', 'грижа у дитини', 'хірург діти'],
    locations: ['berdychivska'],
    related: ['pediatrics', 'pediatric-orthopedics'],
    doctors: ['docenko-maksim-oleksandrovic'],
  },
  {
    slug: 'pediatric-neurology',
    title: 'Дитяча неврологія',
    category: 'kids',
    layout: 'kids',
    summary: 'Оцінка розвитку мовлення, рухів, уваги та поведінки; допомога при неврологічних станах у дітей.',
    keywords: ['дитячий невролог', 'затримка розвитку', 'тики', 'судоми дитина'],
    locations: ['berdychivska'],
    related: ['eeg', 'speech-therapy', 'child-psychology'],
    doctors: ['docenko-svitlana-oleksandrivna'],
  },
  {
    slug: 'pediatric-orthopedics',
    title: 'Дитяча ортопедія',
    category: 'kids',
    layout: 'kids',
    summary: 'Огляд постави, ходи, стоп і суглобів дитини та корекція порушень опорно-рухового апарату.',
    keywords: ['дитячий ортопед', 'плоскостопість', 'постава', 'сколіоз дитина'],
    locations: ['berdychivska'],
    related: ['orthopedics', 'pediatrics'],
    doctors: ['xabarov-volodimir-georgiiovic'],
  },
  {
    slug: 'pediatric-gastroenterology',
    title: 'Дитяча гастроентерологія',
    category: 'kids',
    layout: 'kids',
    summary: 'Допомога дітям із болем у животі, порушеннями травлення та стулу.',
    keywords: ['дитячий гастроентеролог', 'живіт болить дитина', 'запор', 'травлення'],
    locations: ['berdychivska'],
    related: ['gastroenterology', 'endoscopy', 'pediatrics'],
    doctors: [],
  },
  {
    slug: 'child-psychology',
    title: 'Дитяча психологія',
    category: 'kids',
    layout: 'kids',
    summary: 'Підтримка дитини при тривожності, замкнутості, різких змінах настрою та труднощах у стосунках.',
    keywords: ['дитячий психолог', 'психолог', 'тривожність дитини', 'поведінка'],
    locations: ['berdychivska'],
    related: ['speech-therapy', 'pediatric-neurology', 'psychiatry'],
    doctors: ['cernata-zubenko-vita-georgiyivna'],
  },
  {
    slug: 'speech-therapy',
    title: 'Логопедія та дефектологія',
    menuTitle: 'Логопедія',
    category: 'kids',
    layout: 'kids',
    summary: 'Корекція мовлення та підтримка пізнавального розвитку дитини.',
    keywords: ['логопед', 'дефектолог', 'мовлення', 'не говорить', 'звуки'],
    locations: ['berdychivska'],
    related: ['pediatric-neurology', 'child-psychology'],
    doctors: ['borisova-nataliia'],
  },

  // ——— Support ———
  {
    slug: 'medical-transport',
    title: 'Медичне перевезення',
    category: 'support',
    layout: 'transport',
    summary: 'Транспортування лежачих пацієнтів по Україні та за кордон у спеціалізованому автомобілі з лікарем.',
    keywords: ['перевезення', 'лежачий хворий', 'реанімобіль', 'транспортування', 'швидка', 'за кордон'],
    locations: [],
    related: ['neurosurgery', 'orthopedics'],
    doctors: [],
  },
];

/** First address of a service → its current one, for services renamed in the admin panel (filled by src/server/store.ts). */
export const SERVICE_ALIASES: Record<string, string> = {};
export const serviceBySlug = (slug: string) => {
  const current = SERVICE_ALIASES[slug] ?? slug;
  return SERVICES.find((s) => s.slug === current);
};
export const servicesIn = (cat: CategoryId) => SERVICES.filter((s) => s.category === cat);
/** Categories the public site lists: one with no published service has nothing to show yet. */
export const liveCategories = () => CATEGORIES.filter((c) => SERVICES.some((s) => s.category === c.id));
/** A service always belongs to a category: an id that no longer exists falls back to the first one. */
export const categoryById = (id: CategoryId) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];
export const serviceUrl = (slug: string) => `/services/${slug}/`;
