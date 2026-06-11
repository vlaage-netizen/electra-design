# ELECTRA-DESIGN — API Endpoints

> Backend: FastAPI
> Версия: 0.1 (draft)
> Дата: 2026-05-06

---

## 1. Общая структура

```
/api/v1
├── /projects          — Проекты
├── /buildings         — Здания
├── /floors            — Этажи
├── /rooms             — Помещения
├── /equipment         — Каталог оборудования
├── /calculate         — Расчёты
├── /cables            — Спецификация кабелей
├── /protection        — Устройства защиты
├── /panels            — Щитки
└── /export            — Экспорт
```

---

## 2. Projects API

### 2.1 Создать проект
```
POST /api/v1/projects
```

**Request:**
```json
{
  "name": "Квартира на Пушкина 10",
  "description": "Новостройка, 2-комнатная"
}
```

**Response (201):**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440001",
  "name": "Квартира на Пушкина 10",
  "description": "Новостройка, 2-комнатная",
  "created_at": "2026-05-06T10:00:00Z",
  "updated_at": "2026-05-06T10:00:00Z"
}
```

---

### 2.2 Список проектов
```
GET /api/v1/projects
```

**Response (200):**
```json
{
  "items": [
    {"id": "...", "name": "Квартира на Пушкина 10", "buildings_count": 1},
    {"id": "...", "name": "Дом на Советской", "buildings_count": 2}
  ],
  "total": 2
}
```

---

### 2.3 Получить проект
```
GET /api/v1/projects/{project_id}
```

**Response (200):**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440001",
  "name": "Квартира на Пушкина 10",
  "description": "...",
  "buildings": [
    {
      "id": "...",
      "name": "ЖК Пушкина 10",
      "floors": [...]
    }
  ],
  "calculation_results": [...]
}
```

---

### 2.4 Обновить проект
```
PATCH /api/v1/projects/{project_id}
```

---

### 2.5 Удалить проект
```
DELETE /api/v1/projects/{project_id}
```

---

## 3. Buildings API

### 3.1 Создать здание
```
POST /api/v1/projects/{project_id}/buildings
```

**Request:**
```json
{
  "name": "ЖК Пушкина 10",
  "address": "г. Москва, ул. Пушкина, д. 10",
  "floors_count": 3
}
```

---

### 3.2 Список зданий
```
GET /api/v1/projects/{project_id}/buildings
```

---

### 3.3 Получить здание
```
GET /api/v1/buildings/{building_id}
```

---

### 3.4 Обновить здание
```
PATCH /api/v1/buildings/{building_id}
```

---

### 3.5 Удалить здание
```
DELETE /api/v1/buildings/{building_id}
```

---

## 4. Floors API

### 4.1 Создать этаж
```
POST /api/v1/buildings/{building_id}/floors
```

**Request:**
```json
{
  "floor_number": 1,
  "name": "Этаж 1"
}
```

---

### 4.2 Список этажей
```
GET /api/v1/buildings/{building_id}/floors
```

---

### 4.3 Получить этаж
```
GET /api/v1/floors/{floor_id}
```

---

### 4.4 Обновить этаж
```
PATCH /api/v1/floors/{floor_id}
```

---

### 4.5 Загрузить изображение плана
```
POST /api/v1/floors/{floor_id}/image
Content-Type: multipart/form-data

file: <image file>
```

**Response (201):**
```json
{
  "plan_image_url": "/uploads/floors/550e8400/image.png",
  "plan_image_width": 1920,
  "plan_image_height": 1080
}
```

---

### 4.6 Удалить изображение плана
```
DELETE /api/v1/floors/{floor_id}/image
```

---

## 5. Rooms API

### 5.1 Создать помещение
```
POST /api/v1/floors/{floor_id}/rooms
```

**Request:**
```json
{
  "name": "Гостиная",
  "room_number": "101",
  "room_type": "living",
  "area_sq_m": 25.5,
  "ceiling_height": 2.7,
  "sort_order": 1
}
```

---

### 5.2 Список помещений
```
GET /api/v1/floors/{floor_id}/rooms
```

---

### 5.3 Получить помещение
```
GET /api/v1/rooms/{room_id}
```

---

### 5.4 Обновить помещение
```
PATCH /api/v1/rooms/{room_id}
```

---

### 5.5 Удалить помещение
```
DELETE /api/v1/rooms/{room_id}
```

---

### 5.6 Сохранить геометрию помещения
```
PUT /api/v1/rooms/{room_id}/geometry
```

**Request:**
```json
{
  "polygons": [
    {
      "id": "uuid",
      "points": [
        {"x": 100, "y": 200},
        {"x": 300, "y": 200},
        {"x": 300, "y": 400},
        {"x": 100, "y": 400}
      ],
      "color": "#3B82F6",
      "fillOpacity": 0.2
    }
  ],
  "labels": [
    {
      "id": "uuid",
      "room_id": "room-uuid",
      "position": {"x": 200, "y": 300},
      "text": "101",
      "fontSize": 14
    }
  ],
  "canvasSettings": {
    "width": 800,
    "height": 600,
    "scale": 1.0
  }
}
```

---

### 5.7 Получить геометрию помещения
```
GET /api/v1/rooms/{room_id}/geometry
```

---

### 5.8 Массовое создание помещений
```
POST /api/v1/floors/{floor_id}/rooms/bulk
```

**Request:**
```json
{
  "rooms": [
    {"name": "Гостиная", "room_number": "101", "room_type": "living"},
    {"name": "Спальня", "room_number": "102", "room_type": "bedroom"},
    {"name": "Кухня", "room_number": "103", "room_type": "kitchen"}
  ]
}
```

---

## 6. Equipment Catalog API

### 6.1 Получить каталог оборудования
```
GET /api/v1/equipment
Query params:
  - category (optional): "lighting", "sockets", "appliances", ...
  - search (optional): "люстра", "холодильник"
  - limit: 50
  - offset: 0
```

**Response (200):**
```json
{
  "items": [
    {
      "id": "...",
      "category": "appliances",
      "subcategory": "refrigerator",
      "name": "Холодильник",
      "power_watts": 150,
      "voltage_v": 220,
      "is_default": true
    }
  ],
  "total": 120
}
```

---

### 6.2 Получить категории
```
GET /api/v1/equipment/categories
```

**Response (200):**
```json
{
  "categories": [
    {"id": "lighting", "name": "Освещение", "icon": "lightbulb"},
    {"id": "sockets", "name": "Розетки", "icon": "plug"},
    {"id": "appliances", "name": "Бытовая техника", "icon": "appliance"},
    {"id": "heating", "name": "Отопление", "icon": "flame"},
    {"id": "hvac", "name": "Климат", "icon": "wind"},
    {"id": "ev_charger", "name": "Зарядка EV", "icon": "ev"},
    {"id": "water_heater", "name": "Водонагрев", "icon": "droplet"},
    {"id": "custom", "name": "Другое", "icon": "plus"}
  ]
}
```

---

### 6.3 Добавить оборудование (пользовательское)
```
POST /api/v1/equipment
```

**Request:**
```json
{
  "category": "custom",
  "name": "Станок деревообрабатывающий",
  "power_watts": 2000,
  "notes": "В мастерской"
}
```

---

### 6.4 Обновить оборудование
```
PATCH /api/v1/equipment/{equipment_id}
```

---

### 6.5 Удалить оборудование
```
DELETE /api/v1/equipment/{equipment_id}
```
> Удаление = soft delete (`is_active = false`)

---

## 7. Room Equipment API (точки оборудования в помещении)

### 7.1 Добавить оборудование в помещение
```
POST /api/v1/rooms/{room_id}/equipment
```

**Request:**
```json
{
  "equipment_id": "uuid-оборудования-из-каталога",
  "quantity": 3,
  "notes": "Вдоль рабочей стены",
  "group_name": "Розетки"
}
```

> ИЛИ для custom:

```json
{
  "equipment_name": "Станок",
  "equipment_power": 2000,
  "quantity": 1,
  "notes": "В мастерской",
  "group_name": "Силовая"
}
```

---

### 7.2 Список оборудования помещения
```
GET /api/v1/rooms/{room_id}/equipment
```

**Response (200):**
```json
{
  "items": [
    {
      "id": "...",
      "equipment_name": "Розетка с заземлением",
      "equipment_power": 0,
      "power_watts_display": "100 Вт/шт (при расчёте)",
      "quantity": 6,
      "total_power": 600,
      "group_name": "Розетки"
    }
  ],
  "summary": {
    "total_power": 1360,
    "lighting_power": 60,
    "socket_power": 600,
    "appliance_power": 700
  }
}
```

---

### 7.3 Обновить точку оборудования
```
PATCH /api/v1/room-equipment/{point_id}
```

---

### 7.4 Удалить точку оборудования
```
DELETE /api/v1/room-equipment/{point_id}
```

---

### 7.5 Массовое добавление (быстрый ввод)
```
POST /api/v1/rooms/{room_id}/equipment/bulk
```

**Request:**
```json
{
  "items": [
    {"equipment_id": "...", "quantity": 1},
    {"equipment_id": "...", "quantity": 3},
    {"equipment_id": "...", "quantity": 1}
  ]
}
```

---

## 8. Calculation API

### 8.1 Запустить расчёт
```
POST /api/v1/projects/{project_id}/calculate
```

**Request:**
```json
{
  "voltage_v": 220,
  "phases": 1,
  "max_cable_length_m": 50,
  "power_factor": 0.9
}
```

**Response (202):**
```json
{
  "task_id": "task-uuid",
  "status": "processing",
  "message": "Расчёт выполняется..."
}
```

> Расчёт — асинхронный (Celery или background task)

---

### 8.2 Статус расчёта
```
GET /api/v1/calculate/tasks/{task_id}
```

**Response:**
```json
{
  "task_id": "task-uuid",
  "status": "completed",
  "result_id": "calc-uuid"
}
```

---

### 8.3 Получить результаты расчёта
```
GET /api/v1/projects/{project_id}/calculations
```

**Response (200):**
```json
{
  "items": [
    {
      "id": "calc-uuid",
      "calculated_at": "2026-05-06T10:30:00Z",
      "total_power_w": 15000,
      "total_power_kw": 15.0,
      "recommended_breaker_rating": 50
    }
  ]
}
```

---

### 8.4 Детали расчёта
```
GET /api/v1/calculations/{calculation_id}
```

**Response (200):**
```json
{
  "id": "calc-uuid",
  "total_power_w": 15000,
  "total_power_kw": 15.0,
  "voltage_v": 220,
  "phases": 1,
  "power_factor": 0.9,
  "apparent_power": 16.67,
  "recommended_breaker_rating": 50,

  "room_summaries": [
    {
      "room_id": "...",
      "room_name": "Гостиная",
      "total_power_w": 460,
      "groups_count": 2
    }
  ],

  "cable_specs": [...],
  "protection_devices": [...],
  "panel_layout": {...}
}
```

---

### 8.5 Получить спецификацию кабелей
```
GET /api/v1/calculations/{calculation_id}/cables
```

---

### 8.6 Получить устройства защиты
```
GET /api/v1/calculations/{calculation_id}/protection
```

---

### 8.7 Получить схему щитка
```
GET /api/v1/calculations/{calculation_id}/panel
```

---

## 9. Export API

### 9.1 Экспорт в PDF
```
POST /api/v1/projects/{project_id}/export/pdf
```

**Request:**
```json
{
  "calculation_id": "calc-uuid",
  "include": {
    "cover_page": true,
    "floor_plans": true,
    "equipment_list": true,
    "cable_specs": true,
    "protection_devices": true,
    "panel_diagram": true,
    "summary": true
  }
}
```

**Response (202):**
```json
{
  "task_id": "export-task-uuid",
  "status": "processing"
}
```

> После готовности — скачивание по URL

---

### 9.2 Экспорт в Excel
```
POST /api/v1/projects/{project_id}/export/excel
```

**Response (202):**
```json
{
  "task_id": "...",
  "status": "processing"
}
```

---

### 9.3 Скачать готовый файл
```
GET /api/v1/exports/{export_id}/download
```

---

## 10. Error responses

Все ошибки возвращаются в формате:

```json
{
  "error": {
    "code": "PROJECT_NOT_FOUND",
    "message": "Проект с ID ... не найден",
    "details": {}
  }
}
```

**HTTP коды:**
- `400` — Bad Request (валидация)
- `404` — Not Found
- `409` — Conflict (дубликат)
- `422` — Unprocessable Entity
- `500` — Internal Server Error

---

## 11. Pagination

Стандартный формат пагинации:

```json
{
  "items": [...],
  "total": 100,
  "limit": 20,
  "offset": 0,
  "has_more": true
}
```

**Query params:**
- `limit` — количество (default: 20, max: 100)
- `offset` — смещение

---

## 12. Sorting

Query param: `sort_by` + `order`

```
GET /api/v1/projects?sort_by=created_at&order=desc
```

Доступные поля сортировки зависят от endpoint.

---

*Документ для обсуждения. Детали могут измениться.*