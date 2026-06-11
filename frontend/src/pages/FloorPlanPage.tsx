import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  MousePointer2,
  Square,
  Circle,
  ZoomIn,
  ZoomOut,
  Link as LinkIcon,
  Edit3,
} from 'lucide-react';
import api from '../services/api';
import type { Floor } from '../types';

// ===== ТИПЫ =====

interface Point {
  x: number;
  y: number;
}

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

interface InterviewRoom {
  id: string;
  name: string;
  type: string;
  typeLabel: string;
}

type Tool = 'select' | 'rectangle' | 'circle';

// ===== КОНСТАНТЫ =====

const GRID_SIZE = 20;
const HANDLE_SIZE = 8;
// Оранжевый штрихпунктирный стиль — как карандашный набросок
const SHAPE_COLOR = '#f97316';
const SHAPE_FILL = 'rgba(249, 115, 22, 0.1)';
const HANDLE_COLOR = '#ef4444';
const GRID_COLOR = '#e5e7eb';
const SELECTION_COLOR = '#ea580c';
const LINKED_FILL = 'rgba(249, 115, 22, 0.2)';
const LINKED_COLOR = '#c2410c';

// ===== КОМПОНЕНТ =====

export function FloorPlanPage() {
  const { floorId } = useParams<{ floorId: string }>();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [floor, setFloor] = useState<Floor | null>(null);
  const [tool, setTool] = useState<Tool>('select');
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [selectedShapeId, setSelectedShapeId] = useState<string | null>(null);
  const [roomCounter, setRoomCounter] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [zoom, setZoom] = useState(1);

  // Refs для undo/redo чтобы избежать stale closures
  const historyRef = useRef<Shape[][]>([]);
  const historyIndexRef = useRef<number>(-1);
  const [_history, setHistory] = useState<Shape[][]>([]);
  const [_historyIndex, setHistoryIndex] = useState<number>(-1);

  // Ref для отслеживания shapes в интервале
  const shapesRef = useRef<Shape[]>([]);

  const [interviewRooms, setInterviewRooms] = useState<InterviewRoom[]>([]);
  const [showLinkPanel, setShowLinkPanel] = useState(false);
  const [showEditPanel, setShowEditPanel] = useState(false);
  const [editRoomName, setEditRoomName] = useState('');

  const [isDrawing, setIsDrawing] = useState(false);
  const [startPoint, setStartPoint] = useState<Point | null>(null);
  const [currentPoint, setCurrentPoint] = useState<Point | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState<Point>({ x: 0, y: 0 });

  const [activeHandleIndex, setActiveHandleIndex] = useState<number | null>(null);
  const [drawTrigger, setDrawTrigger] = useState(0);

  useEffect(() => {
    if (floorId) {
      fetchFloor();
    }
  }, [floorId]);

  // Первичная отрисовка сетки при загрузке страницы
  useEffect(() => {
    if (!loading) {
      const timer = setTimeout(() => {
        setDrawTrigger(t => t + 1);
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [loading]);

  // Авто-сохранение каждые 30 секунд
  useEffect(() => {
    if (!floorId || !hasUnsavedChanges) return;

    const timer = setInterval(async () => {
      await autoSave();
    }, 30000);

    return () => clearInterval(timer);
  }, [floorId, hasUnsavedChanges, shapes]);

  const autoSave = async () => {
    if (!floorId || shapes.length === 0) return;

    try {
      const geometry = {
        polygons: shapes.map((s, idx) => ({
          id: s.id,
          points: s.points,
          color: s.interviewRoomId ? LINKED_COLOR : s.color,
          fillColor: s.interviewRoomId ? LINKED_FILL : s.fillColor,
          label: s.interviewRoomName || `${idx + 1}`,
          interviewRoomId: s.interviewRoomId,
          interviewRoomName: s.interviewRoomName,
        })),
        canvasSettings: { zoom, gridSize: GRID_SIZE },
      };

      await api.put(`/api/v1/floors/${floorId}/geometry`, geometry);
      setHasUnsavedChanges(false);
      setLastSaved(new Date());
      console.log('Авто-сохранение:', new Date().toLocaleTimeString());
    } catch (err) {
      console.error('Auto-save failed:', err);
    }
  };

  // Вспомогательная функция для обновления shapes с флагом изменений и историей
  const updateShapes = (updater: (prev: Shape[]) => Shape[]) => {
    setShapes(prev => {
      const newShapes = updater(prev);

      // Добавляем в историю только при реальных изменениях
      if (JSON.stringify(newShapes) !== JSON.stringify(prev)) {
        // Обновляем refs
        historyRef.current = historyRef.current.slice(0, historyIndexRef.current + 1);
        historyRef.current.push([...prev].map(s => ({ ...s, points: s.points.map(p => ({ ...p })) })));
        historyIndexRef.current = historyRef.current.length - 1;

        // Обновляем state для UI
        setHistory([...historyRef.current]);
        setHistoryIndex(historyIndexRef.current);
      }

      return newShapes;
    });
    setHasUnsavedChanges(true);
  };

  // Undo - берём состояние из истории
  const undo = useCallback(() => {
    if (historyIndexRef.current < 0) return;

    const previousShapes = historyRef.current[historyIndexRef.current];
    historyIndexRef.current -= 1;

    // Deep copy для избежания мутаций
    setShapes(previousShapes.map(s => ({ ...s, points: s.points.map(p => ({ ...p })) })));
    setHistoryIndex(historyIndexRef.current);
    setHasUnsavedChanges(true);
  }, []);

  // Redo
  const redo = useCallback(() => {
    if (historyIndexRef.current >= historyRef.current.length - 1) return;

    historyIndexRef.current += 1;
    const nextShapes = historyRef.current[historyIndexRef.current];

    setShapes(nextShapes.map(s => ({ ...s, points: s.points.map(p => ({ ...p })) })));
    setHistoryIndex(historyIndexRef.current);
    setHasUnsavedChanges(true);
  }, []);

  // Отслеживаем shapes в ref для авто-сохранения
  useEffect(() => {
    shapesRef.current = shapes;
  }, [shapes]);

  const fetchFloor = async () => {
    try {
      const data = await api.get(`/api/v1/floors/${floorId}`);
      setFloor(data);
      await loadInterviewRooms(data.building_id);
      await loadGeometry(); // Загружаем геометрию после получения данных этажа
    } catch (err) {
      console.error('Failed to fetch floor:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadInterviewRooms = async (buildingId: string) => {
    try {
      const buildingsRes = await api.get(`/api/v1/buildings/${buildingId}`);
      const projectId = buildingsRes.project_id;

      if (projectId) {
        const interviewData = await api.get(`/api/v1/projects/${projectId}/interview`);
        if (interviewData.has_interview && interviewData.floors) {
          const rooms: InterviewRoom[] = [];
          const roomTypeLabels: Record<string, string> = {
            living: 'Гостиная', bedroom: 'Спальня', bedroom2: 'Спальня 2',
            childroom: 'Детская', kitchen: 'Кухня', kitchenette: 'Кухня-ниша',
            bathroom: 'Ванная', toilet: 'Туалет', combined: 'С/у совмещённый',
            hallway: 'Прихожая', corridor: 'Коридор', study: 'Кабинет',
            balcony: 'Балкон', loggia: 'Лоджия', storage: 'Кладовая',
            wardrobe: 'Гардеробная', garage: 'Гараж', sauna: 'Сауна', utility: 'Котельная',
          };

          for (const fl of interviewData.floors) {
            for (const room of fl.rooms || []) {
              rooms.push({
                id: room.id || `${fl.name}-${room.name}-${rooms.length}`,
                name: room.name,
                type: room.type || '',
                typeLabel: roomTypeLabels[room.type] || room.type || 'Помещение',
              });
            }
          }
          setInterviewRooms(rooms);
        }
      }
    } catch (err) {
      // No interview data
    }
  };

  const loadGeometry = async () => {
    try {
      const data = await api.get(`/api/v1/floors/${floorId}/geometry`);
      if (data.polygons && data.polygons.length > 0) {
        const loadedShapes: Shape[] = data.polygons.map((p: any) => ({
          id: p.id || crypto.randomUUID(),
          type: 'polygon',
          points: p.points,
          color: p.interviewRoomId ? LINKED_COLOR : p.color || SHAPE_COLOR,
          fillColor: p.interviewRoomId ? LINKED_FILL : p.fillColor || SHAPE_FILL,
          isSelected: false,
          label: p.label,
          interviewRoomId: p.interviewRoomId,
          interviewRoomName: p.interviewRoomName,
        }));
        setShapes(loadedShapes);
        setRoomCounter(loadedShapes.length + 1);
        setHasUnsavedChanges(false);
        setDrawTrigger(t => t + 1); // Принудительный перенос для отрисовки
      } else {
        // Если геометрии нет - всё равно готовы к рисованию
        setDrawTrigger(t => t + 1);
      }
    } catch (err) {
      // Geometry not yet saved
    }
  };

  useEffect(() => {
    drawCanvas();
  }, [shapes, selectedShapeId, currentPoint, isDrawing, startPoint, tool, zoom, drawTrigger]);

  const drawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Гарантируем минимальные размеры canvas
    const containerWidth = Math.max(containerRef.current?.clientWidth || 800, 800);
    const containerHeight = Math.max(containerRef.current?.clientHeight || 600, 600);
    const width = containerWidth;
    const height = containerHeight;

    // Если canvas ещё не отрисован в DOM - пропускаем
    if (width < 100 || height < 100) return;

    canvas.width = width;
    canvas.height = height;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.scale(zoom, zoom);

    drawGrid(ctx, width / zoom, height / zoom, GRID_SIZE);

    shapes.forEach((shape) => {
      const isSelected = shape.id === selectedShapeId;
      drawShape(ctx, shape, isSelected);
    });

    if (isDrawing && startPoint && currentPoint) {
      ctx.strokeStyle = SHAPE_COLOR;
      ctx.lineWidth = 2;
      ctx.fillStyle = SHAPE_FILL;

      if (tool === 'rectangle') {
        const w = currentPoint.x - startPoint.x;
        const h = currentPoint.y - startPoint.y;
        ctx.beginPath();
        ctx.rect(startPoint.x, startPoint.y, w, h);
        ctx.fill();
        ctx.stroke();
      } else if (tool === 'circle') {
        const dx = currentPoint.x - startPoint.x;
        const dy = currentPoint.y - startPoint.y;
        const radius = Math.sqrt(dx * dx + dy * dy);
        ctx.beginPath();
        ctx.arc(startPoint.x, startPoint.y, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.restore();
  }, [shapes, selectedShapeId, currentPoint, isDrawing, startPoint, tool, zoom, drawTrigger]);

  const drawGrid = (ctx: CanvasRenderingContext2D, width: number, height: number, gridSize: number) => {
    ctx.strokeStyle = GRID_COLOR;
    ctx.lineWidth = 1;

    for (let x = 0; x <= width; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }

    for (let y = 0; y <= height; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  };

  const drawShape = (ctx: CanvasRenderingContext2D, shape: Shape, isSelected: boolean) => {
    if (shape.type === 'polygon' && shape.points.length > 0) {
      const isLinked = !!shape.interviewRoomId;
      ctx.fillStyle = isLinked ? LINKED_FILL : shape.fillColor;
      ctx.strokeStyle = isSelected ? SELECTION_COLOR : isLinked ? LINKED_COLOR : shape.color;
      ctx.lineWidth = isSelected ? 2.5 : 2;

      // Сплошные линии (не пунктир)
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.moveTo(shape.points[0].x, shape.points[0].y);
      for (let i = 1; i < shape.points.length; i++) {
        ctx.lineTo(shape.points[i].x, shape.points[i].y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Сбрасываем штрихпунктир для handles
      ctx.setLineDash([]);
      if (isSelected) {
        shape.points.forEach((point) => {
          ctx.fillStyle = HANDLE_COLOR;
          ctx.beginPath();
          ctx.arc(point.x, point.y, HANDLE_SIZE / 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.stroke();
        });
      }

      const center = getShapeCenter(shape);
      ctx.textAlign = 'center';
      ctx.setLineDash([]); // Сброс штриха для текста

      if (shape.interviewRoomName) {
        ctx.fillStyle = '#c2410c';
        ctx.font = 'bold 13px sans-serif';
        ctx.fillText(shape.interviewRoomName, center.x, center.y - 6);
      } else if (shape.label) {
        ctx.fillStyle = isLinked ? LINKED_COLOR : '#000000';
        ctx.font = '14px sans-serif';
        ctx.fillText(shape.label, center.x, center.y);
      }
    }
  };

  const getShapeCenter = (shape: Shape): Point => {
    if (shape.type === 'polygon' && shape.points.length > 0) {
      const sum = shape.points.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }), { x: 0, y: 0 });
      return { x: sum.x / shape.points.length, y: sum.y / shape.points.length };
    }
    return { x: 0, y: 0 };
  };

  const getMousePos = (e: React.MouseEvent): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return { x: (e.clientX - rect.left) / zoom, y: (e.clientY - rect.top) / zoom };
  };

  const getPointAtHandle = (pos: Point, shape: Shape): number | null => {
    if (shape.id !== selectedShapeId) return null;
    const threshold = HANDLE_SIZE / zoom + 5;

    for (let i = 0; i < shape.points.length; i++) {
      const p = shape.points[i];
      const dist = Math.sqrt((pos.x - p.x) ** 2 + (pos.y - p.y) ** 2);
      if (dist < threshold) return i;
    }
    return null;
  };

  const getShapeAtPoint = (pos: Point): Shape | null => {
    for (let i = shapes.length - 1; i >= 0; i--) {
      const shape = shapes[i];
      if (isPointInShape(pos, shape)) return shape;
    }
    return null;
  };

  const isPointInShape = (pos: Point, shape: Shape): boolean => {
    if (shape.type === 'polygon' && shape.points.length >= 3) {
      let inside = false;
      const pts = shape.points;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const xi = pts[i].x, yi = pts[i].y;
        const xj = pts[j].x, yj = pts[j].y;
        if (((yi > pos.y) !== (yj > pos.y)) && (pos.x < (xj - xi) * (pos.y - yi) / (yj - yi) + xi)) {
          inside = !inside;
        }
      }
      return inside;
    }
    return false;
  };

  const getEdgeAtPoint = (pos: Point, shape: Shape): { edgeIndex: number; newPoint: Point } | null => {
    if (shape.type !== 'polygon' || shape.points.length < 2) return null;
    const threshold = 10 / zoom;

    for (let i = 0; i < shape.points.length; i++) {
      const p1 = shape.points[i];
      const p2 = shape.points[(i + 1) % shape.points.length];

      const A = pos.x - p1.x;
      const B = pos.y - p1.y;
      const C = p2.x - p1.x;
      const D = p2.y - p1.y;

      const dot = A * C + B * D;
      const lenSq = C * C + D * D;
      let param = -1;
      if (lenSq !== 0) param = dot / lenSq;

      let xx, yy;
      if (param < 0) { xx = p1.x; yy = p1.y; }
      else if (param > 1) { xx = p2.x; yy = p2.y; }
      else { xx = p1.x + param * C; yy = p1.y + param * D; }

      const dist = Math.sqrt((pos.x - xx) ** 2 + (pos.y - yy) ** 2);
      if (dist < threshold) return { edgeIndex: i, newPoint: { x: xx, y: yy } };
    }
    return null;
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    const pos = getMousePos(e);

    if (tool === 'rectangle' || tool === 'circle') {
      setIsDrawing(true);
      setStartPoint(pos);
      setCurrentPoint(pos);
    } else if (tool === 'select') {
      if (selectedShapeId) {
        const selectedShape = shapes.find(s => s.id === selectedShapeId);
        if (selectedShape) {
          const handleIndex = getPointAtHandle(pos, selectedShape);
          if (handleIndex !== null) {
            setActiveHandleIndex(handleIndex);
            return;
          }
        }
      }

      const shape = getShapeAtPoint(pos);
      if (shape) {
        setSelectedShapeId(shape.id);
        // Инициализируем редактирование
        setEditRoomName(shape.label || '');
        setShowEditPanel(false);
        setShowLinkPanel(false);
        setIsDragging(true);
        const center = getShapeCenter(shape);
        setDragOffset({ x: pos.x - center.x, y: pos.y - center.y });
      } else {
        setSelectedShapeId(null);
        setShowEditPanel(false);
      }
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    const pos = getMousePos(e);

    if (tool === 'rectangle' || tool === 'circle') {
      if (isDrawing) setCurrentPoint(pos);
    } else if (tool === 'select') {
      if (activeHandleIndex !== null && selectedShapeId) {
        // При перетаскивании handle - не помечаем как несохранённое (до mouseUp)
        setShapes(prev => prev.map(s => {
          if (s.id === selectedShapeId) {
            const newPoints = [...s.points];
            newPoints[activeHandleIndex] = pos;
            return { ...s, points: newPoints };
          }
          return s;
        }));
      } else if (isDragging && selectedShapeId) {
        const shape = shapes.find(s => s.id === selectedShapeId);
        if (shape) {
          const newCenter = { x: pos.x - dragOffset.x, y: pos.y - dragOffset.y };
          const center = getShapeCenter(shape);
          const dx = newCenter.x - center.x;
          const dy = newCenter.y - center.y;

          updateShapes(prev => prev.map(s => {
            if (s.id === selectedShapeId) {
              return { ...s, points: s.points.map(p => ({ x: p.x + dx, y: p.y + dy })) };
            }
            return s;
          }));
        }
      }
    }
  };

  const handleMouseUp = () => {
    if (tool === 'rectangle' || tool === 'circle') {
      if (isDrawing && startPoint && currentPoint) {
        if (tool === 'rectangle') {
          const x = Math.min(startPoint.x, currentPoint.x);
          const y = Math.min(startPoint.y, currentPoint.y);
          const w = Math.abs(currentPoint.x - startPoint.x);
          const h = Math.abs(currentPoint.y - startPoint.y);

          if (w > 5 && h > 5) {
            const newShape: Shape = {
              id: crypto.randomUUID(), type: 'polygon',
              points: [
                { x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h },
              ],
              color: SHAPE_COLOR, fillColor: SHAPE_FILL, isSelected: false,
              label: `${roomCounter}`,
            };
            updateShapes(prev => [...prev, newShape]);
            setSelectedShapeId(newShape.id);
            setRoomCounter(prev => prev + 1);
          }
        } else if (tool === 'circle') {
          const dx = currentPoint.x - startPoint.x;
          const dy = currentPoint.y - startPoint.y;
          const radius = Math.sqrt(dx * dx + dy * dy);

          if (radius > 5) {
            const segments = 32;
            const points: Point[] = [];
            for (let i = 0; i < segments; i++) {
              const angle = (i / segments) * Math.PI * 2;
              points.push({ x: startPoint.x + Math.cos(angle) * radius, y: startPoint.y + Math.sin(angle) * radius });
            }

            const newShape: Shape = {
              id: crypto.randomUUID(), type: 'polygon', points,
              center: startPoint, radius,
              color: SHAPE_COLOR, fillColor: SHAPE_FILL, isSelected: false,
              label: `${roomCounter}`,
            };
            updateShapes(prev => [...prev, newShape]);
            setSelectedShapeId(newShape.id);
            setRoomCounter(prev => prev + 1);
          }
        }
      }
      setIsDrawing(false);
      setStartPoint(null);
      setCurrentPoint(null);
    } else if (tool === 'select') {
      setIsDragging(false);
      setActiveHandleIndex(null);
    }
  };

  const handleDoubleClick = (e: React.MouseEvent) => {
    if (tool !== 'select' || !selectedShapeId) return;

    const pos = getMousePos(e);
    const shape = shapes.find(s => s.id === selectedShapeId);
    if (!shape) return;

    const edgeInfo = getEdgeAtPoint(pos, shape);
    if (edgeInfo) {
      const newPoints = [...shape.points];
      newPoints.splice(edgeInfo.edgeIndex + 1, 0, edgeInfo.newPoint);
      updateShapes(prev => prev.map(s => s.id === selectedShapeId ? { ...s, points: newPoints } : s));
    }
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Undo: Ctrl+Z
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
        return;
      }
      // Redo: Ctrl+Y или Ctrl+Shift+Z
      if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
        e.preventDefault();
        redo();
        return;
      }
      // Delete
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedShapeId) {
        if ((e.target as HTMLElement).tagName === 'INPUT') return;
        updateShapes(prev => prev.filter(s => s.id !== selectedShapeId));
        setSelectedShapeId(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedShapeId, undo, redo]);

  const saveGeometry = async () => {
    if (!floorId) return;

    setSaving(true);
    try {
      const numberedShapes = shapes.map((s, idx) => ({ ...s, label: s.interviewRoomName || `${idx + 1}` }));

      const geometry = {
        polygons: numberedShapes.map(s => ({
          id: s.id, points: s.points,
          color: s.interviewRoomId ? LINKED_COLOR : s.color,
          fillColor: s.interviewRoomId ? LINKED_FILL : s.fillColor,
          label: s.label, interviewRoomId: s.interviewRoomId, interviewRoomName: s.interviewRoomName,
        })),
        canvasSettings: { zoom, gridSize: GRID_SIZE },
      };

      await api.put(`/api/v1/floors/${floorId}/geometry`, geometry);
      setShapes(numberedShapes);
      setRoomCounter(shapes.length + 1);
      setHasUnsavedChanges(false);
      setLastSaved(new Date());
      alert('План сохранён!');
    } catch (err) {
      console.error('Failed to save geometry:', err);
      alert('Ошибка сохранения');
    } finally {
      setSaving(false);
    }
  };

  const linkRoomToShape = (room: InterviewRoom) => {
    if (!selectedShapeId) return;
    updateShapes(prev => prev.map(s => s.id === selectedShapeId ? {
      ...s, interviewRoomId: room.id, interviewRoomName: room.name,
      color: LINKED_COLOR, fillColor: LINKED_FILL,
    } : s));
    setShowLinkPanel(false);
  };

  const unlinkRoomFromShape = () => {
    if (!selectedShapeId) return;
    updateShapes(prev => prev.map(s => s.id === selectedShapeId ? {
      ...s, interviewRoomId: undefined, interviewRoomName: undefined,
      color: SHAPE_COLOR, fillColor: SHAPE_FILL,
    } : s));
  };

  const saveRoomEdit = () => {
    if (!selectedShapeId) return;
    updateShapes(prev => prev.map(s => s.id === selectedShapeId ? {
      ...s, label: editRoomName || s.label,
    } : s));
    setShowEditPanel(false);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !floorId) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      const result = await api.post(`/api/v1/floors/${floorId}/image`, formData);
      if (result.plan_image_url) {
        setFloor({ ...floor!, plan_image_url: result.plan_image_url });
        alert('Изображение загружено!');
      }
    } catch (err) {
      console.error('Failed to upload image:', err);
    }
  };

  const clearCanvas = () => {
    if (!confirm('Очистить холст?')) return;
    updateShapes(() => []);
    setSelectedShapeId(null);
    setRoomCounter(1);
  };

  const deleteSelected = () => {
    if (!selectedShapeId) return;
    updateShapes(prev => prev.filter(s => s.id !== selectedShapeId));
    setSelectedShapeId(null);
  };

  if (loading) {
    return <div className="flex items-center justify-center h-full text-gray-500">Загрузка...</div>;
  }

  const tools: { id: Tool; icon: typeof MousePointer2; label: string }[] = [
    { id: 'select', icon: MousePointer2, label: 'Выделение' },
    { id: 'rectangle', icon: Square, label: 'Прямоугольник' },
    { id: 'circle', icon: Circle, label: 'Окружность' },
  ];

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] p-2 gap-2">
      {/* Компактная шапка */}
      <div className="flex items-center justify-between px-3 py-2 bg-white rounded border shrink-0">
        <div className="flex items-center gap-3">
          <Link to="/" className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded">
            <ArrowLeft size={16} />
          </Link>
          <span className="font-semibold text-gray-900">
            {floor ? `Этаж ${floor.floor_number}` : 'План'}
          </span>
          {hasUnsavedChanges && (
            <span className="text-xs text-orange-500 font-medium">• Не сохранено</span>
          )}
          {lastSaved && !hasUnsavedChanges && (
            <span className="text-xs text-green-600">Сохранено {lastSaved.toLocaleTimeString()}</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {floorId && (
            <Link to={`/floor/${floorId}/interview`} className="px-3 py-1.5 text-xs text-white bg-orange-600 rounded hover:bg-orange-700">
              Интервью
            </Link>
          )}
          <button onClick={() => document.getElementById('image-upload')?.click()} className="px-3 py-1.5 text-xs text-gray-700 bg-white border rounded hover:bg-gray-50">
            План
          </button>
          <input id="image-upload" type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
          <button onClick={saveGeometry} disabled={saving} className="px-3 py-1.5 text-xs text-white bg-blue-600 rounded hover:bg-blue-700 disabled:opacity-50">
            {saving ? '...' : 'Сохранить'}
          </button>
        </div>
      </div>

      <div className="flex gap-2 flex-1 min-h-0">
        {/* Компактная панель */}
        <div className="w-36 flex-shrink-0 bg-white rounded border p-2 flex flex-col gap-2">
          {/* Инструменты */}
          <div className="space-y-1">
            {tools.map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setTool(t.id)}
                  className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-xs ${tool === t.id ? 'bg-blue-100 text-blue-700 font-medium' : 'text-gray-600 hover:bg-gray-100'}`}
                >
                  <Icon size={14} />
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Undo/Redo */}
          <div className="flex items-center gap-1 pt-2 border-t">
            <button
              onClick={undo}
              disabled={historyIndexRef.current < 0}
              className="flex-1 px-2 py-1 bg-gray-100 rounded text-xs hover:bg-gray-200 disabled:opacity-30"
              title="Отменить (Ctrl+Z)"
            >
              ↶
            </button>
            <button
              onClick={redo}
              disabled={historyIndexRef.current >= historyRef.current.length - 1}
              className="flex-1 px-2 py-1 bg-gray-100 rounded text-xs hover:bg-gray-200 disabled:opacity-30"
              title="Повторить (Ctrl+Y)"
            >
              ↷
            </button>
          </div>

          {/* Масштаб */}
          <div className="flex items-center gap-1 pt-2 border-t">
            <button onClick={() => setZoom(Math.max(0.5, zoom - 0.1))} className="p-1 bg-gray-100 rounded hover:bg-gray-200">
              <ZoomOut size={12} />
            </button>
            <span className="flex-1 text-center text-xs font-medium">{Math.round(zoom * 100)}%</span>
            <button onClick={() => setZoom(Math.min(3, zoom + 0.1))} className="p-1 bg-gray-100 rounded hover:bg-gray-200">
              <ZoomIn size={12} />
            </button>
          </div>

          {/* Привязка */}
          {selectedShapeId && tool === 'select' && (
            <div className="border-t pt-2 space-y-1">
              {(() => {
                const selectedShape = shapes.find(s => s.id === selectedShapeId);
                const isLinked = !!selectedShape?.interviewRoomId;

                if (isLinked) {
                  return (
                    <div className="p-1.5 bg-orange-50 rounded text-xs">
                      <div className="font-medium text-orange-800 truncate">{selectedShape?.interviewRoomName}</div>
                      <button onClick={unlinkRoomFromShape} className="text-xs text-red-600 hover:text-red-700">Отвязать</button>
                    </div>
                  );
                }

                if (interviewRooms.length === 0) {
                  return (
                    <Link to={`/project/${floor?.building_id}/interview`} className="text-xs text-blue-600 hover:underline">
                      Пройти интервью
                    </Link>
                  );
                }

                if (showLinkPanel) {
                  return (
                    <div className="space-y-1 max-h-24 overflow-y-auto">
                      {interviewRooms.map((room) => (
                        <button key={room.id} onClick={() => linkRoomToShape(room)} className="w-full text-left px-2 py-1 rounded text-xs hover:bg-blue-50">
                          {room.name}
                        </button>
                      ))}
                      <button onClick={() => setShowLinkPanel(false)} className="w-full text-center text-xs text-gray-400">✕</button>
                    </div>
                  );
                }

                return (
                  <button onClick={() => setShowLinkPanel(true)} className="w-full flex items-center justify-center gap-1 px-2 py-1 bg-orange-100 text-orange-700 rounded text-xs">
                    <LinkIcon size={12} />Привязать
                  </button>
                );
              })()}
            </div>
          )}

          {/* Редактирование помещения */}
          {selectedShapeId && tool === 'select' && !showLinkPanel && (() => {
            const selectedShape = shapes.find(s => s.id === selectedShapeId);
            if (!selectedShape) return null;

            if (showEditPanel) {
              return (
                <div className="border-t pt-2 space-y-2">
                  <div className="text-xs font-medium text-gray-700">Название:</div>
                  <input
                    type="text"
                    value={editRoomName}
                    onChange={(e) => setEditRoomName(e.target.value)}
                    placeholder="Название комнаты"
                    className="w-full px-2 py-1 text-xs border rounded focus:ring-1 focus:ring-blue-500"
                  />
                  <div className="flex gap-1">
                    <button
                      onClick={saveRoomEdit}
                      className="flex-1 px-2 py-1 text-xs bg-blue-600 text-white rounded hover:bg-blue-700"
                    >
                      Сохранить
                    </button>
                    <button
                      onClick={() => setShowEditPanel(false)}
                      className="px-2 py-1 text-xs text-gray-600 border rounded hover:bg-gray-100"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              );
            }

            // Показываем кнопку редактирования если есть что редактировать
            if (!selectedShape.interviewRoomId) {
              return (
                <div className="border-t pt-2">
                  <div className="text-xs text-gray-500 mb-1">Помещение:</div>
                  <button
                    onClick={() => {
                      setEditRoomName(selectedShape.label || '');
                      setShowEditPanel(true);
                    }}
                    className="w-full flex items-center justify-center gap-1 px-2 py-1 bg-blue-50 text-blue-700 rounded text-xs hover:bg-blue-100"
                  >
                    <Edit3 size={12} />{selectedShape.label || 'Задать название'}
                  </button>
                </div>
              );
            }

            return null;
          })()}

          {/* Статистика */}
          <div className="border-t pt-2 text-xs text-gray-500">
            Комнат: {roomCounter - 1}
            {shapes.filter(s => s.interviewRoomId).length > 0 && (
              <div className="flex items-center gap-1 mt-0.5">
                <span className="w-2 h-2 rounded bg-green-500"></span>
                {shapes.filter(s => s.interviewRoomId).length}
              </div>
            )}
          </div>

          {/* Удаление */}
          {selectedShapeId && (
            <div className="border-t pt-2 flex gap-1">
              <button onClick={deleteSelected} className="flex-1 px-2 py-1 text-xs text-red-600 rounded hover:bg-red-50">
                Удалить
              </button>
              <button onClick={clearCanvas} className="px-2 py-1 text-xs text-gray-500 border rounded hover:bg-gray-50">
                Очистить
              </button>
            </div>
          )}
        </div>

        {/* Холст */}
        <div className="flex-1 bg-white rounded border overflow-hidden">
          <div ref={containerRef} className="w-full h-full">
            <canvas
              ref={canvasRef}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              onDoubleClick={handleDoubleClick}
              style={{ cursor: tool === 'select' ? 'default' : 'crosshair' }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
