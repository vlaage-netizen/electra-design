# Electra-Design

Система проектирования электротехнической нагрузки зданий и помещений.

## Архитектура

- **Frontend:** React 18 + TypeScript + Vite + Fabric.js
- **Backend:** FastAPI + Python 3.11+
- **Database:** PostgreSQL 15
- **Canvas:** Fabric.js для рисования планов

## Быстрый старт

### 1. Запуск через Docker Compose

```bash
docker-compose up -d postgres
```

### 2. Backend (локально)

```bash
cd backend

# Создать виртуальное окружение
python -m venv venv
source venv/bin/activate  # Linux/Mac
# или
.\venv\Scripts\activate   # Windows

# Установить зависимости
pip install -r requirements.txt

# Настроить .env
cp .env.example .env

# Миграции
alembic upgrade head

# Seed данные (каталог оборудования)
python scripts/seed_equipment.py

# Запуск
uvicorn app.main:app --reload --port 8001
```

### 3. Frontend (локально)

```bash
cd frontend
npm install
npm run dev
```

## Структура проекта

```
electra-design/
├── backend/
│   ├── app/
│   │   ├── api/v1/          # API эндпоинты
│   │   │   ├── projects.py
│   │   │   ├── buildings.py
│   │   │   ├── floors_rooms.py
│   │   │   └── equipment.py
│   │   ├── core/             # Конфигурация
│   │   ├── db/               # Подключение к БД
│   │   ├── models/           # SQLAlchemy модели
│   │   ├── schemas/          # Pydantic схемы
│   │   └── main.py           # FastAPI app
│   ├── alembic/              # Миграции БД
│   ├── scripts/             # Утилиты (seed)
│   └── requirements.txt
├── docs/                     # Документация
│   ├── 01-architecture.md
│   ├── 02-data-model.md
│   ├── 03-api-endpoints.md
│   └── 04-development-plan.md
└── docker-compose.yml
```

## API Endpoints

| Endpoint | Описание |
|----------|----------|
| `POST /api/v1/projects` | Создать проект |
| `GET /api/v1/projects` | Список проектов |
| `POST /api/v1/projects/{id}/buildings` | Добавить здание |
| `POST /api/v1/buildings/{id}/floors` | Добавить этаж |
| `POST /api/v1/floors/{id}/rooms` | Добавить помещение |
| `PUT /api/v1/rooms/{id}/geometry` | Сохранить геометрию |
| `GET /api/v1/equipment` | Каталог оборудования |
| `POST /api/v1/rooms/{id}/equipment` | Добавить оборудование в комнату |

## TODO

- [ ] Frontend (React + Vite)
- [ ] FloorPlanEditor (Fabric.js)
- [ ] InterviewWizard
- [ ] CalculationEngine
- [ ] Export PDF