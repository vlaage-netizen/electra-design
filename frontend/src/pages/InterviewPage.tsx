import { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { InterviewBot } from '../components/InterviewBot';
import api from '../services/api';

// ===== ТИПЫ ДЛЯ ПЛАНА ЭТАЖА =====

interface Point { x: number; y: number; }

interface Shape {
  id: string;
  type: 'polygon' | 'circle';
  points: Point[];
  center?: Point;
  radius?: number;
  color: string;
  fillColor: string;
  isSelected: boolean;
  label?: string;
  interviewRoomId?: string;
  interviewRoomName?: string;
}

const SHAPE_COLOR = '#f97316';
const SHAPE_FILL = 'rgba(249, 115, 22, 0.1)';
const LINKED_FILL = 'rgba(249, 115, 22, 0.2)';
const LINKED_COLOR = '#c2410c';

// ===== MINIMAL FLOOR PLAN COMPONENT =====

function MiniFloorPlan({
  shapes,
  selectedShapeId,
  onShapeSelect,
  width = 300,
  height = 300,
}: {
  shapes: Shape[];
  selectedShapeId?: string | null;
  onShapeSelect: (id: string) => void;
  width?: number;
  height?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    // Прозрачный фон
    ctx.clearRect(0, 0, width, height);

    // Shapes - сплошные линии (без сетки)
    ctx.setLineDash([]);
    ctx.lineWidth = 2;

    shapes.forEach(shape => {
      ctx.fillStyle = shape.interviewRoomId ? LINKED_FILL : SHAPE_FILL;
      ctx.strokeStyle = shape.id === selectedShapeId ? '#ea580c' : shape.interviewRoomId ? LINKED_COLOR : SHAPE_COLOR;

      if (shape.type === 'polygon' && shape.points.length > 0) {
        const offsetX = 20;
        const offsetY = 20;
        ctx.beginPath();
        ctx.moveTo(shape.points[0].x + offsetX, shape.points[0].y + offsetY);
        for (let i = 1; i < shape.points.length; i++) {
          ctx.lineTo(shape.points[i].x + offsetX, shape.points[i].y + offsetY);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Label
        if (shape.label || shape.interviewRoomName) {
          ctx.fillStyle = '#374151';
          ctx.font = 'bold 14px system-ui';
          ctx.textAlign = 'center';
          const cx = shape.points.reduce((a, p) => a + p.x, 0) / shape.points.length + offsetX;
          const cy = shape.points.reduce((a, p) => a + p.y, 0) / shape.points.length + offsetY;
          ctx.fillText(shape.label || shape.interviewRoomName || '', cx, cy);
        }
      }
    });
  }, [shapes, selectedShapeId, width, height]);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = (e.clientX - rect.left) * (width / rect.width);
    const y = (e.clientY - rect.top) * (height / rect.height);

    const offsetX = 20;
    const offsetY = 20;

    for (const shape of shapes) {
      if (shape.type === 'polygon' && shape.points.length >= 3) {
        let inside = false;
        for (let i = 0, j = shape.points.length - 1; i < shape.points.length; j = i++) {
          const xi = shape.points[i].x + offsetX, yi = shape.points[i].y + offsetY;
          const xj = shape.points[j].x + offsetX, yj = shape.points[j].y + offsetY;
          if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) {
            inside = !inside;
          }
        }
        if (inside) {
          onShapeSelect(shape.id);
          return;
        }
      }
    }
    onShapeSelect('');
  };

  return (
    <canvas
      ref={canvasRef}
      style={{ width, height, cursor: 'pointer', borderRadius: '12px' }}
      onClick={handleClick}
    />
  );
}

interface ProjectContext {
  project_id: string;
  project_name: string;
  building_id: string;
  floor_id: string;
  floor_number: number;
}

export function InterviewPage() {
  const { floorId } = useParams<{ floorId: string }>();
  const [projectContext, setProjectContext] = useState<ProjectContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [floorPlanShapes, setFloorPlanShapes] = useState<Shape[]>([]);
  const [selectedShapeId, setSelectedShapeId] = useState<string | null>(null);
  const [interviewRooms, setInterviewRooms] = useState<Array<{id: string; name: string}>>([]);
  const [calculateTrigger, setCalculateTrigger] = useState(0);

  useEffect(() => {
    const fetchData = async () => {
      if (!floorId) {
        setError('Floor ID не найден');
        setLoading(false);
        return;
      }

      try {
        const context = await api.get(`/api/v1/floors/${floorId}/project-context`);
        setProjectContext(context);

        const [geometryData, interviewData] = await Promise.all([
          api.get(`/api/v1/floors/${floorId}/geometry`).catch(() => null),
          api.get(`/api/v1/projects/${context.project_id}/interview`).catch(() => null),
        ]);

        if (geometryData?.polygons) {
          const shapes: Shape[] = geometryData.polygons.map((p: any) => ({
            id: p.id,
            type: 'polygon',
            points: p.points,
            color: p.color || SHAPE_COLOR,
            fillColor: p.fillColor || SHAPE_FILL,
            isSelected: false,
            label: p.label,
            interviewRoomId: p.interviewRoomId,
            interviewRoomName: p.interviewRoomName,
          }));
          setFloorPlanShapes(shapes);
        }

        if (interviewData?.rooms) {
          setInterviewRooms(interviewData.rooms);
        }
      } catch (err) {
        console.error('Failed to fetch data:', err);
        setError('Ошибка загрузки данных');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [floorId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-500">Загрузка...</div>
      </div>
    );
  }

  if (error || !projectContext) {
    return (
      <div className="p-4">
        <Link to="/" className="text-orange-600 hover:text-orange-700">← Назад</Link>
        <div className="mt-4 p-4 bg-red-50 text-red-700 rounded-lg">
          {error || 'Ошибка загрузки'}
        </div>
      </div>
    );
  }

  // Build rooms map
  const roomsMap = new Map(interviewRooms.map(r => [r.id, r.name]));

  return (
    <div className="grid grid-rows-[1fr_auto]">
      {/* TOP: Два блока рядом */}
      <div className="grid grid-cols-2 gap-4">
        {/* LEFT: Interview form */}
        <div className="bg-gray-50 pr-4 pt-4">
          <InterviewBot
            floorId={floorId}
            projectId={projectContext?.project_id}
            onRoomSelect={setSelectedShapeId}
            onCalculateRequest={calculateTrigger}
            onComplete={(answers, result) => {
              console.log('Interview completed:', { answers, result });
            }}
          />
        </div>

        {/* RIGHT: Floor plan */}
        <div className="pl-4 pt-4">
          {/* Header */}
          <div className="py-3 px-4 text-center">
            <h2 className="text-base font-semibold text-gray-900">План этажа</h2>
          </div>
          {/* Floor plan canvas */}
          <div className="p-4">
            {floorPlanShapes.length > 0 ? (
              <MiniFloorPlan
                shapes={floorPlanShapes.map(s => ({
                  ...s,
                  interviewRoomName: s.interviewRoomId ? roomsMap.get(s.interviewRoomId) || s.label : s.label,
                }))}
                selectedShapeId={selectedShapeId}
                onShapeSelect={setSelectedShapeId}
                width={500}
                height={500}
              />
            ) : (
              <div className="text-center text-gray-400 p-8">
                <span className="text-5xl">📋</span>
                <p className="mt-3 text-gray-500">Нарисуйте план этажа</p>
                <Link
                  to={`/floor/${floorId}`}
                  className="inline-block mt-4 px-4 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600"
                >
                  Открыть редактор плана
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* BOTTOM: Кнопка */}
      <div className="px-4 pb-4 pt-2">
        <button
          onClick={() => setCalculateTrigger(t => t + 1)}
          className="w-full py-3 bg-orange-500 hover:bg-orange-600 text-white font-bold rounded-lg transition-colors shadow-md"
        >
          Рассчитать нагрузку
        </button>
      </div>
    </div>
  );
}