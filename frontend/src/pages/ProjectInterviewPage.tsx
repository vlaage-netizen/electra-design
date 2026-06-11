import { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, MessageSquare, Check } from 'lucide-react';
import { InterviewBot } from '../components/InterviewBot';
import type { InterviewData, CalculationResult } from '../components/InterviewBot';
import api from '../services/api';

export function ProjectInterviewPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleComplete = async (data: InterviewData, result: CalculationResult) => {
    console.log('Interview completed:', { data, result });

    if (!projectId) return;

    setSaving(true);
    try {
      await api.put(`/api/v1/projects/${projectId}/interview`, {
        property_type: data.propertyType,
        info: data.info,
        floors: data.floors,
        global_equipment: data.globalEquipment,
        result: result,
      });
      setSaved(true);
      // Перенаправляем на страницу проекта через 2 секунды
      setTimeout(() => {
        navigate(`/project/${projectId}`);
      }, 2000);
    } catch (err) {
      console.error('Failed to save interview:', err);
      alert('Ошибка сохранения интервью');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 py-8">
      <div className="max-w-6xl mx-auto px-4">
        {/* Шапка */}
        <div className="mb-8">
          <Link
            to={`/project/${projectId}`}
            className="inline-flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4"
          >
            <ArrowLeft size={18} />
            К проекту
          </Link>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-blue-100 rounded-xl">
                <MessageSquare size={24} className="text-blue-600" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">
                  Интервью: расчёт нагрузки
                </h1>
                <p className="text-gray-500">
                  Ответьте на вопросы для расчёта электрической нагрузки объекта
                </p>
              </div>
            </div>
            {saved && (
              <div className="flex items-center gap-2 text-green-600 bg-green-100 px-4 py-2 rounded-lg">
                <Check size={18} />
                Сохранено!
              </div>
            )}
            {saving && (
              <div className="text-gray-500">Сохранение...</div>
            )}
          </div>
        </div>

        {/* Интервью-бот для проекта */}
        <InterviewBot
          projectId={projectId}
          onComplete={handleComplete}
        />
      </div>
    </div>
  );
}
