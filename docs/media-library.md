# ImageKit: папки и изображения SplitEvents

URL endpoint проекта: `https://ik.imagekit.io/firdayywh/`  
Корневая папка проекта в Media Library: `/splitevents/`.

Все изображения, которыми управляет сайт, находятся в Media Library под корневой папкой `/splitevents`. Исключение — временная стартовая аватарка профиля: до первой собственной загрузки приложение может показывать фото Telegram. Папка `/splitevents` — это корень библиотеки проекта внутри Media Library. URL endpoint имеет идентификатор `firdayywh`, поэтому полный публичный URL имеет вид `https://ik.imagekit.io/firdayywh/splitevents/<folder>/<file>`. Endpoint ID и имя папки Media Library — разные значения; не подменяйте одно другим.

## Как создать папки в ImageKit

1. Откройте **Media Library** в ImageKit Dashboard.
2. Перейдите в корень библиотеки и создайте папку `splitevents` (если её ещё нет).
3. Откройте `splitevents` и создайте внутри папки `profile`, `servers`, `events`, `nominations` и `nominees`.
4. Загружайте изображения в соответствующую папку. Для событий и серверов создавайте вложенные папки по ID, как показано ниже.
5. При загрузке публикуйте файлы: непубликованные файлы доступны только из Media Library.

Это реальные папки **ImageKit Media Library**, а не каталоги GitHub. GitHub хранит только код, который формирует URL к ним. Публичный адрес строится от `https://ik.imagekit.io/firdayywh/splitevents/`; секретный API key в браузер и исходники не добавляется.

## Структура папок

```text
/splitevents/
├── profile/                  # создаётся загрузкой из профиля приложения
├── servers/
│   └── technocracy/
│       ├── banner.webp
│       ├── gallery-01.webp
│       ├── gallery-02.webp
│       └── gallery-03.webp
├── events/
│   └── squash-award-2026/
│       └── cover.webp
├── nominations/
│   ├── pumpkin-king.webp
│   ├── pumpkin-queen.webp
│   └── ... (13 files, by nomination ID)
└── nominees/
    ├── fridayisyourday.webp
    ├── burgomister.webp
    └── ...
```

## Серверы

Текущий сервер: TECHNOCRACY. В его папке должны лежать четыре файла.

| Файл              | Назначение                                 | Рекомендуемый размер |
| ----------------- | ------------------------------------------ | -------------------: |
| `banner.webp`     | Широкая обложка в обычной карточке сервера |        1940 × 500 px |
| `gallery-01.webp` | Первый слайд раскрытой галереи             |        900 × 1200 px |
| `gallery-02.webp` | Второй слайд раскрытой галереи             |        900 × 1200 px |
| `gallery-03.webp` | Третий слайд раскрытой галереи             |        900 × 1200 px |

Папка: `/splitevents/servers/technocracy/`.

Формат всех файлов — WebP. Для баннера важные детали лучше располагать ближе к центру: в обычной карточке область изображения широкая и невысокая. Слайды галереи отображаются в высокой области раскрытой карточки на мобильном экране; предпочтительна вертикальная композиция 3:4. Изображения используют `object-fit: cover`, поэтому небольшая обрезка по краям ожидаема.

В карточке также отображается описание «сервер Minecraft». Оно является текстом и отдельный графический файл для него не нужен.

## Профили

Папка `/splitevents/profile/` уже используется Worker. Пользователь загружает аватар и баннер через страницу профиля. Имена файлов формируются автоматически с уникальным идентификатором, поэтому вручную добавлять или переименовывать профильные файлы не требуется.

Форматы загрузки: JPEG, PNG и WebP. Исходный файл должен быть не больше 20 МБ; перед отправкой приложение оптимизирует изображение, а Worker принимает итоговый файл размером до 5 МБ.

## События

Для каждого события создаётся отдельная папка по его ID. Для текущего события SQUASH! загрузите:

- Папка: `/splitevents/events/squash-award-2026/`
- Файл: `cover.webp`
- Рекомендуемый размер: 970 × 500 px.

Для будущего события с ID `summer-meetup-2027` путь будет `/splitevents/events/summer-meetup-2027/cover.webp`. ID события нельзя менять после публикации, поскольку он определяет путь обложки.

## Номинации

Для каждой из 13 карточек голосования предусмотрено собственное фоновое изображение. Все файлы лежат непосредственно в `/splitevents/nominations/`; имя совпадает с ID номинации из `js/nominations/database/definitions.js`.

| Номинация    | Файл                    |
| ------------ | ----------------------- |
| PUMPKING     | `pumpkin-king.webp`     |
| PUMPQUEEN    | `pumpkin-queen.webp`    |
| DUO ГОДА     | `duo-of-the-year.webp`  |
| DRIP ГОДА    | `drip-of-the-year.webp` |
| NEXTGEN      | `nextgen.webp`          |
| NERD ГОДА    | `nerd.webp`             |
| GEEK ГОДА    | `geek.webp`             |
| GAMER ГОДА   | `gamer.webp`            |
| CREATOR ГОДА | `creator.webp`          |
| ГНИЛЬ ГОДА   | `gnil.webp`             |
| МИТ ГОДА     | `mit.webp`              |
| МЕМ ГОДА     | `mem.webp`              |
| MOGGER ГОДА  | `mog.webp`              |

Рекомендуемый формат — WebP, квадрат 1000 × 1000 px. Карточка кадрирует изображение через `object-fit: cover`; важные детали и текст внутри изображения держите ближе к центру. Для PUMPKING и PUMPQUEEN карточки крупнее, но используют те же квадратные исходники.

Путь строится автоматически функцией `getNominationArtworkUrl(id)` из `js/media.js`. Если файл ещё не загружен или ImageKit не отвечает, остаётся штатная заглушка. Добавлять URL или локальные файлы в каталог номинаций не требуется.

## Номинанты

Все изображения номинантов размещаются в одной папке `/splitevents/nominees/`. Имя файла совпадает с ID номинанта из `js/nominations/database/nominees.js`, расширение — `.webp`. Рекомендуемый размер — 800 × 800 px (квадрат); для изображений типа I особенно важно не обрезать объект по краям.

Текущие имена файлов:

```text
fridayisyourday.webp
burgomister.webp
holydark.webp
cyathere.webp
vale.webp
vamorii.webp
theriazon.webp
otorgy.webp
skatpoint.webp
fork.webp
dlv1190.webp
isada.webp
yaarbuzik.webp
tr1ckl.webp
don-burger.webp
backrooms.webp
burgomister-42.webp
fridayisyourday-42.webp
shalker.webp
misterion.webp
windigo.webp
halloween.webp
isada-birthday.webp
loft.webp
kemerovo-dumplings.webp
burgomister-dacha.webp
slenderman-mansion.webp
a-vy-verite.webp
tadc-voiceover.webp
metaverse.webp
ip-picked.webp
```

## Проверка и резервные состояния

- Если изображение отсутствует или не загружается, интерфейс показывает штатную заглушку.
- Для событий и номинантов URL принимаются только из своей папки ImageKit endpoint проекта.
- Профильные изображения принимаются только из `/splitevents/profile/`.
- Не загружайте сюда логотипы интерфейса и SVG-иконки: они остаются частью кода сайта и спрайта Lucide.
