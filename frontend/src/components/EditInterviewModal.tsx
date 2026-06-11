import { useState } from 'react';
import { X, ChevronDown, ChevronUp, Save } from 'lucide-react';
import { roomQuestions } from '../data/interview-questions';
import type { RoomQuestion } from '../data/interview-questions';

interface Room {
  id: string;
  name: string;
  type: string;
  answers: Record<string, any>;
}

interface GlobalEquipItem {
  placed: boolean;
  count?: number;
  roomId?: string;
}

interface EditInterviewModalProps {
  info: Record<string, any>;
  rooms: Room[];
  globalEquipment: Record<string, GlobalEquipItem>;
  onSave: (data: {
    info: Record<string, any>;
    rooms: Room[];
    globalEquipment: Record<string, GlobalEquipItem>;
  }) => void;
  onCancel: () => void;
}

interface CalculationResult {
  installedPower: number;
  calculatedPower: number;
  fullPower: number;
  current: number;
  phases: number;
  breakdown: Record<string, number>;
  recommendations: string[];
}

const LIGHTING_TYPES = [
  { value: 'none', label: 'Нет' },
  { value: 'central', label: 'Люстра' },
  { value: 'spots', label: 'Споты' },
  { value: 'led_strip', label: 'LED лента' },
  { value: 'mixed', label: 'Люстра + споты' },
  { value: 'track', label: 'Трековые' },
];

const ROOM_TYPE_LABELS: Record<string, string> = {
  living: 'Гостиная',
  bedroom: 'Спальня',
  bedroom2: 'Спальня 2',
  childroom: 'Детская',
  kitchen: 'Кухня',
  kitchenette: 'Кухня-ниша',
  bathroom: 'Ванная',
  toilet: 'Туалет',
  combined: 'С/у совмещённый',
  hallway: 'Прихожая',
  corridor: 'Коридор',
  study: 'Кабинет',
  balcony: 'Балкон',
  loggia: 'Лоджия',
  storage: 'Кладовая',
  wardrobe: 'Гардеробная',
  garage: 'Гараж',
  sauna: 'Сауна',
  utility: 'Котельная',
};

export function EditInterviewModal({
  info: initialInfo,
  rooms: initialRooms,
  globalEquipment: initialGlobalEquip,
  result,
  onSave,
  onCancel,
}: EditInterviewModalProps & { result?: CalculationResult }) {
  const [info, setInfo] = useState<Record<string, any>>({ ...initialInfo });
  const [rooms, setRooms] = useState<Room[]>(JSON.parse(JSON.stringify(initialRooms)));
  const [globalEquip, setGlobalEquip] = useState<Record<string, GlobalEquipItem>>(
    JSON.parse(JSON.stringify(initialGlobalEquip))
  );
  const [expandedRooms, setExpandedRooms] = useState<Set<string>>(new Set(initialRooms.map((r: Room) => r.id)));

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

  const updateRoomAnswer = (roomId: string, questionId: string, value: any) => {
    setRooms((prev) =>
      prev.map((room) =>
        room.id === roomId
          ? { ...room, answers: { ...room.answers, [questionId]: value } }
          : room
      )
    );
  };

  const updateInfo = (key: string, value: any) => {
    setInfo((prev) => ({ ...prev, [key]: value }));
  };

  const updateGlobalEquip = (id: string, updates: Partial<GlobalEquipItem>) => {
    setGlobalEquip((prev) => ({
      ...prev,
      [id]: { ...prev[id], ...updates },
    }));
  };

  const handleSave = () => {
    onSave({ info, rooms, globalEquipment: globalEquip });
  };

  const countBasedEquip = ['refrigerator_count', 'freezer_count', 'washing_machine_count',
    'dryer_count', 'dishwasher_count', 'ac_count'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col" style={{ maxHeight: '90vh' }}>
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-xl font-bold text-gray-900">Редактирование интервью</h2>
          <button
            onClick={onCancel}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X size={20} className="text-gray-500" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          {/* Property Info Section */}
          <section>
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Параметры объекта</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Reserve Power */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Резерв мощности (%)
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min="0"
                    max="50"
                    value={info.reserve_power || 15}
                    onChange={(e) => updateInfo('reserve_power', parseInt(e.target.value))}
                    className="flex-1"
                  />
                  <span className="w-12 text-center font-medium">{info.reserve_power || 15}%</span>
                </div>
              </div>

              {/* Phases */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Тип сети
                </label>
                <select
                  value={info.phases || 'auto'}
                  onChange={(e) => updateInfo('phases', e.target.value)}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="auto">Авто (по расчёту)</option>
                  <option value="one">Однофазная (220В)</option>
                  <option value="three">Трёхфазная (380В)</option>
                </select>
              </div>

              {/* Contract Power */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Выделенная мощность (кВт)
                </label>
                <input
                  type="number"
                  value={info.contract_power || 15}
                  onChange={(e) => updateInfo('contract_power', parseInt(e.target.value))}
                  className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                  min="1"
                  max="100"
                />
              </div>
            </div>
          </section>

          {/* Current Result Display */}
          {result && (
            <section>
              <h3 className="text-lg font-semibold text-gray-800 mb-4">Текущий результат</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-gray-50 rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold text-gray-900">{result.installedPower}</div>
                  <div className="text-sm text-gray-500">кВт установлено</div>
                </div>
                <div className="bg-blue-50 rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold text-blue-600">{result.calculatedPower}</div>
                  <div className="text-sm text-gray-500">кВт расчётная</div>
                </div>
                <div className="bg-green-50 rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold text-green-600">{result.fullPower}</div>
                  <div className="text-sm text-gray-500">кВт полная</div>
                </div>
                <div className="bg-orange-50 rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold text-orange-600">{result.current}</div>
                  <div className="text-sm text-gray-500">А ток ({result.phases === 3 ? '380В' : '220В'})</div>
                </div>
              </div>
              <p className="text-sm text-gray-500 mt-2">
                После сохранения значения будут пересчитаны
              </p>
            </section>
          )}

          {/* Rooms Section */}
          <section>
            <h3 className="text-lg font-semibold text-gray-800 mb-4">
              Помещения ({rooms.length})
            </h3>
            <div className="space-y-3">
              {rooms.map((room) => (
                <div key={room.id} className="border rounded-xl overflow-hidden">
                  {/* Room Header */}
                  <button
                    onClick={() => toggleRoom(room.id)}
                    className="w-full flex items-center justify-between p-4 bg-gray-50 hover:bg-gray-100 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-medium text-gray-900">
                        {room.name || 'Комната'}
                      </span>
                      <span className="text-sm text-gray-500">
                        {ROOM_TYPE_LABELS[room.type] || room.type}
                      </span>
                    </div>
                    {expandedRooms.has(room.id) ? (
                      <ChevronUp size={20} className="text-gray-400" />
                    ) : (
                      <ChevronDown size={20} className="text-gray-400" />
                    )}
                  </button>

                  {/* Room Details (expanded) */}
                  {expandedRooms.has(room.id) && (
                    <div className="p-4 border-t bg-white space-y-4">
                      {/* Sockets */}
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Розетки 16А (шт)
                          </label>
                          <input
                            type="number"
                            value={room.answers.sockets_16a || 0}
                            onChange={(e) =>
                              updateRoomAnswer(room.id, 'sockets_16a', parseInt(e.target.value) || 0)
                            }
                            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                            min="0"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Розетки USB (шт)
                          </label>
                          <input
                            type="number"
                            value={room.answers.sockets_usb || 0}
                            onChange={(e) =>
                              updateRoomAnswer(room.id, 'sockets_usb', parseInt(e.target.value) || 0)
                            }
                            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                            min="0"
                          />
                        </div>
                      </div>

                      {/* Lighting */}
                      <div className="grid grid-cols-3 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Тип освещения
                          </label>
                          <select
                            value={room.answers.lighting_type || 'none'}
                            onChange={(e) =>
                              updateRoomAnswer(room.id, 'lighting_type', e.target.value)
                            }
                            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                          >
                            {LIGHTING_TYPES.map((t) => (
                              <option key={t.value} value={t.value}>
                                {t.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Споты (шт)
                          </label>
                          <input
                            type="number"
                            value={room.answers.lighting_count || 0}
                            onChange={(e) =>
                              updateRoomAnswer(
                                room.id,
                                'lighting_count',
                                parseInt(e.target.value) || 0
                              )
                            }
                            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                            min="0"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            LED лента (м)
                          </label>
                          <input
                            type="number"
                            value={room.answers.led_strip_meters || 0}
                            onChange={(e) =>
                              updateRoomAnswer(
                                room.id,
                                'led_strip_meters',
                                parseInt(e.target.value) || 0
                              )
                            }
                            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                            min="0"
                          />
                        </div>
                      </div>

                      {/* Room-specific equipment */}
                      {renderRoomEquipment(room, updateRoomAnswer)}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Global Equipment Section */}
          <section>
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Глобальное оборудование</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {Object.entries(globalEquip)
                .filter(([, data]) => data?.placed)
                .map(([id]) => {
                  const isCountBased = countBasedEquip.includes(id);
                  const count = globalEquip[id]?.count || 1;
                  const name = getEquipName(id);

                  return (
                    <div
                      key={id}
                      className="flex items-center justify-between p-3 bg-gray-50 rounded-lg"
                    >
                      <span className="font-medium text-gray-700">{name}</span>
                      {isCountBased ? (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() =>
                              updateGlobalEquip(id, { count: Math.max(0, count - 1) })
                            }
                            className="w-8 h-8 flex items-center justify-center bg-white border rounded-lg hover:bg-gray-100"
                          >
                            -
                          </button>
                          <span className="w-8 text-center font-medium">{count}</span>
                          <button
                            onClick={() => updateGlobalEquip(id, { count: count + 1 })}
                            className="w-8 h-8 flex items-center justify-center bg-white border rounded-lg hover:bg-gray-100"
                          >
                            +
                          </button>
                        </div>
                      ) : (
                        <span className="text-sm text-gray-500">Есть</span>
                      )}
                    </div>
                  );
                })}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 p-6 border-t bg-gray-50">
          <button
            onClick={onCancel}
            className="px-6 py-2 text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
          >
            Отмена
          </button>
          <button
            onClick={handleSave}
            className="flex items-center gap-2 px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Save size={18} />
            Сохранить и пересчитать
          </button>
        </div>
      </div>
    </div>
  );
}

function renderRoomEquipment(
  room: Room,
  updateRoomAnswer: (roomId: string, questionId: string, value: any) => void
) {
  const filteredQuestions = (roomQuestions as RoomQuestion[]).filter((q) =>
    q.applicableTo.includes(room.type)
  );

  const booleanQuestions = filteredQuestions.filter((q) => q.type === 'boolean');

  if (booleanQuestions.length === 0) return null;

  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-2">Оборудование</label>
      <div className="flex flex-wrap gap-2">
        {booleanQuestions.map((q) => (
          <label
            key={q.id}
            className="flex items-center gap-2 px-3 py-1.5 bg-gray-100 rounded-lg cursor-pointer hover:bg-gray-200 transition-colors"
          >
            <input
              type="checkbox"
              checked={room.answers[q.id] || false}
              onChange={(e) => updateRoomAnswer(room.id, q.id, e.target.checked)}
              className="rounded"
            />
            <span className="text-sm">{q.question}</span>
          </label>
        ))}
      </div>
    </div>
  );
}

function getEquipName(id: string): string {
  const names: Record<string, string> = {
    stove_type: 'Плита/варочная',
    refrigerator_count: 'Холодильники',
    freezer_count: 'Морозильники',
    washing_machine_count: 'Стиральные машины',
    dryer_count: 'Сушильные машины',
    dishwasher_count: 'Посудомоечные машины',
    ac_count: 'Кондиционеры',
    ev_charger: 'ЭЗУ для авто',
    pool_heater: 'Подогрев бассейна',
    warm_floor_global: 'Тёплый пол',
    cctv_cameras: 'Камеры видеонаблюдения',
    alarm_system: 'Охранная сигнализация',
  };
  return names[id] || id;
}
