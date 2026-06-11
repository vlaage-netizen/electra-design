// Структура вопросов для интервью — конкретные параметры объекта
// РФ стандарты: ПУЭ, СП 31-110-2003

export type QuestionType = 'radio' | 'select' | 'number' | 'boolean';

// ===== МОЩНОСТИ (Вт) =====

export const DEFAULT_POWER = {
  // Освещение
  lightingCentral: 200,      // Центральное (люстра)
  lightingSpots: 50,          // Спот (точечный)
  ledStripPerMeter: 10,        // LED лента на метр

  // Розетки
  socket16a: 350,             // Розетка 16А
  socketUsb: 30,              // USB розетка

  // Кухня
  refrigerator: 150,           // Холодильник
  freezer: 200,               // Морозильник
  washingMachine: 2000,       // Стиральная машина
  dryer: 2000,                // Сушильная машина
  dishwasher: 1500,           // Посудомоечная
  electricOven: 2500,        // Электрическая плита/духовка
  inductionCooktop: 7000,     // Индукционная панель
  microwave: 1000,           // Микроволновка
  kettle: 1500,               // Чайник
  rangeHood: 150,             // Вытяжка
  coffeeMachine: 1300,        // Кофемашина
  toaster: 800,               // Тостер
  blender: 500,               // Блендер

  // Бытовая техника
  tv: 100,                    // Телевизор
  computer: 250,             // Компьютер/ноутбук
  airConditioner: 1200,       // Кондиционер сплит
  heater: 1500,                // Обогреватель

  // Ванная
  waterHeaterStorage: 1500,   // Водонагреватель накопительный
  waterHeaterFlow: 8000,     // Водонагреватель проточный
  towelDryer: 150,            // Полотенцесушитель
  warmFloorPerSqm: 120,       // Тёплый пол на м²

  // Дом
  evCharger: 7000,           // Зарядка авто
  gateMotor: 400,             // Привод ворот
  pump: 800,                  // Насос
  saunaStove: 6000,           // Печь сауны
  poolHeater: 3000,           // Подогрев бассейна
};

export const DEMAND_COEFFICIENTS = {
  lighting: 0.95,
  sockets: 0.1,
  kitchenAppliances: 0.75,
  washingMachine: 0.7,
  dishwasher: 0.65,
  airConditioner: 0.7,
  waterHeater: 0.8,
  heating: 0.9,
  cosPhi: 0.92,
};

// ===== ТИПЫ КОМНАТ =====

export const ROOM_TYPES = [
  { id: 'living', name: 'Гостиная', icon: '🛋️' },
  { id: 'bedroom', name: 'Спальня', icon: '🛏️' },
  { id: 'bedroom2', name: 'Спальня 2', icon: '🛏️' },
  { id: 'childroom', name: 'Детская', icon: '🧸' },
  { id: 'kitchen', name: 'Кухня', icon: '🍳' },
  { id: 'kitchenette', name: 'Кухня-ниша', icon: '🍽️' },
  { id: 'bathroom', name: 'Ванная', icon: '🚿' },
  { id: 'toilet', name: 'Туалет', icon: '🚽' },
  { id: 'combined', name: 'С/у совмещённый', icon: '🚿' },
  { id: 'hallway', name: 'Прихожая', icon: '🚪' },
  { id: 'corridor', name: 'Коридор', icon: '🚶' },
  { id: 'study', name: 'Кабинет', icon: '📚' },
  { id: 'balcony', name: 'Балкон', icon: '🌿' },
  { id: 'loggia', name: 'Лоджия', icon: '🌿' },
  { id: 'storage', name: 'Кладовая', icon: '📦' },
  { id: 'wardrobe', name: 'Гардеробная', icon: '👕' },
  { id: 'garage', name: 'Гараж', icon: '🚗' },
  { id: 'sauna', name: 'Сауна', icon: '🧖' },
  { id: 'utility', name: 'Котельная/ хозяйственная', icon: '🔧' },
];

// ===== ТИПЫ ОСВЕЩЕНИЯ =====

export const LIGHTING_TYPES = [
  { id: 'none', name: 'Нет', power: 0 },
  { id: 'central', name: 'Центральное (люстра)', power: 200 },
  { id: 'spots', name: 'Споты/точечные', power: 50 },
  { id: 'led_strip', name: 'LED лента', power: 10 },
  { id: 'mixed', name: 'Люстра + споты', power: 250 },
  { id: 'track', name: 'Трековые светильники', power: 100 },
];

// ===== ОБЩИЕ ВОПРОСЫ (один раз) =====

export interface InfoQuestion {
  id: string;
  section: 'property' | 'residents' | 'power' | 'house' | 'security' | 'reserve';
  question: string;
  type: QuestionType;
  unit?: string;
  min?: number;
  max?: number;
  options?: { value: string | number; label: string }[];
  hint?: string;
  applicableTo?: ('apartment' | 'house')[];
}

export const infoQuestions: InfoQuestion[] = [
  // ===== ОБЪЕКТ =====
  {
    id: 'total_area',
    section: 'property',
    question: 'Общая площадь',
    type: 'number',
    unit: 'м²',
    min: 10,
    max: 2000,
  },

  // ===== СЕТЬ =====
  {
    id: 'phases',
    section: 'power',
    question: 'Сеть',
    type: 'select',
    options: [
      { value: 'single', label: 'Однофазная 220В' },
      { value: 'three', label: 'Трёхфазная 380В' },
    ],
  },

  // ===== МОЩНОСТЬ =====
  {
    id: 'contract_power',
    section: 'power',
    question: 'Выделенная мощность',
    type: 'select',
    unit: 'кВт',
    options: [
      { value: 5, label: '5 кВт (обычно для квартир)' },
      { value: 7, label: '7 кВт' },
      { value: 10, label: '10 кВт' },
      { value: 15, label: '15 кВт' },
      { value: 20, label: '20 кВт' },
      { value: 30, label: '30 кВт (частный дом)' },
      { value: 50, label: '50+ кВт' },
    ],
  },

  // ===== РЕЗЕРВ =====
  {
    id: 'reserve_power',
    section: 'reserve',
    question: 'Резерв мощности',
    type: 'select',
    options: [
      { value: 0, label: 'Без резерва' },
      { value: 10, label: '10%' },
      { value: 15, label: '15% (рекомендуется)' },
      { value: 20, label: '20%' },
      { value: 30, label: '30% — для развития' },
    ],
  },

  // ===== ЖИЛЬЦЫ =====
  {
    id: 'residents',
    section: 'residents',
    question: 'Количество жильцов',
    type: 'number',
    unit: 'чел',
    min: 1,
    max: 20,
  },

  // ===== КВАРТИРА =====
  {
    id: 'apartment_floor',
    section: 'property',
    question: 'Этаж квартиры',
    type: 'number',
    unit: 'этаж',
    min: 1,
    max: 50,
    applicableTo: ['apartment'],
  },
  {
    id: 'apartment_total_floors',
    section: 'property',
    question: 'Всего этажей в доме',
    type: 'number',
    unit: 'этажей',
    min: 1,
    max: 60,
    applicableTo: ['apartment'],
  },

  // ===== БЕЗОПАСНОСТЬ =====
  {
    id: 'cctv_cameras',
    section: 'security',
    question: 'Камер видеонаблюдения',
    type: 'number',
    unit: 'шт',
    min: 0,
    max: 32,
  },
  {
    id: 'alarm_system',
    section: 'security',
    question: 'Охранная сигнализация?',
    type: 'boolean',
  },

  // ===== ДОМ =====
  {
    id: 'house_floors',
    section: 'house',
    question: 'Количество этажей',
    type: 'number',
    unit: 'этажей',
    min: 1,
    max: 5,
    applicableTo: ['house'],
  },
  {
    id: 'has_basement',
    section: 'house',
    question: 'Есть подвал/цоколь?',
    type: 'boolean',
    applicableTo: ['house'],
  },
  {
    id: 'has_attic',
    section: 'house',
    question: 'Есть мансарда?',
    type: 'boolean',
    applicableTo: ['house'],
  },
  {
    id: 'has_garage',
    section: 'house',
    question: 'Гараж отдельно/встроен?',
    type: 'boolean',
    applicableTo: ['house'],
  },
  {
    id: 'has_well',
    section: 'house',
    question: 'Скважина или колодец с насосом?',
    type: 'boolean',
    applicableTo: ['house'],
  },
  {
    id: 'has_pool',
    section: 'house',
    question: 'Бассейн с подогревом?',
    type: 'boolean',
    applicableTo: ['house'],
  },
  {
    id: 'has_sauna',
    section: 'house',
    question: 'Сауна или баня?',
    type: 'boolean',
    applicableTo: ['house'],
  },
];

// ===== ВОПРОСЫ ПО ЭТАЖУ =====

export interface FloorQuestion {
  id: string;
  question: string;
  type: QuestionType;
  unit?: string;
  min?: number;
  max?: number;
  options?: { value: string | number; label: string }[];
}

export const floorQuestions: FloorQuestion[] = [
  {
    id: 'rooms_count',
    question: 'Сколько комнат на этом этаже?',
    type: 'number',
    unit: 'шт',
    min: 1,
    max: 15,
  },
];

// ===== ВОПРОСЫ ПО КОМНАТЕ =====
// Каждый вопрос — конкретный параметр с простым ответом

export interface RoomQuestion {
  id: string;
  question: string;
  type: 'number' | 'boolean' | 'select';
  unit?: string;
  min?: number;
  max?: number;
  options?: { value: string | number; label: string }[];
  applicableTo: string[];  // каким типам комнат показывать
  group?: string;          // группа для группировки в UI
}

export const roomQuestions: RoomQuestion[] = [
  // ===== ПЛОЩАДЬ КОМНАТЫ =====
  {
    id: 'room_area',
    question: 'Площадь комнаты',
    type: 'number',
    unit: 'м²',
    min: 2,
    max: 200,
    applicableTo: ['living', 'bedroom', 'bedroom2', 'childroom', 'study', 'kitchen', 'kitchenette', 'hallway', 'corridor', 'bathroom', 'combined', 'toilet', 'balcony', 'loggia', 'garage', 'utility', 'wardrobe', 'sauna', 'storage'],
    group: 'Параметры',
  },

  // ===== ОСВЕЩЕНИЕ =====
  {
    id: 'lighting_type',
    question: 'Тип освещения?',
    type: 'select',
    options: LIGHTING_TYPES.map(t => ({ value: t.id, label: t.name })),
    applicableTo: ['living', 'bedroom', 'bedroom2', 'childroom', 'study', 'hallway', 'corridor', 'kitchen', 'kitchenette', 'combined', 'bathroom', 'toilet', 'balcony', 'loggia', 'wardrobe'],
    group: 'Освещение',
  },
  {
    id: 'lighting_count',
    question: 'Количество светильников/спотов',
    type: 'number',
    unit: 'шт',
    min: 0,
    max: 20,
    applicableTo: ['living', 'bedroom', 'bedroom2', 'childroom', 'study', 'kitchen'],
    group: 'Освещение',
  },
  {
    id: 'led_strip_meters',
    question: 'Длина LED-ленты',
    type: 'number',
    unit: 'м',
    min: 0,
    max: 50,
    applicableTo: ['living', 'bedroom', 'bedroom2', 'kitchen', 'kitchenette', 'balcony', 'ceiling'],
    group: 'Освещение',
  },
  {
    id: 'has_night_lights',
    question: 'Ночники/подсветка?',
    type: 'boolean',
    applicableTo: ['hallway', 'corridor', 'bedroom', 'bedroom2', 'childroom'],
    group: 'Освещение',
  },

  // ===== РОЗЕТКИ =====
  {
    id: 'sockets_16a',
    question: 'Розеток 16А (обычных)',
    type: 'number',
    unit: 'шт',
    min: 0,
    max: 20,
    applicableTo: ['living', 'bedroom', 'bedroom2', 'childroom', 'study', 'kitchen', 'kitchenette', 'hallway', 'corridor', 'balcony', 'loggia', 'utility', 'wardrobe', 'garage'],
    group: 'Розетки',
  },
  {
    id: 'sockets_usb',
    question: 'Розеток с USB',
    type: 'number',
    unit: 'шт',
    min: 0,
    max: 10,
    applicableTo: ['living', 'bedroom', 'bedroom2', 'childroom', 'study', 'kitchen'],
    group: 'Розетки',
  },
  {
    id: 'sockets_outside',
    question: 'Розеток на улице/балконе',
    type: 'number',
    unit: 'шт',
    min: 0,
    max: 5,
    applicableTo: ['balcony', 'loggia', 'garage', 'utility'],
    group: 'Розетки',
  },

  // ===== КУХНЯ =====
  {
    id: 'has_refrigerator',
    question: 'Холодильник?',
    type: 'boolean',
    applicableTo: ['kitchen', 'kitchenette', 'utility'],
    group: 'Техника',
  },
  {
    id: 'has_freezer',
    question: 'Морозильник?',
    type: 'boolean',
    applicableTo: ['kitchen', 'kitchenette', 'utility'],
    group: 'Техника',
  },
  {
    id: 'has_microwave',
    question: 'Микроволновка?',
    type: 'boolean',
    applicableTo: ['kitchen', 'kitchenette'],
    group: 'Техника',
  },
  {
    id: 'has_kettle',
    question: 'Электрочайник?',
    type: 'boolean',
    applicableTo: ['kitchen', 'kitchenette'],
    group: 'Техника',
  },
  {
    id: 'has_coffee_machine',
    question: 'Кофемашина?',
    type: 'boolean',
    applicableTo: ['kitchen', 'kitchenette'],
    group: 'Техника',
  },
  {
    id: 'has_toaster',
    question: 'Тостер/гриль?',
    type: 'boolean',
    applicableTo: ['kitchen'],
    group: 'Техника',
  },
  {
    id: 'has_blender',
    question: 'Блендер/миксер?',
    type: 'boolean',
    applicableTo: ['kitchen'],
    group: 'Техника',
  },
  {
    id: 'has_range_hood',
    question: 'Вытяжка?',
    type: 'boolean',
    applicableTo: ['kitchen'],
    group: 'Техника',
  },

  // ===== ПЛИТА (глобально, но указываем комнату) =====
  {
    id: 'has_stove',
    question: 'Плита/варочная?',
    type: 'boolean',
    applicableTo: ['kitchen'],
    group: 'Техника',
  },

  // ===== ЖИЛЫЕ КОМНАТЫ =====
  {
    id: 'tv_count',
    question: 'Телевизоров',
    type: 'number',
    unit: 'шт',
    min: 0,
    max: 5,
    applicableTo: ['living', 'bedroom', 'bedroom2', 'childroom', 'study'],
    group: 'Техника',
  },
  {
    id: 'computer_count',
    question: 'Компьютеров/ноутбуков',
    type: 'number',
    unit: 'шт',
    min: 0,
    max: 5,
    applicableTo: ['study', 'bedroom', 'bedroom2', 'childroom', 'living'],
    group: 'Техника',
  },
  {
    id: 'has_game_console',
    question: 'Игровая приставка?',
    type: 'boolean',
    applicableTo: ['living', 'bedroom', 'bedroom2', 'childroom'],
    group: 'Техника',
  },
  {
    id: 'has_ac_socket',
    question: 'Розетка для кондиционера?',
    type: 'boolean',
    applicableTo: ['living', 'bedroom', 'bedroom2', 'childroom', 'study'],
    group: 'Техника',
  },
  {
    id: 'has_heater',
    question: 'Обогреватель/конвектор?',
    type: 'boolean',
    applicableTo: ['living', 'bedroom', 'bedroom2', 'childroom', 'study', 'hallway', 'corridor', 'balcony', 'loggia'],
    group: 'Отопление',
  },

  // ===== ВАННАЯ/САНУЗЕЛ =====
  {
    id: 'has_washing_machine',
    question: 'Стиральная машина?',
    type: 'boolean',
    applicableTo: ['bathroom', 'toilet', 'combined', 'utility'],
    group: 'Техника',
  },
  {
    id: 'has_towel_dryer',
    question: 'Полотенцесушитель?',
    type: 'boolean',
    applicableTo: ['bathroom', 'combined'],
    group: 'Техника',
  },
  {
    id: 'has_warm_floor',
    question: 'Тёплый пол?',
    type: 'boolean',
    applicableTo: ['bathroom', 'combined', 'toilet', 'hallway', 'balcony', 'loggia'],
    group: 'Отопление',
  },
  {
    id: 'warm_floor_area',
    question: 'Площадь тёплого пола',
    type: 'number',
    unit: 'м²',
    min: 0,
    max: 20,
    applicableTo: ['bathroom', 'combined', 'toilet', 'hallway', 'balcony', 'loggia'],
    group: 'Отопление',
  },
  {
    id: 'water_heater',
    question: 'Водонагреватель',
    type: 'select',
    options: [
      { value: 'none', label: 'Нет' },
      { value: 'storage', label: 'Накопительный' },
      { value: 'flow', label: 'Проточный' },
    ],
    applicableTo: ['bathroom', 'combined', 'utility'],
    group: 'Водонагрев',
  },
  {
    id: 'has_bidetry',
    question: 'Гигиенический душ/бидетта?',
    type: 'boolean',
    applicableTo: ['bathroom', 'toilet', 'combined'],
    group: 'Техника',
  },
  {
    id: 'has_hairdryer',
    question: 'Фен/плойка?',
    type: 'boolean',
    applicableTo: ['bathroom', 'combined'],
    group: 'Техника',
  },

  // ===== КОРИДОР/ПРИХОЖАЯ =====
  {
    id: 'has_doorbell',
    question: 'Звонок/видеодомофон?',
    type: 'boolean',
    applicableTo: ['hallway'],
    group: 'Безопасность',
  },
  {
    id: 'has_intercom',
    question: 'Домофон/видеонаблюдение?',
    type: 'boolean',
    applicableTo: ['hallway'],
    group: 'Безопасность',
  },

  // ===== ГАРАЖ =====
  {
    id: 'has_car_charger',
    question: 'Зарядка электромобиля?',
    type: 'boolean',
    applicableTo: ['garage'],
    group: 'Авто',
  },
  {
    id: 'has_auto_gate',
    question: 'Автоматические ворота?',
    type: 'boolean',
    applicableTo: ['garage'],
    group: 'Авто',
  },
  {
    id: 'has_garage_heater',
    question: 'Обогрев гаража?',
    type: 'boolean',
    applicableTo: ['garage'],
    group: 'Отопление',
  },

  // ===== САУНА =====
  {
    id: 'sauna_heater_power',
    question: 'Мощность печи сауны',
    type: 'select',
    options: [
      { value: 4000, label: '4 кВт (маленькая)' },
      { value: 6000, label: '6 кВт (标准)' },
      { value: 8000, label: '8 кВт (большая)' },
      { value: 10000, label: '10 кВт' },
    ],
    applicableTo: ['sauna'],
    group: 'Сауна',
  },

  // ===== БАЛКОН/ЛОДЖИЯ =====
  {
    id: 'has_glazing',
    question: 'Остеклён?',
    type: 'boolean',
    applicableTo: ['balcony', 'loggia'],
    group: 'Балкон',
  },
  {
    id: 'has_fridge_outside',
    question: 'Холодильник/морозилка?',
    type: 'boolean',
    applicableTo: ['balcony', 'loggia'],
    group: 'Техника',
  },

  // ===== ХОЗЯЙСТВЕННЫЕ =====
  {
    id: 'has_pump',
    question: 'Насос (скважина)?',
    type: 'boolean',
    applicableTo: ['utility'],
    group: 'Насос',
  },
  {
    id: 'has_boiler',
    question: 'Котёл/бойлер?',
    type: 'boolean',
    applicableTo: ['utility'],
    group: 'Отопление',
  },
];

// ===== ГЛОБАЛЬНОЕ ОБОРУДОВАНИЕ (по одному экземпляру на объект) =====

export interface GlobalEquipQuestion {
  id: string;
  question: string;
  powerWatts: number;
  applicableTo: ('apartment' | 'house')[];
  roomHint?: string;
  options?: { value: string | number; label: string }[];
}

export const globalEquipQuestions: GlobalEquipQuestion[] = [
  {
    id: 'stove_type',
    question: 'Плита/варочная панель',
    powerWatts: DEFAULT_POWER.inductionCooktop,
    applicableTo: ['apartment', 'house'],
    options: [
      { value: 'none', label: 'Нет / Газ' },
      { value: 'electric', label: 'Электрическая' },
      { value: 'induction', label: 'Индукционная' },
    ],
  },
  {
    id: 'refrigerator_count',
    question: 'Холодильников',
    powerWatts: DEFAULT_POWER.refrigerator,
    applicableTo: ['apartment', 'house'],
  },
  {
    id: 'freezer_count',
    question: 'Морозильников',
    powerWatts: DEFAULT_POWER.freezer,
    applicableTo: ['apartment', 'house'],
  },
  {
    id: 'washing_machine_count',
    question: 'Стиральных машин',
    powerWatts: DEFAULT_POWER.washingMachine,
    applicableTo: ['apartment', 'house'],
  },
  {
    id: 'dryer_count',
    question: 'Сушильных машин',
    powerWatts: DEFAULT_POWER.dryer,
    applicableTo: ['apartment', 'house'],
  },
  {
    id: 'dishwasher_count',
    question: 'Посудомоечных машин',
    powerWatts: DEFAULT_POWER.dishwasher,
    applicableTo: ['apartment', 'house'],
  },
  {
    id: 'ac_count',
    question: 'Кондиционеров (сплит-систем)',
    powerWatts: DEFAULT_POWER.airConditioner,
    applicableTo: ['apartment', 'house'],
  },
  {
    id: 'ev_charger',
    question: 'Зарядка электромобиля',
    powerWatts: DEFAULT_POWER.evCharger,
    applicableTo: ['house'],
  },
  {
    id: 'pool_heater',
    question: 'Подогрев бассейна',
    powerWatts: DEFAULT_POWER.poolHeater,
    applicableTo: ['house'],
  },
];

// ===== СЕКЦИИ ДЛЯ UI =====

export const infoSections = [
  { id: 'property', title: 'Объект', icon: 'Home' },
  { id: 'residents', title: 'Жильцы', icon: 'Users' },
  { id: 'power', title: 'Мощность', icon: 'Zap' },
  { id: 'house', title: 'Дом', icon: 'Building2' },
  { id: 'security', title: 'Безопасность', icon: 'Shield' },
  { id: 'reserve', title: 'Резерв', icon: 'Battery' },
];