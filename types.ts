
export enum AppMode {
  FLOW_ULTRA = 'FLOW_ULTRA',
  NANO_BANANA = 'NANO_BANANA'
}

export enum AppView {
  LANDING = 'LANDING',
  FLOW_DASHBOARD = 'FLOW_DASHBOARD',
  GENERATOR = 'GENERATOR',
  PRICING = 'PRICING',
  PRIVACY = 'PRIVACY',
  TERMS = 'TERMS',
  FAQ = 'FAQ'
}

export interface IngredientOptions {
  style: string;
  motion: string;
  mood: string;
}

export interface GeneratedMedia {
  id: string;
  type: 'video' | 'image';
  category: 'SINGLE' | 'BULK';
  url: string;
  prompt: string;
  timestamp: number;
  isFavorite: boolean;
  isRecreating?: boolean;
  settings?: {
    aspectRatio: string;
    model: string;
  };
  ingredients?: IngredientOptions;
}

export interface Scene {
  id: number;
  prompt: string;
  status: 'pending' | 'generating' | 'done' | 'error';
  url?: string;
}

declare global {
  interface AIStudio {
    hasSelectedApiKey: () => Promise<boolean>;
    openSelectKey: () => Promise<void>;
  }

  interface Window {
    aistudio?: AIStudio;
  }
}
