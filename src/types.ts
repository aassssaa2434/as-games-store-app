export type GameCategory =
  | 'Action'
  | 'Adventure'
  | 'Racing'
  | 'RPG'
  | 'Simulation'
  | 'Puzzle'
  | 'Sports'
  | 'Other';

export type AgeRating = 'Everyone' | 'Teen' | 'Mature 16+' | 'Adults 18+';

export interface GameItem {
  id: string;
  ownerId: string;
  title: string;
  developer: string;
  category: GameCategory;
  version: string;
  platform: string;
  rating: AgeRating;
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

export const ADMIN_EMAIL = 'chcpashrafe1990@gmail.com';

export const GAME_CATEGORIES: GameCategory[] = [
  'Action',
  'Adventure',
  'Racing',
  'RPG',
  'Simulation',
  'Puzzle',
  'Sports',
  'Other',
];

export const AGE_RATINGS: AgeRating[] = [
  'Everyone',
  'Teen',
  'Mature 16+',
  'Adults 18+',
];

export const GAME_CONSTRAINTS = {
  title: { min: 1, max: 120 },
  developer: { min: 1, max: 100 },
  version: { min: 1, max: 40 },
  platform: { max: 120 },
  tagsMaxCount: 12,
  tagMaxLen: 40,
  description: { min: 1, max: 8000 },
  features: { max: 2000 },
  guide: { max: 2000 },
  changelog: { max: 2000 },
  urlMaxLen: 1000,
  screenshotsMaxCount: 8,
  fileSizeMaxLen: 40,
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
    platform: 'Android 8.0+ / iOS 14+',
    rating: 'Teen',
    tags: ['Horror', 'Puzzle', '3D', 'Story'],
    description:
      'Years ago, everyone working inside Playtime Co. vanished without a trace.\n\nTonight, you step back inside the darkened toy factory to uncover what really happened behind those locked doors. Use your GrabPack to solve electrical circuits, bypass locked gates, and stay ahead of the toys waiting inside.',
    features:
      '- Atmospheric 3D factory environments\n- Interactive GrabPack puzzle mechanics\n- Touch-optimized mobile controls\n- Full chapter story progression',
    guide:
      'Step 1: Tap Download to open the official store listing.\nStep 2: Install on a compatible Android or iOS device with at least 2 GB free space.\nStep 3: Launch and put on headphones for the best experience.',
    changelog: 'Improved lighting stability and smoother touch controls on mid-range devices.',
    coverUrl: '',
    screenshots: [],
    downloadUrl: 'https://play.google.com',
    fileSize: '1.2 GB',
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
    platform: 'Android 6.0+ / Offline',
    rating: 'Teen',
    tags: ['Horror', 'Survival', 'Offline', 'Escape'],
    description:
      'You wake up locked inside an eerie old house and have five days to find a way out. Every creak on the floorboards matters—stay quiet, hide under beds or inside wardrobes, and piece together the tools needed to unlock the front door.',
    features:
      '- Playable completely offline\n- Multiple difficulty modes\n- Interactive house full of hidden keys and puzzles\n- Lightweight download size',
    guide:
      'Step 1: Download from the official link.\nStep 2: Allow sound access so you can hear footsteps.\nStep 3: Start on Practice mode if you want to explore the layout safely.',
    changelog: 'Bug fixes and improved frame pacing on newer Android versions.',
    coverUrl: '',
    screenshots: [],
    downloadUrl: 'https://play.google.com',
    fileSize: '150 MB',
    fileName: '',
    downloads: 89,
    isStarter: true,
  },
];
