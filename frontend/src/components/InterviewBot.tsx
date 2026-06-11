import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Check,
  Home,
  Building,
  Building2,
  Zap,
  Layers,
  Download,
  TrendingUp,
  Battery,
  Activity,
  PieChart,
  Pencil,
} from 'lucide-react';
import { EditInterviewModal } from './EditInterviewModal';
import { RoomsFormView } from './RoomsFormView';
import { toast } from './ui/Toast';
import { type CustomEquipment } from '../data/interview-types';
import api from '../services/api';
import {
  ROOM_TYPES,
  infoQuestions,
  roomQuestions,
  globalEquipQuestions,
  DEFAULT_POWER,
  DEMAND_COEFFICIENTS,
  type InfoQuestion,
  type RoomQuestion,
  type GlobalEquipQuestion,
} from '../data/interview-questions';

// ===== ТИПЫ =====

interface InterviewBotProps {
  projectId?: string;
  floorId?: string;
  onComplete?: (data: InterviewData, result: CalculationResult) => void;
  onRoomSelect?: (roomId: string) => void;
  onCalculateRequest?: number | undefined;
}

type PropertyType = 'apartment' | 'house' | null;

// Room from floor plan geometry
interface RoomFromPlan {
  id: string;
  name: string;
  floor_id: string;
  floor_number: number;
}

// Interview room (with answers)
interface Room {
  id: string;
  name: string;
  type: string;
  answers: Record<string, any>;
  customEquipment?: CustomEquipment[];  // дополнительные приёмники
}

// Floor structure for interview
interface Floor {
  id: string;
  name: string;
  rooms: Room[];
}

// Interview context from API
interface InterviewContext {
  project_id: string;
  project_name: string;
  property_type: string | null;
  property_info: Record<string, any>;
  total_rooms: number;
  total_floors: number;
  rooms: RoomFromPlan[];
  floors: Array<{
    floor_id: string;
    floor_number: number;
    rooms_count: number;
    rooms: RoomFromPlan[];
  }>;
  has_geometry: boolean;
}

// Result from calculation
export interface CircuitLine {
  name: string;
  type: 'lighting' | 'sockets' | 'kitchen' | 'bathroom' | 'fixed';
  power: number;        // Вт
  current: number;      // А
  phases: 1 | 3;
  cableSection: number; // мм²
  breakerAmps: number;  // А
  breakerType: 'B' | 'C' | 'D';
  rcdMa?: number;       // мА (если нужно УЗО)
}

export interface CableRecommendation {
  line: string;
  section: number;
  reason: string;
}

export interface CalculationResult {
  installedPower: number;
  calculatedPower: number;
  fullPower: number;
  current: number;
  phases: number;
  breakdown: Record<string, number>;
  recommendations: string[];
  circuits: CircuitLine[];
  cableRecommendations: CableRecommendation[];
  requiresThreePhase: string[];  // Потребители ≥7 кВт
}

// Final interview data to save
export interface InterviewData {
  propertyType: PropertyType;
  info: Record<string, any>;
  floors: Floor[];
  globalEquipment: Record<string, { placed: boolean; count?: number; roomId?: string }>;
  customGlobalEquipment?: CustomEquipment[];
}

// ===== ФАЗЫ ИНТЕРВЬЮ =====

type Phase =
  | 'property-type'      // Квартира или Дом
  | 'floors-count'      // Количество этажей (для дома)
  | 'no-rooms-redirect' // Нет комнат - нужно нарисовать
  | 'rooms-form'        // Форма комнат (НОВАЯ!)
  | 'info'              // Общие вопросы
  | 'loading-rooms'     // Загрузка rooms с плана
  | 'rooms-list'        // Список комнат для выбора типа
  | 'room-type'         // Выбор типа текущей комнаты
  | 'room-questions'    // Вопросы по текущей комнате
  | 'global-equip'      // Глобальное оборудование
  | 'summary'           // Сводка
  | 'result';           // Результат

// ===== КОМПОНЕНТ =====

export function InterviewBot({ projectId, floorId, onComplete, onRoomSelect, onCalculateRequest }: InterviewBotProps) {
  // Фаза интервью
  const [phase, setPhase] = useState<Phase>('property-type');

  // Тип недвижимости
  const [propertyType, setPropertyType] = useState<PropertyType>(null);

  // Общие ответы
  const [info, setInfo] = useState<Record<string, any>>({});
  const [infoIndex, setInfoIndex] = useState(0);

  // Rooms с плана (setter вызывается, значение не читается)
  const [, setRoomsFromPlan] = useState<RoomFromPlan[]>([]);

  // Rooms с ответами (для интервью)
  const [interviewRooms, setInterviewRooms] = useState<Room[]>([]);

  // Текущая комната
  const [currentRoomIndex, setCurrentRoomIndex] = useState(0);
  const [roomQuestionIndex, setRoomQuestionIndex] = useState(0);

  // Глобальное оборудование
  const [globalEquipment, setGlobalEquipment] = useState<Record<string, {
    placed: boolean;
    count?: number;
    roomId?: string;
  }>>({});
  const [equipIndex, setEquipIndex] = useState(0);

  // Для ввода количества оборудования (count-based вопросы)
  const [equipAskingCount, setEquipAskingCount] = useState<string | null>(null);

  // Результат расчёта
  const [result, setResult] = useState<CalculationResult | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);

  // Модалка редактирования
  const [showEditModal, setShowEditModal] = useState(false);

  // Контекст интервью
  const [context, setContext] = useState<InterviewContext | null>(null);

  // Выбранная комната (для подсветки на плане)
  const [selectedRoomId, setSelectedRoomId] = useState<string | undefined>(undefined);

  // Прокидываем выбор комнаты наверх (для подсветки на плане этажа)
  useEffect(() => {
    onRoomSelect?.(selectedRoomId || '');
  }, [selectedRoomId, onRoomSelect]);

  // Внешний триггер для расчёта (кнопка в InterviewPage)
  useEffect(() => {
    if (onCalculateRequest && onCalculateRequest > 0 && phase === 'rooms-form') {
      performCalculation();
    }
  }, [onCalculateRequest, phase]);

  // Кастомное глобальное оборудование
  const [customGlobalEquip, setCustomGlobalEquip] = useState<CustomEquipment[]>([]);

  // ===== ФУНКЦИЯ РАСЧЁТА (доступна извне и изнутри) =====
  const performCalculation = useCallback(async (roomsToSave?: Room[]) => {
    const rooms = roomsToSave || interviewRooms;
    setIsCalculating(true);
    try {
      const floors: Floor[] = [{
        id: 'main',
        name: propertyType === 'apartment' ? 'Квартира' : 'Первый этаж',
        rooms: rooms.map(r => ({
          id: r.id,
          name: r.name,
          type: r.type,
          answers: r.answers,
          customEquipment: r.customEquipment || [],
        })),
      }];

      const data: InterviewData = {
        propertyType: propertyType as PropertyType,
        info,
        floors,
        globalEquipment,
        customGlobalEquipment: customGlobalEquip,
      };

      console.log('[performCalculation] data:', JSON.stringify(data, null, 2));
      const calcResult = calculateLoad(data);
      console.log('[performCalculation] result:', calcResult);

      setResult(calcResult);
      onComplete?.(data, calcResult);
      setPhase('result');

      // Сохранение в базу — в фоне, не блокируем показ результата
      if (projectId) {
        // Подготавливаем данные в формате для хранения и отчёта
        // Генератор отчёта (html_report_generator.py) ожидает: { rooms: [{name, type, answers}] }
        const allRooms = floors.flatMap(f => f.rooms.map(r => ({
          id: r.id,
          name: r.name,
          type: r.type,
          answers: r.answers,
        })));

        const interviewPayload = {
          property_type: propertyType,
          info,
          rooms: allRooms,
          global_equipment: globalEquipment,
          custom_global_equipment: customGlobalEquip,
          result: calcResult,
        };

        api.put(`/api/v1/projects/${projectId}/interview`, interviewPayload)
          .catch(err => console.warn('[performCalculation] Failed to save interview:', err));

        // Сохраняем результат расчёта
        api.post(`/api/v1/calculations/project/${projectId}/interview`, {
          result: calcResult,
          interview_data: {
            property_type: propertyType,
            info,
            floors,
            global_equipment: globalEquipment,
            custom_global_equipment: customGlobalEquip,
          }
        }).catch(err => console.warn('[performCalculation] Failed to save calculation:', err));
      }
    } catch (err) {
      console.error('[performCalculation] Error:', err);
      console.error('[performCalculation] Error stack:', (err as Error).stack);
      toast.error('Ошибка расчёта: ' + (err as Error).message, { action: { label: 'Повторить', onClick: () => performCalculation() } });
    } finally {
      setIsCalculating(false);
    }
  }, [propertyType, info, interviewRooms, globalEquipment, customGlobalEquip, projectId, onComplete]);

  // Внешний триггер для расчёта (кнопка в InterviewPage)
  useEffect(() => {
    if (onCalculateRequest && phase === 'rooms-form') {
      performCalculation();
    }
  }, [onCalculateRequest, phase, performCalculation]);

  // ===== ЗАГРУЗКА СУЩЕСТВУЮЩЕГО ИНТЕРВЬЮ ПРИ СТАРТЕ =====

  useEffect(() => {
    const loadExistingInterview = async () => {
      if (!projectId) {
        console.log('[InterviewBot] No projectId, skipping');
        return;
      }

      console.log('[InterviewBot] Loading interview for project:', projectId);

      try {
        // 1. Загружаем контекст интервью (rooms из geometry)
        console.log('[InterviewBot] Loading interview-context...');
        const interviewContext = await loadInterviewContext();
        console.log('[InterviewBot] Context:', interviewContext);
        if (!interviewContext) {
          console.log('[InterviewBot] No context returned');
          return;
        }
        setContext(interviewContext);

        // 2. Загружаем существующее интервью
        let existingInterview = null;
        try {
          existingInterview = await api.get(`/api/v1/projects/${projectId}/interview`);
          console.log('[InterviewBot] Existing interview:', existingInterview);
        } catch {
          console.log('[InterviewBot] No existing interview found');
        }

        // Определяем property_type и info
        const property_type = existingInterview?.has_interview
          ? existingInterview.property_type
          : interviewContext.property_type;
        const property_info = existingInterview?.has_interview
          ? existingInterview.info
          : interviewContext.property_info || {};

        console.log('[InterviewBot] property_type:', property_type);
        console.log('[InterviewBot] context.has_geometry:', interviewContext.has_geometry);
        console.log('[InterviewBot] context.rooms:', interviewContext.rooms?.length);

        // 3. Определяем комнаты: приоритет у geometry, потом у interview
        const geometryRooms = interviewContext.has_geometry ? interviewContext.rooms : [];
        const interviewRooms = existingInterview?.has_interview
          ? (existingInterview.floors || []).flatMap((f: any) => f.rooms || [])
          : [];

        console.log('[InterviewBot] geometryRooms:', geometryRooms.length);
        console.log('[InterviewBot] interviewRooms:', interviewRooms.length);

        // Если geometry содержит комнаты - используем их
        if (geometryRooms.length > 0) {
          console.log('[InterviewBot] Using rooms from geometry');
          setRoomsFromPlan(geometryRooms);
          const rooms: Room[] = geometryRooms.map((r: any) => ({
            id: r.id,
            name: r.name,
            type: '',
            answers: {},
            customEquipment: [],
          }));
          setInterviewRooms(rooms);
          // Устанавливаем property_type если есть
          if (property_type) {
            setPropertyType(property_type as PropertyType);
            setInfo(property_info || {});
          }
          setPhase('rooms-form'); // Новая форма!
          console.log('[InterviewBot] Set phase to rooms-form');
          return;
        }

        // Если комнаты есть в interview - используем их
        if (interviewRooms.length > 0) {
          console.log('[InterviewBot] Using rooms from interview');
          const rooms: Room[] = interviewRooms.map((r: any) => ({
            id: r.id || crypto.randomUUID(),
            name: r.name,
            type: r.type || '',
            answers: r.answers || {},
            customEquipment: r.custom_equipment || [],
          }));
          setInterviewRooms(rooms);
          setPropertyType(property_type as PropertyType);
          setInfo(property_info || {});

          // Загружаем глобальное кастомное оборудование
          if (existingInterview?.custom_global_equipment) {
            setCustomGlobalEquip(existingInterview.custom_global_equipment);
          }

          // Переходим к форме комнат для редактирования
          setPhase('rooms-form');
          return;
        }

        // Нет комнат - нужно нарисовать
        console.log('[InterviewBot] No rooms found, redirecting to draw');
        setPhase('no-rooms-redirect');
        return;
      } catch (err) {
        console.error('[InterviewBot] Error loading interview:', err);
      }
    };

    loadExistingInterview();
  }, [projectId]);

  // ===== ЗАГРУЗКА КОНТЕКСТА ДЛЯ ИНТЕРВЬЮ =====

  const loadInterviewContext = async () => {
    if (!projectId) return null;
    try {
      const result = await api.get(`/api/v1/projects/${projectId}/interview-context`);
      console.log('[InterviewBot] interview-context result:', result);
      return result;
    } catch (err) {
      console.error('[InterviewBot] Failed to load interview-context:', err);
      return null;
    }
  };

  // ===== ОБРАБОТЧИКИ ФАЗ =====

  const handlePropertyType = async (type: PropertyType) => {
    setPropertyType(type);

    // Загружаем rooms с плана
    const context = await loadInterviewContext();

    if (context && context.has_geometry && context.rooms.length > 0) {
      // Есть комнаты на плане - используем их
      setRoomsFromPlan(context.rooms);
      const rooms: Room[] = context.rooms.map((r: any) => ({
        id: r.id,
        name: r.name,
        type: '', // Тип будет выбран
        answers: {},
        customEquipment: [],
      }));
      setInterviewRooms(rooms);
      // Переходим к новой форме
      setPhase('rooms-form');
    } else {
      // Нет комнат на плане - нужно сначала нарисовать
      // Для дома сначала спрашиваем этажи
      if (type === 'house') {
        setPhase('floors-count');
      } else {
        // Квартира - сразу переходим к этажам (один этаж по умолчанию)
        setPhase('no-rooms-redirect');
      }
    }
  };

  // Обработка выбора количества этажей для дома
  const handleFloorsSet = () => {
    setPhase('no-rooms-redirect');
  };

  const handleInfoAnswer = (questionId: string, value: any) => {
    setInfo(prev => ({ ...prev, [questionId]: value }));

    const visibleQs = getVisibleInfoQuestions();
    if (infoIndex < visibleQs.length - 1) {
      setInfoIndex(prev => prev + 1);
    } else {
      // Переходим к rooms
      setPhase('rooms-list');
      setCurrentRoomIndex(0);
    }
  };

  // Выбор типа комнаты
  const handleRoomTypeSelect = (type: string) => {
    setInterviewRooms(rooms =>
      rooms.map((r, i) =>
        i === currentRoomIndex ? { ...r, type } : r
      )
    );

    // Если тип выбран - переходим к вопросам по комнате
    if (type) {
      setRoomQuestionIndex(0);
      setPhase('room-questions');
    }
  };

  // Ответ на вопрос по комнате
  const handleRoomAnswer = (questionId: string, value: any) => {
    setInterviewRooms(rooms =>
      rooms.map((r, i) =>
        i === currentRoomIndex
          ? { ...r, answers: { ...r.answers, [questionId]: value } }
          : r
      )
    );

    const roomQs = getRoomQuestionsForType(interviewRooms[currentRoomIndex]?.type);
    if (roomQuestionIndex < roomQs.length - 1) {
      setRoomQuestionIndex(prev => prev + 1);
    } else {
      // Все вопросы для комнаты answered - переходим к следующей
      if (currentRoomIndex < interviewRooms.length - 1) {
        setCurrentRoomIndex(prev => prev + 1);
        setRoomQuestionIndex(0);
        setPhase('rooms-list');
      } else {
        // Все комнаты обработаны - к оборудованию
        setPhase('global-equip');
        setEquipIndex(0);
      }
    }
  };

  const handleEquipAnswer = (questionId: string, placed: boolean, roomId?: string) => {
    // Если это count-based вопрос и ответ "Да, есть" — запрашиваем количество
    if (placed && isCountBasedEquip(questionId)) {
      // Сохраняем placed=true сразу, потом запросим количество
      setGlobalEquipment(prev => ({
        ...prev,
        [questionId]: { placed: true },
      }));
      setEquipAskingCount(questionId);
      return;
    }

    // Сохраняем ответ (для non-count вопросов или count-based с placed=false)
    setGlobalEquipment(prev => ({
      ...prev,
      [questionId]: { placed, roomId },
    }));
    // Также сохраняем count=0 в info для консистентности
    if (isCountBasedEquip(questionId)) {
      setInfo(prev => ({ ...prev, [questionId]: 0 }));
    }

    const visibleQs = getVisibleEquipQuestions();
    if (equipIndex < visibleQs.length - 1) {
      setEquipIndex(prev => prev + 1);
    } else {
      setPhase('summary');
    }
  };

  // Обработка ввода количества для count-based вопросов
  const handleEquipCountAnswer = (questionId: string, count: number) => {
    // Сохраняем в globalEquipment с count
    setGlobalEquipment(prev => ({
      ...prev,
      [questionId]: { placed: true, count },
    }));
    // Сохраняем count в info (для совместимости с calculateLoad)
    setInfo(prev => ({ ...prev, [questionId]: count }));

    // Переходим к следующему вопросу
    setEquipAskingCount(null);
    const visibleQs = getVisibleEquipQuestions();
    if (equipIndex < visibleQs.length - 1) {
      setEquipIndex(prev => prev + 1);
    } else {
      setPhase('summary');
    }
  };

  const skipEquip = () => {
    const visibleQs = getVisibleEquipQuestions();
    if (equipIndex < visibleQs.length - 1) {
      setEquipIndex(prev => prev + 1);
    } else {
      setPhase('summary');
    }
  };

  // ===== ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ =====

  const getVisibleInfoQuestions = (): InfoQuestion[] => {
    return infoQuestions.filter(q =>
      !q.applicableTo || q.applicableTo.includes(propertyType!)
    );
  };

  const getRoomQuestionsForType = (roomType: string): RoomQuestion[] => {
    return roomQuestions.filter(q => q.applicableTo.includes(roomType));
  };

  const getVisibleEquipQuestions = (): GlobalEquipQuestion[] => {
    return globalEquipQuestions.filter(q =>
      q.applicableTo.includes(propertyType!)
    );
  };

  // Проверяет, является ли вопрос count-based (требует ввод количества)
  const isCountBasedEquip = (id: string): boolean => {
    return ['refrigerator_count', 'freezer_count', 'washing_machine_count',
            'dryer_count', 'dishwasher_count', 'ac_count'].includes(id);
  };

  // Получить label для count-based вопроса
  const getEquipCountLabel = (id: string): string => {
    const labels: Record<string, string> = {
      'refrigerator_count': 'холодильников',
      'freezer_count': 'морозильников',
      'washing_machine_count': 'стиральных машин',
      'dryer_count': 'сушильных машин',
      'dishwasher_count': 'посудомоечных машин',
      'ac_count': 'кондиционеров',
    };
    return labels[id] || 'единиц';
  };

  // ===== РАСЧЁТ =====

  const calculate = async () => {
    setIsCalculating(true);
    try {
      // Строим floors структуру для сохранения
      const floors: Floor[] = [{
        id: 'main',
        name: propertyType === 'apartment' ? 'Квартира' : 'Первый этаж',
        rooms: interviewRooms,
      }];

      const data: InterviewData = {
        propertyType,
        info,
        floors,
        globalEquipment,
      };

      const calcResult = calculateLoad(data);

      // Сохраняем в backend
      if (projectId) {
        // 1. Сохраняем interview данные - отправляем rooms в плоском формате
        await api.put(`/api/v1/projects/${projectId}/interview`, {
          property_type: propertyType,
          info,
          rooms: interviewRooms.map(r => ({
            id: r.id,
            name: r.name,
            type: r.type,
            answers: r.answers,
          })),
          global_equipment: globalEquipment,
          result: calcResult,
        });

        // 2. Сохраняем результат расчёта в отдельную таблицу (для истории)
        api.post(`/api/v1/calculations/project/${projectId}/interview`, {
          result: calcResult,
          interview_data: { property_type: propertyType, info, floors, global_equipment: globalEquipment }
        }).catch(err => console.warn('[calculate] Failed to save calculation:', err));
      }

      setResult(calcResult);
      onComplete?.(data, calcResult);
      setPhase('result');
    } catch (err) {
      console.error('Failed to calculate:', err);
      toast.error('Ошибка расчёта', { action: { label: 'Повторить', onClick: () => calculate() } });
    } finally {
      setIsCalculating(false);
    }
  };

  // Обработчик сохранения из модалки редактирования
  const handleEditSave = async (updated: {
    info: Record<string, any>;
    rooms: Room[];
    globalEquipment: Record<string, { placed: boolean; count?: number; roomId?: string }>;
  }) => {
    try {
      setIsCalculating(true);
      setShowEditModal(false);

      // Обновляем state
      setInfo(updated.info);
      setInterviewRooms(updated.rooms);
      setGlobalEquipment(updated.globalEquipment);

      // Пересчитываем
      const floors = [{
        id: 'main',
        name: propertyType === 'apartment' ? 'Квартира' : 'Первый этаж',
        rooms: updated.rooms,
      }];

      const data: InterviewData = {
        propertyType,
        info: updated.info,
        floors,
        globalEquipment: updated.globalEquipment,
      };

      const calcResult = calculateLoad(data);

      // Сохраняем в backend
      if (projectId) {
        await api.put(`/api/v1/projects/${projectId}/interview`, {
          property_type: propertyType,
          info: updated.info,
          rooms: updated.rooms.map(r => ({
            id: r.id,
            name: r.name,
            type: r.type,
            answers: r.answers,
          })),
          global_equipment: updated.globalEquipment,
          result: calcResult,
        });
      }

      setResult(calcResult);
      onComplete?.(data, calcResult);
    } catch (err) {
      console.error('Failed to recalculate:', err);
      toast.error('Ошибка пересчёта', { duration: 8000 });
    } finally {
      setIsCalculating(false);
    }
  };

  // ===== РЕНДЕР ФАЗ =====

  if (phase === 'property-type') {
    return <PropertyTypePhase onSelect={handlePropertyType} />;
  }

  if (phase === 'floors-count') {
    return <FloorsCountPhase onNext={handleFloorsSet} onBack={() => setPhase('property-type')} />;
  }

  if (phase === 'no-rooms-redirect') {
    return <NoRoomsRedirect propertyType={propertyType} projectId={projectId} />;
  }

  // НОВАЯ ФАЗА: Форма комнат
  if (phase === 'rooms-form') {
    // Конвертируем Room[] в формат для RoomsFormView
    const roomsForForm = interviewRooms.map(r => ({
      id: r.id,
      name: r.name,
      type: r.type || '',
      answers: r.answers || {},
      customEquipment: r.customEquipment || [],
    }));

    const handleRoomsFormCalculate = () => {
      performCalculation();
    };

    return (
      <div>
        <RoomsFormView
          rooms={roomsForForm as any}
          globalCustomEquipment={customGlobalEquip}
          propertyInfo={info}
          onRoomsChange={(updatedRooms) => {
            setInterviewRooms(updatedRooms as any);
          }}
          onGlobalCustomEquipChange={setCustomGlobalEquip}
          onInfoChange={setInfo}
          onCalculate={handleRoomsFormCalculate}
          isCalculating={isCalculating}
          selectedRoomId={selectedRoomId}
          onRoomSelect={setSelectedRoomId}
          floorId={floorId || undefined}
          buildingId={projectId}
          hideCanvas={true}
          hideCalculateButton={true}
        />
      </div>
    );
  }

  if (phase === 'info') {
    const visibleQs = getVisibleInfoQuestions();
    const currentQ = visibleQs[infoIndex];
    return (
      <InfoPhase
        question={currentQ}
        questionIndex={infoIndex}
        totalQuestions={visibleQs.length}
        value={info[currentQ?.id]}
        onAnswer={handleInfoAnswer}
        onBack={() => setPhase('property-type')}
      />
    );
  }

  if (phase === 'rooms-list') {
    return (
      <RoomsListPhase
        rooms={interviewRooms}
        onSelectRoom={(idx) => {
          setCurrentRoomIndex(idx);
          setPhase('room-type');
        }}
        onContinue={() => {
          // Переходим к первой комнате без типа
          const firstWithoutType = interviewRooms.findIndex(r => !r.type);
          if (firstWithoutType >= 0) {
            setCurrentRoomIndex(firstWithoutType);
            setPhase('room-type');
          } else {
            // Все комнаты с типами - переходим к вопросам
            setCurrentRoomIndex(0);
            setRoomQuestionIndex(0);
            setPhase('room-questions');
          }
        }}
        onBack={() => setPhase('info')}
      />
    );
  }

  if (phase === 'room-type') {
    const room = interviewRooms[currentRoomIndex];
    return (
      <RoomTypePhase
        room={room}
        currentIndex={currentRoomIndex}
        totalRooms={interviewRooms.length}
        onSelectType={(type) => {
          handleRoomTypeSelect(type);
        }}
        onBack={() => setPhase('rooms-list')}
      />
    );
  }

  if (phase === 'room-questions') {
    const room = interviewRooms[currentRoomIndex];
    const roomQs = getRoomQuestionsForType(room?.type || '');
    const currentQ = roomQs[roomQuestionIndex];

    return (
      <RoomQuestionsPhase
        room={room}
        currentIndex={currentRoomIndex}
        totalRooms={interviewRooms.length}
        question={currentQ}
        questionIndex={roomQuestionIndex}
        totalQuestions={roomQs.length}
        value={room?.answers[currentQ?.id]}
        onAnswer={(id, val) => handleRoomAnswer(id, val)}
        onBack={() => setPhase('rooms-list')}
      />
    );
  }

  if (phase === 'global-equip') {
    const visibleQs = getVisibleEquipQuestions();
    const currentQ = visibleQs[equipIndex];
    if (!currentQ) {
      setPhase('summary');
      return null;
    }
    return (
      <GlobalEquipPhase
        question={currentQ}
        onAnswer={handleEquipAnswer}
        onSkip={skipEquip}
      />
    );
  }

  // Фаза ввода количества для count-based оборудования
  if (equipAskingCount) {
    return (
      <EquipCountPhase
        questionId={equipAskingCount}
        questionLabel={getEquipCountLabel(equipAskingCount)}
        onAnswer={handleEquipCountAnswer}
        onBack={() => setEquipAskingCount(null)}
      />
    );
  }

  if (phase === 'summary') {
    return (
      <SummaryPhase
        propertyType={propertyType!}
        rooms={interviewRooms}
        globalEquipment={globalEquipment}
        info={info}
        onCalculate={calculate}
        isCalculating={isCalculating}
      />
    );
  }

  if (phase === 'result' && result) {
    return (
      <div className="flex flex-1 min-w-0">
        <ResultView
          result={result}
          propertyType={propertyType}
          propertyInfo={info}
          rooms={interviewRooms}
          globalEquipment={globalEquipment}
          projectName={context?.project_name}
          projectId={context?.project_id}
          floorNumber={context?.rooms?.[0]?.floor_number || 1}
          onEdit={() => setShowEditModal(true)}
        />
        {showEditModal && (
          <EditInterviewModal
            info={info}
            rooms={interviewRooms}
            globalEquipment={globalEquipment}
            result={result}
            onSave={handleEditSave}
            onCancel={() => setShowEditModal(false)}
          />
        )}
      </div>
    );
  }

  return null;
}

// ===== КОМПОНЕНТЫ =====

function PropertyTypePhase({ onSelect }: { onSelect: (type: PropertyType) => void }) {
  return (
    <div className="">
      <div className="bg-white rounded-2xl shadow-lg p-8">
        <div className="text-center mb-8">
          <Home size={48} className="mx-auto mb-4 text-blue-600" />
          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            Тип недвижимости
          </h2>
          <p className="text-gray-500">Выберите тип вашего объекта</p>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <button
            onClick={() => onSelect('apartment')}
            className="p-8 rounded-2xl border-2 border-gray-200 hover:border-blue-500 hover:bg-blue-50 transition-colors text-center"
          >
            <Building size={48} className="mx-auto mb-3 text-gray-700" />
            <span className="text-xl font-medium text-gray-900">Квартира</span>
            <p className="text-sm text-gray-500 mt-1">Многоквартирный дом</p>
          </button>

          <button
            onClick={() => onSelect('house')}
            className="p-8 rounded-2xl border-2 border-gray-200 hover:border-blue-500 hover:bg-blue-50 transition-colors text-center"
          >
            <Building2 size={48} className="mx-auto mb-3 text-gray-700" />
            <span className="text-xl font-medium text-gray-900">Частный дом</span>
            <p className="text-sm text-gray-500 mt-1">Коттедж, таунхаус</p>
          </button>
        </div>
      </div>
    </div>
  );
}

// Выбор количества этажей для дома
function FloorsCountPhase({
  onNext,
  onBack,
}: {
  onNext: () => void;
  onBack: () => void;
}) {
  const [count, setCount] = useState(2);

  return (
    <div className="">
      <div className="bg-white rounded-2xl shadow-lg p-8 text-center">
        <Building2 size={48} className="mx-auto mb-4 text-blue-600" />
        <h2 className="text-2xl font-bold text-gray-900 mb-2">
          Количество этажей
        </h2>
        <p className="text-gray-500 mb-8">Сколько этажей в вашем доме?</p>

        <div className="flex items-center justify-center gap-6 mb-8">
          <button
            onClick={() => setCount(Math.max(1, count - 1))}
            className="p-4 rounded-xl border-2 border-gray-200 hover:border-blue-500"
          >
            <span className="text-3xl">−</span>
          </button>
          <span className="text-5xl font-bold text-gray-900 w-20">{count}</span>
          <button
            onClick={() => setCount(Math.min(5, count + 1))}
            className="p-4 rounded-xl border-2 border-gray-200 hover:border-blue-500"
          >
            <span className="text-3xl">+</span>
          </button>
        </div>

        <div className="flex gap-4">
          <button
            onClick={onBack}
            className="flex-1 px-6 py-3 border border-gray-300 rounded-xl text-gray-700 hover:bg-gray-50"
          >
            <ChevronLeft size={20} className="inline mr-1" />
            Назад
          </button>
          <button
            onClick={onNext}
            className="flex-1 px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700"
          >
            Далее
            <ChevronRight size={20} className="inline ml-1" />
          </button>
        </div>
      </div>
    </div>
  );
}

// Перенаправление на создание комнат
function NoRoomsRedirect({
  propertyType,
  projectId
}: {
  propertyType: PropertyType;
  projectId?: string;
}) {
  const navigate = useNavigate();
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoToFloorPlan = async () => {
    if (!projectId) {
      navigate('/');
      return;
    }

    setIsCreating(true);
    setError(null);

    try {
      // Пытаемся найти существующее здание
      const buildingsData = await api.get(`/api/v1/projects/${projectId}/buildings`);

      if (buildingsData.items && buildingsData.items.length > 0) {
        // Здание есть, ищем этаж
        const building = buildingsData.items[0];
        const floors = await api.get(`/api/v1/buildings/${building.id}/floors`);

        if (floors && floors.length > 0) {
          navigate(`/floor/${floors[0].id}`);
        } else {
          // Создаём этаж
          const newFloor = await api.post(`/api/v1/buildings/${building.id}/floors`, {
            floor_number: 1,
          });
          navigate(`/floor/${newFloor.id}`);
        }
      } else {
        // Создаём здание и этаж
        const newBuilding = await api.post(`/api/v1/projects/${projectId}/buildings`, {
          name: propertyType === 'house' ? 'Дом' : 'Квартира',
          floors_count: 1,
        });

        // Создаём этаж
        const newFloor = await api.post(`/api/v1/buildings/${newBuilding.id}/floors`, {
          floor_number: 1,
        });

        navigate(`/floor/${newFloor.id}`);
      }
    } catch (err) {
      console.error('Error creating/finding floor:', err);
      setError('Не удалось создать этаж. Попробуйте создать здание вручную на странице проекта.');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="">
      <div className="bg-white rounded-2xl shadow-lg p-8 text-center">
        <Layers size={64} className="mx-auto mb-4 text-orange-500" />
        <h2 className="text-2xl font-bold text-gray-900 mb-2">
          Нужно нарисовать помещения
        </h2>
        <p className="text-gray-500 mb-6">
          Сначала нарисуйте помещения на плане этажа, затем вернитесь к интервью
        </p>

        {error && (
          <div className="mb-4 p-3 bg-red-50 text-red-700 rounded-lg text-sm">
            {error}
          </div>
        )}

        <div className="flex flex-col gap-3">
          <button
            onClick={handleGoToFloorPlan}
            disabled={isCreating}
            className="px-6 py-4 bg-blue-600 text-white rounded-xl hover:bg-blue-700 text-lg disabled:opacity-50"
          >
            {isCreating ? (
              <>Создание этажа...</>
            ) : (
              <>
                <Layers size={20} className="inline mr-2" />
                Перейти к плану этажа
              </>
            )}
          </button>
          <button
            onClick={() => navigate('/')}
            className="px-6 py-3 border border-gray-300 rounded-xl text-gray-700 hover:bg-gray-50"
          >
            К списку проектов
          </button>
        </div>
      </div>
    </div>
  );
}

function InfoPhase({
  question,
  questionIndex,
  totalQuestions,
  value,
  onAnswer,
  onBack,
}: {
  question: InfoQuestion;
  questionIndex: number;
  totalQuestions: number;
  value: any;
  onAnswer: (id: string, value: any) => void;
  onBack: () => void;
}) {
  return (
    <div className="">
      <div className="bg-white rounded-2xl shadow-lg p-8">
        {/* Прогресс */}
        <div className="mb-6">
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-500 transition-all"
              style={{ width: `${((questionIndex + 1) / totalQuestions) * 100}%` }}
            />
          </div>
          <div className="text-sm text-gray-500 mt-1">
            {questionIndex + 1} из {totalQuestions}
          </div>
        </div>

        <h2 className="text-xl font-semibold text-gray-900 mb-2">
          {question.question}
        </h2>
        {question.hint && (
          <p className="text-gray-500 text-sm mb-6">{question.hint}</p>
        )}

        <div className="mb-8">
          <QuestionInput question={question} value={value} onChange={(v) => onAnswer(question.id, v)} />
        </div>

        <button
          onClick={onBack}
          className="px-6 py-3 border border-gray-300 rounded-xl text-gray-700 hover:bg-gray-50"
        >
          <ChevronLeft size={20} className="inline mr-1" />
          Назад
        </button>
      </div>
    </div>
  );
}

function RoomsListPhase({
  rooms,
  onSelectRoom,
  onContinue,
  onBack,
}: {
  rooms: Room[];
  onSelectRoom: (idx: number) => void;
  onContinue: () => void;
  onBack: () => void;
}) {
  const roomsWithoutType = rooms.filter(r => !r.type);
  const allTypesSelected = roomsWithoutType.length === 0;
  const firstWithoutTypeIdx = rooms.findIndex(r => !r.type);

  return (
    <div className="">
      <div className="bg-white rounded-2xl shadow-lg p-8">
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-2">
            <Building size={24} className="text-blue-600" />
            <h2 className="text-xl font-semibold text-gray-900">Помещения</h2>
          </div>
          <p className="text-gray-500">
            Всего: {rooms.length} помещений
            {!allTypesSelected && (
              <span className="text-orange-500 ml-2">
                • {roomsWithoutType.length} без типа
              </span>
            )}
          </p>
        </div>

        <div className="space-y-2 mb-8">
          {rooms.map((room, idx) => {
            const roomType = ROOM_TYPES.find(t => t.id === room.type);
            const isNext = idx === firstWithoutTypeIdx;

            return (
              <button
                key={room.id}
                onClick={() => onSelectRoom(idx)}
                className={`w-full p-4 rounded-xl border-2 text-left transition-colors ${
                  isNext
                    ? 'border-blue-500 bg-blue-50'
                    : room.type
                    ? 'border-green-200 bg-green-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{roomType?.icon || '❓'}</span>
                    <div>
                      <div className="font-medium text-gray-900">
                        {room.name || 'Комната'}
                      </div>
                      <div className="text-sm text-gray-500">
                        {roomType?.name || 'Выберите тип'}
                      </div>
                    </div>
                  </div>
                  {room.type ? (
                    <Check size={20} className="text-green-500" />
                  ) : (
                    <span className="text-gray-400">→</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex gap-4">
          <button
            onClick={onBack}
            className="px-6 py-3 border border-gray-300 rounded-xl text-gray-700 hover:bg-gray-50"
          >
            <ChevronLeft size={20} className="inline mr-1" />
            Назад
          </button>
          <button
            onClick={onContinue}
            disabled={!allTypesSelected}
            className={`flex-1 px-6 py-3 rounded-xl text-white transition-colors ${
              allTypesSelected
                ? 'bg-blue-600 hover:bg-blue-700'
                : 'bg-gray-300 cursor-not-allowed'
            }`}
          >
            Продолжить
            <ChevronRight size={20} className="inline ml-1" />
          </button>
        </div>
      </div>
    </div>
  );
}

function RoomTypePhase({
  room,
  currentIndex,
  totalRooms,
  onSelectType,
  onBack,
}: {
  room: Room;
  currentIndex: number;
  totalRooms: number;
  onSelectType: (type: string) => void;
  onBack: () => void;
}) {
  return (
    <div className="">
      <div className="bg-white rounded-2xl shadow-lg p-8">
        <div className="mb-6">
          <div className="text-sm text-gray-500 mb-1">
            Помещение {currentIndex + 1} из {totalRooms}
          </div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">
            Тип: "{room.name || 'Комната'}"
          </h2>
          <p className="text-gray-500">Выберите тип помещения</p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {ROOM_TYPES.map((type) => (
            <button
              key={type.id}
              onClick={() => onSelectType(type.id)}
              className="p-4 rounded-xl border-2 border-gray-200 hover:border-blue-500 hover:bg-blue-50 transition-colors text-left"
            >
              <span className="text-2xl block mb-1">{type.icon}</span>
              <span className="font-medium text-gray-900">{type.name}</span>
            </button>
          ))}
        </div>

        <button
          onClick={onBack}
          className="mt-6 px-6 py-3 border border-gray-300 rounded-xl text-gray-700 hover:bg-gray-50"
        >
          <ChevronLeft size={20} className="inline mr-1" />
          К списку помещений
        </button>
      </div>
    </div>
  );
}

function RoomQuestionsPhase({
  room,
  currentIndex,
  totalRooms,
  question,
  questionIndex,
  totalQuestions,
  value,
  onAnswer,
  onBack,
}: {
  room: Room;
  currentIndex: number;
  totalRooms: number;
  question: RoomQuestion;
  questionIndex: number;
  totalQuestions: number;
  value: any;
  onAnswer: (id: string, value: any) => void;
  onBack: () => void;
}) {
  const roomType = ROOM_TYPES.find(r => r.id === room.type);

  return (
    <div className="">
      <div className="bg-white rounded-2xl shadow-lg p-8">
        <div className="flex items-center gap-4 mb-6">
          <span className="text-2xl">{roomType?.icon}</span>
          <div>
            <span className="font-medium text-gray-900">{room.name}</span>
            <span className="text-gray-500 ml-2">
              • {currentIndex + 1} из {totalRooms}
            </span>
          </div>
        </div>

        <div className="mb-6">
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-500 transition-all"
              style={{ width: `${((questionIndex + 1) / totalQuestions) * 100}%` }}
            />
          </div>
          <div className="text-sm text-gray-500 mt-1">
            Вопрос {questionIndex + 1} из {totalQuestions}
          </div>
        </div>

        <h2 className="text-xl font-semibold text-gray-900 mb-6">
          {question.question}
        </h2>

        <div className="mb-8">
          <RoomQuestionInput
            question={question}
            value={value}
            onChange={(v) => onAnswer(question.id, v)}
          />
        </div>

        <button
          onClick={onBack}
          className="px-6 py-3 border border-gray-300 rounded-xl text-gray-700 hover:bg-gray-50"
        >
          <ChevronLeft size={20} className="inline mr-1" />
          К списку помещений
        </button>
      </div>
    </div>
  );
}

function RoomQuestionInput({
  question,
  value,
  onChange,
}: {
  question: RoomQuestion;
  value: any;
  onChange: (v: any) => void;
}) {
  const [localValue, setLocalValue] = useState<number | ''>(value ?? '');

  // Синхронизируем локальное значение при изменении внешнего value
  useEffect(() => {
    setLocalValue(value ?? '');
  }, [value, question.id]);

  const handleSubmit = () => {
    const numValue = typeof localValue === 'number' ? localValue : (parseFloat(String(localValue)) || 0);
    onChange(numValue);
  };

  if (question.type === 'boolean') {
    return (
      <div className="flex gap-4">
        <button
          onClick={() => {
            onChange(true);
          }}
          className={`flex-1 p-4 rounded-xl border-2 transition-colors ${
            value === true ? 'border-green-500 bg-green-50' : 'border-gray-200'
          }`}
        >
          <Check size={24} className="mx-auto mb-2" />
          Да
        </button>
        <button
          onClick={() => {
            onChange(false);
          }}
          className={`flex-1 p-4 rounded-xl border-2 transition-colors ${
            value === false ? 'border-red-500 bg-red-50' : 'border-gray-200'
          }`}
        >
          <span className="text-2xl mx-auto block mb-1">×</span>
          Нет
        </button>
      </div>
    );
  }

  if (question.type === 'select') {
    return (
      <div className="space-y-3">
        {question.options?.map((opt) => (
          <button
            key={opt.value}
            onClick={() => {
              onChange(opt.value);
            }}
            className={`w-full p-4 text-left rounded-xl border-2 transition-colors ${
              value === opt.value
                ? 'border-blue-500 bg-blue-50 text-blue-700'
                : 'border-gray-200 hover:border-gray-300'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    );
  }

  // number input — локальное состояние, подтверждение по Enter или кнопке
  return (
    <div className="flex items-center gap-4">
      <input
        type="number"
        value={localValue}
        onChange={(e) => {
          const parsed = e.target.value === '' ? '' : parseFloat(e.target.value);
          setLocalValue(parsed);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            handleSubmit();
          }
        }}
        min={question.min || 0}
        max={question.max}
        placeholder="0"
        className="flex-1 p-4 text-2xl border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none text-center"
      />
      {question.unit && (
        <span className="text-2xl text-gray-400 font-medium">{question.unit}</span>
      )}
      <button
        onClick={handleSubmit}
        className="px-4 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 font-medium"
      >
        OK
      </button>
    </div>
  );
}

function QuestionInput({
  question,
  value,
  onChange,
}: {
  question: InfoQuestion;
  value: any;
  onChange: (v: any) => void;
}) {
  const [localValue, setLocalValue] = useState<number | ''>(value ?? '');

  // Синхронизируем локальное значение при изменении внешнего value
  useEffect(() => {
    setLocalValue(value ?? '');
  }, [value, question.id]);

  const handleSubmit = () => {
    const numValue = typeof localValue === 'number' ? localValue : (parseFloat(String(localValue)) || 0);
    onChange(numValue);
  };

  switch (question.type) {
    case 'boolean':
      return (
        <div className="flex gap-4">
          <button
            onClick={() => {
              onChange(true);
            }}
            className={`flex-1 p-4 rounded-xl border-2 transition-colors ${
              value === true ? 'border-green-500 bg-green-50' : 'border-gray-200'
            }`}
          >
            <Check size={24} className="mx-auto mb-2" />
            Да
          </button>
          <button
            onClick={() => {
              onChange(false);
            }}
            className={`flex-1 p-4 rounded-xl border-2 transition-colors ${
              value === false ? 'border-red-500 bg-red-50' : 'border-gray-200'
            }`}
          >
            <span className="text-2xl mx-auto block mb-1">×</span>
            Нет
          </button>
        </div>
      );

    case 'select':
      return (
        <div className="space-y-3">
          {question.options?.map((opt) => (
            <button
              key={opt.value}
              onClick={() => {
                onChange(opt.value);
              }}
              className={`w-full p-4 text-left rounded-xl border-2 transition-colors ${
                value === opt.value
                  ? 'border-blue-500 bg-blue-50 text-blue-700'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      );

    case 'number':
      return (
        <div className="flex items-center gap-4">
          <input
            type="number"
            value={localValue}
            onChange={(e) => {
              const parsed = e.target.value === '' ? '' : parseFloat(e.target.value);
              setLocalValue(parsed);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSubmit();
              }
            }}
            min={question.min || 0}
            max={question.max}
            placeholder="0"
            className="flex-1 p-4 text-2xl border-2 border-gray-200 rounded-xl focus:border-blue-500 focus:outline-none text-center"
          />
          {question.unit && (
            <span className="text-2xl text-gray-400 font-medium">{question.unit}</span>
          )}
          <button
            onClick={handleSubmit}
            className="px-4 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 font-medium"
          >
            OK
          </button>
        </div>
      );

    default:
      return null;
  }
}

// ===== КОМПОНЕНТЫ =====

function GlobalEquipPhase({
  question,
  onAnswer,
  onSkip,
}: {
  question: GlobalEquipQuestion;
  onAnswer: (id: string, placed: boolean, roomId?: string) => void;
  onSkip: () => void;
}) {
  return (
    <div className="">
      <div className="bg-white rounded-2xl shadow-lg p-8">
        <div className="mb-6">
          <div className="text-sm text-blue-600 font-medium mb-1">Оборудование</div>
          <h2 className="text-xl font-semibold text-gray-900">{question.question}</h2>
          {question.roomHint && (
            <p className="text-gray-500 text-sm mt-1">{question.roomHint}</p>
          )}
        </div>

        <div className="space-y-3 mb-8">
          <button
            onClick={() => onAnswer(question.id, true)}
            className="w-full p-4 rounded-xl border-2 border-green-200 hover:border-green-500 hover:bg-green-50 transition-colors text-center"
          >
            <span className="font-medium text-gray-900">Да, есть</span>
          </button>

          <button
            onClick={() => onAnswer(question.id, false)}
            className="w-full p-4 rounded-xl border-2 border-gray-200 hover:border-red-500 hover:bg-red-50 transition-colors text-center"
          >
            <span className="font-medium text-gray-900">Нет</span>
          </button>
        </div>

        <button
          onClick={onSkip}
          className="w-full text-gray-500 hover:text-gray-700 py-2"
        >
          Пропустить →
        </button>
      </div>
    </div>
  );
}

// ===== ВВОД КОЛИЧЕСТВА ОБОРУДОВАНИЯ =====

function EquipCountPhase({
  questionId,
  questionLabel,
  onAnswer,
  onBack,
}: {
  questionId: string;
  questionLabel: string;
  onAnswer: (questionId: string, count: number) => void;
  onBack: () => void;
}) {
  const [count, setCount] = useState(1);

  const presets = [1, 2, 3];

  return (
    <div className="">
      <div className="bg-white rounded-2xl shadow-lg p-8">
        <button
          onClick={onBack}
          className="mb-6 text-gray-500 hover:text-gray-700 flex items-center gap-1"
        >
          <ChevronLeft size={20} />
          Назад
        </button>

        <div className="mb-8">
          <div className="text-sm text-blue-600 font-medium mb-2">Количество</div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">
            Сколько {questionLabel}?
          </h2>
          <p className="text-gray-500 text-sm">
            Укажите количество единиц оборудования
          </p>
        </div>

        <div className="mb-8">
          <div className="flex items-center gap-4 mb-6">
            <button
              onClick={() => setCount(Math.max(1, count - 1))}
              className="w-12 h-12 rounded-full border-2 border-gray-300 flex items-center justify-center text-xl font-bold hover:border-blue-500"
            >
              −
            </button>
            <input
              type="number"
              min={1}
              max={20}
              value={count}
              onChange={(e) => setCount(Math.max(1, parseInt(e.target.value) || 1))}
              className="w-24 h-14 text-center text-2xl font-bold border-2 border-gray-300 rounded-xl focus:border-blue-500 focus:outline-none"
            />
            <button
              onClick={() => setCount(Math.min(20, count + 1))}
              className="w-12 h-12 rounded-full border-2 border-gray-300 flex items-center justify-center text-xl font-bold hover:border-blue-500"
            >
              +
            </button>
          </div>

          <div className="flex gap-2">
            {presets.map(n => (
              <button
                key={n}
                onClick={() => setCount(n)}
                className={`px-4 py-2 rounded-lg font-medium ${
                  count === n
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={() => onAnswer(questionId, count)}
          className="w-full py-4 bg-blue-600 text-white rounded-xl font-medium hover:bg-blue-700"
        >
          Подтвердить ({count} {questionLabel})
        </button>
      </div>
    </div>
  );
}

function SummaryPhase({
  propertyType,
  rooms,
  globalEquipment,
  info,
  onCalculate,
  isCalculating,
}: {
  propertyType: 'apartment' | 'house';
  rooms: Room[];
  globalEquipment: Record<string, { placed: boolean; roomId?: string }>;
  info: Record<string, any>;
  onCalculate: () => void;
  isCalculating: boolean;
}) {
  const placedEquip = Object.entries(globalEquipment).filter(([_, v]) => v.placed);
  const roomsByType = rooms.reduce((acc, r) => {
    const type = ROOM_TYPES.find(t => t.id === r.type)?.name || 'Неизвестно';
    acc[type] = (acc[type] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="mx-auto">
      <div className="bg-white rounded-2xl shadow-lg p-8">
        <h2 className="text-2xl font-bold text-gray-900 mb-6">Проверка данных</h2>

        <div className="mb-6 p-4 bg-gray-50 rounded-xl">
          <div className="flex items-center gap-3">
            {propertyType === 'apartment' ? <Building size={24} /> : <Building2 size={24} />}
            <span className="font-medium text-gray-900">
              {propertyType === 'apartment' ? 'Квартира' : 'Частный дом'}
            </span>
          </div>
        </div>

        <div className="mb-8">
          <h3 className="text-lg font-semibold text-gray-900 mb-3">
            Помещений: {rooms.length}
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
            {Object.entries(roomsByType).map(([type, count]) => (
              <div key={type} className="p-3 bg-gray-50 rounded-lg text-sm">
                <span className="text-gray-600">{type}:</span>
                <span className="font-medium text-gray-900 ml-2">{count}</span>
              </div>
            ))}
          </div>
        </div>

        {placedEquip.length > 0 && (
          <div className="mb-8">
            <h3 className="text-lg font-semibold text-gray-900 mb-3">
              Оборудование ({placedEquip.length})
            </h3>
            <div className="flex flex-wrap gap-2">
              {placedEquip.map(([id]) => {
                const q = globalEquipQuestions.find(q => q.id === id);
                const isCountBased = ['refrigerator_count', 'freezer_count', 'washing_machine_count',
                                      'dryer_count', 'dishwasher_count', 'ac_count'].includes(id);
                const count = isCountBased ? (info[id] || 0) : null;
                return (
                  <span key={id} className="px-3 py-1.5 bg-green-100 text-green-700 rounded-lg text-sm">
                    {q?.question}{count !== null ? ` (${count} шт.)` : ''}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        <button
          onClick={onCalculate}
          disabled={isCalculating}
          className="w-full px-6 py-4 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:opacity-50 text-lg font-medium"
        >
          {isCalculating ? 'Расчёт...' : 'Рассчитать нагрузку'}
        </button>
      </div>
    </div>
  );
}

function ResultView({
  result,
  propertyType,
  propertyInfo,
  rooms,
  globalEquipment,
  projectName,
  projectId,
  floorNumber,
  onEdit
}: {
  result: CalculationResult;
  propertyType: PropertyType;
  propertyInfo: Record<string, any>;
  rooms: Room[];
  globalEquipment: Record<string, { placed: boolean; roomId?: string }>;
  projectName?: string;
  projectId?: string;
  floorNumber?: number;
  onEdit?: () => void;
}) {
  // Категории breakdown
  const breakdownLabels: Record<string, string> = {
    lighting: 'Освещение',
    sockets: 'Розетки',
    kitchen: 'Кухня',
    rooms: 'Комнаты',
    bathroom: 'Санузел',
    special: 'Спец. оборуд.',
    house: 'Дом/Участок',
  };
  const breakdownColors: Record<string, string> = {
    lighting: '#fbbf24',
    sockets: '#3b82f6',
    kitchen: '#ef4444',
    rooms: '#8b5cf6',
    bathroom: '#06b6d4',
    special: '#10b981',
    house: '#f97316',
  };

  // Комнаты с мощностью
  const roomsWithPower = rooms.map((room) => {
    const roomBreakdown = calculateRoomBreakdown(room);
    return {
      ...room,
      power: roomBreakdown.total,
      breakdown: roomBreakdown,
    };
  });

  return (
    <div className="flex flex-col w-full min-w-0 bg-gray-50">
      {/* Header */}
      <div className="p-4 border-b border-gray-200 bg-white">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
              <Zap size={20} className="text-orange-600" />
            </div>
            <div>
              <h2 className="font-semibold text-gray-900">Расчёт нагрузки</h2>
              <p className="text-sm text-gray-500">
                {propertyType === 'apartment' ? 'Квартира' : 'Частный дом'}
                {floorNumber ? `, Этаж ${floorNumber}` : ''}
              </p>
            </div>
          </div>
          {onEdit && (
            <button onClick={onEdit} className="swiss-pencil-btn text-sm">
              <Pencil size={14} />
              Редактировать
            </button>
          )}
        </div>
      </div>

      {/* Скроллируемый контент */}
      <div className="flex-1 overflow-y-auto">
        {/* Ключевые метрики - крупные карточки */}
        <div className="p-4 border-b border-gray-200 bg-white">
          <div className="grid grid-cols-2 gap-3">
            {/* Установленная мощность */}
            <div className="bg-gradient-to-br from-gray-100 to-gray-50 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Установленная</span>
                <Zap size={16} className="text-gray-400" />
              </div>
              <div className="text-3xl font-bold text-gray-900">{result.installedPower.toFixed(1)}</div>
              <div className="text-sm text-gray-500">кВт</div>
            </div>

            {/* Расчётная мощность */}
            <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-orange-600 uppercase tracking-wide">Расчётная</span>
                <TrendingUp size={16} className="text-orange-500" />
              </div>
              <div className="text-3xl font-bold text-orange-600">{result.calculatedPower.toFixed(1)}</div>
              <div className="text-sm text-orange-500">кВт</div>
            </div>

            {/* Полная мощность */}
            <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-green-600 uppercase tracking-wide">Полная (резерв)</span>
                <Battery size={16} className="text-green-500" />
              </div>
              <div className="text-3xl font-bold text-green-600">{result.fullPower.toFixed(1)}</div>
              <div className="text-sm text-green-500">кВт</div>
            </div>

            {/* Ток */}
            <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-blue-600 uppercase tracking-wide">Номинальный ток</span>
                <Activity size={16} className="text-blue-500" />
              </div>
              <div className="text-3xl font-bold text-blue-600">{result.current.toFixed(1)}</div>
              <div className="text-sm text-blue-500">А ({result.phases === 3 ? '3 фазы' : '1 фаза'})</div>
            </div>
          </div>
        </div>

        {/* Параметры объекта — улучшенный dashboard */}
        <div className="p-4 border-b border-gray-200 bg-gradient-to-br from-gray-50 to-white">
          <h3 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
            <Home size={14} className="text-orange-500" />
            Параметры объекта
          </h3>

          {/* Основная информация — карточки */}
          <div className="grid grid-cols-2 gap-3 mb-4">
            {/* Площадь */}
            <div className="bg-white rounded-xl p-3 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
              <div className="flex items-center gap-2 mb-1">
                <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center">
                  <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5v11m0 0h4m-4 0H8m8-12v4m0 0h4m-4 0l5 5m-5-5l-5 5m5 5v4m0 0h4" />
                  </svg>
                </div>
                <div className="text-xs text-gray-500">Площадь</div>
              </div>
              <div className="text-xl font-bold text-gray-900 ml-10">
                {propertyInfo.total_area || '—'} <span className="text-sm font-medium text-gray-400">м²</span>
              </div>
            </div>

            {/* Количество комнат */}
            <div className="bg-white rounded-xl p-3 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
              <div className="flex items-center gap-2 mb-1">
                <div className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center">
                  <Layers size={16} className="text-purple-600" />
                </div>
                <div className="text-xs text-gray-500">Помещений</div>
              </div>
              <div className="text-xl font-bold text-gray-900 ml-10">
                {rooms.length || '—'} <span className="text-sm font-medium text-gray-400">шт.</span>
              </div>
            </div>

            {/* Жильцов */}
            <div className="bg-white rounded-xl p-3 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
              <div className="flex items-center gap-2 mb-1">
                <div className="w-8 h-8 rounded-lg bg-green-100 flex items-center justify-center">
                  <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                  </svg>
                </div>
                <div className="text-xs text-gray-500">Жильцов</div>
              </div>
              <div className="text-xl font-bold text-gray-900 ml-10">
                {propertyInfo.residents || '—'} <span className="text-sm font-medium text-gray-400">чел.</span>
              </div>
            </div>

            {/* Договорная мощность */}
            <div className="bg-white rounded-xl p-3 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
              <div className="flex items-center gap-2 mb-1">
                <div className="w-8 h-8 rounded-lg bg-orange-100 flex items-center justify-center">
                  <Zap size={16} className="text-orange-600" />
                </div>
                <div className="text-xs text-gray-500">Договорная</div>
              </div>
              <div className="text-xl font-bold text-orange-600 ml-10">
                {propertyInfo.contract_power || '—'} <span className="text-sm font-medium text-gray-400">кВт</span>
              </div>
            </div>
          </div>

          {/* Дополнительная информация — сеть и резерв */}
          <div className="flex gap-3">
            {/* Сеть */}
            <div className="flex-1 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl p-3 border border-blue-100">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded bg-blue-500 flex items-center justify-center">
                    <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                  </div>
                  <span className="text-xs text-blue-700 font-medium">Сеть</span>
                </div>
                <span className="text-sm font-bold text-blue-800">
                  {result.phases === 3 ? '380В' : '220В'} / {result.phases === 3 ? '3 фазы' : '1 фаза'}
                </span>
              </div>
            </div>

            {/* Резерв */}
            {propertyInfo.reserve_power > 0 && (
              <div className="flex-1 bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl p-3 border border-green-100">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded bg-green-500 flex items-center justify-center">
                      <Battery size={12} className="text-white" />
                    </div>
                    <span className="text-xs text-green-700 font-medium">Резерв</span>
                  </div>
                  <span className="text-sm font-bold text-green-800">
                    +{propertyInfo.reserve_power}%
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Общая площадь */}
          <div className="mt-3 bg-gradient-to-r from-cyan-50 to-blue-50 rounded-xl p-3 border border-cyan-100">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded bg-cyan-500 flex items-center justify-center">
                  <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5v11m0 0h4m-4 0H8m8-12v4m0 0h4m-4 0l5 5m-5-5l-5 5m5 5v4m0 0h4" />
                  </svg>
                </div>
                <span className="text-xs text-cyan-700 font-medium">Общая площадь</span>
              </div>
              <span className="text-sm font-bold text-cyan-800">
                {propertyInfo.total_area || '—'} м²
              </span>
            </div>
          </div>
        </div>

        {/* Breakdown по категориям */}
        <div className="p-4 border-b border-gray-200 bg-white">
          <h3 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
            <PieChart size={14} className="text-gray-400" />
            Распределение нагрузки
          </h3>
          <div className="space-y-3">
            {Object.entries(result.breakdown)
              .filter(([key, value]) => value > 0)
              .sort((a, b) => b[1] - a[1])
              .map(([key, value]) => {
                const percent = Math.round((value / result.installedPower) * 100);
                const maxPercent = 100;
                const color = breakdownColors[key] || '#6b7280';
                return (
                  <div key={key} className="relative">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-medium text-gray-700">{breakdownLabels[key] || key}</span>
                      <span className="text-sm font-mono text-gray-900">{value.toFixed(1)} кВт</span>
                    </div>
                    <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${percent}%`, backgroundColor: color }}
                      />
                    </div>
                    <div className="text-xs text-gray-400 mt-0.5">{percent}%</div>
                  </div>
                );
              })}
          </div>
        </div>

        {/* Помещения с детальной мощностью */}
        <div className="p-4 bg-gradient-to-b from-white to-gray-50">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-gray-700 flex items-center gap-2">
              <Layers size={14} className="text-orange-500" />
              Помещения
            </h3>
            <span className="px-2.5 py-1 bg-orange-100 text-orange-700 text-xs font-medium rounded-full">
              {rooms.length} шт.
            </span>
          </div>

          {/* Компактная сводка */}
          <div className="grid grid-cols-3 gap-2 mb-4 p-3 bg-gradient-to-r from-slate-800 to-slate-700 rounded-xl">
            <div className="text-center">
              <div className="text-xs text-slate-400 mb-1">Комнат</div>
              <div className="text-lg font-bold text-white">{roomsWithPower.length}</div>
            </div>
            <div className="text-center border-x border-slate-600">
              <div className="text-xs text-slate-400 mb-1">Макс. нагрузка</div>
              <div className="text-lg font-bold text-orange-400">
                {(Math.max(...roomsWithPower.map(r => r.power)) / 1000).toFixed(1)}
                <span className="text-xs text-slate-400 ml-1">кВт</span>
              </div>
            </div>
            <div className="text-center">
              <div className="text-xs text-slate-400 mb-1">Общая</div>
              <div className="text-lg font-bold text-emerald-400">
                {(roomsWithPower.reduce((s, r) => s + r.power, 0) / 1000).toFixed(1)}
                <span className="text-xs text-slate-400 ml-1">кВт</span>
              </div>
            </div>
          </div>

          {/* Список помещений — компактные карточки */}
          <div className="space-y-2">
            {roomsWithPower
              .sort((a, b) => b.power - a.power)
              .map((room, idx) => {
                const roomPct = Math.round((room.power / result.installedPower) * 100);
                const breakdown = room.breakdown;
                const topCategories = Object.entries(breakdown)
                  .filter(([_, value]) => value > 0)
                  .sort((a, b) => b[1] - a[1])
                  .slice(0, 3);
                return (
                  <div
                    key={room.id}
                    className="group relative bg-white rounded-xl p-3 shadow-sm border border-gray-100 hover:shadow-md hover:border-orange-200 transition-all cursor-pointer"
                  >
                    {/* Progress bar сверху */}
                    <div className="absolute top-0 left-0 right-0 h-1 bg-gray-100 rounded-t-xl overflow-hidden">
                      <div
                        className="h-full rounded-r-xl transition-all duration-500"
                        style={{
                          width: `${Math.min(roomPct * 3, 100)}%`,
                          backgroundColor: getRoomTypeColor(room.type)
                        }}
                      />
                    </div>

                    <div className="flex items-center gap-3">
                      {/* Иконка типа */}
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-lg flex-shrink-0 shadow-sm"
                        style={{ backgroundColor: getRoomTypeColor(room.type) + '20', color: getRoomTypeColor(room.type) }}
                      >
                        {getRoomTypeEmoji(room.type)}
                      </div>

                      {/* Название и тип */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-gray-900 truncate">
                            {room.name || `Помещение ${idx + 1}`}
                          </span>
                          {roomPct >= 8 && (
                            <span className="px-1.5 py-0.5 bg-gradient-to-r from-orange-500 to-amber-500 text-white text-xs font-bold rounded-md shadow-sm">
                              {roomPct}%
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-gray-500">
                          <span>{getRoomTypeLabel(room.type)}</span>
                          {room.answers?.room_area && (
                            <span className="text-gray-400">• {room.answers.room_area} м²</span>
                          )}
                        </div>
                      </div>

                      {/* Мощность — крупная */}
                      <div className="text-right flex-shrink-0">
                        <div className="text-xl font-bold text-gray-900">{(room.power / 1000).toFixed(1)}</div>
                        <div className="text-xs text-gray-400">кВт</div>
                      </div>
                    </div>

                    {/* Категории breakdown — горизонтальный bar */}
                    {topCategories.length > 0 && (
                      <div className="mt-2 flex gap-1">
                        {topCategories.map(([key, value]) => {
                          const catPct = Math.round((value / room.power) * 100);
                          const catColor = breakdownColors[key.toLowerCase()] || '#6b7280';
                          return (
                            <div
                              key={key}
                              className="flex items-center gap-1 px-2 py-1 rounded-md bg-gray-50"
                              title={`${breakdownLabels[key.toLowerCase()] || key}: ${(value/1000).toFixed(1)} кВт (${catPct}%)`}
                            >
                              <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: catColor }} />
                              <span className="text-xs text-gray-600">{catPct}%</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
          </div>

          {/* Итого — фиксированная панель */}
          <div className="mt-4 p-4 bg-gradient-to-r from-emerald-500 to-teal-500 rounded-xl shadow-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
                  <TrendingUp size={18} className="text-white" />
                </div>
                <div>
                  <div className="text-sm text-emerald-100">Суммарная мощность помещений</div>
                  <div className="text-xs text-emerald-200">{roomsWithPower.length} помещений</div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold text-white">
                  {(roomsWithPower.reduce((s, r) => s + r.power, 0) / 1000).toFixed(1)}
                </div>
                <div className="text-sm text-emerald-200">кВт</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer с кнопками */}
      <div className="p-4 border-t border-gray-200 bg-white">
        <div className="flex gap-2">
          {projectId && (
            <button
              onClick={async () => {
                try {
                  const response = await fetch(`/api/v1/projects/${projectId}/report-html`);
                  if (response.ok) {
                    const blob = await response.blob();
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `electra-report-${Date.now()}.html`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    URL.revokeObjectURL(url);
                  }
                } catch (err) {
                  console.error('Failed to download report:', err);
                }
              }}
              className="flex-1 py-3 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-xl transition-colors flex items-center justify-center gap-2"
            >
              <Download size={16} />
              Скачать с сервера
            </button>
          )}
          <button
            onClick={onEdit}
            className="flex-1 py-3 bg-orange-500 hover:bg-orange-600 text-white font-semibold rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            <Zap size={16} />
            Пересчитать
          </button>
        </div>
      </div>
    </div>
  );
}

// Вспомогательная функция для расчёта мощности комнаты
function calculateRoomBreakdown(room: Room): { total: number; breakdown: Record<string, number> } {
  const breakdown: Record<string, number> = {};
  const a = room.answers || {};

  // Освещение
  const lightingPower =
    (a.lighting_type === 'central' ? (a.lighting_count || 0) * 200 : 0) +
    (a.lighting_type === 'spots' ? (a.lighting_count || 0) * 50 : 0) +
    (a.lighting_type === 'led_strip' ? (a.led_strip_meters || 0) * 10 : 0);
  breakdown['Освещение'] = lightingPower;

  // Розетки
  const socketPower = (a.sockets_16a || 0) * 200 + (a.sockets_usb || 0) * 20;
  breakdown['Розетки'] = socketPower;

  // Оборудование
  const equipPower = calculateEquipmentPower(room.type, a);
  breakdown['Оборудование'] = equipPower;

  const total = lightingPower + socketPower + equipPower;
  return { total, breakdown };
}

// Расчёт мощности оборудования
function calculateEquipmentPower(roomType: string, answers: Record<string, any>): number {
  let power = 0;

  // Кухонное оборудование
  if (answers['has_refrigerator']) power += 150;
  if (answers['has_microwave']) power += 1200;
  if (answers['has_kettle']) power += 2000;
  if (answers['has_coffee_machine']) power += 1500;
  if (answers['has_range_hood']) power += 200;
  if (answers['has_stove']) power += 6000;
  if (answers['has_dishwasher']) power += 1200;

  // Бытовое
  if (answers['has_washing_machine']) power += 2000;
  if (answers['has_towel_dryer']) power += 500;
  if (answers['has_warm_floor']) power += (answers.warm_floor_area || 5) * 120;
  if (answers['water_heater']) power += answers.water_heater === 'flow' ? 18000 : 1500;

  // Мультимедиа
  if (answers['tv_count']) power += (answers['tv_count'] as number) * 200;
  if (answers['computer_count']) power += (answers['computer_count'] as number) * 500;
  if (answers['has_game_console']) power += 150;
  if (answers['has_ac_socket']) power += 2000;

  // Прочее
  if (answers['has_heater']) power += 2000;
  if (answers['has_auto_gate']) power += 300;
  if (answers['has_car_charger']) power += 7000;

  return power;
}

// Цвета для типов комнат
function getRoomTypeColor(type: string | undefined): string {
  const colors: Record<string, string> = {
    kitchen: '#ef4444',
    living: '#8b5cf6',
    bedroom: '#3b82f6',
    childroom: '#ec4899',
    bathroom: '#06b6d4',
    combined: '#0ea5e9',
    toilet: '#14b8a6',
    hallway: '#f59e0b',
    study: '#6366f1',
    balcony: '#84cc16',
    loggia: '#a3e635',
    garage: '#78716c',
    sauna: '#f97316',
    utility: '#64748b',
    storage: '#94a3b8',
    wardrobe: '#c084fc',
  };
  return colors[type || ''] || '#6b7280';
}

// Вспомогательная функция для лейбла типа комнаты
function getRoomTypeLabel(type: string | undefined): string {
  const labels: Record<string, string> = {
    living: 'Гостиная',
    bedroom: 'Спальня',
    kitchen: 'Кухня',
    bathroom: 'Ванная',
    combined: 'С/у совмещённый',
    toilet: 'Туалет',
    hallway: 'Прихожая',
    corridor: 'Коридор',
    study: 'Кабинет',
    childroom: 'Детская',
    balcony: 'Балкон',
    loggia: 'Лоджия',
    garage: 'Гараж',
    sauna: 'Сауна',
    utility: 'Хозяйственная',
    storage: 'Кладовая',
    wardrobe: 'Гардеробная',
  };
  return labels[type || ''] || type || 'Комната';
}

// Иконки-эмодзи для типов комнат
function getRoomTypeEmoji(type: string | undefined): string {
  const emojis: Record<string, string> = {
    kitchen: '🍳',
    living: '🛋️',
    bedroom: '🛏️',
    childroom: '🎮',
    bathroom: '🚿',
    combined: '🚽',
    toilet: '🚾',
    hallway: '🚪',
    corridor: '↔️',
    study: '💻',
    balcony: '🌿',
    loggia: '🌱',
    garage: '🚗',
    sauna: '🧖',
    utility: '🔧',
    storage: '📦',
    wardrobe: '👕',
  };
  return emojis[type || ''] || '🏠';
}

// ===== РАСЧЁТ =====

// ===== КОНСТАНТЫ ПУЭ =====

// Минимальные сечения кабелей (ПУЭ п. 7.1.34-7.1.37)
const MIN_CABLE_SECTION = {
  lighting: 1.5,   // Освещение: минимум 1.5 мм²
  sockets: 2.5,    // Розетки: минимум 2.5 мм² (ОБЯЗАТЕЛЬНО per ПУЭ!)
  fixed: 2.5,      // Стационарные приёмники: минимум 2.5 мм²
  highPower: 2.5,  // Приёмники ≥2 кВт: минимум 2.5 мм²
};

// Порог трёхфазного питания (ПУЭ п. 1.2.22)
const THREE_PHASE_POWER_THRESHOLD = 7000; // 7 кВт

// Таблица сечений кабелей ВВГнг (медь) для открытой прокладки
// I_max, A → сечение, мм²
const CABLE_TABLE = [
  { current: 16, section: 1.5 },
  { current: 21, section: 2.5 },
  { current: 27, section: 4 },
  { current: 35, section: 6 },
  { current: 42, section: 10 },
  { current: 54, section: 16 },
  { current: 65, section: 25 },
];

// Стандартный ряд автоматов
const BREAKER_SERIES = [6, 10, 13, 16, 20, 25, 32, 40, 50, 63];

// ===== ФУНКЦИИ ПОДБОРА =====

/**
 * Подбор сечения кабеля с учётом минимумов ПУЭ
 * ПРАВИЛА:
 * - Розетки: минимум 2.5 мм² (даже если ток маленький)
 * - Освещение: минимум 1.5 мм²
 * - Стационарные приёмники: минимум 2.5 мм²
 */
function selectCableSection(
  current: number,
  circuitType: 'lighting' | 'sockets' | 'fixed'
): number {
  // Определяем минимум по типу линии (ПУЭ)
  const minSection = MIN_CABLE_SECTION[circuitType];

  // Находим сечение по току из таблицы
  let requiredSection = 1.5; // начинаем с минимума
  for (const row of CABLE_TABLE) {
    if (row.current >= current) {
      requiredSection = row.section;
      break;
    }
  }
  if (current > CABLE_TABLE[CABLE_TABLE.length - 1].current) {
    requiredSection = 35; // для больших токов
  }

  // Применяем максимум из минимума ПУЭ и расчётного
  return Math.max(minSection, requiredSection);
}

/**
 * Подбор автомата с учётом типа характеристики
 * B - для освещения (отключение при 3-5× Iном)
 * C - для розеток и смешанных нагрузок (5-10× Iном)
 * D - для индуктивных нагрузок (10-20× Iном)
 */
function selectBreaker(current: number, type: 'B' | 'C' | 'D' = 'C'): { amps: number; type: string } {
  // Автомат должен быть не менее 1.45× расчётного тока линии
  const minBreaker = current * 1.25;

  // Ищем ближайший автомат в ряду
  let breaker = BREAKER_SERIES[0];
  for (const b of BREAKER_SERIES) {
    if (b >= minBreaker) {
      breaker = b;
      break;
    }
  }
  if (minBreaker > BREAKER_SERIES[BREAKER_SERIES.length - 1]) {
    breaker = 80; // для больших токов
  }

    return { amps: breaker, type };
}

function calculateLoad(data: InterviewData): CalculationResult {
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

  // Глобальное оборудование (только то что выбрано)
  for (const [id, equipData] of Object.entries(globalEquipment)) {
    // Пропускаем невыбранное оборудование
    if (!equipData.placed) continue;

    const q = globalEquipQuestions.find(q => q.id === id);
    if (!q) continue;

    // Для счётчиков (количество) получаем значение из globalEquipment.count или info
    if (id.endsWith('_count')) {
      // Приоритет: globalEquipment.count > info[id] > default 1
      const count = equipData.count ?? (info[id] as number) ?? 1;
      if (count > 0) {
        if (id === 'stove_type') {
          // Тип плиты обрабатывается отдельно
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

    // Единичное оборудование (boolean)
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
      // Оборудование распределяется по категориям
      if (id.includes('kitchen')) {
        breakdown.kitchen += q.powerWatts;
      } else if (id.includes('bathroom') || id.includes('washing')) {
        breakdown.bathroom += q.powerWatts;
      } else {
        breakdown.rooms += q.powerWatts;
      }
    }
  }

  // Глобальное кастомное оборудование (Прочее для всего объекта)
  const customGlobalEquip = data.customGlobalEquipment || [];
  for (const equip of customGlobalEquip) {
    if (!equip.name || !equip.powerKw) continue; // Пропускаем пустые

    const powerWatts = equip.powerKw * 1000;

    // Определяем категорию
    if (equip.isFixed) {
      // Стационарные — в rooms
      breakdown.rooms += powerWatts;
    } else {
      // Переносные — в sockets
      breakdown.sockets += powerWatts;
    }

    // Проверяем требование трёхфазного питания
    if (powerWatts >= THREE_PHASE_POWER_THRESHOLD) {
      // Добавим в requiresThreePhase позже
    }
  }

  // Освещение и розетки по комнатам
  for (const floor of floors) {
    for (const room of floor.rooms) {
      const a = room.answers;

      // Освещение
      const lightingType = a['lighting_type'] as string;
      const spots = (a['lighting_count'] as number) || 0;
      const ledMeters = (a['led_strip_meters'] as number) || 0;

      // Базовое освещение (люстра/центральное)
      if (lightingType === 'central' || lightingType === 'mixed') {
        breakdown.lighting += DEFAULT_POWER.lightingCentral; // 200W
      }
      // Споты
      if (spots > 0) {
        breakdown.lighting += spots * DEFAULT_POWER.lightingSpots; // 50W each
      }
      // LED лента (мощность за метр)
      if (ledMeters > 0) {
        breakdown.lighting += ledMeters * DEFAULT_POWER.ledStripPerMeter; // 10W/m
      }

      const sockets = (a['sockets_16a'] as number) || 0;
      breakdown.sockets += sockets * DEFAULT_POWER.socket16a;
      const usbSockets = (a['sockets_usb'] as number) || 0;
      breakdown.sockets += usbSockets * DEFAULT_POWER.socketUsb;

      // Техника по типу комнаты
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
      }

      if (room.type === 'garage') {
        if (a['has_auto_gate']) breakdown.house += DEFAULT_POWER.gateMotor;
        if (a['has_car_charger']) breakdown.house += DEFAULT_POWER.evCharger;
        if (a['has_garage_heater']) breakdown.rooms += DEFAULT_POWER.heater;
      }

      // Балкон/лоджия
      if (room.type === 'balcony' || room.type === 'loggia') {
        const outsideSockets = (a['sockets_outside'] as number) || 0;
        breakdown.sockets += outsideSockets * DEFAULT_POWER.socket16a;
        if (a['has_heater']) breakdown.rooms += DEFAULT_POWER.heater;
      }

      // Гардеробная/кладовая
      if (room.type === 'wardrobe' || room.type === 'storage') {
        const ledMetersWardrobe = (a['led_strip_meters'] as number) || 0;
        breakdown.lighting += ledMetersWardrobe * DEFAULT_POWER.ledStripPerMeter;
      }

      // Котельная/хозяйственная
      if (room.type === 'utility') {
        if (a['has_pump']) breakdown.house += DEFAULT_POWER.pump;
        if (a['has_washing_machine']) breakdown.bathroom += DEFAULT_POWER.washingMachine;
        if (a['has_refrigerator']) breakdown.kitchen += DEFAULT_POWER.refrigerator;
        if (a['has_freezer']) breakdown.kitchen += DEFAULT_POWER.freezer;
      }

      // Сауна
      if (room.type === 'sauna') {
        const saunaPower = (a['sauna_heater_power'] as number) || 0;
        if (saunaPower > 0) {
          breakdown.house += saunaPower;
        }
      }

      // Кастомное оборудование комнаты (Прочее)
      const customEquip = room.customEquipment || [];
      for (const equip of customEquip) {
        if (!equip.name || !equip.powerKw) continue; // Пропускаем пустые

        const powerWatts = equip.powerKw * 1000;

        // Стационарные — в категорию rooms
        // Переносные — добавляем к sockets
        if (equip.isFixed) {
          breakdown.rooms += powerWatts;
        } else {
          breakdown.sockets += powerWatts;
        }
      }
    }
  }

  // Безопасность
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

  // Расчётная мощность
  const socketCount = floors.reduce((sum, f) =>
    sum + f.rooms.reduce((s, r) => {
      const sockets = (r.answers['sockets_16a'] as number) || 0;
      const usbSockets = (r.answers['sockets_usb'] as number) || 0;
      return s + sockets + usbSockets;
    }, 0), 0
  );

  const socketCoeff = socketCount > 20 ? 0.4 : socketCount > 10 ? 0.5 : 0.1;

  const calculatedPower =
    breakdown.lighting * DEMAND_COEFFICIENTS.lighting +
    breakdown.sockets * socketCoeff +
    breakdown.kitchen * DEMAND_COEFFICIENTS.kitchenAppliances +
    breakdown.rooms * 0.5 +
    breakdown.bathroom * DEMAND_COEFFICIENTS.waterHeater +
    breakdown.special;

  const cosPhi = DEMAND_COEFFICIENTS.cosPhi;
  const fullPower = calculatedPower / cosPhi;

  // Резерв мощности
  const reservePercent = (info['reserve_power'] as number) || 15;
  const finalPower = fullPower * (1 + reservePercent / 100);

  // ===== ОПРЕДЕЛЕНИЕ ТИПА СЕТИ =====

  // Проверяем индивидуальные потребители ≥7 кВт (ПУЭ п. 1.2.22)
  const requiresThreePhase: string[] = [];

  // Проверяем глобальное оборудование
  for (const [id, equipData] of Object.entries(globalEquipment)) {
    if (!equipData.placed) continue;

    const q = globalEquipQuestions.find(q => q.id === id);
    if (!q) continue;

    let power = q.powerWatts;
    if (id.endsWith('_count')) {
      const count = equipData.count ?? (info[id] as number) ?? 1;
      power = q.powerWatts * count;
    }

    if (requiresThreePhaseDevice(power)) {
      requiresThreePhase.push(getEquipLabel(id));
    }
  }

  // Индукционная плита
  if (info['stove_type'] === 'induction' && requiresThreePhaseDevice(DEFAULT_POWER.inductionCooktop)) {
    if (!requiresThreePhase.includes('Индукционная плита')) {
      requiresThreePhase.push('Индукционная плита (≥7 кВт)');
    }
  }

  // Проверяем кастомное оборудование комнат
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

  // Проверяем глобальное кастомное оборудование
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

  // Определяем тип ввода
  // Правило: если есть потребитель ≥7 кВт ИЛИ общая мощность > 11 кВт → трёхфазный ввод
  const userPhases = info['phases'];
  let phases: number;

  if (userPhases === 'three') {
    phases = 3;
  } else if (requiresThreePhase.length > 0) {
    // Есть потребители ≥7 кВт → принудительно трёхфазная сеть
    phases = 3;
  } else {
    phases = finalPower > 11 ? 3 : 1;
  }

  const voltage = phases === 3 ? 380 : 220;
  const current = finalPower / (phases === 3 ? Math.sqrt(3) * voltage : voltage);

  // ===== ГЕНЕРАЦИЯ ЛИНИЙ И КАБЕЛЕЙ =====

  const circuits: CircuitLine[] = [];
  const cableRecommendations: CableRecommendation[] = [];

  // Линия освещения (общая)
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
      reason: section >= 2.5
        ? `Минимум 2.5 мм² для освещения (ПУЭ)`
        : `1.5 мм² — минимум для освещения per ПУЭ`,
    });
  }

  // Линия розеток (общая)
  if (breakdown.sockets > 0) {
    // Важно: для розеток минимум 2.5 мм² (ПУЭ п. 7.1.37)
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
      rcdMa: 30, // УЗО 30мА для розеточных линий
    });

    cableRecommendations.push({
      line: 'Линия розеток (220В)',
      section,
      reason: section > 1.5
        ? `Розетки: минимум 2.5 мм² per ПУЭ п.7.1.37`
        : `Розетки: 2.5 мм² (минимум ПУЭ, даже если расчёт даёт меньше)`,
    });
  }

  // Кухонная линия
  if (breakdown.kitchen > 0) {
    const kitchenCurrent = (breakdown.kitchen * DEMAND_COEFFICIENTS.kitchenAppliances) / voltage;

    // Проверяем, нужен ли трёхфазный ввод для кухни
    let isThreePhase = false;
    let kitchenPhases: 1 | 3 = 1;
    let kitchenCurrentCalc = kitchenCurrent;

    // Проверяем плиту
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
      reason: isThreePhase
        ? `Плита ≥7 кВт → трёхфазное подключение per ПУЭ п.1.2.22`
        : section >= 2.5
          ? `Стационарные приёмники кухни: минимум 2.5 мм²`
          : `2.5 мм² (минимум для стационарных приёмников ПУЭ)`,
    });
  }

  // Санузел — обязательно УЗО 30мА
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
      rcdMa: 30, // Обязательно УЗО 30мА для санузла
    });

    cableRecommendations.push({
      line: 'Линия санузла (220В)',
      section,
      reason: section >= 2.5
        ? `Санузел: 2.5 мм² (минимум ПУЭ)`
        : `Санузел: 2.5 мм² (минимум для стационарных приёмников)`,
    });
  }

  // Дом/участок (ЭЗУ, насосы, и т.д.)
  if (breakdown.house > 0) {
    const houseCurrent = breakdown.house / voltage;

    // Проверяем ЭЗУ для авто (может быть ≥7 кВт)
    const hasEvCharger = globalEquipment['ev_charger']?.placed;
    let isThreePhase = hasEvCharger && requiresThreePhaseDevice(DEFAULT_POWER.evCharger);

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
      reason: isThreePhase
        ? `ЭЗУ ≥7 кВт → трёхфазное подключение per ПУЭ п.1.2.22`
        : section >= 2.5
          ? `Стационарные приёмники: минимум 2.5 мм² (ПУЭ)`
          : `2.5 мм² (минимум ПУЭ для стационарных приёмников)`,
    });
  }

  // ===== РЕКОМЕНДАЦИИ =====

  const recommendations: string[] = [];

  // Предупреждение о трёхфазном питании
  if (requiresThreePhase.length > 0) {
    recommendations.push(
      `⚡ Потребители ≥7 кВт требуют трёхфазного питания (380В): ${requiresThreePhase.join(', ')}`
    );
  }

  if (phases === 1 && finalPower > 8) {
    recommendations.push('Рекомендуется трёхфазная сеть (380В) для текущей нагрузки');
  }

  // Линия плиты
  if (info['stove_type'] === 'induction') {
    recommendations.push('Для индукционной плиты (≥7 кВт): отдельная трёхфазная линия, автомат 32А тип C');
  } else if (info['stove_type'] === 'electric') {
    recommendations.push('Для электроплиты: отдельная линия, автомат 32А, кабель 6 мм²');
  }

  // УЗО для санузла
  if (breakdown.bathroom > 0) {
    recommendations.push('Обязательно УЗО 30мА для линий санузла (ПУЭ п. 7.1.82)');
  }

  // Розетки — минимум 2.5 мм²
  if (breakdown.sockets > 0) {
    recommendations.push('Линии розеток: кабель ВВГнг 3×2.5 мм², автомат 16А тип C, УЗО 30мА');
  }

  // Автомат и кабель ввода
  const inputBreaker = selectBreaker(current, phases === 3 ? 'C' : 'C');
  const inputCable = selectCableSection(current, 'fixed');

  recommendations.push(`Автомат ввода: ${inputBreaker.amps}А (тип ${inputBreaker.type})`);
  recommendations.push(`Кабель ввода: ВВГнг ${inputCable} мм² (медь)`);

  // Предупреждение о минимуме 2.5 мм² для розеток
  recommendations.push('⚠️ Важно: для розеток минимум 2.5 мм² независимо от расчёта (ПУЭ п.7.1.37)');

  return {
    installedPower: Math.round(installedPower / 1000 * 100) / 100,
    calculatedPower: Math.round(calculatedPower / 1000 * 100) / 100,
    fullPower: Math.round(finalPower / 1000 * 100) / 100,
    current: Math.round(current * 10) / 10,
    phases,
    breakdown,
    recommendations,
    circuits,
    cableRecommendations,
    requiresThreePhase,
  };
}

// Вспомогательные функции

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

// ===== ЭКСПОРТ ОТЧЁТА =====

function generateReportHTML(params: {
  projectName: string;
  propertyType: PropertyType;
  propertyInfo: Record<string, any>;
  rooms: Room[];
  globalEquipment: Record<string, { placed: boolean; roomId?: string }>;
  result: CalculationResult;
  floorNumber?: number;
}): string {
  const {
    projectName,
    propertyType,
    propertyInfo,
    rooms,
    globalEquipment,
    result,
    floorNumber = 1,
  } = params;

  const date = new Date().toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  // Формируем список помещений с оборудованием
  const roomTypeLabels: Record<string, string> = {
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

  const roomsList = rooms.map((room) => {
    // Получаем вопросы для типа комнаты напрямую из импорта
    const filteredQuestions = roomQuestions.filter((q: RoomQuestion) =>
      q.applicableTo.includes(room.type)
    );
    const answers = room.answers || {};

    // Собираем детали комнаты
    const details: string[] = [];
    const numericDetails: { label: string; value: string }[] = [];

    // Площадь
    if (answers.room_area) {
      numericDetails.push({ label: 'Площадь', value: `${answers.room_area} м²` });
    }

    // Освещение
    if (answers.lighting_type) {
      const lightingLabels: Record<string, string> = {
        none: 'Нет',
        central: 'Люстра',
        spots: 'Споты',
        led_strip: 'LED лента',
        mixed: 'Люстра + споты',
        track: 'Трековые',
      };
      details.push(`${lightingLabels[answers.lighting_type] || answers.lighting_type}`);
      if (answers.lighting_type !== 'none' && answers.lighting_type !== 'central' && answers.lighting_type !== 'mixed') {
        // Показываем мощность для spot/strip
      }
      if (answers.lighting_count) {
        details.push(`${answers.lighting_count} светильников`);
      }
      if (answers.led_strip_meters) {
        details.push(`${answers.led_strip_meters} м LED-ленты`);
      }
      if (answers.has_night_lights) {
        details.push('Ночники');
      }
    }

    // Розетки
    if (answers.sockets_16a) {
      numericDetails.push({ label: 'Розетки 16А', value: `${answers.sockets_16a} шт` });
    }
    if (answers.sockets_usb) {
      numericDetails.push({ label: 'Розетки USB', value: `${answers.sockets_usb} шт` });
    }

    // Собираем оборудование из ответов (только boolean вопросы с true)
    const equipment = filteredQuestions
      .filter((q: RoomQuestion) => q.type === 'boolean' && answers[q.id])
      .map((q: RoomQuestion) => q.question);

    return {
      name: room.name,
      type: room.type,
      typeLabel: roomTypeLabels[room.type] || room.type || 'Помещение',
      details,
      numericDetails,
      equipment,
    };
  });

  // Глобальное оборудование с количеством
  const globalEquipWithCounts = Object.entries(globalEquipment)
    .filter(([, data]) => data.placed)
    .map(([id]) => {
      const q = globalEquipQuestions.find(gq => gq.id === id);
      const isCountBased = ['refrigerator_count', 'freezer_count', 'washing_machine_count',
                            'dryer_count', 'dishwasher_count', 'ac_count'].includes(id);
      const count = isCountBased ? (propertyInfo[id] as number) || 1 : null;
      const name = q?.question || id;
      return {
        name,
        count,
        id
      };
    });

  // Метки для типов оборудования
  const equipTypeLabels: Record<string, string> = {
    stove_type: 'Плита/варочная панель',
    refrigerator_count: 'Холодильников',
    freezer_count: 'Морозильников',
    washing_machine_count: 'Стиральных машин',
    dryer_count: 'Сушильных машин',
    dishwasher_count: 'Посудомоечных машин',
    ac_count: 'Кондиционеров (сплит-систем)',
    ev_charger: 'ЭЗУ для авто',
    pool_heater: 'Подогрев бассейна',
    warm_floor_global: 'Тёплый пол',
    cctv_cameras: 'Камер видеонаблюдения',
    alarm_system: 'Охранная сигнализация',
  };

  return `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Расчёт электрической нагрузки — ${projectName}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Segoe UI', Arial, sans-serif;
      font-size: 12pt;
      line-height: 1.5;
      color: #1a1a1a;
      background: #fff;
    }
    @media print {
      body { font-size: 11pt; }
      .page-break { page-break-before: always; }
      .no-print { display: none !important; }
    }
    .container { max-width: 800px; margin: 0 auto; padding: 20px; }
    h1 { font-size: 24pt; font-weight: 600; margin-bottom: 8px; color: #1e40af; }
    h2 { font-size: 16pt; font-weight: 600; margin: 24px 0 12px; padding-bottom: 8px; border-bottom: 2px solid #e5e7eb; color: #374151; }
    h3 { font-size: 13pt; font-weight: 600; margin: 16px 0 8px; color: #4b5563; }
    p { margin-bottom: 8px; }
    .meta { color: #6b7280; font-size: 11pt; margin-bottom: 20px; }
    table { width: 100%; border-collapse: collapse; margin: 12px 0; }
    th, td { border: 1px solid #d1d5db; padding: 8px 12px; text-align: left; }
    th { background: #f3f4f6; font-weight: 600; }
    tr:nth-child(even) { background: #f9fafb; }
    .result-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 16px 0; }
    .result-box { background: #f3f4f6; border-radius: 8px; padding: 16px; text-align: center; }
    .result-box.blue { background: #dbeafe; }
    .result-box.green { background: #dcfce7; }
    .result-box.orange { background: #ffedd5; }
    .result-value { font-size: 20pt; font-weight: 700; }
    .result-label { font-size: 10pt; color: #6b7280; }
    .breakdown { margin: 12px 0; }
    .breakdown-item { display: flex; align-items: center; margin: 6px 0; }
    .breakdown-label { width: 120px; }
    .breakdown-bar { flex: 1; height: 20px; background: #e5e7eb; border-radius: 4px; margin: 0 12px; }
    .breakdown-bar-fill { height: 100%; background: #3b82f6; border-radius: 4px; }
    .breakdown-value { width: 80px; text-align: right; font-weight: 500; }
    .recommendations { background: #fef3c7; border-radius: 8px; padding: 16px; margin: 16px 0; }
    .recommendations li { margin: 6px 0; padding-left: 8px; }
    .equipment-tag { display: inline-block; background: #e0e7ff; color: #3730a3; padding: 2px 8px; border-radius: 4px; font-size: 10pt; margin: 2px; }
    .room-card { background: #f9fafb; border-radius: 8px; padding: 12px; margin: 8px 0; border-left: 4px solid #3b82f6; }
    .room-header { font-weight: 600; font-size: 13pt; margin-bottom: 4px; }
    .room-type { color: #6b7280; font-size: 10pt; }
    .footer { margin-top: 40px; padding-top: 16px; border-top: 1px solid #e5e7eb; font-size: 10pt; color: #9ca3af; text-align: center; }
    .standards { background: #f3f4f6; padding: 12px; border-radius: 8px; margin: 16px 0; font-size: 10pt; }
    .standards-title { font-weight: 600; margin-bottom: 4px; }
    .btn {
      display: inline-block;
      padding: 10px 20px;
      background: #2563eb;
      color: white;
      border: none;
      border-radius: 8px;
      font-size: 12pt;
      cursor: pointer;
      text-decoration: none;
      margin-top: 20px;
    }
    .btn:hover { background: #1d4ed8; }
  </style>
</head>
<body>
  <div class="container">
    <!-- ТИТУЛЬНЫЙ ЛИСТ -->
    <h1>Расчёт электрической нагрузки</h1>
    <p class="meta">
      <strong>${projectName}</strong> — ${propertyType === 'apartment' ? 'Квартира' : 'Частный дом'}<br>
      Этаж: ${floorNumber}<br>
      Дата расчёта: ${date}
    </p>

    <!-- ХАРАКТЕРИСТИКИ ОБЪЕКТА -->
    <h2>1. Исходные данные</h2>
    <h3 style="margin-top: 16px;">1.1 Характеристики объекта</h3>
    <table>
      <tr>
        <th>Параметр</th>
        <th>Значение</th>
      </tr>
      <tr>
        <td>Тип объекта</td>
        <td>${propertyType === 'apartment' ? 'Многоквартирный дом' : 'Частный дом'}</td>
      </tr>
      ${propertyInfo.total_area ? `<tr><td>Общая площадь</td><td>${propertyInfo.total_area} м²</td></tr>` : ''}
      ${propertyInfo.apartment_floor ? `<tr><td>Этаж квартиры</td><td>${propertyInfo.apartment_floor} из ${propertyInfo.apartment_total_floors || '?'}</td></tr>` : ''}
      ${propertyInfo.residents ? `<tr><td>Количество жильцов</td><td>${propertyInfo.residents} чел.</td></tr>` : ''}
      ${propertyInfo.ceiling_height ? `<tr><td>Высота потолков</td><td>${propertyInfo.ceiling_height} м</td></tr>` : ''}
    </table>

    <h3 style="margin-top: 16px;">1.2 Параметры электроснабжения</h3>
    <table>
      <tr>
        <th>Параметр</th>
        <th>Значение</th>
      </tr>
      ${propertyInfo.contract_power ? `<tr><td>Выделенная мощность</td><td>${propertyInfo.contract_power} кВт</td></tr>` : ''}
      <tr>
        <td>Тип сети</td>
        <td>${result.phases === 3 ? 'Трёхфазная (380В)' : 'Однофазная (220В)'}</td>
      </tr>
      ${propertyInfo.reserve_power !== undefined ? `<tr><td>Резерв мощности</td><td>${propertyInfo.reserve_power}%</td></tr>` : ''}
    </table>

    ${propertyInfo.stove_type ? `
    <h3 style="margin-top: 16px;">1.3 Кухонное оборудование</h3>
    <table>
      <tr>
        <th>Параметр</th>
        <th>Значение</th>
      </tr>
      <tr><td>Тип плиты</td><td>${propertyInfo.stove_type === 'induction' ? 'Индукционная' : propertyInfo.stove_type === 'electric' ? 'Электрическая' : 'Газовая'}</td></tr>
    </table>
    ` : ''}

    ${propertyInfo.cctv_cameras || propertyInfo.alarm_system ? `
    <h3 style="margin-top: 16px;">1.4 Безопасность</h3>
    <table>
      <tr>
        <th>Параметр</th>
        <th>Значение</th>
      </tr>
      ${propertyInfo.cctv_cameras ? `<tr><td>Камер видеонаблюдения</td><td>${propertyInfo.cctv_cameras} шт</td></tr>` : ''}
      ${propertyInfo.alarm_system ? `<tr><td>Охранная сигнализация</td><td>${propertyInfo.alarm_system ? 'Да' : 'Нет'}</td></tr>` : ''}
    </table>
    ` : ''}

    <!-- ПОМЕЩЕНИЯ С ДЕТАЛЯМИ -->
    <h2>2. Перечень помещений</h2>
    <p>Всего помещений: ${rooms.length}</p>

    <!-- Расшифровка типов освещения -->
    <style>
      .lighting-legend { font-size: 9pt; color: #9ca3af; margin-top: 4px; }
    </style>

    ${roomsList.map(room => `
      <div class="room-card">
        <div class="room-header">${room.name} <span class="room-type">— ${room.typeLabel}</span></div>
        ${room.numericDetails.length > 0 ? `
          <div style="margin: 8px 0; display: flex; gap: 16px; flex-wrap: wrap;">
            ${room.numericDetails.map(nd => `
              <div style="background: #e5e7eb; padding: 4px 12px; border-radius: 4px;">
                <span style="font-size: 9pt; color: #6b7280;">${nd.label}:</span>
                <span style="font-weight: 600; margin-left: 4px;">${nd.value}</span>
              </div>
            `).join('')}
          </div>
        ` : ''}
        ${room.details.length > 0 ? `
          <div style="margin: 4px 0; font-size: 11pt; color: #4b5563;">
            Освещение: ${room.details.join(', ')}
          </div>
        ` : ''}
        ${room.equipment.length > 0 ? `
          <div style="margin-top: 8px;">
            <div style="font-size: 10pt; color: #6b7280; margin-bottom: 4px;">Оборудование:</div>
            ${room.equipment.map(eq => `<span class="equipment-tag">${eq}</span>`).join('')}
          </div>
        ` : ''}
      </div>
    `).join('')}

    ${globalEquipWithCounts.length > 0 ? `
      <h3>Глобальное оборудование</h3>
      <div style="margin: 8px 0;">
        ${globalEquipWithCounts.map(eq => `<span class="equipment-tag">${equipTypeLabels[eq.id] || eq.name}${eq.count !== null ? ` (${eq.count} шт.)` : ''}</span>`).join('')}
      </div>
    ` : ''}

    <!-- РЕЗУЛЬТАТЫ РАСЧЁТА -->
    <h2 style="page-break-before: auto;">3. Результаты расчёта</h2>
    <div class="result-grid">
      <div class="result-box">
        <div class="result-value">${result.installedPower}</div>
        <div class="result-label">кВт установлено</div>
      </div>
      <div class="result-box blue">
        <div class="result-value">${result.calculatedPower}</div>
        <div class="result-label">кВт расчётная</div>
      </div>
      <div class="result-box green">
        <div class="result-value">${result.fullPower}</div>
        <div class="result-label">кВт полная (с резервом)</div>
      </div>
      <div class="result-box orange">
        <div class="result-value">${result.current}</div>
        <div class="result-label">А ток</div>
      </div>
    </div>

    <table>
      <tr>
        <th>Параметр</th>
        <th>Значение</th>
      </tr>
      <tr>
        <td>Установленная мощность</td>
        <td>${result.installedPower} кВт (${(result.installedPower * 1000).toFixed(0)} Вт)</td>
      </tr>
      <tr>
        <td>Расчётная мощность (с учётом коэффициентов спроса)</td>
        <td>${result.calculatedPower} кВт</td>
      </tr>
      <tr>
        <td>Полная мощность (с резервом ${propertyInfo.reserve_power || 15}%)</td>
        <td>${result.fullPower} кВт</td>
      </tr>
      <tr>
        <td>Расчётный ток</td>
        <td>${result.current} А</td>
      </tr>
      <tr>
        <td>Сеть электроснабжения</td>
        <td>${result.phases === 3 ? 'Трёхфазная (380В)' : 'Однофазная (220В)'}</td>
      </tr>
    </table>

    <!-- РАЗБИВКА НАГРУЗКИ -->
    <h2>4. Разбивка нагрузки по категориям</h2>
    <div class="breakdown">
      ${Object.entries(result.breakdown)
        .filter(([, value]) => value > 0)
        .map(([key, value]) => {
          const percent = Math.round((value / result.installedPower) * 100);
          const labels: Record<string, string> = {
            lighting: 'Освещение',
            sockets: 'Розетки',
            kitchen: 'Кухня',
            rooms: 'Комнаты',
            bathroom: 'Санузел',
            special: 'Спецоборудование',
            house: 'Дом/Участок',
          };
          return `
            <div class="breakdown-item">
              <span class="breakdown-label">${labels[key] || key}</span>
              <div class="breakdown-bar"><div class="breakdown-bar-fill" style="width: ${percent}%"></div></div>
              <span class="breakdown-value">${value.toFixed(1)} кВт (${percent}%)</span>
            </div>
          `;
        }).join('')}
    </div>

    <!-- РЕКОМЕНДАЦИИ -->
    <h2>5. Рекомендации</h2>
    <div class="recommendations">
      <ul>
        ${result.recommendations.map(rec => `<li>${rec}</li>`).join('')}
      </ul>
    </div>

    <!-- НОРМАТИВНЫЕ ССЫЛКИ -->
    <div class="standards">
      <div class="standards-title">Нормативные документы:</div>
      <ul style="margin-left: 20px;">
        <li>ПУЭ — Правила устройства электроустановок</li>
        <li>СП 31-110-2003 — Проектирование и монтаж электроустановок жилых и общественных зданий</li>
        <li>ГОСТ Р 50571.5.52-2011 — Выбор и монтаж электрооборудования</li>
      </ul>
    </div>

    <button class="btn no-print" onclick="window.print()">Распечатать / Сохранить как PDF</button>

    <div class="footer">
      <p>Отчёт сгенерирован системой ElectraDesign</p>
      <p>Дата: ${date}</p>
    </div>
  </div>
</body>
</html>`;
}

function downloadReport(html: string, filename: string) {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}