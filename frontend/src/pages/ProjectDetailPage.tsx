import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Building2, Layers, Trash2, MessageSquare, Zap, Download, Home, Settings } from 'lucide-react';
import api from '../services/api';
import { PropertyInfoForm } from '../components/PropertyInfoForm';
import type { Project, Building, Floor } from '../types';

export function ProjectDetailPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const [project, setProject] = useState<Project | null>(null);
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [loading, setLoading] = useState(true);
  const [showBuildingForm, setShowBuildingForm] = useState(false);
  const [showFloorForm, setShowFloorForm] = useState<string | null>(null);
  const [newBuildingName, setNewBuildingName] = useState('');
  const [newFloorNumber, setNewFloorNumber] = useState(1);
  const [showPropertyForm, setShowPropertyForm] = useState(false);

  useEffect(() => {
    if (projectId) {
      fetchProject();
      fetchBuildings();
    }
  }, [projectId]);

  const fetchProject = async () => {
    try {
      const data = await api.get(`/api/v1/projects/${projectId}`);
      setProject(data);
      // Если нет типа недвижимости - показываем форму
      if (!data.property_type) {
        setShowPropertyForm(true);
      }
    } catch (err) {
      console.error('Failed to fetch project:', err);
    } finally {
      setLoading(false);
    }
  };

  const downloadReport = async () => {
    if (!projectId || !project) return;
    try {
      const response = await fetch(`/api/v1/projects/${projectId}/report`);
      if (!response.ok) {
        const error = await response.json();
        alert(error.detail || 'Failed to generate report');
        return;
      }
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `electrical_project_${project.name.replace(/[^a-zA-Zа-яА-Я0-9]/g, '_')}.docx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to download report:', err);
      alert('Ошибка при скачивании отчёта');
    }
  };

  const fetchBuildings = async () => {
    try {
      const data = await api.get(`/api/v1/projects/${projectId}/buildings`);
      setBuildings(data.items);
    } catch (err) {
      console.error('Failed to fetch buildings:', err);
    }
  };

  const createBuilding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBuildingName.trim() || !projectId) return;

    try {
      const building = await api.post(`/api/v1/projects/${projectId}/buildings`, {
        name: newBuildingName,
        floors_count: 1,
      });
      setBuildings([...buildings, building]);
      setNewBuildingName('');
      setShowBuildingForm(false);
    } catch (err) {
      console.error('Failed to create building:', err);
    }
  };

  const createFloor = async (buildingId: string, e: React.FormEvent) => {
    e.preventDefault();

    try {
      await api.post(`/api/v1/buildings/${buildingId}/floors`, {
        floor_number: newFloorNumber,
      });
      setBuildings(
        buildings.map((b) =>
          b.id === buildingId
            ? { ...b, floors_count: (b.floors_count || 0) + 1 }
            : b
        )
      );
      setShowFloorForm(null);
      setNewFloorNumber((prev) => prev + 1);
    } catch (err) {
      console.error('Failed to create floor:', err);
    }
  };

  const deleteBuilding = async (id: string) => {
    if (!confirm('Удалить здание?')) return;
    try {
      await api.delete(`/api/v1/buildings/${id}`);
      setBuildings(buildings.filter((b) => b.id !== id));
    } catch (err) {
      console.error('Failed to delete building:', err);
    }
  };

  const handlePropertyFormComplete = () => {
    setShowPropertyForm(false);
    fetchProject(); // Refresh чтобы получить новый property_type
    fetchBuildings(); // Обновить здания
  };

  // Получить первый этаж для навигации
  const getFirstFloorId = async (): Promise<string | null> => {
    if (buildings.length === 0) return null;
    try {
      const floors = await api.get(`/api/v1/buildings/${buildings[0].id}/floors`);
      return floors.length > 0 ? floors[0].id : null;
    } catch {
      return null;
    }
  };

  const handleGoToFloorPlan = async () => {
    const floorId = await getFirstFloorId();
    if (floorId) {
      navigate(`/floor/${floorId}`);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 'var(--space-12) 0' }}>
        <div className="swiss-pencil-spinner" style={{ margin: '0 auto' }} />
        <p className="swiss-pencil-page-subtitle" style={{ marginTop: 'var(--space-4)' }}>Загрузка...</p>
      </div>
    );
  }

  if (!project) {
    return (
      <div style={{ textAlign: 'center', padding: 'var(--space-12) 0' }}>
        <p style={{ color: 'var(--pencil-mid)' }}>Проект не найден</p>
      </div>
    );
  }

  // Показываем форму выбора типа недвижимости
  if (showPropertyForm || !project.property_type) {
    return (
      <div>
        <button onClick={() => navigate('/')} className="swiss-pencil-back">
          <ArrowLeft size={18} />
          Все проекты
        </button>
        <div className="swiss-pencil-page-header">
          <h1 className="swiss-pencil-page-title">{project.name}</h1>
          <p className="swiss-pencil-page-subtitle">Настройка параметров объекта</p>
        </div>
        <PropertyInfoForm
          projectId={projectId!}
          initialPropertyType={project.property_type}
          initialInfo={project.property_info}
          onComplete={handlePropertyFormComplete}
        />
      </div>
    );
  }

  // Основной вид страницы проекта
  return (
    <div>
      {/* Header */}
      <div className="swiss-pencil-page-header-complex">
        <div className="swiss-pencil-page-header-complex-left">
          <button onClick={() => navigate('/')} className="swiss-pencil-back" style={{ marginBottom: 'var(--space-2)' }}>
            <ArrowLeft size={18} />
            Все проекты
          </button>
          <h1 className="swiss-pencil-page-title">{project.name}</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', marginTop: 'var(--space-2)' }}>
            <span className={`swiss-pencil-badge ${project.property_type === 'house' ? 'swiss-pencil-badge-house' : 'swiss-pencil-badge-apartment'}`}>
              {project.property_type === 'house' ? <Home size={14} /> : <Building2 size={14} />}
              {project.property_type === 'house' ? 'Частный дом' : 'Квартира'}
            </span>
            {project.property_info?.total_area && (
              <span className="swiss-pencil-badge-area">{project.property_info.total_area} м²</span>
            )}
          </div>
        </div>
        <div className="swiss-pencil-page-header-complex-right">
          <button
            onClick={() => setShowPropertyForm(true)}
            className="swiss-pencil-btn"
          >
            <Settings size={18} />
            Параметры
          </button>
          {buildings.length > 0 && (
            <button
              onClick={handleGoToFloorPlan}
              className="swiss-pencil-btn swiss-pencil-btn-primary"
            >
              <Layers size={18} />
              План этажа
            </button>
          )}
          {project.has_interview ? (
            <>
              <Link
                to={`/project/${projectId}/interview`}
                className="swiss-pencil-btn swiss-pencil-btn-results"
              >
                <Zap size={18} />
                Результаты
              </Link>
              <button
                onClick={downloadReport}
                className="swiss-pencil-btn swiss-pencil-btn-primary"
              >
                <Download size={18} />
                Отчёт
              </button>
            </>
          ) : (
            <span className="swiss-pencil-badge">
              <MessageSquare size={14} />
              Интервью не пройдено
            </span>
          )}
        </div>
      </div>

      {/* Buildings Section */}
      <div className="swiss-pencil-section-header">
        <h2 className="swiss-pencil-section-title">Здания</h2>
        <button
          onClick={() => setShowBuildingForm(true)}
          className="swiss-pencil-btn swiss-pencil-btn-primary"
        >
          <Plus size={18} />
          Добавить здание
        </button>
      </div>

      {showBuildingForm && (
        <form onSubmit={createBuilding} className="swiss-pencil-card mb-6" style={{ display: 'flex', gap: 'var(--space-3)', padding: 'var(--space-4)' }}>
          <input
            type="text"
            value={newBuildingName}
            onChange={(e) => setNewBuildingName(e.target.value)}
            placeholder="Название здания"
            className="swiss-pencil-input"
            style={{ flex: 1 }}
            autoFocus
          />
          <button type="submit" className="swiss-pencil-btn swiss-pencil-btn-primary">
            Добавить
          </button>
          <button
            type="button"
            onClick={() => setShowBuildingForm(false)}
            className="swiss-pencil-btn"
          >
            Отмена
          </button>
        </form>
      )}

      {buildings.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 'var(--space-12) 0' }} className="swiss-pencil-card">
          <Building2 size={48} style={{ margin: '0 auto var(--space-4)', color: 'var(--pencil-faint)' }} />
          <h3 className="swiss-pencil-section-title">Нет зданий</h3>
          <p className="swiss-pencil-page-subtitle">Добавьте первое здание в проект</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          {buildings.map((building) => (
            <div key={building.id} className="swiss-pencil-card" style={{ padding: 0, overflow: 'hidden' }}>
              <div className="swiss-pencil-building-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                  <Building2 size={24} style={{ color: 'var(--accent-blue)' }} />
                  <div>
                    <h3 style={{ fontWeight: 600 }}>{building.name}</h3>
                    {building.address && (
                      <p style={{ fontSize: '0.875rem', color: 'var(--pencil-light)' }}>{building.address}</p>
                    )}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                  <button
                    onClick={() => setShowFloorForm(building.id)}
                    className="swiss-pencil-icon-btn"
                    style={{ color: 'var(--accent-blue)' }}
                    title="Добавить этаж"
                  >
                    <Layers size={20} />
                  </button>
                  <button
                    onClick={() => deleteBuilding(building.id)}
                    className="swiss-pencil-icon-btn swiss-pencil-icon-btn-danger"
                  >
                    <Trash2 size={20} />
                  </button>
                </div>
              </div>

              {showFloorForm === building.id && (
                <div className="swiss-pencil-building-form">
                  <form onSubmit={(e) => createFloor(building.id, e)} style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center' }}>
                    <input
                      type="number"
                      value={newFloorNumber}
                      onChange={(e) => setNewFloorNumber(parseInt(e.target.value) || 1)}
                      min={-2}
                      max={100}
                      className="swiss-pencil-input"
                      style={{ width: '100px' }}
                    />
                    <button type="submit" className="swiss-pencil-btn swiss-pencil-btn-primary">
                      Добавить этаж
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowFloorForm(null)}
                      className="swiss-pencil-btn"
                    >
                      Отмена
                    </button>
                  </form>
                </div>
              )}

              <div style={{ padding: 'var(--space-4)' }}>
                <FloorList buildingId={building.id} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function FloorList({ buildingId }: { buildingId: string }) {
  const [floors, setFloors] = useState<Floor[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [newFloorNumber, setNewFloorNumber] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchFloors();
  }, [buildingId]);

  const fetchFloors = async () => {
    try {
      const data = await api.get(`/api/v1/buildings/${buildingId}/floors`);
      setFloors(data);
    } catch (err) {
      console.error('Failed to fetch floors:', err);
    } finally {
      setLoading(false);
    }
  };

  const createFloor = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const floor = await api.post(`/api/v1/buildings/${buildingId}/floors`, {
        floor_number: newFloorNumber,
      });
      setFloors([...floors, floor].sort((a, b) => a.floor_number - b.floor_number));
      setShowForm(false);
      setNewFloorNumber(newFloorNumber + 1);
    } catch (err) {
      console.error('Failed to create floor:', err);
    }
  };

  const deleteFloor = async (id: string) => {
    if (!confirm('Удалить этаж?')) return;
    try {
      await api.delete(`/api/v1/floors/${id}`);
      setFloors(floors.filter((f) => f.id !== id));
    } catch (err) {
      console.error('Failed to delete floor:', err);
    }
  };

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: 'var(--space-4) 0', color: 'var(--pencil-light)' }}>
        Загрузка...
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-3)' }}>
        <span style={{ fontSize: '0.8125rem', fontWeight: 500, color: 'var(--pencil-mid)' }}>
          Этажей: {floors.length}
        </span>
        <button
          onClick={() => setShowForm(true)}
          className="swiss-pencil-link"
        >
          + Добавить этаж
        </button>
      </div>

      {showForm && (
        <form onSubmit={createFloor} className="swiss-pencil-card" style={{ display: 'flex', gap: 'var(--space-3)', padding: 'var(--space-3)', marginBottom: 'var(--space-4)' }}>
          <input
            type="number"
            value={newFloorNumber}
            onChange={(e) => setNewFloorNumber(parseInt(e.target.value) || 1)}
            min={-2}
            max={100}
            className="swiss-pencil-input"
            style={{ width: '100px' }}
          />
          <button type="submit" className="swiss-pencil-btn swiss-pencil-btn-primary">
            Добавить
          </button>
          <button
            type="button"
            onClick={() => setShowForm(false)}
            className="swiss-pencil-btn"
          >
            Отмена
          </button>
        </form>
      )}

      {floors.length === 0 ? (
        <p style={{ textAlign: 'center', padding: 'var(--space-4) 0', color: 'var(--pencil-faint)' }}>Нет этажей</p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 'var(--space-3)' }}>
          {floors.map((floor) => (
            <Link
              key={floor.id}
              to={`/floor/${floor.id}`}
              className="swiss-pencil-floor-card"
            >
              <Layers size={20} style={{ color: 'var(--pencil-light)' }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 500 }}>Этаж {floor.floor_number}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--pencil-faint)' }}>
                  {floor.plan_image_url ? 'План загружен' : 'Без плана'}
                </div>
              </div>
              <button
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  deleteFloor(floor.id);
                }}
                className="swiss-pencil-icon-btn swiss-pencil-icon-btn-danger"
                style={{ opacity: 0 }}
              >
                <Trash2 size={14} />
              </button>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}