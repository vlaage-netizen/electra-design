# Electra-Design: План выхода в продакшен

**Дата:** 9 мая 2026
**Статус проекта:** 7/10 — основные критические исправления выполнены
**Обновлено:** 9 мая 2026

---

## ✅ ВЫПОЛНЕНО

### ФАЗА 1: Критические исправления

#### 1.1 Сохранение результатов расчёта в БД ✅
```
Backend:
├── POST /api/v1/calculations/project/{project_id}/interview — сохранение расчёта
├── GET /api/v1/calculations/project/{project_id} — история расчётов
├── GET /api/v1/calculations/{id} — получение расчёта
└── Таблицы: CalculationResult, CableSpec, ProtectionDevice, PanelLayout
```

**Файлы:**
- `backend/app/api/v1/calculations.py` — новый router
- `backend/app/schemas/calculation.py` — схемы Pydantic

#### 1.2 Исправление CORS ✅
```python
# Было: allow_origins=["*"]
# Стало: allow_origins=settings.cors_origins
```

**Файлы:**
- `backend/app/main.py` — белый список доменов
- `backend/app/core/config.py` — список разрешённых origins

#### 1.3 Извлечение логики расчёта ✅
```
frontend/src/utils/calculation.ts — отдельный модуль для расчёта
```

**Добавлено:**
- Типы: `CircuitLine`, `CableRecommendation`, `CalculationResult`
- Константы: `DEFAULT_POWER`, `DEMAND_COEFFICIENTS`
- Функции: `calculateLoad()`, `selectCableSection()`, `selectBreaker()`

### ФАЗА 2: UX/UI улучшения

#### 2.1 Toast-уведомления ✅
```
frontend/src/components/ui/Toast.tsx
├── toast.success(message, options)
├── toast.error(message, options)
├── toast.warning(message, options)
├── toast.info(message, options)
└── ToastContainer — визуальный компонент
```

**Интегрировано в:** InterviewBot.tsx

#### 2.2 Error Boundaries ✅
```
frontend/src/components/ui/ErrorBoundary.tsx
├── ComponentDidCatch для отслеживания ошибок
├── UI для отображения ошибки
└── Кнопка "Попробовать снова"
```

**Интегрировано в:** App.tsx

#### 2.3 Редизайн ProjectsPage ✅
```
Добавлено:
├── Skeleton loader для карточек
├── Empty state illustration (SVG)
├── Toast-уведомления вместо alert()
├── Статус "Расчёт" для проектов с интервью
├── Анимация при hover на карточках
└── Дизайн-система: shadows, border-radius
```

**Файлы:**
- `frontend/src/styles/design-system.ts` — дизайн-система
- `frontend/src/pages/ProjectsPage.tsx` — обновлённый дизайн

---

## ОСТАЛОСЬ
├── GlobalEquipPhase
└── ResultView
```

**Целевая структура:**
```
components/interview/
├── InterviewBot.tsx (роутер фаз)
├── steps/
│   ├── PropertyTypeStep.tsx
│   ├── PropertyInfoStep.tsx
│   ├── RoomsListStep.tsx
│   ├── RoomTypeStep.tsx
│   ├── RoomQuestionsStep.tsx
│   ├── GlobalEquipStep.tsx
│   ├── CalculationStep.tsx
│   └── ResultStep.tsx
├── hooks/
│   ├── useInterviewState.ts
│   ├── useInterviewSave.ts
│   └── useInterviewCalculations.ts
└── components/
    ├── RoomCard.tsx
    ├── QuestionGroup.tsx
    ├── EquipmentPicker.tsx
    └── ResultChart.tsx
```

### 2.2 Включить TypeScript strict mode

**Файл:** `frontend/tsconfig.app.json`
```json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true
  }
}
```

### 2.3 Добавить Error Boundaries

```tsx
// components/ErrorBoundary.tsx
class ErrorBoundary extends React.Component {
  componentDidCatch(error, info) {
    // Отправка в error tracking (Sentry)
  }
}
```

---

## ФАЗА 3: UX/UI редизайн (5-7 дней)

### 3.1 Дизайн-система в стиле "наивной графики"

**Концепция:** Простой, понятный интерфейс с иллюстрациями в стиле flat design + элементы "скетча"

**Цветовая палитра:**
```
--primary: #3B82F6        // Синий (доверие, профессионализм)
--secondary: #10B981      // Зелёный (успех, безопасность)
--accent: #F59E0B         // Оранжевый (внимание, энергия)
--warning: #EF4444        // Красный (ошибки)

--bg-primary: #FAFBFC     // Светлый фон
--bg-secondary: #FFFFFF   // Карточки
--bg-dark: #1F2937        // Тёмный режим

--text-primary: #111827
--text-secondary: #6B7280
--text-muted: #9CA3AF
```

**Типографика:**
```
--font-heading: Inter, system-ui, sans-serif
--font-body: Inter, system-ui, sans-serif
--font-mono: JetBrains Mono, monospace

--text-xs: 0.75rem (12px)
--text-sm: 0.875rem (14px)
--text-base: 1rem (16px)
--text-lg: 1.125rem (18px)
--text-xl: 1.25rem (20px)
--text-2xl: 1.5rem (24px)
--text-3xl: 1.875rem (30px)
```

**Компоненты:**

1. **Кнопки:**
   - Primary: синий фон, белый текст, border-radius: 8px
   - Secondary: белый фон, синяя рамка
   - Ghost: прозрачный, синий текст
   - Danger: красный фон

2. **Карточки:**
   - Белый фон
   - Тень: `0 1px 3px rgba(0,0,0,0.1)`
   - border-radius: 12px
   - padding: 16px или 24px

3. **Формы:**
   - Input: border-radius: 8px, border: 1px solid #E5E7EB
   - Focus: ring: 2px solid --primary
   - Error: border-color: --danger

4. **Иконки:**
   - Lucide React (текущие)
   - Размер: 16px, 20px, 24px

5. **Иллюстрации:**
   - SVG в стиле flat/naive
   - Простые формы, яркие цвета
   - Примеры: empty states, success, onboarding

### 3.2 Состояния компонентов

**Loading:**
```tsx
// Skeleton вместо spinner
<Skeleton width="100%" height={20} />
<SkeletonCircle size={40} />
```

**Empty:**
```
┌─────────────────────────────────┐
│         [SVG illustration]       │
│                                  │
│      "Пока нет проектов"         │
│   "Создайте первый проект"        │
│                                  │
│   [+ Создать проект]             │
└─────────────────────────────────┘
```

**Error:**
```
┌─────────────────────────────────┐
│      ⚠️  Что-то пошло не так     │
│                                  │
│   Мы уже работаем над этим.      │
│   [Попробовать снова]            │
└─────────────────────────────────┘
```

### 3.3 Toast-уведомления

```tsx
// types
type ToastType = 'success' | 'error' | 'warning' | 'info';

// usage
toast.success('Проект сохранён');
toast.error('Ошибка сохранения', { action: 'Повторить' });
```

### 3.4 Адаптивность

- Desktop: 1280px+ (полный layout)
- Tablet: 768px-1279px (collapsible sidebar)
- Mobile: <768px (stack layout, bottom nav)

---

## ФАЗА 4: Бизнес-фичи (3-5 дней)

### 4.1 Аутентификация пользователей

**Stack:** JWT + bcrypt

**Эндпоинты:**
```
POST /api/v1/auth/register
POST /api/v1/auth/login
POST /api/v1/auth/refresh
POST /api/v1/auth/logout
```

**Flow:**
1. Регистрация → email verification
2. Login → JWT access token (15min) + refresh token (7 days)
3. Access token в Authorization header
4. Refresh автоматически при 401

### 4.2 Владение проектами

**Модель:**
```python
class ProjectAccess(Base):
    user_id: FK(User)
    project_id: FK(Project)
    role: Enum["owner", "editor", "viewer"]
```

**Эндпоинты:**
```
GET  /api/v1/projects (только свои)
POST /api/v1/projects/{id}/share
PUT  /api/v1/projects/{id}/access
```

### 4.3 Шаблоны проектов

```python
class ProjectTemplate(Base):
    name: str
    description: str
    property_type: PropertyType
    rooms_template: JSON  #预定义 комнаты
    common_equipment: JSON
```

---

## ФАЗА 5: Экспорт и отчётность (2-3 дня)

### 5.1 PDF экспорт

**Библиотека:** `weasyprint` или `reportlab`

**Шаблон:** A4, профессиональный вид

**Содержание:**
1. Титульный лист (проект, дата, адрес)
2. Сводка по нагрузке
3. Таблица помещений
4. Схема щита
5. Кабельный журнал
6. Принципиальная схема

### 5.2 Генерация DOCX

Улучшить текущий генератор:
- Добавить логотип
- Номер проекта
- QR-код для связи

---

## ФАЗА 6: Тестирование (2-3 дня)

### 6.1 Unit тесты

```bash
# Backend
pytest app/tests/unit/

# Frontend
vitest src/utils/__tests__/
vitest src/components/__tests__/
```

### 6.2 Integration тесты

```bash
# API тесты
pytest app/tests/integration/ -v

# E2E тесты
playwright test/
```

### 6.3 Покрытие

```
Backend: >80%
Frontend: >70%
```

---

## ФАЗА 7: DevOps (2-3 дня)

### 7.1 CI/CD

```yaml
# .github/workflows/ci.yml
name: CI
on: [push, pull_request]
jobs:
  test:
    - run: pytest
    - run: vitest
    - run: eslint
  deploy:
    if: github.ref == 'refs/heads/main'
    - docker build
    - docker push
    - deploy to server
```

### 7.2 Docker

```dockerfile
# backend/Dockerfile
FROM python:3.11-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY . .
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0"]

# docker-compose.yml
services:
  backend:
    build: ./backend
    environment:
      DATABASE_URL: ${DATABASE_URL}
      SECRET_KEY: ${SECRET_KEY}
    depends_on:
      - db

  frontend:
    build: ./frontend
    nginx:
      image: nginx:alpine
      volumes:
        - ./nginx.conf:/etc/nginx/nginx.conf
```

### 7.3 Мониторинг

- **Logs:** Sentry (ошибки), Loki (все логи)
- **Metrics:** Prometheus + Grafana
- **Uptime:** UptimeRobot

---

## ФАЗА 8: Документация (2 дня)

### 8.1 API Docs

Swagger UI уже настроен (`/docs`)

### 8.2 User Docs

```
/docs
├── getting-started.md
├── projects.md
├── interview.md
├── floor-plan.md
├── export.md
└── faq.md
```

### 8.3 Developer Docs

```
/DEVELOP.md
├── setup.md
├── architecture.md
├── api.md
└── deployment.md
```

---

## Таймлайн

| Фаза | Дни | Итого |
|------|-----|-------|
| 1. Критические | 2 | 2 |
| 2. Рефакторинг | 5 | 7 |
| 3. UX/UI | 7 | 14 |
| 4. Бизнес-фичи | 5 | 19 |
| 5. Экспорт | 3 | 22 |
| 6. Тестирование | 3 | 25 |
| 7. DevOps | 3 | 28 |
| 8. Документация | 2 | 30 |

**Общий срок: ~30 рабочих дней (6 недель)**

---

## Приоритизированный план (MVP для бета)

Если нужно быстрее в прод:

### Неделя 1 (MVP):
1. ✅ Сохранение расчётов в БД
2. ✅ Исправление CORS
3. ✅ Рефакторинг InterviewBot
4. ✅ Toast-уведомления

### Неделя 2:
1. ✅ Редизайн ключевых экранов
2. ✅ Skeleton loaders
3. ✅ Error boundaries
4. ✅ Empty states

### Неделя 3:
1. ✅ JWT аутентификация
2. ✅ Владение проектами
3. ✅ PDF экспорт

### Неделя 4:
1. ✅ Тестирование
2. ✅ Деплой
3. ✅ Документация

**MVP срок: 4 недели**

---

## Метрики успеха

После запуска отслеживаем:
- Время на создание проекта (< 5 минут)
- Конверсия в завершённый расчёт (> 60%)
- Retention (DAU/MAU > 20%)
- Ошибки API (< 1%)
- Время загрузки (< 2s)

---

## Контакты для поддержки

- Email: support@electra-design.app
- GitHub Issues: link
- Документация: docs.electra-design.app
