import { useState, useEffect } from 'react';
import { Plus, Building2, Trash2, ArrowRight, X, FileText, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import type { Project } from '../types';
import { toast } from '../components/ui/Toast';

// Skeleton loader for cards
function ProjectCardSkeleton() {
  return (
    <div className="swiss-pencil-card animate-pulse" style={{ padding: 'var(--space-5)' }}>
      <div style={{ height: '20px', background: 'var(--paper-shadow)', borderRadius: 'var(--radius-sm)', width: '75%', marginBottom: 'var(--space-3)' }} />
      <div style={{ height: '16px', background: 'var(--paper-shadow)', borderRadius: 'var(--radius-sm)', width: '50%', marginBottom: 'var(--space-3)' }} />
      <div style={{ display: 'flex', gap: 'var(--space-3)', marginTop: 'var(--space-4)' }}>
        <div style={{ height: '16px', background: 'var(--paper-shadow)', borderRadius: 'var(--radius-sm)', width: '80px' }} />
        <div style={{ height: '16px', background: 'var(--paper-shadow)', borderRadius: 'var(--radius-sm)', width: '112px' }} />
      </div>
    </div>
  );
}

// Empty state illustration
function EmptyStateIllustration() {
  return (
    <svg width="120" height="120" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" style={{ margin: '0 auto var(--space-6)' }}>
      <rect x="20" y="40" width="80" height="60" rx="8" fill="var(--paper-shadow)" />
      <rect x="30" y="50" width="25" height="20" rx="4" fill="var(--pencil-faint)" />
      <rect x="65" y="50" width="25" height="20" rx="4" fill="var(--pencil-faint)" />
      <rect x="40" y="80" width="40" height="10" rx="2" fill="var(--pencil-faint)" />
      <circle cx="95" cy="30" r="20" fill="var(--accent-blue)" opacity="0.15" />
      <path d="M89 30L93 34L101 26" stroke="var(--accent-blue)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="25" cy="85" r="8" fill="var(--accent-green)" opacity="0.25" />
      <path d="M22 85L24 87L28 83" stroke="var(--accent-green)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchProjects = async () => {
    try {
      const data = await api.get('/api/v1/projects');
      setProjects(data.items);
    } catch (err) {
      console.error('Failed to fetch projects:', err);
      toast.error('Ошибка загрузки проектов', { action: { label: 'Повторить', onClick: fetchProjects } });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || saving) return;

    setSaving(true);
    try {
      const project = await api.post('/api/v1/projects', {
        name: newName,
        description: newDesc || undefined,
      });
      setProjects([project, ...projects]);
      setNewName('');
      setNewDesc('');
      setIsCreating(false);
      toast.success('Проект создан!');
    } catch (err) {
      console.error('Failed to create project:', err);
      toast.error('Ошибка создания проекта');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/api/v1/projects/${id}`);
      setProjects(projects.filter((p) => p.id !== id));
      toast.success('Проект удалён');
    } catch (err) {
      console.error('Failed to delete project:', err);
      toast.error('Ошибка удаления');
    }
  };

  // Loading state
  if (loading) {
    return (
      <div>
        <div className="swiss-pencil-page-header-complex">
          <div className="swiss-pencil-page-header-complex-left">
            <h1 className="swiss-pencil-page-title">Проекты</h1>
            <p className="swiss-pencil-page-subtitle">Загрузка...</p>
          </div>
        </div>
        <div className="swiss-pencil-grid">
          {[1, 2, 3].map((i) => (
            <ProjectCardSkeleton key={i} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="swiss-pencil-page-header-complex">
        <div className="swiss-pencil-page-header-complex-left">
          <h1 className="swiss-pencil-page-title">Проекты</h1>
          {projects.length > 0 && (
            <p className="swiss-pencil-page-subtitle">{projects.length} проектов</p>
          )}
        </div>

        <div className="swiss-pencil-page-header-complex-right">
          {!isCreating ? (
            <button
              onClick={() => setIsCreating(true)}
              className="swiss-pencil-btn swiss-pencil-btn-primary"
            >
              <Plus size={20} />
              Новый проект
            </button>
          ) : (
            <button
              onClick={() => {
                setIsCreating(false);
                setNewName('');
                setNewDesc('');
              }}
              className="swiss-pencil-btn"
            >
              <X size={18} />
              Отмена
            </button>
          )}
        </div>
      </div>

      {/* Create form */}
      {isCreating && (
        <form onSubmit={handleCreate} className="swiss-pencil-card mb-8">
          <div className="swiss-pencil-card-header">Создать проект</div>

          <div className="swiss-pencil-field">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Название проекта"
              className="swiss-pencil-input"
              autoFocus
            />
          </div>

          <div className="swiss-pencil-field mb-6">
            <textarea
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Описание (необязательно)"
              rows={2}
              className="swiss-pencil-input"
              style={{ resize: 'vertical' }}
            />
          </div>

          <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
            <button
              type="submit"
              disabled={!newName.trim() || saving}
              className="swiss-pencil-btn swiss-pencil-btn-primary"
              style={{ flex: 1 }}
            >
              {saving ? 'Создание...' : 'Создать'}
            </button>
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className="swiss-pencil-btn"
            >
              Отмена
            </button>
          </div>
        </form>
      )}

      {/* Empty state */}
      {projects.length === 0 && !isCreating && (
        <div style={{ textAlign: 'center', padding: 'var(--space-16) 0' }} className="swiss-pencil-card">
          <EmptyStateIllustration />
          <h3 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: 'var(--space-2)' }}>Нет проектов</h3>
          <p style={{ color: 'var(--pencil-light)', marginBottom: 'var(--space-8)', maxWidth: '28rem', margin: '0 auto var(--space-8)' }}>
            Создайте первый проект, чтобы начать работу над расчётом электрических нагрузок
          </p>
          <button
            onClick={() => setIsCreating(true)}
            className="swiss-pencil-btn swiss-pencil-btn-primary"
          >
            <Plus size={20} />
            Создать проект
          </button>
        </div>
      )}

      {/* Project list */}
      {projects.length > 0 && (
        <div className="swiss-pencil-grid">
          {projects.map((project) => (
            <div key={project.id} className="swiss-pencil-card swiss-pencil-project-card">
              <div className="swiss-pencil-project-card-inner">
                <div className="swiss-pencil-project-card-content">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', marginBottom: 'var(--space-1)' }}>
                    <Link to={`/project/${project.id}`} className="swiss-pencil-project-link">
                      {project.name}
                    </Link>
                    {project.has_interview && (
                      <span className="swiss-pencil-badge">
                        <Zap size={12} />
                        Расчёт
                      </span>
                    )}
                  </div>
                  {project.description && (
                    <p style={{ color: 'var(--pencil-light)', fontSize: '0.875rem', marginTop: 'var(--space-1)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {project.description}
                    </p>
                  )}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)', marginTop: 'var(--space-3)', fontSize: '0.8125rem', color: 'var(--pencil-faint)' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-1)' }}>
                      <Building2 size={14} />
                      {project.buildings_count || 0} зданий
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-1)' }}>
                      <FileText size={14} />
                      {new Date(project.created_at).toLocaleDateString('ru-RU')}
                    </span>
                  </div>
                </div>
                <div className="swiss-pencil-project-card-actions">
                  <button
                    onClick={() => handleDelete(project.id)}
                    className="swiss-pencil-icon-btn swiss-pencil-icon-btn-danger"
                    title="Удалить"
                  >
                    <Trash2 size={18} />
                  </button>
                  <Link
                    to={`/project/${project.id}`}
                    className="swiss-pencil-icon-btn"
                    title="Открыть"
                  >
                    <ArrowRight size={18} />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}