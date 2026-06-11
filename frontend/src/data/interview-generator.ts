// Генератор тестовых данных для помещений
// Используется для быстрого тестирования расчётов

// Генерирует типовые ответы для комнаты по её типу
export function generateDefaultRoomAnswers(roomType: string): Record<string, any> {
  const answers: Record<string, any> = {};

  switch (roomType) {
    case 'kitchen':
      answers.room_area = 15;
      answers.lighting_type = 'central';
      answers.lighting_count = 4;
      answers.sockets_16a = 6;
      answers.sockets_usb = 2;
      answers.has_refrigerator = true;
      answers.has_microwave = true;
      answers.has_kettle = true;
      answers.has_coffee_machine = true;
      answers.has_range_hood = true;
      answers.has_stove = true;
      break;

    case 'living':
      answers.room_area = 25;
      answers.lighting_type = 'central';
      answers.lighting_count = 3;
      answers.led_strip_meters = 10;
      answers.sockets_16a = 8;
      answers.sockets_usb = 4;
      answers.tv_count = 2;
      answers.has_ac_socket = true;
      answers.has_heater = false;
      break;

    case 'bedroom':
    case 'bedroom2':
      answers.room_area = 18;
      answers.lighting_type = 'central';
      answers.lighting_count = 2;
      answers.sockets_16a = 6;
      answers.sockets_usb = 4;
      answers.tv_count = 1;
      answers.computer_count = 1;
      answers.has_ac_socket = true;
      break;

    case 'childroom':
      answers.room_area = 16;
      answers.lighting_type = 'central';
      answers.lighting_count = 4;
      answers.led_strip_meters = 8;
      answers.sockets_16a = 8;
      answers.sockets_usb = 6;
      answers.tv_count = 1;
      answers.computer_count = 1;
      answers.has_game_console = true;
      answers.has_ac_socket = true;
      break;

    case 'bathroom':
      answers.room_area = 8;
      answers.lighting_type = 'central';
      answers.lighting_count = 2;
      answers.sockets_16a = 2;
      answers.has_washing_machine = true;
      answers.has_towel_dryer = true;
      answers.has_warm_floor = true;
      answers.warm_floor_area = 6;
      answers.water_heater = 'storage'; // накопительный
      answers.has_bidetry = true;
      answers.has_hairdryer = true;
      break;

    case 'toilet':
      answers.room_area = 4;
      answers.lighting_type = 'spots';
      answers.lighting_count = 1;
      answers.sockets_16a = 1;
      answers.has_bidetry = true;
      break;

    case 'combined':
      answers.room_area = 10;
      answers.lighting_type = 'central';
      answers.lighting_count = 3;
      answers.sockets_16a = 4;
      answers.has_washing_machine = true;
      answers.has_towel_dryer = true;
      answers.has_warm_floor = true;
      answers.warm_floor_area = 8;
      answers.water_heater = 'flow'; // проточный
      answers.has_bidetry = true;
      break;

    case 'hallway':
      answers.room_area = 8;
      answers.lighting_type = 'spots';
      answers.lighting_count = 4;
      answers.has_night_lights = true;
      answers.sockets_16a = 2;
      answers.has_doorbell = true;
      answers.has_intercom = true;
      break;

    case 'corridor':
      answers.room_area = 6;
      answers.lighting_type = 'spots';
      answers.lighting_count = 3;
      answers.has_night_lights = true;
      answers.sockets_16a = 1;
      break;

    case 'study':
      answers.room_area = 14;
      answers.lighting_type = 'central';
      answers.lighting_count = 3;
      answers.led_strip_meters = 5;
      answers.sockets_16a = 10;
      answers.sockets_usb = 4;
      answers.computer_count = 2;
      answers.tv_count = 1;
      answers.has_ac_socket = true;
      break;

    case 'kitchenette':
      answers.room_area = 10;
      answers.lighting_type = 'central';
      answers.lighting_count = 2;
      answers.sockets_16a = 4;
      answers.sockets_usb = 2;
      answers.has_refrigerator = true;
      answers.has_microwave = true;
      answers.has_kettle = true;
      break;

    case 'balcony':
      answers.room_area = 6;
      answers.lighting_type = 'spots';
      answers.lighting_count = 1;
      answers.led_strip_meters = 4;
      answers.sockets_16a = 2;
      answers.sockets_outside = 1;
      answers.has_glazing = true;
      break;

    case 'loggia':
      answers.room_area = 8;
      answers.lighting_type = 'led_strip';
      answers.led_strip_meters = 6;
      answers.sockets_16a = 2;
      answers.sockets_outside = 1;
      answers.has_glazing = true;
      break;

    case 'garage':
      answers.room_area = 30;
      answers.lighting_type = 'central';
      answers.lighting_count = 4;
      answers.sockets_16a = 4;
      answers.sockets_outside = 2;
      answers.has_car_charger = true;
      answers.has_auto_gate = true;
      answers.has_garage_heater = true;
      break;

    case 'utility':
      answers.room_area = 12;
      answers.lighting_type = 'central';
      answers.lighting_count = 2;
      answers.sockets_16a = 4;
      answers.has_refrigerator = true;
      answers.has_freezer = true;
      answers.has_pump = true;
      answers.water_heater = 'storage';
      break;

    case 'sauna':
      answers.room_area = 10;
      answers.lighting_type = 'spots';
      answers.lighting_count = 3;
      answers.sockets_16a = 3;
      answers.sauna_heater_power = 6000;
      break;

    case 'wardrobe':
      answers.room_area = 6;
      answers.lighting_type = 'spots';
      answers.lighting_count = 2;
      answers.sockets_16a = 1;
      break;

    case 'storage':
      answers.room_area = 5;
      answers.lighting_type = 'spots';
      answers.lighting_count = 1;
      answers.sockets_16a = 1;
      break;

    default:
      answers.room_area = 15;
      answers.lighting_type = 'central';
      answers.lighting_count = 3;
      answers.sockets_16a = 4;
  }

  return answers;
}

// Типовой набор комнат для квартиры
export const TYPICAL_APARTMENT_ROOMS = [
  { name: 'Кухня', type: 'kitchen' },
  { name: 'Гостиная', type: 'living' },
  { name: 'Спальня', type: 'bedroom' },
  { name: 'Детская', type: 'childroom' },
  { name: 'Ванная', type: 'bathroom' },
  { name: 'Туалет', type: 'toilet' },
  { name: 'Прихожая', type: 'hallway' },
  { name: 'Балкон', type: 'balcony' },
];

// Типовой набор комнат для дома
export const TYPICAL_HOUSE_ROOMS = [
  { name: 'Кухня', type: 'kitchen' },
  { name: 'Гостиная', type: 'living' },
  { name: 'Спальня 1', type: 'bedroom' },
  { name: 'Спальня 2', type: 'bedroom2' },
  { name: 'Кабинет', type: 'study' },
  { name: 'Ванная', type: 'bathroom' },
  { name: 'С/у совмещённый', type: 'combined' },
  { name: 'Прихожая', type: 'hallway' },
  { name: 'Котельная', type: 'utility' },
  { name: 'Гараж', type: 'garage' },
];

// Генерирует комнаты с типовыми данными
export function generateTypicalRooms(propertyType: 'apartment' | 'house'): Array<{
  id: string;
  name: string;
  type: string;
  answers: Record<string, any>;
}> {
  const roomTemplates = propertyType === 'apartment' ? TYPICAL_APARTMENT_ROOMS : TYPICAL_HOUSE_ROOMS;

  return roomTemplates.map(template => ({
    id: crypto.randomUUID(),
    name: template.name,
    type: template.type,
    answers: generateDefaultRoomAnswers(template.type),
  }));
}

// contract_power, reserve_power, phases — НЕ заполняем, берём из другого блока
export function generateTypicalInfo(propertyType: 'apartment' | 'house'): Record<string, any> {
  if (propertyType === 'apartment') {
    return {
      total_area: 78,
      residents: 3,
      apartment_floor: 5,
      apartment_total_floors: 9,
      cctv_cameras: 2,
      alarm_system: true,
    };
  } else {
    return {
      total_area: 180,
      residents: 4,
      house_floors: 2,
      has_basement: true,
      has_garage: true,
      has_well: true,
      cctv_cameras: 4,
      alarm_system: true,
    };
  }
}

// Генерирует типовые данные для глобального оборудования
export function generateTypicalGlobalEquipment(): Record<string, { placed: boolean; count?: number }> {
  return {
    stove_type: { placed: true },  // электрическая плита
    refrigerator_count: { placed: true, count: 1 },
    washing_machine_count: { placed: true, count: 1 },
    dishwasher_count: { placed: true, count: 1 },
    ac_count: { placed: true, count: 3 },
  };
}

// Формирует полные типовые данные для интервью
export function generateTypicalInterviewData(propertyType: 'apartment' | 'house'): {
  propertyType: 'apartment' | 'house';
  info: Record<string, any>;
  rooms: Array<{
    id: string;
    name: string;
    type: string;
    answers: Record<string, any>;
  }>;
  globalEquipment: Record<string, { placed: boolean; count?: number }>;
} {
  return {
    propertyType,
    info: generateTypicalInfo(propertyType),
    rooms: generateTypicalRooms(propertyType),
    globalEquipment: generateTypicalGlobalEquipment(),
  };
}