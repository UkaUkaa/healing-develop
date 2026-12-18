# Медичний центр «ХІЛІНГ» — демо-версія нового сайту

Новий сайт [healing.zt.ua](https://healing.zt.ua/) з адмінпанеллю: один застосунок на **Astro + TypeScript** (Node.js), вміст у базі MySQL/MariaDB.

> За замовчуванням збірка має `noindex, nofollow` (meta, заголовок `X-Robots-Tag`, закритий `robots.txt`), щоб демо не конкурувало з чинним сайтом у пошуку.

---

## Швидкий старт

Потрібно: **Node.js 22.23+** (вимога Astro 7; перевірено на 24.14), npm і база MySQL/MariaDB (локально — Docker, див. «Адмінпанель»).

```bash
npm install          # залежності
npm run dev          # локальна розробка → http://localhost:4321
npm run build        # перевірка TypeScript + збірка в dist/
npm run preview      # перегляд готової збірки → http://localhost:4321
```

Інші команди: `npm run check` (лише типи), `npm run build:fast` (збірка без перевірок).

## Адмінпанель (`/admin`)

Сайт і керування ним — один застосунок на Node.js (`@astrojs/node`): сторінки формуються на сервері з вмісту в базі MySQL/MariaDB, тому зміни з `/admin` видно на сайті одразу, без повторної збірки.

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

Ролі: **адміністратор** (усе, включно з користувачами, технічними налаштуваннями, перенаправленнями й остаточним видаленням сторінок) і **редактор** (вміст: створює, редагує, приховує, планує публікацію). Заблокований користувач одразу втрачає доступ на всіх пристроях.

Як вміст потрапляє на сторінки: `src/server/store.ts` тримає в пам’яті все, що зараз опубліковано, оновлює цю копію після кожного збереження в адмінпанелі та щонайменше раз на 30 секунд. Зменшені зображення кешуються на диску в `.cache/images` (`IMAGE_CACHE_DIR`). Файли в `src/content/` потрібні лише для початкового імпорту.

## Налаштування (`.env`)

Скопіюйте `.env.example` → `.env`:

| Змінна | За замовчуванням | Що робить |
|---|---|---|
| `SITE_URL` | `https://healing.zt.ua` | Абсолютна адреса сайту: canonical, sitemap, Open Graph. Для демо-хоста вкажіть його адресу. |
| `SITE_INDEXING` | `false` | `true` — сайт індексується. Будь-яке інше значення — демо-режим (`noindex`). |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | порожньо | Необов’язково. Поштову скриньку, з якої сайт надсилає заявки, зазвичай задають в адмінпанелі («Форма запису» → «Поштова скринька сайту»). Якщо задано `SMTP_HOST`, ці змінні мають перевагу, і в адмінпанелі скриньку змінити не можна. Без скриньки форма працює в демо-режимі й нічого не надсилає. |

## Розгортання

Сайт — серверний застосунок, йому потрібні Node.js і база даних.

1. Задайте змінні з `.env.example` (щонайменше `SITE_URL`, `DATABASE_URL`, `SITE_INDEXING`).
2. `npm run db:migrate`, потім `npm run build`.
3. `npm start` (змінні `HOST`, `PORT`). HTTPS забезпечує хостинг або проксі перед застосунком; коли сайт відкрито через HTTPS, він сам додає заголовок `Strict-Transport-Security`.
4. Порожню базу один раз наповніть: `npm run content:import`, `npm run admin:create`.

На Netlify (`NETLIFY=true`) збірка сама обирає інший адаптер: сторінки стають функціями, фото зберігаються в Netlify Blobs (див. `netlify.toml`). Обмеження кількості спроб входу й заявок рахуються в пам’яті процесу, тому на функціях вони менш надійні, ніж на звичайному сервері.

## Перехід із демо на робочий сайт

1. `SITE_INDEXING=true`, `SITE_URL=https://healing.zt.ua`. Після цього `robots.txt` відкриється й міститиме посилання на `sitemap.xml`.
2. Увімкніть надсилання заявок: в адмінпанелі «Форма запису» вкажіть поштову скриньку сайту (або `SMTP_*` на хостингу) й отримувача, надішліть тестовий лист. Заявки перевіряються на сервері, надсилаються листом і ніде не зберігаються; журнал тримає лише час і результат доставки.
3. Перевірте перенаправлення зі старих адрес: «Перенаправлення» → «Завантажити таблицю адрес» (CSV) — рядки «Потрібна увага» мають зникнути.
4. У «Налаштуваннях» вкажіть лічильники Google (GTM або GA4 / Ads), у «Дзвінках» — коди віджетів Binotel.
5. Узгодьте з клінікою тексти політики конфіденційності та актуальність цін.

## Структура проєкту

```text
src/
  pages/                 публічні сторінки, admin/ (адмінпанель), api/booking.ts, sitemap.xml.ts, robots.txt.ts
  server/                база, вхід і ролі, записи та історія, перенаправлення, пошта, журнал дій
  layouts/BaseLayout.astro   <head>, SEO, Open Graph, Schema.org, лічильники, шапка/підвал, діалог запису
  components/            admin/ (поля редакторів), layout/, navigation/, sections/, forms/, cards/, ui/
  content/               початковий вміст (JSON) — лише для `npm run content:import`
  data/                  значення за замовчуванням: контакти, каталог, навігація (поверх них лягають дані з бази)
  lib/                   content.ts (вміст для сторінок), schema.ts, search.ts, sections.ts
  scripts/               браузерні скрипти: навігація, пошук, форма запису, події аналітики
  styles/                tokens.css, fonts.css, global.css, admin.css
drizzle/                 міграції бази
scripts/                 migrate.ts, create-admin.ts, import-content.ts
```

## Як редагувати контент

Усе редагується в адмінпанелі (`/admin`), зміни видно на сайті одразу:

- **Послуги** — опис, ціни, FAQ, пов’язані лікарі, адреси; **Лікарі** — профіль, фото, графік, послуги.
- **Новини, акції, сторінки** — текст, обкладинка; акція після дати завершення зникає або позначається як завершена.
- У кожному редакторі: стан («Чернетка», «На сайті», «Приховано»), «Опублікувати пізніше» (київський час), «Перегляд», поля для пошукових систем, «Історія змін» із відновленням версії.
- **Налаштування** (адміністратор) — телефони, адреси, пошта, лічильники.

## Технічні рішення

- **Astro 7, `output: 'server'`**, `trailingSlash: 'always'`: сторінки формуються на запит із копії вмісту в пам’яті (`src/server/store.ts`).
- **Без UI-фреймворків**: інтерактивність — ванільний TypeScript.
- **Шрифти** — власний хостинг (Onest + Source Serif 4), preload.
- **CSS** вбудовується в HTML; відповіді стискаються (brotli / gzip) у `src/middleware.ts`.
- **Зображення**: завантажені фото перекодовуються у WebP, зменшені версії кешуються.
- **SEO**: title/description, canonical, Open Graph, breadcrumbs, sitemap, Schema.org (`MedicalClinic`, `Physician`, `MedicalProcedure`, `NewsArticle`, `BreadcrumbList`, `FAQPage`).
- **Доступність**: семантичні елементи, skip-link, видимий focus, нативні `<dialog>`, `<details>` для FAQ, `aria-live`, `prefers-reduced-motion`.
- **Карти Google** завантажуються лише після натискання.
