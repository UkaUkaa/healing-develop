/** Counter ids set in the admin panel ("Налаштування сайту"). Empty = that counter is not loaded. Filled by src/server/store.ts. */
export const ANALYTICS = {
  gtm: '', ga4: '', ads: '',
  /** Google Ads conversion labels (the part after "AW-…/"): a sent booking and a click on a phone number. Used without Tag Manager only. */
  adsBooking: '', adsPhone: '',
};

/** Binotel widgets on the public pages, set in the admin panel ("Дзвінки"). Empty = not loaded. Filled by src/server/store.ts. */
export const BINOTEL = { getcall: '', calltracking: '' };
