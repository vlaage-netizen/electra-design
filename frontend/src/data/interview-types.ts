// Типы для нового модуля интервью

import type { RoomQuestion } from './interview-questions';
import { roomQuestions } from './interview-questions';

// ===== КАСТОМНОЕ ОБОРУДОВАНИЕ =====

export interface CustomEquipment {
  id: string;
  name: string;
  powerKw: number;
  isFixed: boolean;  // стационарный или переносной
}

export interface RoomWithAnswers {
  id: string;
  name: string;
  type: string;
  answers: Record<string, any>;
  customEquipment: CustomEquipment[];  // дополнительные приёмники
  geometry?: {
    x: number;
    y: number;
    width: number;
    height: number;
    path?: string;  // SVG path для отображения
  };
}

export interface GlobalEquipmentWithCustom {
  placed: boolean;
  count?: number;
  roomId?: string;
  customEquipment?: CustomEquipment[];  // глобальные дополнительные приёмники
}

// ===== СОСТОЯНИЕ ЗАПОЛНЕНИЯ =====

export type FillStatus = 'empty' | 'partial' | 'complete';

export interface RoomFillState {
  roomId: string;
  status: FillStatus;
  filledFields: number;
  totalFields: number;
}

// ===== ГРУППЫ ВОПРОСОВ =====

export const ROOM_QUESTION_GROUPS = [
  { id: 'lighting', title: 'Освещение', icon: 'Lightbulb' },
  { id: 'sockets', title: 'Розетки', icon: 'Plug' },
  { id: 'equipment', title: 'Техника', icon: 'Tv' },
  { id: 'heating', title: 'Отопление', icon: 'Flame' },
  { id: 'bathroom', title: 'Санузел', icon: 'Droplets' },
  { id: 'custom', title: 'Прочее', icon: 'Plus' },
] as const;

// ===== ЦВЕТА СТАТУСОВ =====

export const STATUS_COLORS = {
  empty: {
    bg: 'bg-gray-100',
    text: 'text-gray-500',
    border: 'border-gray-200',
    dot: 'bg-gray-300',
  },
  partial: {
    bg: 'bg-yellow-50',
    text: 'text-yellow-700',
    border: 'border-yellow-200',
    dot: 'bg-yellow-400',
  },
  complete: {
    bg: 'bg-green-50',
    text: 'text-green-700',
    border: 'border-green-200',
    dot: 'bg-green-500',
  },
} as const;

// ===== РАСЧЁТ СОСТОЯНИЯ ЗАПОЛНЕНИЯ =====

export function calculateRoomFillStatus(
  roomType: string,
  answers: Record<string, any>
): RoomFillState {
  // Получаем все вопросы для типа комнаты
  const roomQuestionsForType = getQuestionsForRoomType(roomType);

  // Фильтруем только значимые поля (не counting-related)
  const significantQuestions = roomQuestionsForType.filter(
    q => q.type === 'boolean' || q.type === 'number' || q.type === 'select'
  );

  let filledFields = 0;

  for (const q of significantQuestions) {
    const value = answers[q.id];
    if (value !== undefined && value !== null && value !== '' && value !== 0) {
      if (q.type === 'boolean' && value === true) filledFields++;
      if (q.type === 'number' && typeof value === 'number' && value > 0) filledFields++;
      if (q.type === 'select' && value) filledFields++;
    }
  }

  // Для базовых полей (розетки, освещение) считаем всегда
  const hasSockets = (answers.sockets_16a as number) > 0 || (answers.sockets_usb as number) > 0;
  const hasLighting = answers.lighting_type && answers.lighting_type !== 'none';

  if (hasSockets) filledFields++;
  if (hasLighting) filledFields++;

  const totalFields = Math.max(significantQuestions.length, 3); // минимум 3 базовых поля

  let status: FillStatus = 'empty';
  if (filledFields === 0) {
    status = 'empty';
  } else if (filledFields >= totalFields * 0.7) {
    status = 'complete';
  } else {
    status = 'partial';
  }

  return {
    roomId: '',
    status,
    filledFields,
    totalFields,
  };
}

// Вспомогательная функция для фильтрации вопросов по типу комнаты
function getQuestionsForRoomType(roomType: string): RoomQuestion[] {
  return roomQuestions.filter((q: RoomQuestion) =>
    q.applicableTo.includes(roomType)
  );
}

// ===== КОНСТАНТЫ МОЩНОСТЕЙ =====

// Дефолтные мощности для кастомного оборудования (Вт)
export const CUSTOM_EQUIPMENT_DEFAULTS = {
  small: 500,      // Мелкая техника (500 Вт)
  medium: 1500,    // Средняя (1.5 кВт)
  large: 3000,     // Крупная (3 кВт)
};

export const CUSTOM_EQUIPMENT_POWER_PRESETS = [
  { value: 0.5, label: '0.5 кВт (мелкая техника)' },
  { value: 1.0, label: '1.0 кВт' },
  { value: 1.5, label: '1.5 кВт (чайник, утюг)' },
  { value: 2.0, label: '2.0 кВт' },
  { value: 3.0, label: '3.0 кВт (обогреватель)' },
  { value: 5.0, label: '5.0 кВт' },
  { value: 7.0, label: '7.0 кВт (требуется 380В)' },
  { value: 10.0, label: '10.0 кВт' },
] as const;
