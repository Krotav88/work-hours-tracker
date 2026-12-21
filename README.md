# Облік робочих годин

Простий адаптивний вебдодаток для особистого обліку робочого часу та розрахунку заробітної плати. Mobile-first інтерфейс, зручний на смартфонах і десктопі.

## Стек (MVP)

| Шар | Технології |
| --- | --- |
| Frontend | React + Vite + Tailwind CSS |
| Backend | Node.js + Express (REST API, JWT) |
| База даних | SQLite (`better-sqlite3`) |

## Структура репозиторію

```
/
├── client/          # Vite + React + Tailwind
├── server/          # Express + better-sqlite3 + JWT
├── .gitignore
└── README.md
```

## Ролі

- **Адміністратор** — створює облікові записи користувачів (логін + тимчасовий пароль) через адмін-панель.
- **Користувач** — вхід за логіном/паролем; при першому вході з тимчасовим паролем обов’язкова зміна пароля; далі — дашборд з підсумками та календарем.

## Основний функціонал

- Підсумки за місяць: загальні години, ставка (грн/год) на місяць, заробіток.
- Календар місяця з індикаторами відпрацьованих днів.
- Логування часу за день (один запис: початок — кінець), редагування та видалення.
- Валідація: час закінчення має бути пізніше часу початку.

## Встановлення

Потрібні Node.js 20+ (рекомендовано ≥20.19 або ≥22.12) та npm.

```bash
# Backend
cd server
cp .env.example .env   # відредагуйте значення за потреби
npm install

# Frontend
cd ../client
npm install
```

Локальний адмін за замовчуванням (після seed): логін `admin`, пароль `admin123` — змініть у `.env` перед продакшеном.

### Змінні середовища (`server/.env`)

| Змінна | Опис |
| --- | --- |
| `PORT` | Порт API (наприклад, `3001`) |
| `JWT_SECRET` | Секрет для підпису JWT |
| `ADMIN_LOGIN` | Логін початкового адміністратора (seed) |
| `ADMIN_PASSWORD` | Пароль початкового адміністратора (seed) |
| `DATABASE_PATH` | Шлях до SQLite-файлу (за замовчуванням `./data/app.db`) |

Файл бази даних зберігається в `server/data/` і не потрапляє в git.

## Запуск

У двох терміналах:

```bash
# API
cd server
npm run dev

# UI (Vite proxy → API)
cd client
npm run dev
```

Відкрийте адресу, яку покаже Vite (зазвичай `http://localhost:5173`).

### Production (орієнтовно)

```bash
cd client && npm run build
cd ../server && npm start
```

(Сервер може роздавати зібраний `client/dist` або фронт деплоїться окремо — уточнюється при реалізації.)

## API (огляд)

| Метод | Шлях | Опис |
| --- | --- | --- |
| `POST` | `/api/login` | Авторизація → JWT + дані користувача |
| `GET` | `/api/me` | Поточний користувач |
| `POST` | `/api/change-password` | Зміна пароля (скидає `must_change_password`) |
| `GET` | `/api/month/:month` | Записи та ставка за місяць (`YYYY-MM`) |
| `POST` | `/api/logs` | Створення / оновлення запису за день |
| `DELETE` | `/api/logs/:date` | Видалення запису за день (`YYYY-MM-DD`) |
| `POST` | `/api/settings/rate` | Ставка години для місяця |
| `GET` | `/api/admin/users` | Список користувачів (admin) |
| `POST` | `/api/admin/users` | Створення користувача (admin) |
| `POST` | `/api/admin/users/:id/reset-password` | Скидання пароля (тимчасовий + `must_change_password`) |
| `DELETE` | `/api/admin/users/:id` | Видалення користувача та його даних (не себе) |

Захищені ендпоінти очікують заголовок `Authorization: Bearer <token>`.

## Модель даних (SQLite)

- **users** — `id`, `login` (UNIQUE), `password_hash`, `role` (`admin` / `user`), `must_change_password`, `default_hourly_rate`
- **work_logs** — `id`, `user_id`, `work_date`, `start_time`, `end_time`, `duration_minutes`; UNIQUE `(user_id, work_date)`
- **monthly_settings** — `id`, `user_id`, `month` (`YYYY-MM`), `hourly_rate`; UNIQUE `(user_id, month)`

## Скрипти

| Каталог | Скрипт | Призначення |
| --- | --- | --- |
| `server` | `npm run dev` | API у режимі розробки |
| `server` | `npm start` | API у production |
| `client` | `npm run dev` | Dev-сервер Vite |
| `client` | `npm run build` | Збірка фронтенду |
| `client` | `npm run preview` | Перегляд збірки |

## Ліцензія

Приватний проєкт / за домовленістю з замовником.
