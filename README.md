# Аирус

Корпоративный сайт, административная панель и CRM компании «Аирус». Публичная часть показывает четыре направления, проекты, новости, документы и предложения. Административная панель доступна по адресу `/admin/login`.

## Локальный запуск

В этой рабочей копии Windows готовую сборку можно запустить двойным щелчком по `start-site.cmd`. После запуска откройте [localhost:3000](http://localhost:3000/). Файл использует локальный Node.js из `.local-runtime` или Node.js из системного PATH.

Понадобятся Node.js 24, pnpm 11 и PostgreSQL. В базе должен быть отдельный пользователь с правами на выделенную приложению базу.

1. Скопируйте `.env.example` в `.env`. Укажите существующую базу в `DATABASE_URL`. Для локального HTTP оставьте `SITE_URL=http://localhost:3000` и `COOKIE_SECURE=0`.
2. Установите зависимости, примените миграции и наполните справочники.

```sh
pnpm install --frozen-lockfile
pnpm generate
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Сайт открывается на [localhost:3000](http://localhost:3000/), вход в панель — на [localhost:3000/admin/login](http://localhost:3000/admin/login). `pnpm db:seed` можно выполнить повторно. Существующие записи сохраняются.

Для локальной проверки в production-режиме выполните `pnpm build`, затем `pnpm start`.

В Windows можно использовать `pnpm.cmd`. Для текущей рабочей копии пустая локальная база создана на `127.0.0.1:55432`, а строка подключения сохранена в игнорируемом файле `.env`. Команда PowerShell запускает локальный PostgreSQL после перезагрузки.

```powershell
& 'C:/Users/Public/airus-local-pg/native/bin/pg_ctl.exe' -D 'C:/Users/Public/airus-local-pg/data' -l 'C:/Users/Public/airus-local-pg/postgres.log' -o '-p 55432 -h 127.0.0.1' -w start
```

Этот экземпляр создан для разработки и проверок. Рабочую базу с реальными заявками размещайте на выбранном для эксплуатации сервере с ограниченным доступом.

### Первый администратор

После миграции и `db:seed` создайте суперадминистратора. Используйте рабочий адрес, которым управляете, и уникальный пароль из 14–128 символов.

#### PowerShell

```powershell
$airusFirstEmail = Read-Host 'Почта администратора'
$airusFirstSecret = Read-Host 'Новый пароль' -AsSecureString
$env:AIRUS_ADMIN_PASSWORD = [PSCredential]::new('airus', $airusFirstSecret).GetNetworkCredential().Password
try { pnpm.cmd admin create $airusFirstEmail } finally { Remove-Item Env:AIRUS_ADMIN_PASSWORD }
```

#### Bash

```bash
read -rp 'Почта администратора: ' airus_first_email
read -rsp 'Новый пароль: ' airus_first_password
printf '\n'
printf '%s\n' "$airus_first_password" | pnpm admin create "$airus_first_email"
unset airus_first_password
```

Команда `admin reset` принимает адрес существующего сотрудника и пароль тем же способом, закрывает его сессии и отзывает ссылки восстановления.

### Проверки

```sh
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

Интеграционные тесты и Playwright требуют отдельную локальную базу с именем, оканчивающимся на `_test`. Укажите её URL в `AIRUS_TEST_DATABASE_URL` в файле `.env.test`. Чтобы подготовить её, временно передайте этот же URL как `DATABASE_URL` командам `pnpm db:migrate` и `pnpm db:seed`. Сборка нужна до запуска Playwright. Тесты поднимают приложение на порту 3100.

```sh
pnpm exec playwright install chromium
pnpm test:integration
pnpm test:e2e
```

## Устройство проекта

- `src/app` содержит публичные маршруты, панель управления и HTTP-обработчики. Основные динамические маршруты отдают только опубликованный контент. Для запланированных новостей также проверяется дата.
- `src/config` содержит исходную структуру, формы редактирования и справочники. Начальные настройки и страницы переносятся в PostgreSQL скриптом инициализации.
- `src/server` содержит доступ к данным, Argon2id и серверные сессии, контроль разрешений, медиа, CRM и уведомления. Сессионные идентификаторы хранятся в базе в виде хешей. В production сессионная cookie защищена параметрами Secure, HttpOnly и SameSite.
- `prisma` содержит схему и миграции. Заявка, первый статус и запись уведомления создаются в одной транзакции. Фоновые процессы читают очередь и выполняют повторы доставки.
- `public/images` содержит временный векторный знак и тематические иллюстрации. Они созданы для сайта и показывают типовые сцены. Для фактического портфолио загрузите одобренные фотографии компании.

## Эксплуатация

- [Инструкция администратора](docs/ADMIN.md)
- [Развёртывание, обновление и резервное копирование](docs/DEPLOYMENT.md)
- [Проверки, ограничения и материалы перед запуском](docs/VERIFICATION.md)
- [План разработки](DEVELOPMENT_PLAN.md)
