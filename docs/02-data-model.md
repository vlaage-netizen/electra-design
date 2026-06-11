# ELECTRA-DESIGN — Модель данных

> Версия: 0.1 (draft)
> Дата: 2026-05-06

---

## 1. ER-диаграмма (упрощённая)

```
┌─────────────┐       ┌─────────────┐
│   Project   │───────│  Building   │
└─────────────┘   1:N └─────────────┘
       │                    │
       │              ┌─────┴─────┐
       │              │           │
       │           ┌─────┐     ┌─────┐
       │           │Floor│1:N │Room │
       │           └─────┘     └─────┘
       │                        │
       │                   ┌────┴────┐
       │                   │         │
       │              ┌────────┐ ┌────────────┐
       │              │Geometry│ │Equipment │
       │              │(JSONB) │ │  Point    │
       │              └────────┘ └────────────┘
       │                               │
       │                    ┌─────────┴─────────┐
       │                    │ElectricalEquipment│
       │                    └───────────────────┘
       │
       │              ┌─────────────────────┐
       └──────────────│CalculationResult    │
                      └─────────────────────┘
                              │
                      ┌───────┴───────┐
                      │               │
              ┌─────────────┐ ┌───────────┐
              │CableSpec    │ │Protection │
              └─────────────┘ └───────────┘
```

---

## 2. Сущности и поля

### 2.1 Project (Проект)

```sql
CREATE TABLE projects (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(255) NOT NULL,           -- "Квартира на Ленина 15"
    description TEXT,
    created_at  TIMESTAMP DEFAULT NOW(),
    updated_at  TIMESTAMP DEFAULT NOW(),
    -- metadata JSONB для расширений
    metadata    JSONB DEFAULT '{}'
);
```

**Примечание:** Без привязки к user (MVP). Все проекты — в общем хранилище.
В будущем добавим `user_id` для авторизации.

---

### 2.2 Building (Здание)

```sql
CREATE TABLE buildings (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id  UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name        VARCHAR(255) NOT NULL,           -- "ЖК Солнечный, корп. 2"
    address     VARCHAR(500),
    floors_count INTEGER DEFAULT 1,
    created_at  TIMESTAMP DEFAULT NOW(),
    metadata    JSONB DEFAULT '{}'
);
```

---

### 2.3 Floor (Этаж)

```sql
CREATE TABLE floors (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    building_id UUID NOT NULL REFERENCES buildings(id) ON DELETE CASCADE,
    floor_number INTEGER NOT NULL,              -- 1, 2, -1 (подвал)
    name        VARCHAR(255),                   -- "Этаж 1", "Подвал"
    plan_image_url TEXT,                        -- URL загруженного изображения (nullable)
    plan_image_width INTEGER,                   -- ширина в px для масштабирования
    plan_image_height INTEGER,                  -- высота в px
    created_at  TIMESTAMP DEFAULT NOW(),
    metadata    JSONB DEFAULT '{}'
);
```

---

### 2.4 Room (Помещение)

```sql
CREATE TABLE rooms (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    floor_id    UUID NOT NULL REFERENCES floors(id) ON DELETE CASCADE,
    name        VARCHAR(255) NOT NULL,          -- "Гостиная", "Кухня"
    room_number VARCHAR(50),                    -- "101", "1а" — номер на плане
    room_type   VARCHAR(100),                   -- "living", "kitchen", "bathroom" и т.д.
    area_sq_m   DECIMAL(10,2),                   -- площадь, м²
    ceiling_height DECIMAL(5,2),                -- высота потолка, м (nullable)
    sort_order  INTEGER DEFAULT 0,             -- для сортировки в интерфейсе
    created_at  TIMESTAMP DEFAULT NOW(),
    metadata    JSONB DEFAULT '{}'
);

-- Типы помещений (enum)
CREATE TYPE room_type_enum AS ENUM (
    'living',      -- Гостиная
    'bedroom',     -- Спальня
    'kitchen',     -- Кухня
    'bathroom',    -- Ванная
    'toilet',      -- Санузел
    'hallway',     -- Коридор/прихожая
    'study',       -- Кабинет
    'children',    -- Детская
    'wardrobe',    -- Гардеробная
    'balcony',     -- Балкон/лоджия
    'storage',     -- Кладовая
    'garage',      -- Гараж
    'utility',     -- Подсобное
    'other'        -- Другое
);
```

---

### 2.5 RoomGeometry (Геометрия помещения) — JSONB

```sql
-- Хранится как JSONB в таблице rooms (поле geometry)
-- Структура:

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
      "room_id": "uuid-ссылка-на-room",
      "position": {"x": 200, "y": 300},
      "text": "101",
      "fontSize": 14,
      "color": "#000000"
    }
  ],
  "canvasSettings": {
    "width": 800,
    "height": 600,
    "scale": 1.0,          -- масштаб (пиксели на метр)
    "offsetX": 0,
    "offsetY": 0
  }
}
```

---

### 2.6 ElectricalEquipment (Оборудование в каталоге)

```sql
CREATE TABLE equipment_catalog (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category    VARCHAR(100) NOT NULL,          -- "lighting", "sockets", "appliances"
    subcategory VARCHAR(100),                  -- "chandelier", "spotlight"
    name        VARCHAR(255) NOT NULL,         -- "Люстра потолочная LED 60W"
    brand       VARCHAR(255),                  -- "IKEA", "Lumion"
    model       VARCHAR(255),
    power_watts DECIMAL(10,2) NOT NULL,        -- мощность, Вт
    voltage_v   INTEGER DEFAULT 220,          -- напряжение, В
    current_a   DECIMAL(6,2),                   -- ток, А (если известен)
    is_default  BOOLEAN DEFAULT FALSE,        -- предустановлен ли
    is_active   BOOLEAN DEFAULT TRUE,          -- не удалён (soft delete)
    created_by   UUID,                          -- NULL = системный
    created_at   TIMESTAMP DEFAULT NOW(),
    metadata     JSONB DEFAULT '{}'
);

-- Категории оборудования
CREATE TYPE equipment_category AS ENUM (
    'lighting',         -- Освещение
    'sockets',          -- Розетки
    'appliances',       -- Бытовая техника
    'heating',          -- Отопление/тёплый пол
    'hvac',             -- Кондиционеры/вентиляция
    'ev_charger',       -- Зарядка электромобилей
    'water_heater',     -- Водонагреватели
    'custom'            -- Пользовательское
);
```

---

### 2.7 RoomEquipmentPoint (Точка оборудования в помещении)

```sql
CREATE TABLE room_equipment (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id         UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    equipment_id    UUID REFERENCES equipment_catalog(id),  -- NULL для custom
    equipment_name  VARCHAR(255),                            -- название (для custom)
    equipment_power DECIMAL(10,2),                          -- мощность (для custom)
    quantity        INTEGER DEFAULT 1,
    notes           TEXT,                                    -- комментарий
    group_name      VARCHAR(100),                           -- "Освещение", "Розетки", "Силовая"
    circuit_number  INTEGER,                               -- номер линии в щитке
    is_three_phase  BOOLEAN DEFAULT FALSE,
    created_at      TIMESTAMP DEFAULT NOW()
);
```

---

### 2.8 CalculationResult (Результат расчёта)

```sql
CREATE TABLE calculation_results (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id      UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    calculated_at   TIMESTAMP DEFAULT NOW(),
    total_power_w   DECIMAL(12,2),          -- общая мощность, Вт
    total_power_kw  DECIMAL(12,2),          -- общая мощность, кВт
    power_factor    DECIMAL(4,3) DEFAULT 0.9,  -- cos φ
    apparent_power  DECIMAL(12,2),          -- полная мощность, кВА
    recommended_breaker_rating INTEGER,     -- рекомендуемый автомат на вводе, А

    -- Параметры ввода
    voltage_v       INTEGER DEFAULT 220,
    phases          INTEGER DEFAULT 1,       -- 1 или 3
    max_cable_length_m DECIMAL(8,2),         -- макс. длина кабеля, м

    -- Метаданные расчёта
    calculation_version VARCHAR(50),         -- "v1.0"
    notes             TEXT,
    metadata          JSONB DEFAULT '{}'
);
```

---

### 2.9 CableSpecification (Спецификация кабелей)

```sql
CREATE TABLE cable_specs (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    calculation_id       UUID REFERENCES calculation_results(id) ON DELETE CASCADE,
    circuit_name        VARCHAR(255),        -- "Освещение кухни"
    circuit_number      INTEGER,
    load_watts          DECIMAL(10,2),       -- нагрузка, Вт
    current_a           DECIMAL(8,2),        -- расчётный ток, А
    cable_type          VARCHAR(50),         -- "ВВГнг", "NYM"
    cores               INTEGER DEFAULT 2,    -- 2 или 3 (с заземлением)
    cross_section_mm2   DECIMAL(5,2),        -- сечение, мм²
    length_m            DECIMAL(8,2),        -- длина трассы, м
    installation_method VARCHAR(100),        -- "в стене", "в гофре", "лоток"
    voltage_drop_percent DECIMAL(4,2),       -- падение напряжения, %
    notes               TEXT
);
```

---

### 2.10 ProtectionDevice (Устройства защиты)

```sql
CREATE TABLE protection_devices (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    calculation_id   UUID REFERENCES calculation_results(id) ON DELETE CASCADE,
    device_type     VARCHAR(50) NOT NULL,   -- "circuit_breaker", "rcd", "rcbo"
    rating_a        INTEGER NOT NULL,        -- номинал, А
    tripping_curve  VARCHAR(10),             -- "B", "C", "D"
    poles           INTEGER DEFAULT 1,       -- 1, 2, 3, 4
    breaking_capacity_ka INTEGER,            -- отключающая способность, кА
    brand            VARCHAR(100),
    model            VARCHAR(100),
    for_circuit      VARCHAR(255),           -- "Группа розеток кухни"
    quantity          INTEGER DEFAULT 1,
    notes             TEXT
);

-- Типы устройств
CREATE TYPE protection_type AS ENUM (
    'circuit_breaker',   -- Автоматический выключатель
    'rcd',                -- УЗО (диф. защита)
    'rcbo',               -- Дифавтомат (УЗО+автомат)
    'spd'                -- ОПН (защита от перенапряжений)
);
```

---

### 2.11 PanelLayout (Схема щитка)

```sql
CREATE TABLE panel_layouts (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    calculation_id  UUID REFERENCES calculation_results(id) ON DELETE CASCADE,
    panel_name      VARCHAR(255) DEFAULT 'Щиток квартирный',
    panel_type      VARCHAR(100),            -- "навесной", "встраиваемый"
    modules_count   INTEGER DEFAULT 24,      -- количество модулей (12, 24, 36)
    width_mm        INTEGER,
    height_mm       INTEGER,

    -- Содержимое щитка (JSONB)
    layout_json     JSONB DEFAULT '[]',      -- [
                                              --   {"module": 1, "type": "main_breaker", "rating": 50, "name": "Ввод"},
                                              --   {"module": 2, "type": "rcd", "rating": 30, "name": "Группа 1"},
                                              --   ...
                                            -- ]
    is_balanced     BOOLEAN DEFAULT FALSE,   -- сбалансирована ли нагрузка по фазам
    notes           TEXT
);
```

---

### 2.12 RoomLoadSummary (Сводка по помещению)

```sql
CREATE TABLE room_load_summaries (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id             UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    calculation_id      UUID REFERENCES calculation_results(id) ON DELETE CASCADE,
    total_power_w       DECIMAL(10,2),
    lighting_power_w    DECIMAL(10,2) DEFAULT 0,
    socket_power_w      DECIMAL(10,2) DEFAULT 0,
    appliance_power_w   DECIMAL(10,2) DEFAULT 0,
    heating_power_w     DECIMAL(10,2) DEFAULT 0,
    groups_count        INTEGER DEFAULT 1,   -- количество групп (линий)
    recommended_wire    VARCHAR(50),         -- рекомендуемый кабель
    notes               TEXT
);
```

---

## 3. Индексы

```sql
-- Производительность запросов
CREATE INDEX idx_projects_created ON projects(created_at DESC);
CREATE INDEX idx_buildings_project ON buildings(project_id);
CREATE INDEX idx_floors_building ON floors(building_id);
CREATE INDEX idx_rooms_floor ON rooms(floor_id);
CREATE INDEX idx_rooms_number ON rooms(room_number);
CREATE INDEX idx_room_equipment_room ON room_equipment(room_id);
CREATE INDEX idx_equipment_category ON equipment_catalog(category);
CREATE INDEX idx_equipment_power ON equipment_catalog(power_watts);
CREATE INDEX idx_calc_project ON calculation_results(project_id);

-- JSONB запросы
CREATE INDEX idx_rooms_geometry ON rooms USING GIN (geometry);
CREATE INDEX idx_floor_image ON floors(plan_image_url) WHERE plan_image_url IS NOT NULL;
```

---

## 4. Категории оборудования — предустановки

### Освещение (lighting)
| Оборудование | Мощность, Вт |
|--------------|--------------|
| Люстра LED 5-рожковая | 60 |
| Люстра LED 3-рожковая | 40 |
| Точечный светильник LED | 7 |
| Бра | 15 |
| LED-лента 1м | 10 |
| Прожектор LED | 30 |
| Трековый светильник | 15 |

### Розетки (sockets)
| Тип | Мощность, Вт (условная нагрузка) |
|-----|----------------------------------|
| Обычная розетка | 0 (при расчёте — 100 Вт на группу) |
| Розетка с заземлением | 0 |
| USB-розетка | 0 |
| TV-розетка | 0 |
| Интернет-розетка | 0 |

### Бытовая техника (appliances)
| Прибор | Мощность, Вт |
|--------|--------------|
| Холодильник | 150 |
| Плита электрическая | 6000 |
| Духовка | 2500 |
| Микроволновка | 1000 |
| Посудомоечная машина | 1200 |
| Стиральная машина | 2000 |
| Сушильная машина | 2500 |
| Кондиционер | 1500 |
| Электрочайник | 2000 |
| Тостер | 800 |
| Кофеварка | 1200 |
| Вытяжка кухонная | 150 |
| Телевизор | 100 |
| Компьютер | 300 |
| Ноутбук | 65 |

### Отопление (heating)
| Тип | Мощность, Вт/м² |
|-----|-----------------|
| Тёплый пол (кабель) | 120 |
| Тёплый пол (плёнка) | 150 |
| Электроконвектор | 1000 |
| Инфракрасный обогреватель | 800 |

---

## 5. Пример данных (для тестирования)

```json
{
  "project": {
    "id": "550e8400-e29b-41d4-a716-446655440001",
    "name": "Квартира на ул. Пушкина, 10"
  },
  "building": {
    "id": "550e8400-e29b-41d4-a716-446655440002",
    "name": "ЖК Пушкина 10",
    "floors_count": 3
  },
  "floors": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440003",
      "floor_number": 1,
      "rooms": [
        {
          "id": "550e8400-e29b-41d4-a716-446655440010",
          "name": "Гостиная",
          "room_number": "101",
          "room_type": "living",
          "area_sq_m": 25.5,
          "geometry": {
            "polygons": [{
              "id": "poly-1",
              "points": [{"x": 50, "y": 50}, {"x": 250, "y": 50}, {"x": 250, "y": 200}, {"x": 50, "y": 200}]
            }]
          },
          "equipment": [
            {"category": "lighting", "name": "Люстра LED 5-рожковая", "quantity": 1},
            {"category": "sockets", "name": "Розетка с заземлением", "quantity": 6},
            {"category": "appliances", "name": "Телевизор", "quantity": 1},
            {"category": "appliances", "name": "Компьютер", "quantity": 1}
          ]
        },
        {
          "id": "550e8400-e29b-41d4-a716-446655440011",
          "name": "Кухня",
          "room_number": "102",
          "room_type": "kitchen",
          "area_sq_m": 12.0,
          "equipment": [
            {"category": "lighting", "name": "Люстра LED 3-рожковая", "quantity": 1},
            {"category": "sockets", "name": "Розетка с заземлением", "quantity": 4},
            {"category": "appliances", "name": "Плита электрическая", "quantity": 1},
            {"category": "appliances", "name": "Холодильник", "quantity": 1},
            {"category": "appliances", "name": "Посудомоечная машина", "quantity": 1},
            {"category": "appliances", "name": "Микроволновка", "quantity": 1},
            {"category": "appliances", "name": "Вытяжка кухонная", "quantity": 1}
          ]
        }
      ]
    }
  ]
}
```

---

*Документ для обсуждения. Требует проверки полноты.*