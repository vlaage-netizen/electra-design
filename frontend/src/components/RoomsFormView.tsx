import { useState, useCallback, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  Lightbulb,
  Plug,
  Tv,
  Flame,
  Droplets,
  Home,
  Edit3,
  Grid3X3,
  Check,
  AlertCircle,
} from 'lucide-react';
import api from '../services/api';
import { ROOM_TYPES, roomQuestions, type RoomQuestion } from '../data/interview-questions';
import { generateTypicalRooms, generateTypicalInfo } from '../data/interview-generator';
import {
  STATUS_COLORS,
  calculateRoomFillStatus,
  type CustomEquipment,
  type RoomWithAnswers,
} from '../data/interview-types';

// ===== PROPS =====

interface RoomsFormViewProps {
  rooms: RoomWithAnswers[];
  globalCustomEquipment: CustomEquipment[];
  propertyInfo: Record<string, any>;
  onRoomsChange: (rooms: RoomWithAnswers[]) => void;
  onGlobalCustomEquipChange: (customEquipment: CustomEquipment[]) => void;
  onInfoChange: (info: Record<string, any>) => void;
  onCalculate: (rooms: RoomWithAnswers[]) => void;
  isCalculating: boolean;
  selectedRoomId?: string;
  onRoomSelect?: (roomId: string) => void;
  floorId?: string;
  buildingId?: string;
  hideCanvas?: boolean;
  hideCalculateButton?: boolean;
}

// ===== ROOM CARD =====

interface RoomCardProps {
  room: RoomWithAnswers;
  isExpanded: boolean;
  onToggle: () => void;
  onUpdate: (room: RoomWithAnswers) => void;
  isSelected: boolean;
  onSelect: () => void;
}

function RoomCard({ room, isExpanded, onToggle, onUpdate, isSelected, onSelect }: RoomCardProps) {
  const fillState = calculateRoomFillStatus(room.type, room.answers);
  const statusColors = STATUS_COLORS[fillState.status];
  const roomType = ROOM_TYPES.find(t => t.id === room.type);

  const handleAnswerUpdate = (questionId: string, value: any) => {
    onUpdate({
      ...room,
      answers: { ...room.answers, [questionId]: value },
    });
  };

  const handleCustomEquipAdd = () => {
    const newEquip: CustomEquipment = {
      id: crypto.randomUUID(),
      name: '',
      powerKw: 1.0,
      isFixed: false,
    };
    onUpdate({
      ...room,
      customEquipment: [...(room.customEquipment || []), newEquip],
    });
  };

  const handleCustomEquipUpdate = (id: string, updates: Partial<CustomEquipment>) => {
    onUpdate({
      ...room,
      customEquipment: (room.customEquipment || []).map(e =>
        e.id === id ? { ...e, ...updates } : e
      ),
    });
  };

  const handleCustomEquipDelete = (id: string) => {
    onUpdate({
      ...room,
      customEquipment: (room.customEquipment || []).filter(e => e.id !== id),
    });
  };

  // Получаем вопросы для типа комнаты
  // Если тип не выбран (пустая строка), показываем все вопросы
  const questionsForRoom = roomQuestions.filter(q =>
    !room.type || q.applicableTo.includes(room.type)
  );

  // Группируем вопросы
  const groupedQuestions = questionsForRoom.reduce((acc, q) => {
    const group = q.group || 'Другое';
    if (!acc[group]) acc[group] = [];
    acc[group].push(q);
    return acc;
  }, {} as Record<string, RoomQuestion[]>);

  return (
    <div
      className={`border rounded-xl overflow-hidden transition-all ${
        isSelected ? 'ring-2 ring-blue-500 shadow-lg' : ''
      } ${statusColors.border}`}
    >
      {/* Header */}
      <button
        onClick={() => {
          onToggle();
          onSelect();
        }}
        className={`w-full flex items-center justify-between p-4 ${statusColors.bg} hover:opacity-90 transition-opacity`}
      >
        <div className="flex items-center gap-3">
          {/* Статус */}
          {fillState.status === 'complete' ? (
            <div className="w-7 h-7 rounded-full bg-green-500 flex items-center justify-center">
              <Check size={16} className="text-white" />
            </div>
          ) : fillState.status === 'partial' ? (
            <div className="w-7 h-7 rounded-full bg-yellow-500 flex items-center justify-center">
              <AlertCircle size={16} className="text-white" />
            </div>
          ) : (
            <div className="w-7 h-7 rounded-full bg-gray-300" />
          )}

          {/* Иконка типа */}
          <span className="text-2xl">{roomType?.icon || '🏠'}</span>

          {/* Тип + название */}
          <div className="flex items-center gap-2">
            <select
              value={room.type || ''}
              onChange={(e) => {
                e.stopPropagation();
                onUpdate({ ...room, type: e.target.value });
              }}
              onClick={(e) => e.stopPropagation()}
              className={`px-3 py-1.5 rounded-lg border-2 font-medium text-sm ${
                room.type
                  ? 'bg-white border-orange-300 text-gray-800 cursor-pointer hover:border-orange-400'
                  : 'bg-yellow-50 border-yellow-400 text-yellow-700 cursor-pointer'
              } focus:outline-none focus:ring-2 focus:ring-orange-500`}
            >
              <option value="">Выберите тип...</option>
              {ROOM_TYPES.map((rt) => (
                <option key={rt.id} value={rt.id}>
                  {rt.icon} {rt.name}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={room.name || ''}
              onChange={(e) => onUpdate({ ...room, name: e.target.value })}
              placeholder="Название (необязательно)"
              onClick={(e) => e.stopPropagation()}
              className="px-2 py-1.5 text-sm text-gray-500 bg-transparent border border-transparent hover:border-gray-300 focus:border-blue-500 outline-none rounded"
            />
          </div>
        </div>

        {/* Индикатор статуса + стрелка */}
        <div className="flex items-center gap-2">
          <span className={`text-xs px-2.5 py-1 rounded-full ${statusColors.bg} ${statusColors.text} font-medium`}>
            {fillState.status === 'complete' ? 'Готово' :
             fillState.status === 'partial' ? 'Частично' : 'Пусто'}
          </span>
          {isExpanded ? (
            <ChevronUp size={20} className="text-gray-400" />
          ) : (
            <ChevronDown size={20} className="text-gray-400" />
          )}
        </div>
      </button>

      {/* Content */}
      {isExpanded && (
        <div className="p-5 bg-gray-50 space-y-4 border-t border-gray-200">
          {/* Параметры комнаты */}
          <QuestionGroup
            title="Параметры"
            icon={Home}
            questions={groupedQuestions['Параметры'] || []}
            answers={room.answers}
            onUpdate={handleAnswerUpdate}
            room={room}
          />

          {/* Освещение */}
          {groupedQuestions['Освещение']?.length > 0 && (
            <QuestionGroup
              title="Освещение"
              icon={Lightbulb}
              questions={groupedQuestions['Освещение'] || []}
              answers={room.answers}
              onUpdate={handleAnswerUpdate}
              room={room}
            />
          )}

          {/* Розетки */}
          {groupedQuestions['Розетки']?.length > 0 && (
            <QuestionGroup
              title="Розетки"
              icon={Plug}
              questions={groupedQuestions['Розетки'] || []}
              answers={room.answers}
              onUpdate={handleAnswerUpdate}
              room={room}
            />
          )}

          {/* Техника */}
          {groupedQuestions['Техника']?.length > 0 && (
            <QuestionGroup
              title="Техника"
              icon={Tv}
              questions={groupedQuestions['Техника'] || []}
              answers={room.answers}
              onUpdate={handleAnswerUpdate}
              room={room}
            />
          )}

          {/* Отопление */}
          <QuestionGroup
            title="Отопление и тёплый пол"
            icon={Flame}
            questions={groupedQuestions['Отопление'] || []}
            answers={room.answers}
            onUpdate={handleAnswerUpdate}
            room={room}
          />

          {/* Водоснабжение */}
          <QuestionGroup
            title="Водоснабжение"
            icon={Droplets}
            questions={[
              ...(groupedQuestions['Водонагрев'] || []),
              ...(groupedQuestions['Санузел'] || []),
            ]}
            answers={room.answers}
            onUpdate={handleAnswerUpdate}
            room={room}
          />

          {/* Прочее оборудование */}
          <div className="border-t border-gray-200 pt-4 mt-4">
            <div className="flex items-center gap-2 text-sm font-medium text-gray-700 mb-3">
              <Plus size={16} className="text-blue-500" />
              Прочее оборудование
            </div>

            {/* Список кастомного оборудования */}
            {(room.customEquipment || []).map((equip) => (
              <CustomEquipmentRow
                key={equip.id}
                equipment={equip}
                onUpdate={(updates) => handleCustomEquipUpdate(equip.id, updates)}
                onDelete={() => handleCustomEquipDelete(equip.id)}
              />
            ))}

            {/* Кнопка добавления */}
            <button
              onClick={handleCustomEquipAdd}
              className="w-full mt-2 p-2 border border-dashed border-gray-300 rounded-lg text-sm text-gray-500 hover:border-blue-400 hover:text-blue-600 hover:bg-blue-50 transition-colors flex items-center justify-center gap-2"
            >
              <Plus size={14} />
              Добавить приёмник
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ===== QUESTION GROUP =====

interface QuestionGroupProps {
  title: string;
  icon: any;
  questions: RoomQuestion[];
  answers: Record<string, any>;
  onUpdate: (id: string, value: any) => void;
  defaultExpanded?: boolean;
  room?: { id?: string };
}

function QuestionGroup({ title, icon: Icon, questions, answers, onUpdate, defaultExpanded = false, room }: QuestionGroupProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  if (questions.length === 0) return null;

  return (
    <div className="space-y-1">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between text-sm font-medium text-gray-700 hover:text-gray-900 transition-colors p-2 rounded-lg hover:bg-gray-100"
      >
        <div className="flex items-center gap-2">
          <Icon size={16} className="text-gray-500" />
          {title}
        </div>
        {isExpanded ? (
          <ChevronUp size={16} className="text-gray-400" />
        ) : (
          <ChevronDown size={16} className="text-gray-400" />
        )}
      </button>
      {isExpanded && (
        <div className="space-y-1 pl-6">
          {questions.map((q) => (
            <QuestionField
              key={q.id}
              question={q}
              value={answers[q.id]}
              onUpdate={(v) => onUpdate(q.id, v)}
              answers={answers}
              questions={questions}
              room={room}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ===== QUESTION FIELD =====

interface QuestionFieldProps {
  question: RoomQuestion;
  value: any;
  onUpdate: (value: any) => void;
  answers?: Record<string, any>;
  questions?: RoomQuestion[];
  room?: { id?: string };
}

function QuestionField({ question, value, onUpdate, answers = {}, questions: _questions = [], room }: QuestionFieldProps) {
  // Для всех типов вопросов - чекбокс слева для включения/выключения
  const isActive = value !== undefined && value !== null && value !== 0 && value !== false && value !== '';

  const handleToggle = (checked: boolean) => {
    if (!checked) {
      // При снятии галочки - сбрасываем значение
      if (question.type === 'boolean') {
        onUpdate(false);
      } else if (question.type === 'number') {
        onUpdate(0);
      } else {
        onUpdate('');
      }
    } else {
      // При установке галочки - задаём значение по умолчанию
      if (question.type === 'boolean') {
        onUpdate(true);
      } else if (question.type === 'number') {
        onUpdate(question.min || 1);
      } else if (question.options && question.options.length > 0) {
        onUpdate(question.options[0].value);
      }
    }
  };

  // Водонагреватель - единый select вместо boolean + select
  if (question.id === 'water_heater') {
    return (
      <div className="bg-gray-50 -mx-2 px-3 py-2.5 rounded-lg transition-colors">
        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-gray-800">{question.question}:</span>
          <div className="flex gap-2">
            {question.options?.map((opt) => (
              <label
                key={opt.value}
                className={`px-3 py-1.5 rounded-lg text-sm cursor-pointer transition-colors font-medium ${
                  value === opt.value
                    ? 'bg-blue-600 text-white'
                    : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
                }`}
              >
                <input
                  type="radio"
                  name={`water_heater_${room?.id || 'new'}`}
                  value={opt.value}
                  checked={value === opt.value}
                  onChange={() => onUpdate(opt.value)}
                  className="sr-only"
                />
                {opt.label}
              </label>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (question.type === 'boolean') {
    return (
      <label className="flex items-center gap-3 cursor-pointer bg-gray-50 -mx-2 px-3 py-2.5 rounded-lg transition-colors hover:bg-gray-100">
        <input
          type="checkbox"
          checked={isActive}
          onChange={(e) => handleToggle(e.target.checked)}
          className="w-5 h-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
        />
        <span className="text-sm font-medium text-gray-800">{question.question}</span>
      </label>
    );
  }

  if (question.type === 'number') {
    // Специальный случай: тёплый пол - показываем чекбокс + поле inline
    if (question.id === 'warm_floor_area') {
      const warmFloorActive = answers['has_warm_floor'];
      return (
        <div className="flex items-center gap-3 bg-gray-50 -mx-2 px-3 py-2.5 rounded-lg transition-colors hover:bg-gray-100">
          <input
            type="checkbox"
            checked={warmFloorActive || false}
            onChange={(e) => {
              const hasWarmFloor = answers['has_warm_floor'];
              if (e.target.checked && !hasWarmFloor) {
                onUpdate(question.min || 1);
              } else if (!e.target.checked && hasWarmFloor) {
                onUpdate(0);
              }
            }}
            className="w-5 h-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
          />
          <span className={`text-sm flex-1 font-medium ${warmFloorActive ? 'text-gray-800' : 'text-gray-500'}`}>
            {question.question}
          </span>
          {warmFloorActive && (
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={value || ''}
                onChange={(e) => onUpdate(parseInt(e.target.value) || 0)}
                min={question.min || 0}
                max={question.max}
                className="w-20 px-3 py-1.5 border rounded-lg text-center text-sm focus:ring-2 focus:ring-blue-500"
                placeholder="0"
              />
              {question.unit && (
                <span className="text-sm text-gray-500 w-10">{question.unit}</span>
              )}
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="flex items-center gap-3 bg-gray-50 -mx-2 px-3 py-2.5 rounded-lg transition-colors hover:bg-gray-100">
        <input
          type="checkbox"
          checked={isActive}
          onChange={(e) => handleToggle(e.target.checked)}
          className="w-5 h-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
        />
        <span className={`text-sm flex-1 font-medium ${isActive ? 'text-gray-800' : 'text-gray-500'}`}>
          {question.question}
        </span>
        {isActive && (
          <div className="flex items-center gap-2">
            <input
              type="number"
              value={value || ''}
              onChange={(e) => onUpdate(parseInt(e.target.value) || 0)}
              min={question.min || 0}
              max={question.max}
              className="w-20 px-3 py-1.5 border rounded-lg text-center text-sm focus:ring-2 focus:ring-blue-500"
              placeholder="0"
            />
            {question.unit && (
              <span className="text-sm text-gray-500 w-10">{question.unit}</span>
            )}
          </div>
        )}
      </div>
    );
  }

  if (question.type === 'select' && question.options) {
    // Специальный случай: тип освещения - делаем чистый dropdown
    if (question.id === 'lighting_type') {
      return (
        <div className="bg-white p-3 rounded-lg border border-gray-200">
          <select
            value={value || ''}
            onChange={(e) => onUpdate(e.target.value)}
            className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-base focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option value="">Выберите тип освещения</option>
            {question.options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      );
    }

    return (
      <div className="bg-gray-50 -mx-2 px-3 py-2.5 rounded-lg transition-colors hover:bg-gray-100">
        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => handleToggle(e.target.checked)}
            className="w-5 h-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
          />
          <span className={`text-sm ${isActive ? 'text-gray-800' : 'text-gray-500'}`}>
            {question.question}
          </span>
        </label>
        {isActive && (
          <div className="mt-3 ml-8 flex flex-wrap gap-2">
            {question.options.map((opt) => (
              <label
                key={opt.value}
                className={`px-3 py-1.5 rounded-lg text-sm cursor-pointer transition-colors font-medium ${
                  value === opt.value
                    ? 'bg-blue-600 text-white'
                    : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
                }`}
              >
                <input
                  type="radio"
                  name={question.id}
                  value={opt.value}
                  checked={value === opt.value}
                  onChange={() => onUpdate(opt.value)}
                  className="sr-only"
                />
                {opt.label}
              </label>
            ))}
          </div>
        )}
      </div>
    );
  }

  return null;
}

// ===== CUSTOM EQUIPMENT ROW =====

interface CustomEquipmentRowProps {
  equipment: CustomEquipment;
  onUpdate: (updates: Partial<CustomEquipment>) => void;
  onDelete: () => void;
}

function CustomEquipmentRow({ equipment, onUpdate, onDelete }: CustomEquipmentRowProps) {
  const isHighPower = equipment.powerKw >= 7;

  return (
    <div className="bg-gray-50 rounded-lg p-3 mb-2">
      <div className="flex items-start gap-3">
        <div className="flex-1 space-y-2">
          {/* Название */}
          <input
            type="text"
            value={equipment.name}
            onChange={(e) => onUpdate({ name: e.target.value })}
            placeholder="Название приёмника"
            className="w-full px-3 py-1.5 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
          />

          {/* Мощность */}
          <div className="flex items-center gap-2">
            <input
              type="number"
              value={equipment.powerKw || ''}
              onChange={(e) => onUpdate({ powerKw: parseFloat(e.target.value) || 0 })}
              min={0.1}
              max={50}
              step={0.1}
              className="w-24 px-3 py-1.5 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500"
              placeholder="кВт"
            />
            <span className="text-sm text-gray-500">кВт</span>

            {/* Предупреждение о высокой мощности */}
            {isHighPower && (
              <span className="text-xs text-orange-600 bg-orange-100 px-2 py-0.5 rounded">
                ⚡ Требуется 380В
              </span>
            )}
          </div>

          {/* Стационарный */}
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={equipment.isFixed}
              onChange={(e) => onUpdate({ isFixed: e.target.checked })}
              className="w-4 h-4 rounded border-gray-300"
            />
            <span className="text-gray-600">Стационарный (не требует розетки)</span>
          </label>
        </div>

        {/* Удаление */}
        <button
          onClick={onDelete}
          className="p-2 text-gray-400 hover:text-red-500 transition-colors"
          title="Удалить"
        >
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
}

// ===== GLOBAL CUSTOM EQUIPMENT =====

interface GlobalCustomEquipProps {
  customEquipment: CustomEquipment[];
  onUpdate: (customEquipment: CustomEquipment[]) => void;
}

function GlobalCustomEquipSection({ customEquipment, onUpdate }: GlobalCustomEquipProps) {
  const handleAdd = () => {
    const newEquip: CustomEquipment = {
      id: crypto.randomUUID(),
      name: '',
      powerKw: 1.0,
      isFixed: true,
    };
    onUpdate([...customEquipment, newEquip]);
  };

  const handleUpdate = (id: string, updates: Partial<CustomEquipment>) => {
    onUpdate(
      customEquipment.map((e) =>
        e.id === id ? { ...e, ...updates } : e
      )
    );
  };

  const handleDelete = (id: string) => {
    onUpdate(customEquipment.filter((e) => e.id !== id));
  };

  return (
    <div className="border-t pt-6 mt-6">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">
        Прочее оборудование (для всего объекта)
      </h3>
      <p className="text-sm text-gray-500 mb-4">
        Добавьте оборудование, которое используется во всём доме/квартире
      </p>

      {customEquipment.map((equip) => (
        <CustomEquipmentRow
          key={equip.id}
          equipment={equip}
          onUpdate={(updates) => handleUpdate(equip.id, updates)}
          onDelete={() => handleDelete(equip.id)}
        />
      ))}

      <button
        onClick={handleAdd}
        className="w-full mt-3 p-3 border-2 border-dashed border-gray-300 rounded-lg text-gray-500 hover:border-blue-400 hover:text-blue-500 transition-colors flex items-center justify-center gap-2"
      >
        <Plus size={18} />
        Добавить глобальный приёмник
      </button>
    </div>
  );
}

// ===== MAIN COMPONENT =====

export function RoomsFormView({
  rooms,
  globalCustomEquipment,
  propertyInfo,
  onRoomsChange,
  onGlobalCustomEquipChange,
  onInfoChange,
  onCalculate,
  isCalculating,
  selectedRoomId,
  onRoomSelect,
  floorId,
  hideCanvas,
  hideCalculateButton,
}: RoomsFormViewProps) {
  const [expandedRooms, setExpandedRooms] = useState<Set<string>>(new Set());
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Геометрия плана этажа
  const [geometry, setGeometry] = useState<{
    polygons: Array<{
      id: string;
      points: Array<{ x: number; y: number }>;
      color: string;
      fillColor: string;
      label: string;
      interviewRoomId?: string;
      interviewRoomName?: string;
    }>;
  } | null>(null);

  // Загрузка геометрии плана этажа
  useEffect(() => {
    if (floorId) {
      loadFloorGeometry();
    }
  }, [floorId]);

  const loadFloorGeometry = async () => {
    if (!floorId) return;

    try {
      const data = await api.get(`/api/v1/floors/${floorId}/geometry`);
      if (data.polygons && data.polygons.length > 0) {
        setGeometry(data);
      } else {
        setGeometry(null);
      }
    } catch {
      setGeometry(null);
    }
  };

  // Отрисовка плана на canvas (всегда рисуем сетку, даже без геометрии)
  useEffect(() => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 220;
    canvas.width = size;
    canvas.height = size;

    // Фон
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);

    // Сетка (всегда рисуем)
    const gridSize = 20;
    ctx.strokeStyle = '#e5e7eb';
    ctx.lineWidth = 1;
    for (let x = 0; x <= size; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.stroke();
    }
    for (let y = 0; y <= size; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }

    // Если геометрии нет - выходим после отрисовки сетки
    if (!geometry || geometry.polygons.length === 0) return;

    // Масштабируем полигоны под размер canvas
    const padding = 20;
    const availableSize = size - padding * 2;

    // Вычисляем границы полигонов
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    geometry.polygons.forEach(p => {
      p.points.forEach(pt => {
        minX = Math.min(minX, pt.x);
        minY = Math.min(minY, pt.y);
        maxX = Math.max(maxX, pt.x);
        maxY = Math.max(maxY, pt.y);
      });
    });

    const origWidth = maxX - minX || 1;
    const origHeight = maxY - minY || 1;
    const scale = Math.min(availableSize / origWidth, availableSize / origHeight);

    const offsetX = padding + (availableSize - origWidth * scale) / 2 - minX * scale;
    const offsetY = padding + (availableSize - origHeight * scale) / 2 - minY * scale;

    const transformPoint = (pt: { x: number; y: number }) => ({
      x: pt.x * scale + offsetX,
      y: pt.y * scale + offsetY,
    });

    // Рисуем полигоны
    geometry.polygons.forEach(polygon => {
      const isLinked = !!polygon.interviewRoomId;
      ctx.fillStyle = isLinked ? 'rgba(34, 197, 94, 0.25)' : polygon.fillColor || 'rgba(59, 130, 246, 0.2)';
      ctx.strokeStyle = isLinked ? '#16a34a' : polygon.color || '#3b82f6';
      ctx.lineWidth = isLinked ? 2 : 1.5;

      const points = polygon.points.map(transformPoint);

      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i].x, points[i].y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Подпись
      if (polygon.interviewRoomName) {
        const center = points.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }), { x: 0, y: 0 });
        center.x /= points.length;
        center.y /= points.length;

        ctx.fillStyle = '#065f46';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(polygon.interviewRoomName, center.x, center.y);
      } else if (polygon.label) {
        const center = points.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }), { x: 0, y: 0 });
        center.x /= points.length;
        center.y /= points.length;

        ctx.fillStyle = '#000000';
        ctx.font = '10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(polygon.label, center.x, center.y);
      }
    });

    // Подсветка выбранной комнаты
    if (selectedRoomId) {
      const selected = geometry.polygons.find(p => p.interviewRoomId === selectedRoomId);
      if (selected) {
        const points = selected.points.map(transformPoint);
        ctx.strokeStyle = '#2563eb';
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) {
          ctx.lineTo(points[i].x, points[i].y);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }, [geometry, selectedRoomId]);

  // Обработчик клика на canvas - выбор комнаты на плане
  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!geometry || geometry.polygons.length === 0 || !onRoomSelect) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const size = 220;
    const padding = 15;
    const availableSize = size - padding * 2;

    // Вычисляем границы полигонов
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    geometry.polygons.forEach(p => {
      p.points.forEach(pt => {
        minX = Math.min(minX, pt.x);
        minY = Math.min(minY, pt.y);
        maxX = Math.max(maxX, pt.x);
        maxY = Math.max(maxY, pt.y);
      });
    });

    const origWidth = maxX - minX || 1;
    const origHeight = maxY - minY || 1;
    const scale = Math.min(availableSize / origWidth, availableSize / origHeight);

    const offsetX = padding + (availableSize - origWidth * scale) / 2 - minX * scale;
    const offsetY = padding + (availableSize - origHeight * scale) / 2 - minY * scale;

    // Обратное преобразование координат
    const canvasX = x;
    const canvasY = y;

    // Проверяем попадание в какой-либо полигон
    for (const polygon of geometry.polygons) {
      if (polygon.interviewRoomId) {
        const points = polygon.points.map(pt => ({
          x: pt.x * scale + offsetX,
          y: pt.y * scale + offsetY,
        }));

        if (isPointInPolygon(canvasX, canvasY, points)) {
          onRoomSelect(polygon.interviewRoomId);
          // Автоматически раскрываем комнату
          if (polygon.interviewRoomId && typeof polygon.interviewRoomId === 'string') {
            setExpandedRooms(prev => new Set([...prev, polygon.interviewRoomId as string]));
          }
          break;
        }
      }
    }
  };

  // Проверка точки внутри полигона
  const isPointInPolygon = (x: number, y: number, polygon: { x: number; y: number }[]): boolean => {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const xi = polygon[i].x, yi = polygon[i].y;
      const xj = polygon[j].x, yj = polygon[j].y;
      if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) {
        inside = !inside;
      }
    }
    return inside;
  };

  const toggleRoom = (roomId: string) => {
    setExpandedRooms((prev) => {
      const next = new Set(prev);
      if (next.has(roomId)) {
        next.delete(roomId);
      } else {
        next.add(roomId);
      }
      return next;
    });
  };

  const handleRoomUpdate = useCallback(
    (roomId: string, updatedRoom: RoomWithAnswers) => {
      onRoomsChange(
        rooms.map((r) => (r.id === roomId ? updatedRoom : r))
      );
    },
    [rooms, onRoomsChange]
  );

  // Общий прогресс
  const totalRooms = rooms.length;
  const filledRooms = rooms.filter(
    (r) => calculateRoomFillStatus(r.type, r.answers).status !== 'empty'
  ).length;

  return (
    <div>
      {/* Основная форма */}
      <div className="flex-1 space-y-0">
        {/* Header */}
        <div className="py-3 px-4 text-center">
          <h2 className="text-base font-semibold text-gray-900">Помещения</h2>
          <p className="text-xs text-gray-500">
            {filledRooms} из {totalRooms} заполнено
          </p>
        </div>

        {/* Параметры объекта + План этажа */}
        <div className="bg-white rounded-xl p-4">
          <div className="flex items-start gap-6">
            {/* Параметры */}
            <div className="flex-1">
              <div className="text-center text-xs font-medium text-gray-500 uppercase tracking-wide mb-3">
                Параметры объекта
              </div>
              <div className="space-y-2">
                {/* Общая площадь */}
                <div className="flex items-center gap-3">
                  <label className="text-sm text-gray-600 whitespace-nowrap w-24">
                    Площадь:
                  </label>
                  <input
                    type="number"
                    value={propertyInfo.total_area || ''}
                    disabled
                    className="flex-1 px-3 py-1.5 border rounded text-sm bg-gray-50 text-gray-700 max-w-[100px] cursor-not-allowed"
                    placeholder="м²"
                  />
                  <span className="text-sm text-gray-400">м²</span>
                </div>

                {/* Тип сети */}
                <div className="flex items-center gap-3">
                  <label className="text-sm text-gray-600 whitespace-nowrap w-24">
                    Сеть:
                  </label>
                  <input
                    type="text"
                    value={propertyInfo.phases === 'three' ? '380В' : propertyInfo.phases === 'single' ? '220В' : ''}
                    disabled
                    className="flex-1 px-3 py-1.5 border rounded text-sm bg-gray-50 text-gray-700 max-w-[120px] cursor-not-allowed"
                    placeholder="—"
                  />
                </div>

                {/* Выделенная мощность */}
                <div className="flex items-center gap-3">
                  <label className="text-sm text-gray-600 whitespace-nowrap w-24">
                    Мощность:
                  </label>
                  <input
                    type="number"
                    value={propertyInfo.contract_power ?? ''}
                    disabled
                    className="flex-1 px-3 py-1.5 border rounded text-sm bg-gray-50 text-gray-700 max-w-[100px] cursor-not-allowed"
                    placeholder="кВт"
                  />
                  <span className="text-sm text-gray-400">кВт</span>
                </div>

                {/* Резерв */}
                <div className="flex items-center gap-3">
                  <label className="text-sm text-gray-600 whitespace-nowrap w-24">
                    Резерв:
                  </label>
                  <input
                    type="number"
                    value={propertyInfo.reserve_power ?? ''}
                    disabled
                    className="flex-1 px-3 py-1.5 border rounded text-sm bg-gray-50 text-gray-700 max-w-[80px] cursor-not-allowed"
                    placeholder="%"
                  />
                  <span className="text-sm text-gray-400">%</span>
                </div>
              </div>
            </div>

            {/* План этажа — скрываем когда в split-режиме (внешний план справа) */}
            {!hideCanvas && geometry && geometry.polygons.length > 0 && (
              <div className="w-56 flex-shrink-0">
                <div className="flex items-center gap-2 text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">
                  <Grid3X3 size={14} className="text-gray-400" />
                  План этажа
                  {floorId && (
                    <Link
                      to={`/floor/${floorId}`}
                      className="ml-auto p-1 text-gray-400 hover:text-blue-600 rounded transition-colors"
                      title="Редактировать план"
                    >
                      <Edit3 size={12} />
                    </Link>
                  )}
                </div>
                <canvas
                  ref={canvasRef}
                  onClick={handleCanvasClick}
                  className="w-full rounded-lg border cursor-pointer"
                  title="Кликните на комнату для редактирования"
                />
                <div className="flex items-center justify-between mt-2 text-xs text-gray-500">
                  <span>{geometry.polygons.length} комнат</span>
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded bg-green-500"></span>
                    {geometry.polygons.filter(p => p.interviewRoomId).length} привязано
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Список комнат */}
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-gray-700">
            Помещения ({rooms.length})
          </h3>
          <button
            onClick={() => {
              const typicalRooms = generateTypicalRooms('apartment');
              const totalArea = propertyInfo.total_area || 100;

              // Вычисляем сумму площадей типовых комнат
              const sumTypicalAreas = typicalRooms.reduce(
                (acc, r) => acc + (r.answers.room_area || 0), 0
              );

              // Коэффициент масштабирования для пропорционального подбора суммы к total_area
              const scale = sumTypicalAreas > 0 ? totalArea / sumTypicalAreas : 1;

              // Заполняем комнаты типовыми данными с масштабированием площадей
              const updatedRooms = rooms.map((room, idx) => {
                const typical = typicalRooms[idx % typicalRooms.length];
                const typicalArea = typical.answers.room_area || 15;
                // Масштабируем площадь и округляем до целых
                const scaledArea = Math.round(typicalArea * scale);
                return {
                  ...room,
                  type: typical.type,
                  name: typical.name,
                  answers: { ...typical.answers, room_area: scaledArea },
                };
              });
              onRoomsChange(updatedRooms);
              // Заполняем info типовыми данными, НО сохраняем 4 защищённых поля
              const typicalData = generateTypicalInfo('apartment');
              const protectedFields = {
                total_area: propertyInfo.total_area,
                phases: propertyInfo.phases,
                contract_power: propertyInfo.contract_power,
                reserve_power: propertyInfo.reserve_power,
              };
              onInfoChange({ ...typicalData, ...protectedFields });
            }}
            className="px-3 py-1.5 text-xs bg-orange-100 text-orange-700 rounded-lg hover:bg-orange-200 transition-colors flex items-center gap-1"
          >
            🍽️ Заполнить типовыми
          </button>
        </div>

        <div className="space-y-3">
          {rooms.map((room) => (
            <RoomCard
              key={room.id}
              room={room}
              isExpanded={expandedRooms.has(room.id)}
              onToggle={() => toggleRoom(room.id)}
              onUpdate={(updated) => handleRoomUpdate(room.id, updated)}
              isSelected={selectedRoomId === room.id}
              onSelect={() => onRoomSelect?.(room.id)}
            />
          ))}
        </div>

        {/* Глобальное прочее оборудование */}
        <GlobalCustomEquipSection
          customEquipment={globalCustomEquipment}
          onUpdate={onGlobalCustomEquipChange}
        />

        {/* Кнопка расчёта — скрываем когда общая кнопка в InterviewPage */}
        {!hideCalculateButton && (
          <button
            onClick={() => onCalculate(rooms)}
            disabled={isCalculating}
            className="w-full py-4 bg-blue-600 text-white rounded-xl font-semibold hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isCalculating ? (
              <span className="flex items-center justify-center gap-2">
                <span className="animate-spin">⏳</span>
                Расчёт...
              </span>
            ) : (
              'Рассчитать нагрузку'
            )}
          </button>
        )}
      </div>
    </div>
  );
}
