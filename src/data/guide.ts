/**
 * "До кого звернутися?" — orientation, not diagnosis.
 * Each complaint is taken from the "Коли варто звернутися…" sections of the source service pages.
 */
export interface GuideItem {
  id: string;
  complaint: string;
  audience: 'adult' | 'child';
  services: string[];
}

export const GUIDE: GuideItem[] = [
  { id: 'back', complaint: 'Біль у спині, шиї чи попереку', audience: 'adult', services: ['vertebrology', 'neurology', 'neurosurgery'] },
  { id: 'numb', complaint: 'Оніміння, поколювання, слабкість у руках чи ногах', audience: 'adult', services: ['neurology', 'enmg'] },
  { id: 'head', complaint: 'Головний біль, запаморочення', audience: 'adult', services: ['neurology', 'cardiology'] },
  { id: 'joints', complaint: 'Біль у суглобах, наслідки травми', audience: 'adult', services: ['orthopedics', 'rheumatology'] },
  { id: 'veins', complaint: 'Набряки, «зірочки» та розширені вени на ногах', audience: 'adult', services: ['phlebology', 'ultrasound'] },
  { id: 'heart', complaint: 'Підвищений тиск, біль у грудях, перебої серця', audience: 'adult', services: ['cardiology', 'cardiovascular-surgery'] },
  { id: 'stomach', complaint: 'Біль у животі, печія, здуття', audience: 'adult', services: ['gastroenterology', 'endoscopy'] },
  { id: 'breath', complaint: 'Тривалий кашель, задишка', audience: 'adult', services: ['pulmonology'] },
  { id: 'ent', complaint: 'Біль у вусі чи горлі, закладеність носа', audience: 'adult', services: ['ent'] },
  { id: 'skin', complaint: 'Висипання, свербіж, зміни родимок', audience: 'adult', services: ['dermatology'] },
  { id: 'fever', complaint: 'Тривала температура, слабкість, збільшені лімфовузли', audience: 'adult', services: ['infectious-diseases', 'lab-tests'] },
  { id: 'mind', complaint: 'Тривога, панічні атаки, безсоння', audience: 'adult', services: ['psychiatry'] },
  { id: 'kid-general', complaint: 'Дитина захворіла або потрібен плановий огляд', audience: 'child', services: ['pediatrics'] },
  { id: 'kid-speech', complaint: 'Дитина пізно або нечітко говорить', audience: 'child', services: ['speech-therapy', 'pediatric-neurology'] },
  { id: 'kid-posture', complaint: 'Порушення постави, ходи чи стоп у дитини', audience: 'child', services: ['pediatric-orthopedics'] },
  { id: 'kid-emotion', complaint: 'Тривожність, замкнутість, зміни поведінки дитини', audience: 'child', services: ['child-psychology'] },
  { id: 'kid-tummy', complaint: 'Дитину турбує живіт або травлення', audience: 'child', services: ['pediatric-gastroenterology'] },
];
