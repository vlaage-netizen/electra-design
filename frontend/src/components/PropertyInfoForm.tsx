import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Home, Building, ChevronRight, Check } from 'lucide-react';
import api from '../services/api';
import { infoQuestions, type InfoQuestion } from '../data/interview-questions';

interface PropertyInfoFormProps {
  projectId: string;
  initialPropertyType?: string | null;
  initialInfo?: Record<string, any>;
  onComplete?: () => void;
}

type PropertyType = 'apartment' | 'house';

export function PropertyInfoForm({
  projectId,
  initialPropertyType,
  initialInfo,
  onComplete,
}: PropertyInfoFormProps) {
  const navigate = useNavigate();
  const [propertyType, setPropertyType] = useState<PropertyType | null>(
    initialPropertyType as PropertyType || null
  );
  const [info, setInfo] = useState<Record<string, any>>(initialInfo || {});
  const [step, setStep] = useState<'type' | 'info'>('type');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Если тип уже выбран - сразу показываем форму характеристик
  useEffect(() => {
    if (initialPropertyType) {
      setPropertyType(initialPropertyType as PropertyType);
      setStep('info');
    }
  }, [initialPropertyType]);

  const handleTypeSelect = (type: PropertyType) => {
    setPropertyType(type);
    setStep('info');
  };

  const handleInfoChange = (questionId: string, value: any) => {
    setInfo(prev => ({ ...prev, [questionId]: value }));
  };

  const handleBack = () => {
    setStep('type');
  };

  const handleSave = async () => {
    if (!propertyType) {
      setError('Выберите тип недвижимости');
      return;
    }

    setSaving(true);
    setError(null);

    try {
      // Сохраняем property-type (общий endpoint)
      await api.put(`/api/v1/projects/${projectId}/property-type`, {
        property_type: propertyType,
        info: info,
      });

      // Также сохраняем в interview данные (для продолжения интервью)
      // Это нужно чтобы InterviewBot видел property_type при загрузке
      await api.put(`/api/v1/projects/${projectId}/interview`, {
        property_type: propertyType,
        info: info,
        floors: [],
        global_equipment: {},
        result: null,
      });

      // После сохранения - переходим к плану этажа
      // Найдём первый этаж проекта
      const buildingsData = await api.get(`/api/v1/projects/${projectId}/buildings`);
      if (buildingsData.items && buildingsData.items.length > 0) {
        const building = buildingsData.items[0];
        const floorsData = await api.get(`/api/v1/buildings/${building.id}/floors`);
        if (floorsData && floorsData.length > 0) {
          // Есть этажи - переходим к первому
          navigate(`/floor/${floorsData[0].id}`);
        } else {
          // Нет этажей - создаём первый
          const newFloor = await api.post(`/api/v1/buildings/${building.id}/floors`, {
            floor_number: 1,
          });
          navigate(`/floor/${newFloor.id}`);
        }
      } else {
        // Нет зданий - создаём здание и этаж
        const newBuilding = await api.post(`/api/v1/projects/${projectId}/buildings`, {
          name: propertyType === 'apartment' ? 'Квартира' : 'Дом',
          floors_count: 1,
        });
        const newFloor = await api.post(`/api/v1/buildings/${newBuilding.id}/floors`, {
          floor_number: 1,
        });
        navigate(`/floor/${newFloor.id}`);
      }

      onComplete?.();
    } catch (err) {
      console.error('Failed to save property info:', err);
      setError('Ошибка при сохранении');
    } finally {
      setSaving(false);
    }
  };

  // Получить видимые вопросы для текущего типа
  const getVisibleQuestions = (): InfoQuestion[] => {
    if (!propertyType) return [];
    return infoQuestions.filter(q =>
      !q.applicableTo || q.applicableTo.includes(propertyType!)
    );
  };

  const renderQuestion = (question: InfoQuestion) => {
    const value = info[question.id];

    if (question.type === 'number') {
      return (
        <div key={question.id} className="swiss-pencil-field">
          <label className="swiss-pencil-label">
            {question.question}
            {question.unit && <span className="swiss-pencil-label-unit">({question.unit})</span>}
          </label>
          <input
            type="number"
            value={value || ''}
            onChange={(e) => handleInfoChange(question.id, parseInt(e.target.value) || 0)}
            min={question.min}
            max={question.max}
            className="swiss-pencil-input swiss-pencil-select"
          />
        </div>
      );
    }

    if (question.type === 'select') {
      return (
        <div key={question.id} className="swiss-pencil-field">
          <label className="swiss-pencil-label">
            {question.question}
            {question.unit && <span className="swiss-pencil-label-unit">({question.unit})</span>}
          </label>
          <select
            value={value || ''}
            onChange={(e) => handleInfoChange(question.id, e.target.value)}
            className="swiss-pencil-input swiss-pencil-select"
          >
            <option value=""></option>
            {question.options?.map(opt => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      );
    }

    if (question.type === 'boolean') {
      return (
        <div key={question.id} className="swiss-pencil-field">
          <label className="swiss-pencil-label" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={value || false}
              onChange={(e) => handleInfoChange(question.id, e.target.checked)}
              className="swiss-pencil-checkbox"
            />
            <span>{question.question}</span>
          </label>
        </div>
      );
    }

    return null;
  };

  if (step === 'type') {
    return (
      <div className="swiss-pencil-page-header">
        <h2 className="swiss-pencil h2">Тип недвижимости</h2>
        <p className="swiss-pencil-subtitle">Выберите тип объекта для расчёта электрической нагрузки</p>

        {error && (
          <div className="swiss-pencil-error" style={{ marginTop: 'var(--space-4)' }}>
            {error}
          </div>
        )}

        <div className="swiss-pencil-grid swiss-pencil-grid-2" style={{ marginTop: 'var(--space-6)' }}>
          <button
            onClick={() => handleTypeSelect('apartment')}
            className={`swiss-pencil-type-card ${propertyType === 'apartment' ? 'swiss-pencil-type-card-selected' : ''}`}
          >
            <div className="swiss-pencil-icon swiss-pencil-icon-building">
              <Building className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-semibold" style={{ marginBottom: 'var(--space-1)' }}>Квартира</h3>
            <p className="text-sm" style={{ color: 'var(--pencil-light)' }}>Многоквартирный дом, апартаменты</p>
            <div className="swiss-pencil-type-card-action">
              <span>Выбрать</span>
              <ChevronRight size={16} className="swiss-pencil-select-arrow" />
            </div>
          </button>

          <button
            onClick={() => handleTypeSelect('house')}
            className={`swiss-pencil-type-card ${propertyType === 'house' ? 'swiss-pencil-type-card-selected' : ''}`}
          >
            <div className="swiss-pencil-icon swiss-pencil-icon-home">
              <Home className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-semibold" style={{ marginBottom: 'var(--space-1)' }}>Частный дом</h3>
            <p className="text-sm" style={{ color: 'var(--pencil-light)' }}>Коттедж, таунхаус, дача</p>
            <div className="swiss-pencil-type-card-action">
              <span>Выбрать</span>
              <ChevronRight size={16} className="swiss-pencil-select-arrow" />
            </div>
          </button>
        </div>
      </div>
    );
  }

  // Step: info
  const visibleQuestions = getVisibleQuestions();

  return (
    <div className="swiss-pencil-page-header">
      <button onClick={handleBack} className="swiss-pencil-back">
        <ChevronRight size={16} style={{ transform: 'rotate(180deg)' }} />
        Назад
      </button>

      <h2 className="swiss-pencil h2">
        {propertyType === 'apartment' ? 'Характеристики квартиры' : 'Характеристики дома'}
      </h2>
      <p className="swiss-pencil-subtitle">Укажите параметры для точного расчёта нагрузки</p>

      {error && (
        <div className="swiss-pencil-error" style={{ marginTop: 'var(--space-4)' }}>
          {error}
        </div>
      )}

      <div className="swiss-pencil-card" style={{ marginTop: 'var(--space-6)' }}>
        {visibleQuestions.map(question => renderQuestion(question))}
      </div>

      <button
        onClick={handleSave}
        disabled={saving}
        className="swiss-pencil-btn swiss-pencil-btn-primary w-full"
        style={{ marginTop: 'var(--space-6)', padding: 'var(--space-4)' }}
      >
        {saving ? (
          <>
            <div className="swiss-pencil-spinner" />
            Сохранение...
          </>
        ) : (
          <>
            <Check size={20} />
            Сохранить и перейти к плану этажа
          </>
        )}
      </button>
    </div>
  );
}
