/**
 * Calculation utilities for electrical load calculation.
 *
 * Note: This logic should stay in sync with backend calculation in report_generator.py
 * TODO: Extract to shared package for both frontend and backend
 */

import type { CustomEquipment } from '../data/interview-types';

// Types (duplicated here to avoid circular imports)
type PropertyType = 'apartment' | 'house';

interface RoomAnswer {
  [key: string]: unknown;
}

interface Room {
  id: string;
  name: string;
  type: string;
  answers?: RoomAnswer;
  customEquipment?: CustomEquipment[];
}

interface Floor {
  id: string;
  name: string;
  rooms: Room[];
}

interface InterviewData {
  propertyType: PropertyType;
  info: Record<string, unknown>;
  floors: Floor[];
  globalEquipment: Record<string, { placed: boolean; count?: number; roomId?: string }>;
  customGlobalEquipment?: CustomEquipment[];
}

interface CircuitLine {
  name: string;
  type: string;
  power: number;
  current: number;
  phases: number;
  cableSection: number;
  breakerAmps: number;
  breakerType: 'B' | 'C' | 'D';
  rcdMa?: number;
}

interface CableRecommendation {
  line: string;
  section: number;
  reason: string;
}

interface CalculationResult {
  installedPower: number;
  calculatedPower: number;
  fullPower: number;
  current: number;
  phases: number;
  breakdown: Record<string, number>;
  recommendations: string[];
  circuits: CircuitLine[];
  cableRecommendations: CableRecommendation[];
  requiresThreePhase: string[];
}

// Constants
const THREE_PHASE_POWER_THRESHOLD = 7000; // 7 kW - threshold for three-phase requirement

// Default power values (Watts)
export const DEFAULT_POWER = {
  // Lighting
  lightingCentral: 200,       // Central/fixture lighting
  lightingSpots: 50,          // Per spot light
  ledStripPerMeter: 10,       // LED strip per meter

  // Sockets
  socket16a: 300,             // Standard socket (16A)
  socketUsb: 30,              // USB socket

  // Kitchen
  microwave: 1200,
  kettle: 2000,
  rangeHood: 200,
  coffeeMachine: 1500,
  refrigerator: 150,
  freezer: 200,

  // Bathroom
  towelDryer: 300,
  warmFloorPerSqm: 120,       // Per sqm of warm floor
  waterHeaterStorage: 1500,   // Водонагреватель накопительный
  waterHeaterFlow: 8000,     // Водонагреватель проточный

  // Rooms
  tv: 100,
  computer: 300,
  heater: 1500,
  washingMachine: 1500,

  // House
  gateMotor: 100,
  evCharger: 7000,
  pump: 500,

  // Stoves
  inductionCooktop: 7000,
  electricOven: 4000,
};

// Demand coefficients per ПУЭ
export const DEMAND_COEFFICIENTS = {
  lighting: 0.9,
  socketCoefficient: (socketCount: number) =>
    socketCount > 20 ? 0.4 : socketCount > 10 ? 0.5 : 0.1,
  kitchenAppliances: 0.8,
  waterHeater: 0.8,
  cosPhi: 0.9,
};

interface CircuitLine {
  name: string;
  type: string;
  power: number;
  current: number;
  phases: number;
  cableSection: number;
  breakerAmps: number;
  breakerType: 'B' | 'C' | 'D';
  rcdMa?: number;
}

interface CableRecommendation {
  line: string;
  section: number;
  reason: string;
}

function requiresThreePhaseDevice(powerWatts: number): boolean {
  return powerWatts >= THREE_PHASE_POWER_THRESHOLD;
}

function getEquipLabel(id: string): string {
  const labels: Record<string, string> = {
    stove_type: 'Плита/варочная',
    ev_charger: 'ЭЗУ для авто',
    pool_heater: 'Подогрев бассейна',
    warm_floor_global: 'Тёплый пол',
  };
  return labels[id] || id;
}

function selectCableSection(current: number, type: 'lighting' | 'sockets' | 'fixed' | 'high'): number {
  const maxCurrent = Math.max(current, 10); // Минимум 10A для сечения

  if (type === 'lighting') {
    // Освещение: минимум 1.5 мм², оптимально 2.5 мм²
    if (maxCurrent <= 16) return 1.5;
    if (maxCurrent <= 25) return 2.5;
    return 4;
  }

  if (type === 'sockets') {
    // Розетки: минимум 2.5 мм² (ПУЭ п.7.1.37)
    if (maxCurrent <= 16) return 2.5;
    if (maxCurrent <= 25) return 2.5;
    if (maxCurrent <= 32) return 4;
    return 6;
  }

  if (type === 'fixed' || type === 'high') {
    // Стационарные потребители
    if (maxCurrent <= 16) return 2.5;
    if (maxCurrent <= 25) return 4;
    if (maxCurrent <= 32) return 6;
    if (maxCurrent <= 40) return 10;
    if (maxCurrent <= 50) return 10;
    return 16;
  }

  return 2.5;
}

function selectBreaker(current: number, type: 'B' | 'C' | 'D'): { amps: number; type: string } {
  const maxCurrent = Math.max(current, 5);

  let breaker = 10;
  if (maxCurrent <= 8) breaker = 10;
  else if (maxCurrent <= 13) breaker = 16;
  else if (maxCurrent <= 18) breaker = 20;
  else if (maxCurrent <= 25) breaker = 25;
  else if (maxCurrent <= 32) breaker = 32;
  else if (maxCurrent <= 40) breaker = 40;
  else if (maxCurrent <= 50) breaker = 50;
  else if (maxCurrent <= 63) breaker = 63;
  else {
    breaker = 80; // для больших токов
  }

  return { amps: breaker, type };
}

export function calculateLoad(data: InterviewData): CalculationResult {
  const { info, floors, globalEquipment } = data;
  const breakdown: Record<string, number> = {
    lighting: 0,
    sockets: 0,
    kitchen: 0,
    rooms: 0,
    bathroom: 0,
    special: 0,
    house: 0,
  };

  // Get global equipment questions (need to import from interview-questions or define inline)
  const globalEquipQuestions = [
    { id: 'stove_type', powerWatts: 7000 },
    { id: 'ev_charger', powerWatts: 7000 },
    { id: 'pool_heater', powerWatts: 3000 },
    { id: 'warm_floor_global', powerWatts: 1500 },
    { id: 'dishwasher_count', powerWatts: 1500 },
    { id: 'refrigerator_count', powerWatts: 150 },
    { id: 'ac_count', powerWatts: 2000 },
    { id: 'washing_machine_count', powerWatts: 1500 },
  ];

  // Global equipment (only selected)
  for (const [id, equipDataRaw] of Object.entries(globalEquipment)) {
    const equipData = equipDataRaw as { placed: boolean; count?: number };
    if (!equipData.placed) continue;

    const q = globalEquipQuestions.find(q => q.id === id);
    if (!q) continue;

    if (id.endsWith('_count')) {
      const count = (equipData as any).count ?? (info[id] as number) ?? 1;
      if (count > 0) {
        if (id === 'stove_type') {
          // Skip, handled separately
        } else if (id.includes('kitchen') || id === 'refrigerator_count') {
          breakdown.kitchen += q.powerWatts * count;
        } else if (id.includes('washing') || id.includes('bathroom')) {
          breakdown.bathroom += q.powerWatts * count;
        } else if (id === 'ac_count') {
          breakdown.rooms += q.powerWatts * count;
        } else {
          breakdown.rooms += q.powerWatts * count;
        }
      }
      continue;
    }

    if (id === 'stove_type') {
      breakdown.kitchen += info['stove_type'] === 'induction'
        ? DEFAULT_POWER.inductionCooktop
        : info['stove_type'] === 'electric'
          ? DEFAULT_POWER.electricOven
          : 0;
    } else if (id === 'ev_charger') {
      breakdown.house += q.powerWatts;
    } else if (id === 'pool_heater') {
      breakdown.house += q.powerWatts;
    } else if (id === 'warm_floor_global') {
      breakdown.bathroom += q.powerWatts;
    } else {
      if (id.includes('kitchen')) {
        breakdown.kitchen += q.powerWatts;
      } else if (id.includes('bathroom') || id.includes('washing')) {
        breakdown.bathroom += q.powerWatts;
      } else {
        breakdown.rooms += q.powerWatts;
      }
    }
  }

  // Global custom equipment
  const customGlobalEquip = data.customGlobalEquipment || [];
  for (const equip of customGlobalEquip) {
    if (!equip.name || !equip.powerKw) continue;
    const powerWatts = equip.powerKw * 1000;
    if (equip.isFixed) {
      breakdown.rooms += powerWatts;
    } else {
      breakdown.sockets += powerWatts;
    }
    if (powerWatts >= THREE_PHASE_POWER_THRESHOLD) {
      // Will add to requiresThreePhase later
    }
  }

  // Room-by-room calculation
  for (const floor of floors) {
    for (const room of floor.rooms) {
      const a = room.answers || {};

      // Lighting
      const lightingType = a['lighting_type'] as string;
      const spots = (a['lighting_count'] as number) || 0;
      const ledMeters = (a['led_strip_meters'] as number) || 0;

      if (lightingType === 'central' || lightingType === 'mixed') {
        breakdown.lighting += DEFAULT_POWER.lightingCentral;
      }
      if (spots > 0) {
        breakdown.lighting += spots * DEFAULT_POWER.lightingSpots;
      }
      if (ledMeters > 0) {
        breakdown.lighting += ledMeters * DEFAULT_POWER.ledStripPerMeter;
      }

      const sockets = (a['sockets_16a'] as number) || 0;
      breakdown.sockets += sockets * DEFAULT_POWER.socket16a;
      const usbSockets = (a['sockets_usb'] as number) || 0;
      breakdown.sockets += usbSockets * DEFAULT_POWER.socketUsb;

      // Kitchen appliances
      if (room.type === 'kitchen' || room.type === 'kitchenette') {
        if (a['has_microwave']) breakdown.kitchen += DEFAULT_POWER.microwave;
        if (a['has_kettle']) breakdown.kitchen += DEFAULT_POWER.kettle;
        if (a['has_range_hood']) breakdown.kitchen += DEFAULT_POWER.rangeHood;
        if (a['has_coffee_machine']) breakdown.kitchen += DEFAULT_POWER.coffeeMachine;
      }

      if (['living', 'bedroom', 'bedroom2', 'childroom', 'study'].includes(room.type)) {
        const tvCount = (a['tv_count'] as number) || 0;
        breakdown.rooms += tvCount * DEFAULT_POWER.tv;
        if (a['has_heater']) breakdown.rooms += DEFAULT_POWER.heater;
        const compCount = (a['computer_count'] as number) || 0;
        breakdown.rooms += compCount * DEFAULT_POWER.computer;
      }

      if (room.type === 'bathroom' || room.type === 'toilet' || room.type === 'combined') {
        if (a['has_towel_dryer']) breakdown.bathroom += DEFAULT_POWER.towelDryer;
        if (a['has_warm_floor']) {
          const area = (a['warm_floor_area'] as number) || 0;
          breakdown.bathroom += area * DEFAULT_POWER.warmFloorPerSqm;
        }
        // Водонагреватель (новый формат: water_heater = 'storage'|'flow')
        const heaterType = a['water_heater'] as string;
        if (heaterType === 'storage') {
          breakdown.bathroom += DEFAULT_POWER.waterHeaterStorage;
        } else if (heaterType === 'flow') {
          breakdown.bathroom += DEFAULT_POWER.waterHeaterFlow;
        }
      }

      if (room.type === 'garage') {
        if (a['has_auto_gate']) breakdown.house += DEFAULT_POWER.gateMotor;
        if (a['has_car_charger']) breakdown.house += DEFAULT_POWER.evCharger;
        if (a['has_garage_heater']) breakdown.rooms += DEFAULT_POWER.heater;
      }

      if (room.type === 'balcony' || room.type === 'loggia') {
        const outsideSockets = (a['sockets_outside'] as number) || 0;
        breakdown.sockets += outsideSockets * DEFAULT_POWER.socket16a;
        if (a['has_heater']) breakdown.rooms += DEFAULT_POWER.heater;
      }

      if (room.type === 'wardrobe' || room.type === 'storage') {
        const ledMetersWardrobe = (a['led_strip_meters'] as number) || 0;
        breakdown.lighting += ledMetersWardrobe * DEFAULT_POWER.ledStripPerMeter;
      }

      if (room.type === 'utility') {
        if (a['has_pump']) breakdown.house += DEFAULT_POWER.pump;
        if (a['has_washing_machine']) breakdown.bathroom += DEFAULT_POWER.washingMachine;
        if (a['has_refrigerator']) breakdown.kitchen += DEFAULT_POWER.refrigerator;
        if (a['has_freezer']) breakdown.kitchen += DEFAULT_POWER.freezer;
        // Водонагреватель (новый формат: water_heater = 'storage'|'flow')
        const heaterType = a['water_heater'] as string;
        if (heaterType === 'storage') {
          breakdown.bathroom += DEFAULT_POWER.waterHeaterStorage;
        } else if (heaterType === 'flow') {
          breakdown.bathroom += DEFAULT_POWER.waterHeaterFlow;
        }
      }

      if (room.type === 'sauna') {
        const saunaPower = (a['sauna_heater_power'] as number) || 0;
        if (saunaPower > 0) breakdown.house += saunaPower;
      }

      // Custom equipment
      const customEquip = room.customEquipment || [];
      for (const equip of customEquip) {
        if (!equip.name || !equip.powerKw) continue;
        const powerWatts = equip.powerKw * 1000;
        if (equip.isFixed) {
          breakdown.rooms += powerWatts;
        } else {
          breakdown.sockets += powerWatts;
        }
      }
    }
  }

  // Security
  if (info['cctv_cameras']) {
    breakdown.special += (info['cctv_cameras'] as number) * 10;
  }
  if (info['alarm_system']) breakdown.special += 50;

  let installedPower =
    breakdown.lighting +
    breakdown.sockets +
    breakdown.kitchen +
    breakdown.rooms +
    breakdown.bathroom +
    breakdown.special +
    breakdown.house;

  // Socket coefficient
  const socketCount = floors.reduce((sum: number, f: Floor) =>
    sum + f.rooms.reduce((s: number, r: Room) => {
      const sockets = (r.answers?.['sockets_16a'] as number) || 0;
      const usbSockets = (r.answers?.['sockets_usb'] as number) || 0;
      return s + sockets + usbSockets;
    }, 0), 0
  );
  const socketCoeff = DEMAND_COEFFICIENTS.socketCoefficient(socketCount);

  const calculatedPower =
    breakdown.lighting * DEMAND_COEFFICIENTS.lighting +
    breakdown.sockets * socketCoeff +
    breakdown.kitchen * DEMAND_COEFFICIENTS.kitchenAppliances +
    breakdown.rooms * 0.5 +
    breakdown.bathroom * DEMAND_COEFFICIENTS.waterHeater +
    breakdown.special;

  const cosPhi = DEMAND_COEFFICIENTS.cosPhi;
  const fullPower = calculatedPower / cosPhi;

  // Reserve
  const reservePercent = (info['reserve_power'] as number) || 15;
  const finalPower = fullPower * (1 + reservePercent / 100);

  // Three-phase determination
  const requiresThreePhase: string[] = [];

  for (const [id, equipData] of Object.entries(globalEquipment)) {
    if (!equipData.placed) continue;
    const q = globalEquipQuestions.find(q => q.id === id);
    if (!q) continue;
    let power = q.powerWatts;
    if (id.endsWith('_count')) {
      const count = (equipData as any).count ?? (info[id] as number) ?? 1;
      power = q.powerWatts * count;
    }
    if (requiresThreePhaseDevice(power)) {
      requiresThreePhase.push(getEquipLabel(id));
    }
  }

  if (info['stove_type'] === 'induction' && requiresThreePhaseDevice(DEFAULT_POWER.inductionCooktop)) {
    if (!requiresThreePhase.includes('Индукционная плита')) {
      requiresThreePhase.push('Индукционная плита (≥7 кВт)');
    }
  }

  for (const floor of floors) {
    for (const room of floor.rooms) {
      const customEquip = room.customEquipment || [];
      for (const equip of customEquip) {
        if (!equip.name || !equip.powerKw) continue;
        const powerWatts = equip.powerKw * 1000;
        if (powerWatts >= THREE_PHASE_POWER_THRESHOLD) {
          const label = `Прочее в "${room.name}" (${equip.name}, ${equip.powerKw} кВт)`;
          if (!requiresThreePhase.includes(label)) {
            requiresThreePhase.push(label);
          }
        }
      }
    }
  }

  for (const equip of customGlobalEquip) {
    if (!equip.name || !equip.powerKw) continue;
    const powerWatts = equip.powerKw * 1000;
    if (powerWatts >= THREE_PHASE_POWER_THRESHOLD) {
      const label = `Прочее глобально: ${equip.name} (${equip.powerKw} кВт)`;
      if (!requiresThreePhase.includes(label)) {
        requiresThreePhase.push(label);
      }
    }
  }

  const userPhases = info['phases'];
  let phases: number;
  if (userPhases === 'three') {
    phases = 3;
  } else if (requiresThreePhase.length > 0) {
    phases = 3;
  } else {
    phases = finalPower > 11 ? 3 : 1;
  }

  const voltage = phases === 3 ? 380 : 220;
  const current = finalPower / (phases === 3 ? Math.sqrt(3) * voltage : voltage);

  // Circuits
  const circuits: CircuitLine[] = [];
  const cableRecommendations: CableRecommendation[] = [];

  if (breakdown.lighting > 0) {
    const lightingCurrent = (breakdown.lighting * DEMAND_COEFFICIENTS.lighting) / voltage;
    const section = selectCableSection(lightingCurrent, 'lighting');
    const breaker = selectBreaker(lightingCurrent, 'B');
    circuits.push({
      name: 'Освещение',
      type: 'lighting',
      power: breakdown.lighting,
      current: Math.round(lightingCurrent * 10) / 10,
      phases: 1,
      cableSection: section,
      breakerAmps: breaker.amps,
      breakerType: breaker.type as 'B' | 'C' | 'D',
    });
    cableRecommendations.push({
      line: 'Линия освещения (220В)',
      section,
      reason: section >= 2.5 ? 'Минимум 2.5 мм² для освещения (ПУЭ)' : '1.5 мм² — минимум для освещения per ПУЭ',
    });
  }

  if (breakdown.sockets > 0) {
    const socketCurrent = (breakdown.sockets * socketCoeff) / voltage;
    const section = selectCableSection(socketCurrent, 'sockets');
    const breaker = selectBreaker(socketCurrent, 'C');
    circuits.push({
      name: 'Розетки',
      type: 'sockets',
      power: breakdown.sockets,
      current: Math.round(socketCurrent * 10) / 10,
      phases: 1,
      cableSection: section,
      breakerAmps: breaker.amps,
      breakerType: breaker.type as 'B' | 'C' | 'D',
      rcdMa: 30,
    });
    cableRecommendations.push({
      line: 'Линия розеток (220В)',
      section,
      reason: 'Розетки: минимум 2.5 мм² per ПУЭ п.7.1.37',
    });
  }

  if (breakdown.kitchen > 0) {
    let isThreePhase = false;
    let kitchenPhases: 1 | 3 = 1;
    let kitchenCurrentCalc = (breakdown.kitchen * DEMAND_COEFFICIENTS.kitchenAppliances) / voltage;

    if (info['stove_type'] === 'induction') {
      isThreePhase = true;
      kitchenPhases = 3;
      kitchenCurrentCalc = DEFAULT_POWER.inductionCooktop / (Math.sqrt(3) * 380);
    } else if (info['stove_type'] === 'electric') {
      kitchenCurrentCalc = DEFAULT_POWER.electricOven / voltage;
    }

    const section = selectCableSection(kitchenCurrentCalc, 'fixed');
    const breaker = selectBreaker(kitchenCurrentCalc, 'C');
    circuits.push({
      name: isThreePhase ? 'Кухня (380В)' : 'Кухня',
      type: 'kitchen',
      power: breakdown.kitchen,
      current: Math.round(kitchenCurrentCalc * 10) / 10,
      phases: kitchenPhases,
      cableSection: section,
      breakerAmps: breaker.amps,
      breakerType: breaker.type as 'B' | 'C' | 'D',
      rcdMa: isThreePhase ? 300 : 30,
    });
    cableRecommendations.push({
      line: isThreePhase ? 'Линия кухни (380В)' : 'Линия кухни (220В)',
      section,
      reason: isThreePhase ? 'Плита ≥7 кВт → трёхфазное подключение per ПУЭ п.1.2.22' : 'Стационарные приёмники кухни: минимум 2.5 мм²',
    });
  }

  if (breakdown.bathroom > 0) {
    const bathroomCurrent = (breakdown.bathroom * DEMAND_COEFFICIENTS.waterHeater) / voltage;
    const section = selectCableSection(bathroomCurrent, 'fixed');
    const breaker = selectBreaker(bathroomCurrent, 'C');
    circuits.push({
      name: 'Санузел',
      type: 'bathroom',
      power: breakdown.bathroom,
      current: Math.round(bathroomCurrent * 10) / 10,
      phases: 1,
      cableSection: section,
      breakerAmps: breaker.amps,
      breakerType: breaker.type as 'B' | 'C' | 'D',
      rcdMa: 30,
    });
    cableRecommendations.push({
      line: 'Линия санузла (220В)',
      section,
      reason: 'Санузел: 2.5 мм² (минимум ПУЭ)',
    });
  }

  if (breakdown.house > 0) {
    const houseCurrent = breakdown.house / voltage;
    const hasEvCharger = (globalEquipment as any)['ev_charger']?.placed;
    const isThreePhase = hasEvCharger && requiresThreePhaseDevice(DEFAULT_POWER.evCharger);
    const section = selectCableSection(houseCurrent, 'fixed');
    const breaker = selectBreaker(houseCurrent, 'C');
    circuits.push({
      name: isThreePhase ? 'Дом/Участок (380В)' : 'Дом/Участок',
      type: 'fixed',
      power: breakdown.house,
      current: Math.round(houseCurrent * 10) / 10,
      phases: isThreePhase ? 3 : 1,
      cableSection: section,
      breakerAmps: breaker.amps,
      breakerType: breaker.type as 'B' | 'C' | 'D',
      rcdMa: isThreePhase ? 300 : undefined,
    });
    cableRecommendations.push({
      line: isThreePhase ? 'Линия дома/участка (380В)' : 'Линия дома/участка (220В)',
      section,
      reason: isThreePhase ? 'ЭЗУ ≥7 кВт → трёхфазное подключение per ПУЭ п.1.2.22' : 'Стационарные приёмники: минимум 2.5 мм² (ПУЭ)',
    });
  }

  // Recommendations
  const recommendations: string[] = [];

  if (requiresThreePhase.length > 0) {
    recommendations.push(`⚡ Потребители ≥7 кВт требуют трёхфазного питания (380В): ${requiresThreePhase.join(', ')}`);
  }
  if (phases === 1 && finalPower > 8) {
    recommendations.push('Рекомендуется трёхфазная сеть (380В) для текущей нагрузки');
  }
  if (info['stove_type'] === 'induction') {
    recommendations.push('Для индукционной плиты (≥7 кВт): отдельная трёхфазная линия, автомат 32А тип C');
  } else if (info['stove_type'] === 'electric') {
    recommendations.push('Для электроплиты: отдельная линия, автомат 32А, кабель 6 мм²');
  }
  if (breakdown.bathroom > 0) {
    recommendations.push('Обязательно УЗО 30мА для линий санузла (ПУЭ п. 7.1.82)');
  }
  if (breakdown.sockets > 0) {
    recommendations.push('Линии розеток: кабель ВВГнг 3×2.5 мм², автомат 16А тип C, УЗО 30мА');
  }
  const inputBreaker = selectBreaker(current, 'C');
  const inputCable = selectCableSection(current, 'fixed');
  recommendations.push(`Автомат ввода: ${inputBreaker.amps}А (тип ${inputBreaker.type})`);
  recommendations.push(`Кабель ввода: ВВГнг ${inputCable} мм² (медь)`);
  recommendations.push('⚠️ Важно: для розеток минимум 2.5 мм² независимо от расчёта (ПУЭ п.7.1.37)');

  return {
    installedPower: Math.round(installedPower / 1000 * 100) / 100,
    calculatedPower: Math.round(calculatedPower / 1000 * 100) / 100,
    fullPower: Math.round(finalPower / 1000 * 100) / 100,
    current: Math.round(current * 10) / 10,
    phases,
    breakdown: Object.fromEntries(
      Object.entries(breakdown).map(([k, v]) => [k, Math.round(v / 1000 * 100) / 100])
    ),
    recommendations,
    circuits,
    cableRecommendations,
    requiresThreePhase,
  };
}