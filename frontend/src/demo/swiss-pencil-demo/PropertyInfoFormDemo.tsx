/**
 * PropertyInfoForm — Swiss Pencil Style Demo
 *
 * Демонстрация нового стиля на примере формы выбора типа недвижимости
 */

import { useState } from 'react';
import { Building, Home, ChevronRight, Check } from 'lucide-react';

type PropertyType = 'apartment' | 'house';

interface PropertyInfoFormProps {
  projectId?: string;
  initialPropertyType?: string | null;
  onComplete?: () => void;
}

export function PropertyInfoFormDemo({
  initialPropertyType,
  onComplete,
}: PropertyInfoFormProps) {
  const [propertyType, setPropertyType] = useState<PropertyType | null>(
    initialPropertyType as PropertyType || null
  );
  const [step, setStep] = useState<'type' | 'info'>(
    initialPropertyType ? 'info' : 'type'
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Демо-данные для формы характеристик
  const [info, setInfo] = useState({
    totalArea: 78,
    ceilingHeight: 2.7,
    constructionYear: 2015,
    phaseType: '1',
  });

  const handleTypeSelect = (type: PropertyType) => {
    setPropertyType(type);
    setStep('info');
  };

  const handleBack = () => {
    setStep('type');
  };

  const handleSave = () => {
    setSaving(true);
    setError(null);
    // Симуляция сохранения
    setTimeout(() => {
      setSaving(false);
      onComplete?.();
    }, 1000);
  };

  const handleInputChange = (field: string, value: number | string) => {
    setInfo(prev => ({ ...prev, [field]: value }));
  };

  if (step === 'type') {
    return (
      <div className="swiss-pencil-paper swiss-pencil-container">
        {/* Header */}
        <div className="swiss-pencil-page-header">
          <p className="swiss-pencil-step">Шаг 1 из 4</p>
          <h2 className="swiss-pencil h2">Тип недвижимости</h2>
          <p className="swiss-pencil-subtitle">
            Выберите тип объекта для расчёта электрической нагрузки
          </p>
        </div>

        {/* Error */}
        {error && (
          <div className="swiss-pencil-error mb-6">
            {error}
          </div>
        )}

        {/* Type Selection Cards */}
        <div className="swiss-pencil-grid swiss-pencil-grid-2">
          {/* Apartment Card */}
          <button
            onClick={() => handleTypeSelect('apartment')}
            className={`swiss-pencil-type-card text-left ${
              propertyType === 'apartment' ? 'swiss-pencil-type-card-selected' : ''
            }`}
          >
            <div className="swiss-pencil-icon swiss-pencil-icon-building">
              <Building size={24} />
            </div>
            <h3 className="text-lg font-semibold mb-1">Квартира</h3>
            <p className="text-sm" style={{ color: 'var(--pencil-light)' }}>
              Многоквартирный дом, апартаменты
            </p>
            <div className="swiss-pencil-type-card-action">
              <span>Выбрать</span>
              <ChevronRight size={16} className="swiss-pencil-select-arrow" />
            </div>
          </button>

          {/* House Card */}
          <button
            onClick={() => handleTypeSelect('house')}
            className={`swiss-pencil-type-card text-left ${
              propertyType === 'house' ? 'swiss-pencil-type-card-selected' : ''
            }`}
          >
            <div className="swiss-pencil-icon swiss-pencil-icon-home">
              <Home size={24} />
            </div>
            <h3 className="text-lg font-semibold mb-1">Частный дом</h3>
            <p className="text-sm" style={{ color: 'var(--pencil-light)' }}>
              Коттедж, таунхаус, дача
            </p>
            <div className="swiss-pencil-type-card-action">
              <span>Выбрать</span>
              <ChevronRight size={16} className="swiss-pencil-select-arrow" />
            </div>
          </button>
        </div>

        {/* Annotation */}
        <p className="swiss-pencil-annotation mt-6" style={{ textAlign: 'center' }}>
          тип определяет коэффициенты для расчёта
        </p>
      </div>
    );
  }

  // Step: info — Характеристики
  return (
    <div className="swiss-pencil-paper swiss-pencil-container">
      {/* Back Button */}
      <button onClick={handleBack} className="swiss-pencil-back">
        <ChevronRight size={16} style={{ transform: 'rotate(180deg)' }} />
        <span>Назад</span>
      </button>

      {/* Header */}
      <div className="swiss-pencil-page-header">
        <p className="swiss-pencil-step">Шаг 1 из 4</p>
        <h2 className="swiss-pencil h2">
          {propertyType === 'apartment' ? 'Характеристики квартиры' : 'Характеристики дома'}
        </h2>
        <p className="swiss-pencil-subtitle">
          Укажите параметры для точного расчёта нагрузки
        </p>
      </div>

      {/* Error */}
      {error && (
        <div className="swiss-pencil-error mb-6">
          {error}
        </div>
      )}

      {/* Info Form Card */}
      <div className="swiss-pencil-card mb-6">
        <div className="swiss-pencil-card-header">
          Основные параметры
        </div>

        {/* Total Area */}
        <div className="swiss-pencil-field">
          <label className="swiss-pencil-label">
            Общая площадь <span className="swiss-pencil-label-unit">(м²)</span>
          </label>
          <input
            type="number"
            value={info.totalArea}
            onChange={(e) => handleInputChange('totalArea', parseInt(e.target.value) || 0)}
            min={10}
            max={1000}
            className="swiss-pencil-input swiss-pencil-select"
          />
          <p className="swiss-pencil-hint">сумма площадей всех комнат</p>
        </div>

        {/* Ceiling Height */}
        <div className="swiss-pencil-field">
          <label className="swiss-pencil-label">
            Высота потолков <span className="swiss-pencil-label-unit">(м)</span>
          </label>
          <input
            type="number"
            value={info.ceilingHeight}
            onChange={(e) => handleInputChange('ceilingHeight', parseFloat(e.target.value) || 0)}
            min={2}
            max={5}
            step={0.1}
            className="swiss-pencil-input swiss-pencil-select"
          />
        </div>

        {/* Construction Year */}
        <div className="swiss-pencil-field">
          <label className="swiss-pencil-label">
            Год постройки
          </label>
          <input
            type="number"
            value={info.constructionYear}
            onChange={(e) => handleInputChange('constructionYear', parseInt(e.target.value) || 0)}
            min={1900}
            max={2030}
            className="swiss-pencil-input swiss-pencil-select"
          />
          <p className="swiss-pencil-hint">влияет на нормы электроснабжения</p>
        </div>

        {/* Phase Type */}
        <div className="swiss-pencil-field">
          <label className="swiss-pencil-label">
            Тип сети
          </label>
          <select
            value={info.phaseType}
            onChange={(e) => handleInputChange('phaseType', e.target.value)}
            className="swiss-pencil-input swiss-pencil-select"
          >
            <option value="1">Однофазная (220В)</option>
            <option value="3">Трёхфазная (380В)</option>
          </select>
        </div>
      </div>

      {/* Divider */}
      <div className="swiss-pencil-divider" />

      {/* Save Button */}
      <button
        onClick={handleSave}
        disabled={saving}
        className="swiss-pencil-btn swiss-pencil-btn-primary w-full py-4"
      >
        {saving ? (
          <>
            <div className="swiss-pencil-spinner" />
            <span>Сохранение...</span>
          </>
        ) : (
          <>
            <Check size={20} />
            <span>Сохранить и перейти к плану этажа</span>
          </>
        )}
      </button>

      {/* Data Preview */}
      <div className="swiss-pencil-flex swiss-pencil-justify-between swiss-pencil-items-center mt-6 swiss-pencil-badge">
        <span>Площадь:</span>
        <span className="swiss-pencil-badge-area">{info.totalArea} м²</span>
      </div>
    </div>
  );
}
