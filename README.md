# Медичний центр «ХІЛІНГ» — демо-версія нового сайту

Демонстраційний редизайн сайту [healing.zt.ua](https://healing.zt.ua/): статичний багатосторінковий сайт на **Astro + TypeScript**, що розгортається на звичайному shared-хостингу (Apache / LiteSpeed) без Node.js на сервері.

> За замовчуванням збірка має `noindex, nofollow` (meta, заголовок `X-Robots-Tag`, закритий `robots.txt`), щоб демо не конкурувало з чинним сайтом у пошуку.

---

## Швидкий старт

Потрібно: **Node.js 22.23+** (вимога Astro 7; перевірено на 24.14) і npm — лише для збірки, не на хостингу.

```bash
npm install          # залежності
npm run dev          # локальна розробка → http://localhost:4321
npm run build        # перевірка TypeScript + збірка в dist/ + перевірка всіх внутрішніх посилань
npm run preview      # перегляд готової збірки → http://localhost:4321
```

Інші команди: `npm run check` (лише типи), `npm run build:fast` (збірка без перевірок), `npm run check:links` (посилання в `dist/`).

## Адмінпанель (`/admin`)

Сайт і керування ним — один застосунок на Node.js (`@astrojs/node`): сторінки формуються на сервері з вмісту в базі MySQL/MariaDB, тому зміни з `/admin` видно на сайті одразу, без повторної збірки.

> Розділи нижче про статичну збірку, `.htaccess` і завантаження `dist/` через FTP описують попередню демо-версію і вже не діють: сайт запускається командою `npm start`.

```bash
docker compose up -d      # локальна база даних (MariaDB, порт 3307)
cp .env.example .env      # вкажіть ADMIN_PASSWORD (щонайменше 10 символів)
npm run db:migrate        # створити або оновити таблиці
npm run content:import    # одноразово перенести лікарів, послуги й новини з src/content у базу
npm run admin:create      # створити першого адміністратора з ADMIN_LOGIN / ADMIN_PASSWORD
npm run dev               # http://localhost:4321/admin/
```

Запуск зібраної версії: `npm run build`, потім `npm start` (змінні `HOST`, `PORT`, `DATABASE_URL` — з оточення).

| Що | Де |
|---|---|
| Схема бази, міграції | `src/server/db/schema.ts`, `drizzle/` (`npm run db:generate` після зміни схеми) |
| Вхід, сесії, ролі | `src/server/auth.ts`, `src/middleware.ts` |
| Записи, історія змін, відновлення | `src/server/entries.ts` |
| Вміст для публічних сторінок, sitemap | `src/server/store.ts`, `src/pages/sitemap.xml.ts` |
| Сторінки адмінпанелі | `src/pages/admin/`, оформлення — `src/styles/admin.css` |
| Новини й акції (спільний список і редактор) | `src/pages/admin/[kind]/`, `src/server/kinds.ts` |
| Редактор тексту статей (Tiptap) і формат тексту | `src/components/admin/BodyEditor.astro`, `src/server/body.ts` |
| Попередній перегляд чернеток | `src/pages/admin/preview/[kind]/[id].astro` |
| Сторінки акцій на сайті | `src/pages/promo/` |
| Текстові сторінки та SEO основних сторінок | `src/server/pages.ts`, `src/pages/admin/pages/`, `src/pages/[page].astro` |
| Налаштування сайту (телефони, адреси, лічильники Google) | `src/server/site-settings.ts`, `src/pages/admin/settings/`, `src/data/analytics.ts`, `src/scripts/track.ts` |
| Форма запису (прийом заявок, лист, налаштування, журнал) | `src/server/booking.ts`, `src/server/mail.ts`, `src/pages/api/booking.ts`, `src/pages/admin/forms/` |
| Дзвінки Binotel (статистика, ключі, тестові ключі `test` / `test`; віджети на сайті за кодами з кабінету) | `src/server/binotel.ts`, `src/pages/admin/calls/`, `src/layouts/BaseLayout.astro` |
| Журнал дій (хто, коли, що змінив — «було → стало»; входи й виходи; лише для адміністратора) | `src/server/audit.ts`, `src/pages/admin/log/`, таблиця `audit_log` |
| SEO-поля сторінки (назва, заголовок, адреса, індексація) | `src/components/admin/SeoFields.astro`, `src/server/seo.ts` |
| Перенаправлення 301 (таблиця, розділ адмінпанелі, спрацювання) | `src/server/redirects.ts`, `src/pages/admin/redirects/`, `src/middleware.ts` |
| Завантажені фото (обробка, зберігання, показ) | `src/server/uploads.ts`, `src/pages/media/`, `src/components/admin/ImageField.astro` |

Завантажені фото зберігаються в папці `UPLOADS_DIR` (типово `./uploads`). На хостингу вона має лежати **поза папкою розгортання**, інакше нове розгортання зітре фото; її також треба включити в резервні копії.

Домен сайту береться з `SITE_URL` під час збірки. Якщо сайт має відкриватися ще за якоюсь адресою (наприклад, тимчасовий домен хостингу), додайте її в `ALLOWED_HOSTS` — на інших адресах форми адмінпанелі відхиляються.

Ролі: **адміністратор** (усе, включно з користувачами) і **редактор** (лише вміст). Заблокований користувач одразу втрачає доступ на всіх пристроях.

Як вміст потрапляє на сторінки: `src/server/store.ts` тримає в пам’яті все, що зараз опубліковано, оновлює цю копію після кожного збереження в адмінпанелі та щонайменше раз на 30 секунд. Зменшені зображення кешуються на диску в `.cache/images` (`IMAGE_CACHE_DIR`). Файли в `src/content/` потрібні лише для початкового імпорту.

## Налаштування (`.env`)

Скопіюйте `.env.example` → `.env`:

| Змінна | За замовчуванням | Що робить |
|---|---|---|
| `SITE_URL` | `https://healing.zt.ua` | Абсолютна адреса сайту: canonical, sitemap, Open Graph. Для демо-хоста вкажіть його адресу. |
| `SITE_INDEXING` | `false` | `true` — сайт індексується. Будь-яке інше значення — демо-режим (`noindex`). |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | порожньо | Необов’язково. Поштову скриньку, з якої сайт надсилає заявки, зазвичай задають в адмінпанелі («Форма запису» → «Поштова скринька сайту»). Якщо задано `SMTP_HOST`, ці змінні мають перевагу, і в адмінпанелі скриньку змінити не можна. Без скриньки форма працює в демо-режимі й нічого не надсилає. |

## Розгортання на shared-хостингу

1. `npm run build`
2. Завантажте **вміст** папки `dist/` (не саму папку) у корінь сайту на хостингу (`public_html/`, `www/` тощо) через FTP або файловий менеджер. Обов’язково з прихованими файлами: `dist/.htaccess` і `dist/_astro/.htaccess`.
3. Більше нічого не потрібно: Node.js, база даних і SSH не використовуються.

Що робить згенерований `.htaccess`:
- чисті URL `/services/mrt-3t/` → `services/mrt-3t/index.html` (`DirectoryIndex`), редирект `/services/mrt-3t` → `/services/mrt-3t/`, прибирання `index.html` з адреси;
- власна сторінка 404 (`ErrorDocument 404 /404.html`);
- MIME-типи для AVIF/WebP/WOFF2, gzip (`mod_deflate`), кешування (`mod_expires`; файли з `_astro/` — `immutable` на рік);
- базові заголовки безпеки; у демо-режимі — `X-Robots-Tag: noindex, nofollow`.

Усі директиви обгорнуті в `<IfModule>` — якщо модуль вимкнено на хостингу, сайт однаково працює.

## Перехід із демо на робочий сайт

1. У `.env`: `SITE_INDEXING=true`, `SITE_URL=https://healing.zt.ua`.
2. Увімкніть надсилання заявок: створіть поштову скриньку сайту й укажіть її в адмінпанелі («Форма запису» → «Поштова скринька сайту»; або в `SMTP_*`, див. `.env.example`), там само — адресу, на яку мають приходити заявки, і надішліть тестовий лист. Заявки приймає сам сайт (`src/pages/api/booking.ts`, `src/server/booking.ts`): перевіряє на сервері, надсилає листом і ніде не зберігає.
3. Налаштуйте 301-редиректи зі старих адрес (`/ua/nevrologiia` → `/services/neurology/`, `/likar/…` → `/doctors/…/`, `/news/…` → `/news/…/`) — slug-и лікарів і новин збережені такими ж, як на чинному сайті.
4. `npm run build` і завантажте `dist/`. Після запуску `robots.txt` відкриється й міститиме посилання на `sitemap-index.xml`.
5. Узгодьте з клінікою тексти політики конфіденційності та актуальність цін.

## Структура проєкту

```text
src/
  pages/                 маршрути (кожна сторінка → папка з index.html)
    index.astro          головна
    services/            каталог і шаблон послуги [slug]
    doctors/             каталог і профіль лікаря [slug]
    news/                список і стаття [slug]
    about/ contacts/ appointment/ privacy/  404.astro  robots.txt.ts
  layouts/BaseLayout.astro   <head>, SEO, Open Graph, Schema.org, шапка/підвал, діалог запису
  components/
    layout/              Header, Footer, MobileBar
    navigation/          MegaMenu, MobileMenu, Breadcrumbs, Toc (зміст сторінки)
    sections/            секції головної, ContentSections (рендер довгих текстів), SymptomGuide, BookingSection
    forms/               BookingForm, BookingDialog
    cards/               DoctorCard, NewsCard, LocationCard
    ui/                  Icon, Logo, BookButton, SiteSearch, Faq, PriceList, Blocks, MapEmbed
  content/               КОНТЕНТ (JSON): services/, doctors/, news/, privacy.json
  data/                  site.ts (контакти, адреси, індексація), services.ts (каталог), doctors.ts (групи),
                         guide.ts («до кого звернутися»), navigation.ts
  lib/                   content.ts (типізоване читання JSON і зображень), schema.ts, search.ts, sections.ts
  scripts/               main.ts, navigation.ts, search.ts, booking/form.ts, booking/submit.ts
  styles/                tokens.css (дизайн-токени), fonts.css, global.css
  assets/                фото (оптимізуються під час збірки: WebP/AVIF, кілька розмірів)
public/                  фавікони (favicon.svg + PNG), og-default.jpg; логотип — inline SVG у src/components/ui/Logo.astro
integrations/htaccess.mjs  генерація .htaccess під час збірки
scripts/check-links.mjs    перевірка внутрішніх посилань у dist/
docs/                    приклад PHP-обробника заявок (не потрапляє в збірку)
```

## Як редагувати контент

- **Послуга**: опис, розділи, ціни, FAQ — `src/content/services/<slug>.json`; назва, категорія, короткий опис, адреса, пов’язані лікарі та напрями — `src/data/services.ts`.
- **Лікар**: `src/content/doctors/<slug>.json` (ім’я, спеціальність, фото, біографія); група у фільтрі — `src/data/doctors.ts`; фото — `src/assets/doctors/<slug>.jpg`.
- **Новина**: новий файл `src/content/news/<slug>.json` (+ необов’язкова обкладинка в `src/assets/news/`).
- **Контакти, телефони, адреси**: `src/data/site.ts` — змінюються одразу на всіх сторінках.

Текст зберігається блоками (`p` — абзац, `ul` — список, `h` — підзаголовок). Шаблон сам обирає подачу за змістом розділу: «Коли звертатися» — чипи, «Як проходить» — кроки, «Підготовка» — виділений блок, «Поширені запитання» — акордеон.

## Технічні рішення

- **Astro 7, `output: 'static'`**, `trailingSlash: 'always'`, `build.format: 'directory'` — 99 HTML-сторінок, жодного серверного коду.
- **Без UI-фреймворків**: інтерактивність — ванільний TypeScript (~11 КБ JS на сторінку, без сторонніх бібліотек).
- **Шрифти** — власний хостинг (Onest + Source Serif 4, лише кирилиця й латиниця), preload, `font-display`.
- **CSS** вбудовується в HTML (без блокуючих запитів), дизайн-токени в `tokens.css`, `clamp()`-типографіка, mobile-first.
- **Зображення**: `astro:assets` → WebP/AVIF, `srcset`, `width/height`, lazy loading нижче першого екрана, `fetchpriority` для головного зображення.
- **SEO**: унікальні title/description, canonical, Open Graph, breadcrumbs, sitemap, Schema.org (`MedicalClinic`, `Physician`, `MedicalProcedure`, `NewsArticle`, `BreadcrumbList`, `FAQPage` — лише там, де FAQ видно на сторінці). Рейтингів, відгуків і цін у розмітці немає.
- **Доступність**: семантичні елементи, skip-link, видимий focus, нативні `<dialog>` (Escape, повернення фокусу), `<details>` для FAQ, ARIA-combobox для пошуку, `aria-live` для статусів, `prefers-reduced-motion`.
- **Карти Google** завантажуються лише після натискання (без сторонніх запитів і cookies до дії користувача).

## Демонстраційні обмеження

- Форма запису **нічого не надсилає і не зберігає** (повідомлення про це показується після відправки); дані очищуються з форми одразу.
- Ціни, тексти та біографії перенесено з чинного сайту без перевірки актуальності.
- Дати новин на чинному сайті показані лише відносно («1 тиждень тому», «3 роки тому») — у демо вони наближені до місяця/року.
