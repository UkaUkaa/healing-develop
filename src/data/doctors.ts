/**
 * Doctor catalogue metadata (grouping for filters). Biographies live in src/content/doctors/<slug>.json.
 */
/** Built-in ids are fixed; groups added in the admin panel get an id made from their title. */
export type DoctorGroupId = string;
export interface DoctorGroup { id: DoctorGroupId; title: string }

/** What the code ships with — used until an administrator saves a list of their own. */
export const DEFAULT_DOCTOR_GROUPS: readonly Readonly<DoctorGroup>[] = [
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

/**
 * The list the site reads ("напрями" in the doctor filter). An administrator can rename, reorder, add and
 * remove groups (src/server/doctor-groups.ts) — the saved list replaces the contents of this array in place.
 */
export const DOCTOR_GROUPS: DoctorGroup[] = DEFAULT_DOCTOR_GROUPS.map((g) => ({ ...g }));
/** A doctor always has a group: an id that no longer exists falls back to the last one ("Інші спеціалісти" by default). */
export const doctorGroupId = (id: string | undefined): DoctorGroupId => (DOCTOR_GROUPS.some((g) => g.id === id) ? id! : DOCTOR_GROUPS.at(-1)!.id);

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
