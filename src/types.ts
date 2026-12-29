export interface GameItem {
  id: string;
  ownerId: string;
  title: string;
  developer: string;
  category: 'Action' | 'Adventure' | 'Racing' | 'RPG' | 'Simulation' | 'Puzzle' | 'Sports' | 'Other';
  version: string;
  platform: string;
  rating: 'Everyone' | 'Teen' | 'Mature 16+' | 'Adults 18+';
  tags: string[];
  description: string;
  features: string;
  guide: string;
  changelog: string;
  coverUrl: string;
  screenshots: string[];
  downloadUrl: string;
  fileSize: string;
  fileName: string;
  downloads: number;
  isStarter?: boolean;
  createdAt?: { seconds: number; nanoseconds: number } | null;
  updatedAt?: { seconds: number; nanoseconds: number } | null;
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  timeStr: string;
}

export interface ToastItem {
  id: string;
  title: string;
  message: string;
  iconUrl?: string;
  showProgress?: boolean;
}

export const GAME_CONSTRAINTS = {
  title: { min: 1, max: 120 },
  developer: { min: 1, max: 100 },
  description: { min: 1, max: 8000 },
  urlMaxLen: 1000,
  coverDataUrlMaxLen: 60000,
  coverSizePx: 310,
  fileNameMaxLen: 160,
} as const;

export const STARTER_GAMES: GameItem[] = [
  {
    id: 'starter-poppy-playtime',
    ownerId: 'starter',
    title: 'Poppy Playtime Mobile',
    developer: 'Mob Entertainment',
    category: 'Adventure',
    version: 'v1.0.6',
    platform: 'Android / iOS',
    rating: 'Teen',
    tags: [],
    description:
      'Step back inside the darkened Playtime Co. toy factory to uncover what happened behind those locked doors. Use your GrabPack to solve electrical circuits, bypass locked gates, and stay ahead of the toys waiting inside.',
    features: '',
    guide: '',
    changelog: '',
    coverUrl: '',
    screenshots: [],
    downloadUrl: 'https://play.google.com/store/apps/details?id=com.MOBGames.PoppyMobileChap1',
    fileSize: 'Link',
    fileName: '',
    downloads: 124,
    isStarter: true,
  },
  {
    id: 'starter-granny-mod',
    ownerId: 'starter',
    title: 'Granny',
    developer: 'DVloper',
    category: 'Action',
    version: 'v1.8.4',
    platform: 'Android / Offline',
    rating: 'Teen',
    tags: [],
    description:
      'You wake up locked inside an eerie old house and have five days to escape. Stay quiet, hide under beds or inside wardrobes, and piece together the tools needed to unlock the front door.',
    features: '',
    guide: '',
    changelog: '',
    coverUrl: '',
    screenshots: [],
    downloadUrl: 'https://play.google.com/store/apps/details?id=com.dvloper.granny',
    fileSize: 'Link',
    fileName: '',
    downloads: 89,
    isStarter: true,
  },
];
