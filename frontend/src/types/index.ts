export interface Project {
  id: string;
  name: string;
  description?: string;
  buildings_count: number;
  has_interview: boolean;
  property_type?: 'apartment' | 'house' | null;
  property_info?: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface Building {
  id: string;
  project_id: string;
  name: string;
  address?: string;
  floors_count: number;
  created_at: string;
}

export interface Floor {
  id: string;
  building_id: string;
  floor_number: number;
  name?: string;
  plan_image_url?: string;
  plan_image_width?: number;
  plan_image_height?: number;
  canvas_data: Record<string, unknown>;
  created_at: string;
  rooms?: Room[];
}

export interface Room {
  id: string;
  floor_id: string;
  name: string;
  room_number?: string;
  room_type?: string;
  area_sq_m?: number;
  ceiling_height?: number;
  geometry: Geometry;
  sort_order: number;
  created_at: string;
}

export interface Geometry {
  polygons: Polygon[];
  labels: Label[];
  canvasSettings: CanvasSettings;
}

export interface Polygon {
  id: string;
  points: Point[];
  color: string;
  fillOpacity: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface Label {
  id: string;
  room_id?: string;
  position: Point;
  text: string;
  fontSize: number;
  color: string;
}

export interface CanvasSettings {
  width: number;
  height: number;
  scale: number;
  offsetX: number;
  offsetY: number;
}

export interface Equipment {
  id: string;
  category: string;
  subcategory?: string;
  name: string;
  brand?: string;
  model?: string;
  power_watts: number;
  voltage_v: number;
  current_a?: number;
  is_default: boolean;
  is_active: boolean;
  created_at: string;
}

export interface RoomEquipment {
  id: string;
  room_id: string;
  equipment_id?: string;
  equipment_name?: string;
  equipment_power?: number;
  quantity: number;
  notes?: string;
  group_name?: string;
  is_three_phase: boolean;
  created_at: string;
}

export interface EquipmentCategory {
  id: string;
  name: string;
  icon: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
  has_more: boolean;
}

// ============== INTERVIEW TYPES ==============

export interface InterviewAnswer {
  questionId: string;
  value: string | number | boolean | null;
}

export interface InterviewResult {
  installedPower: number; // кВт
  calculatedPower: number; // кВт
  fullPower: number; // кВт
  current: number; // А
  phases: number; // 1 или 3
  breakdown: Record<string, number>;
  recommendations: string[];
}

export interface InterviewFloorData {
  name: string;
  type: string;
  rooms: Array<{
    name: string;
    type: string;
    answers: Record<string, any>;
  }>;
}

export interface ProjectInterview {
  property_type: 'apartment' | 'house' | null;
  info: Record<string, any>;
  floors: InterviewFloorData[];
  global_equipment: Record<string, { placed: boolean; roomId?: string }>;
  result: InterviewResult | null;
  has_interview: boolean;
}