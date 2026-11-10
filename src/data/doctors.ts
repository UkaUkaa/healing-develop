/**
 * Doctor catalogue metadata (grouping for filters). Biographies live in src/content/doctors/<slug>.json.
 */
export type DoctorGroupId =
  | 'orthopedics' | 'neurosurgery' | 'vascular' | 'neurology' | 'imaging' | 'anesthesia'
  | 'internal' | 'mental' | 'rehab' | 'kids' | 'other';

export const DOCTOR_GROUPS: { id: DoctorGroupId; title: string }[] = [
  { id: 'orthopedics', title: 'Ортопедія і травматологія' },
  { id: 'neurosurgery', title: 'Нейрохірургія' },
  { id: 'vascular', title: 'Серце та судини' },
  { id: 'neurology', title: 'Неврологія' },
  { id: 'internal', title: 'Терапевтичні напрями' },
  { id: 'imaging', title: 'Діагностика' },
  { id: 'mental', title: 'Психіатрія та психологія' },
  { id: 'kids', title: 'Дитячі спеціалісти' },
  { id: 'rehab', title: 'Реабілітація' },
  { id: 'anesthesia', title: 'Анестезіологія' },
  { id: 'other', title: 'Інші спеціалісти' },
];

/** slug → group. Child specialists are grouped under "kids" (confirmed by their specialty on the source). */
export const DOCTOR_GROUP: Record<string, DoctorGroupId> = {
  'iasincuk-mikola-mikolaiovic': 'orthopedics',
  'grinyov-igor-viktorovic': 'orthopedics',
  'cmokaliuk-ivan-ivanovic': 'orthopedics',
  'vasecka-nataliia-andriyivna': 'orthopedics',
  'orlov-mikola-pavlovic': 'neurosurgery',
  'ivcenko-oleg-grigorovic': 'neurosurgery',
  'skil-ivan-oleksiiovic': 'neurosurgery',
  'matviicuk-anatolii-ivanovic': 'vascular',
  'sviderskii-iurii-iuriiovic': 'vascular',
  'galamai-pavlo-volodimirovic': 'vascular',
  'mosiurcak-igor-ivanovic': 'vascular',
  'kolesnik-inna-mikolayivna': 'vascular',
  'kondratenko-irena-eduardivna': 'neurology',
  'zitov-igor-andriiovic': 'neurology',
  'kapicon-valeriia-valeriyivna': 'neurology',
  'kurudz-andrii-igorovic': 'imaging',
  'zalevska-katerina-mikolayivna': 'imaging',
  'dordiuk-marina-vadimivna': 'imaging',
  'voloshhuk-daria-valentinivna': 'imaging',
  'afanasjeva-lina-iuriyivna': 'imaging',
  'saveljev-vadim-mikolaiovic': 'anesthesia',
  'zabrovec-anatolii-vasilyovic': 'anesthesia',
  'onoicenko-iuliia-iuriyivna': 'anesthesia',
  'golinberg-bogdan-igorovic': 'anesthesia',
  'boracuk-svitlana-kostiantinivna': 'internal',
  'starosud-iana-vitaliyivna': 'internal',
  'griskovec-tetiana-oleksandrivna': 'internal',
  'dragoi-mixaela-valentinivna': 'internal',
  'sobcenko-mariia-petrivna': 'internal',
  'sicevska-iana-ivanivna': 'internal',
  'savluk-tetiana-sergiyivna': 'internal',
  'dragokupel-oleksandr-oleksandrovic': 'internal',
  'klimenko-ganna-boleslavivna': 'internal',
  'saxnevic-olga-pavlivna': 'internal',
  'ponomarcuk-tetiana-leonidivna': 'mental',
  'lenartovic-ganna-anatoliyivna': 'mental',
  'pereguda-nataliia-sergiyivna': 'mental',
  'borodenko-olga-iuriyivna': 'kids',
  'docenko-maksim-oleksandrovic': 'kids',
  'docenko-svitlana-oleksandrivna': 'kids',
  'xabarov-volodimir-georgiiovic': 'kids',
  'kusiak-vasil-andriiovic': 'kids',
  'cernata-zubenko-vita-georgiyivna': 'kids',
  'borisova-nataliia': 'kids',
  'slavinskii-valerii-viktorovic': 'rehab',
  'denisenko-katerina-viaceslavivna': 'rehab',
  'gorodniuk-mariia-volodimirivna': 'other',
};

/** Featured on the home page hero (portrait mosaic) — one per key direction. */
export const HERO_DOCTORS = [
  'orlov-mikola-pavlovic',
  'kolesnik-inna-mikolayivna',
  'xabarov-volodimir-georgiiovic',
];

/** Order for the home page "team" strip. */
export const FEATURED_DOCTORS = [
  'matviicuk-anatolii-ivanovic',
  'iasincuk-mikola-mikolaiovic',
  'skil-ivan-oleksiiovic',
  'kondratenko-irena-eduardivna',
  'kolesnik-inna-mikolayivna',
  'docenko-svitlana-oleksandrivna',
  'galamai-pavlo-volodimirovic',
  'voloshhuk-daria-valentinivna',
];
