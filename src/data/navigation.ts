export interface NavItem {
  label: string;
  href: string;
  mega?: boolean;
}

export const MAIN_NAV: NavItem[] = [
  { label: 'Послуги', href: '/services/', mega: true },
  { label: 'Лікарі', href: '/doctors/' },
  { label: 'Про центр', href: '/about/' },
  { label: 'Новини', href: '/news/' },
  { label: 'Контакти', href: '/contacts/' },
];

export const FOOTER_LINKS: NavItem[] = [
  { label: 'Усі послуги', href: '/services/' },
  { label: 'Лікарі', href: '/doctors/' },
  { label: 'Про центр', href: '/about/' },
  { label: 'Новини', href: '/news/' },
  { label: 'Контакти', href: '/contacts/' },
  { label: 'Запис на прийом', href: '/appointment/' },
  // Text pages marked "show in the footer" in the admin panel are added here by src/server/store.ts.
];
