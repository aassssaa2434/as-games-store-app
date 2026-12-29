export interface GameItem {
  id: string;
  title: string;
  developer: string;
  description: string;
  coverUrl: string;
  downloadUrl: string;
  downloads: number;
  createdAt: number;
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

export const STORAGE_KEY = 'as_games_store_apps_v1';

export const GAME_CONSTRAINTS = {
  title: { min: 1, max: 120 },
  developer: { min: 1, max: 100 },
  description: { min: 1, max: 4000 },
  urlMaxLen: 1000,
} as const;

export const STARTER_GAMES: GameItem[] = [
  {
    id: 'starter-poppy-playtime',
    title: 'Poppy Playtime Mobile',
    developer: 'Mob Entertainment',
    description:
      'Step back inside the darkened Playtime Co. toy factory to uncover what happened behind those locked doors. Use your GrabPack to solve electrical circuits, bypass locked gates, and stay ahead of the toys waiting inside.',
    coverUrl: '',
    downloadUrl: 'https://play.google.com/store/apps/details?id=com.MOBGames.PoppyMobileChap1',
    downloads: 124,
    createdAt: 1735300000000,
  },
  {
    id: 'starter-granny-mod',
    title: 'Granny',
    developer: 'DVloper',
    description:
      'You wake up locked inside an eerie old house and have five days to escape. Stay quiet, hide under beds or inside wardrobes, and piece together the tools needed to unlock the front door.',
    coverUrl: '',
    downloadUrl: 'https://play.google.com/store/apps/details?id=com.dvloper.granny',
    downloads: 89,
    createdAt: 1735200000000,
  },
];
