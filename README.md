# SplitEvents

Telegram Mini App для совместных мероприятий, профилей, дружеских номинаций и сервера Minecraft.

## Быстрые сведения

- Публикация: GitHub Pages через GitHub Actions; Vite собирает приложение в `dist/`.
- Точка входа: `index.html` → `src/main.js` → `src/App.vue`.
- Frontend: Vue 3 + Vite. Все страницы, шапка, навигация, карточки номинаций, карусель и окна выбора реализованы Vue-компонентами. Общие разбор и генерация hash-маршрутов находятся в `js/navigation.js`; каталог номинантов, состояние выбора и расчёт локального бюллетеня — в отдельных JS-модулях.
- Для разработки: Node.js 24 LTS, `npm ci`, затем `npm run dev`; production-сборка — `npm run build`.
- Единые правила форматирования и вклада в проект — `CONTRIBUTING.md`, `.editorconfig`, `.prettierrc.json`, `eslint.config.js` и `stylelint.config.js`.
- Маршруты: `#/`, `#/profile`, `#/friends`, `#/users/<public_id>`, `#/events`, `#/servers`, `#/nominations?event=...`.
- Backend: Cloudflare Worker (`worker/index.js`) + D1. Профиль пользователя, отображаемое имя, аватар и баннер синхронизируются с сервером после проверки Telegram `initData`.
- Собственный аватар ImageKit имеет приоритет; до его загрузки используется фото Telegram, полученное из подписанного `initData`. Собственные аватары и баннеры профилей, обложки событий, изображения номинантов и изображения серверов хранятся в ImageKit Media Library; приватный ImageKit API key хранится только в секрете Worker. D1 хранит ссылки, file ID и случайный стабильный публичный ID для перехода к профилю.
- Каталог друзей загружается из D1 через авторизованный Worker; текущий пользователь исключается из списка. Публичные ссылки используют случайные идентификаторы, а не Telegram ID.
- Голосование пока работает только в памяти текущего запуска. Каталог номинантов и событий хранится в исходниках; локальный кэш изображений профиля — в IndexedDB, скрытые события — в localStorage.

## Структура

```text
/
├── .github/
│   └── workflows/quality.yml
├── .editorconfig
├── .prettierrc.json
├── .prettierignore
├── .gitattributes
├── .gitignore
├── .nvmrc
├── CONTRIBUTING.md
├── eslint.config.js
├── stylelint.config.js
├── index.html
├── src/
│   ├── main.js
│   ├── App.vue
│   └── components/
│       ├── AppHeader.vue
│       ├── EventsPage.vue
│       ├── FriendsPage.vue
│       ├── HomePage.vue
│       ├── NominationCard.vue
│       ├── NominationsPage.vue
│       ├── NomineeVisual.vue
│       ├── NotificationRegion.vue
│       ├── ProfilePage.vue
│       ├── ServersPage.vue
│       └── UserProfilePage.vue
├── css/
│   ├── base.css
│   ├── components.css
│   ├── design-system.css
│   ├── events.css
│   ├── friends.css
│   ├── layout.css
│   ├── menu.css
│   ├── nominations.css
│   ├── nominations-cards.css
│   ├── nominations-carousel.css
│   ├── nominations-picker.css
│   ├── notifications.css
│   ├── pages.css
│   ├── profile.css
│   ├── servers.css
│   └── squash.css
├── js/
│   ├── api.js
│   ├── media.js
│   ├── navigation.js
│   ├── notifications.js
│   ├── storage.js
│   ├── telegram.js
│   ├── theme.js
│   ├── events/
│   │   ├── active-state.js
│   │   ├── data.js
│   │   ├── hidden-state.js
│   │   └── storage.js
│   ├── nominations/
│   │   ├── countdown.js
│   │   ├── model.js
│   │   ├── state.js
│   │   └── database/
│   │       ├── definitions.js
│   │       ├── nominees.js
│   │       └── validate.js
│   ├── pages/profile-presentation.js
│   └── servers/
│       ├── data.js
│       └── gallery.js
├── worker/
│   ├── index.js
│   └── migrations/
│       ├── 0002_profile_media_file_ids.sql
│       └── 0003_public_user_ids.sql
├── scripts/check-js.mjs
├── tests/
│   ├── button-motion.test.js
│   ├── container-spacing.test.js
│   ├── design-typography.test.js
│   ├── events.test.js
│   ├── navigation.test.js
│   ├── nominations.test.js
│   ├── notifications.test.js
│   ├── profile-media.test.js
│   ├── project-conventions.test.js
│   ├── server-gallery.test.js
│   ├── servers.test.js
│   └── theme.test.js
├── docs/
│   ├── architecture.md
│   ├── design-review.md
│   ├── design-system.md
│   ├── events.md
│   └── media-library.md
├── assets/
│   ├── README.md
│   └── icons/LICENSE.txt
├── package-lock.json
├── package.json
└── vite.config.js
```

## Стандарты оформления

Единый обязательный источник правил интерфейса — [docs/design-system.md](docs/design-system.md). Перед любым изменением внешнего вида сверяйтесь с ним. Реализация общих визуальных токенов и базовых правил находится в `css/design-system.css`; локальные CSS-файлы отвечают только за композицию конкретных компонентов и не должны переопределять общие стандарты. `docs/design-review.md` хранит заметки аудита и проверок, но не заменяет основной стандарт.

Код форматирует Prettier; JavaScript и Vue проверяет ESLint, CSS — Stylelint. SQL-миграции форматируются SQL-плагином Prettier под SQLite. Конфигурация находится в `.prettierrc.json`, `eslint.config.js` и `stylelint.config.js`.

## Где что менять

**Изображения.** Обложки событий, логотипы партнёров, номинанты, карточки номинаций и серверные изображения выдаются из ImageKit Media Library через общий модуль `js/media.js`; аватары и баннеры профилей оптимизируются до сохранения через Worker. Структура папок, ID файлов и размеры описаны в [docs/media-library.md](docs/media-library.md). В GitHub `assets/` оставлены только README и лицензия интерфейсных иконок; папок для пользовательских изображений там нет.

**Номинанты и номинации.** Каталог людей находится в `js/nominations/database/nominees.js`. Правила номинаций и списки допустимых участников — в `js/nominations/database/definitions.js`. Проверка ID и ссылок находится рядом в `validate.js`. Начальное изменяемое состояние создаёт `state.js`, пары DUO, проверку завершённости и сборку локального бюллетеня выполняет `model.js`. Интерфейс, карусель и окна выбора находятся в `src/components/NominationsPage.vue`, повторно используемая карточка — в `NominationCard.vue`, отображение аватаров и изображений — в `NomineeVisual.vue`.

**События.** Страница и карточки — `src/components/EventsPage.vue`; каталог событий — `js/events/data.js`; локальное скрытие и расчёт активных событий — отдельные модули в `js/events/`.

**Страницы.** Главная, сервера и номинации имеют отдельные Vue-компоненты. Каждый раздел управляет своим состоянием и жизненным циклом через Vue.

**Профиль, друзья и API.** Единая генерация и проверка адресов ImageKit находится в `js/media.js`; интерфейс собственного профиля — `src/components/ProfilePage.vue`; каталог друзей — `src/components/FriendsPage.vue`; чужой профиль — `src/components/UserProfilePage.vue`; безопасная проверка URL изображений — `js/pages/profile-presentation.js`; локальный кэш изображений — `js/storage.js`. Запросы к API — `js/api.js`; проверка Telegram `initData`, запись метаданных в D1, выдача списка пользователей и серверная загрузка медиа в ImageKit — `worker/index.js`. Секрет `IMAGEKIT_PRIVATE_KEY` хранится только в Cloudflare Worker. Общие уведомления об ошибках и проблемах хранения — `src/components/NotificationRegion.vue`.

**Визуал.** Общие цвета, радиусы, размеры, тени и состояния — `css/design-system.css`. Уведомления имеют отдельный слой `css/notifications.css`. Стили номинаций разделены по назначению: базовая структура, карусель, окно выбора и оформление самих карточек.

Подробная инструкция по добавлению нескольких событий и их обложек находится в [docs/events.md](docs/events.md).

## Добавление номинанта

1. Добавьте запись в `js/nominations/database/nominees.js`: уникальный `id`, имя, `gender` (`F`, `M` или `I`) и ссылку `avatar` (её можно оставить пустой).
2. Добавьте ID в `nomineeIds` нужной номинации в `definitions.js` или в `firstId` / `secondId` пары DUO.
3. Проверка базы автоматически выполняется при загрузке и сообщает о повторяющихся ID или ссылках на неизвестных людей.

Не храните текущий выбор пользователя в файлах базы: выбор создаётся отдельно для каждого экземпляра виджета.

## Кеширование и публикация

Локальные CSS- и JavaScript-файлы подключаются без ручных версий в query-параметрах. Vite формирует хешированные имена production-ресурсов, поэтому изменение файла автоматически меняет URL в сборке и сбрасывает старый кеш Telegram WebView. Не добавляйте `?v=...` к локальным импортам и ссылкам.

Перед публикацией запускаются `npm run format:check`, `npm run lint`, `npm run check`, `npm test` и `npm run build`. Проверка форматирования подтверждает единый стиль всех исходников; линтеры проверяют JavaScript, Vue и CSS; синтаксическая проверка, тесты и production-сборка контролируют работоспособность. GitHub Actions выполняет эти проверки для pull request и публикует `dist/` в GitHub Pages после изменений в `main`.

Подробная карта модулей и границы ответственности описаны в [docs/architecture.md](docs/architecture.md). Обязательные правила форматирования и разработки находятся в [CONTRIBUTING.md](CONTRIBUTING.md) и `.editorconfig`. Визуальные правила и результаты аудита — в [docs/design-review.md](docs/design-review.md).

## Локальная разработка

1. Установите Node.js 24 LTS (минимум 24.15.0; версия для менеджеров окружения указана в `.nvmrc`).
2. Выполните `npm ci`, чтобы установить зависимости строго по `package-lock.json`.
3. Запустите `npm run dev` и откройте адрес, который покажет Vite.
4. Для автоматического форматирования запустите `npm run format`; для проверки без изменений — `npm run format:check`.
5. Перед публикацией выполните `npm run lint`, `npm run check`, `npm test` и `npm run build`.

GitHub Pages должен использовать источник **GitHub Actions** в Settings → Pages. Production-сборка публикуется из папки `dist/`. Все страницы, маршруты и уведомления управляются Vue-компонентами; старые DOM-контроллеры страниц и переходные HTML-фрагменты удалены.

## Изображения и ImageKit

Все изображения, которыми управляет сайт, загружаются напрямую из ImageKit. Список папок, точные имена и рекомендуемые размеры находится в [docs/media-library.md](docs/media-library.md). Профильные аватар и баннер пользователь загружает через интерфейс профиля; изображения событий, номинантов и серверов администратор добавляет в Media Library вручную.
