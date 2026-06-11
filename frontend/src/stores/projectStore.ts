import { create } from 'zustand';
import type { Project, Building, Floor, Room } from '../types';

interface ProjectStore {
  projects: Project[];
  currentProject: Project | null;
  currentBuilding: Building | null;
  currentFloor: Floor | null;
  currentRoom: Room | null;
  loading: boolean;
  error: string | null;

  setProjects: (projects: Project[]) => void;
  setCurrentProject: (project: Project | null) => void;
  setCurrentBuilding: (building: Building | null) => void;
  setCurrentFloor: (floor: Floor | null) => void;
  setCurrentRoom: (room: Room | null) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  reset: () => void;
}

const initialState = {
  projects: [],
  currentProject: null,
  currentBuilding: null,
  currentFloor: null,
  currentRoom: null,
  loading: false,
  error: null,
};

export const useProjectStore = create<ProjectStore>((set) => ({
  ...initialState,

  setProjects: (projects) => set({ projects }),
  setCurrentProject: (project) => set({ currentProject: project }),
  setCurrentBuilding: (building) => set({ currentBuilding: building }),
  setCurrentFloor: (floor) => set({ currentFloor: floor }),
  setCurrentRoom: (room) => set({ currentRoom: room }),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),
  reset: () => set(initialState),
}));