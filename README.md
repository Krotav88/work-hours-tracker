# Облік робочих годин

Адаптивний вебдодаток для обліку робочого часу та розрахунку зарплати.
Працює на **звичайному shared-хостингу** (PHP 8.3 + MySQL). Інтерфейс — React SPA (дії без перезавантаження сторінки).

## Стек

| Шар | Технології |
| --- | --- |
| Frontend | React + Vite + Tailwind CSS |
| Backend | PHP 8.1+ (REST API, JWT) |
| База даних | MySQL |

## Структура

```
/
├── client/          # React (розробка)
├── api/             # PHP API (заливається на хост як /api)
├── public/          # .htaccess для кореня сайту
└── README.md
```

## Локальна розробка

1. Створи БД MySQL, наприклад `work_hours`.
2. Налаштуй API:

```bash
cd api
cp .env.example .env
# заповни DB_* та JWT_SECRET, ADMIN_*
```

3. Запусти PHP і фронт (два термінали):

```bash
cd api && php -S localhost:3001 router.php
cd client && npm install && npm run dev
```

Відкрий http://localhost:5173  
Адмін береться з `ADMIN_LOGIN` / `ADMIN_PASSWORD` у `api/.env`.

## Деплой на shared-хостинг (cPanel / FTP)

### 1. База

У панелі хостингу створи MySQL базу і користувача з правами на неї.
Таблиці та нові колонки створяться **самі** при першому запиті до API.

### 2. Збірка фронту (на своєму комп’ютері)

```bash
cd client
npm install
npm run build
```

### 3. Що залити в `public_html`

| Звідки | Куди на хості |
| --- | --- |
| Вміст `client/dist/` (уже з `.htaccess`) | `public_html/` |
| Папка `api/` цілком (без локального `.env`) | `public_html/api/` |

### 4. Конфіг API на хості

Скопіюй `api/.env.example` → `public_html/api/.env` і заповни:

```env
DB_HOST=localhost
DB_PORT=3306
DB_NAME=ім_я_бази
DB_USER=користувач
DB_PASS=пароль

JWT_SECRET=довгий-випадковий-секрет
ADMIN_LOGIN=admin
ADMIN_PASSWORD=сильний-пароль
```

`DB_HOST` часто `localhost`, іноді хостинг дає окремий хост — дивись у панелі.

### 5. Перевірка

Відкрий свій домен. Має відкритись логін.
API: `https://твій-домен/api/health` → `{"ok":true}`.

Якщо `/api/...` віддає 404 — увімкни `mod_rewrite` / «Apache Rewrite» у панелі хостингу.

## Ролі

- **Адмін** — створює користувачів, скидає паролі, видаляє акаунти.
- **Користувач** — логін; при тимчасовому паролі обов’язкова зміна; далі календар і підсумки.

## API

| Метод | Шлях | Опис |
| --- | --- | --- |
| `POST` | `/api/login` | Авторизація → JWT |
| `GET` | `/api/me` | Поточний користувач |
| `POST` | `/api/change-password` | Зміна пароля |
| `GET` | `/api/month/:month` | Записи, ставка, норма зміни, понаднормові (`YYYY-MM`) |
| `GET` | `/api/range/:from/:to` | Години та заробіток за період дат (`YYYY-MM-DD`) |
| `POST` | `/api/logs` | Створити / оновити день |
| `DELETE` | `/api/logs/:date` | Видалити день |
| `POST` | `/api/settings/rate` | Ставка, норма годин у зміну і доплата за понаднормові за місяць |
| `GET` | `/api/admin/users` | Список користувачів |
| `POST` | `/api/admin/users` | Створити користувача |
| `POST` | `/api/admin/users/:id/reset-password` | Скинути пароль |
| `DELETE` | `/api/admin/users/:id` | Видалити користувача |

Захищені запити: `Authorization: Bearer <token>`.

## Оновлення на хості

1. `cd client && npm run build`
2. Залий нові файли з `client/dist/` (замінити)
3. Залий оновлену папку `api/` (`.env` на хості не затирай)
