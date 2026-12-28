import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  Bell,
  Download,
  Loader2,
  LockOpen,
  LogOut,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  formatFriendlyFirestoreError,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOut,
  testConnection,
} from './lib/firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BrandLogo } from './components/BrandLogo';
import { GameCover } from './components/GameCover';
import { GameDetailsModal } from './components/GameDetailsModal';
import { UploadGameModal, type SaveGamePayload } from './components/UploadGameModal';
import {
  ADMIN_EMAIL,
  GAME_CATEGORIES,
  STARTER_GAMES,
  type GameCategory,
  type GameItem,
  type NotificationItem,
  type ToastItem,
} from './types';

function AsGamesStore() {
  const [user, setUser] = useState<User | null>(null);
  const [games, setGames] = useState<GameItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasLoadedCloud, setHasLoadedCloud] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState<'All' | GameCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);

  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [editingGame, setEditingGame] = useState<GameItem | null>(null);
  const [detailsGame, setDetailsGame] = useState<GameItem | null>(null);
  const [seeding, setSeeding] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const isAdmin = Boolean(user && user.emailVerified && user.email === ADMIN_EMAIL);

  const pushNotification = useCallback(
    (payload: { title: string; message: string; iconUrl?: string; showProgress?: boolean }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      setNotifications((prev) => [{ id, title: payload.title, message: payload.message, timeStr }, ...prev.slice(0, 24)]);
      setUnreadCount((c) => c + 1);
      setToasts((prev) => [...prev.slice(-2), { id, ...payload }]);

      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    [],
  );

  const loadGames = useCallback(async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'games'), orderBy('createdAt', 'desc'), limit(50)),
      );
      const rows: GameItem[] = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<GameItem, 'id'>),
      }));
      setGames(rows);
      setHasLoadedCloud(true);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'games');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    testConnection().catch(() => {});
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
    });
    loadGames().catch((err) => {
      console.error(err);
      setLoading(false);
    });
    return unsub;
  }, [loadGames]);

  // Keyboard shortcut "/" focuses search bar; Escape closes dropdowns.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName || '').toLowerCase();
      if (e.key === '/' && tag !== 'input' && tag !== 'textarea' && tag !== 'select') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setSuggestionsOpen(false);
        setNotifOpen(false);
      }
    };
    const onDocClick = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSuggestionsOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onDocClick);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onDocClick);
    };
  }, []);

  const activeCatalog = useMemo(() => {
    return hasLoadedCloud && games.length === 0 ? STARTER_GAMES : games;
  }, [games, hasLoadedCloud]);

  const isShowingStarter = hasLoadedCloud && games.length === 0;

  const filteredGames = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return activeCatalog.filter((game) => {
      const matchCat = selectedCategory === 'All' || game.category === selectedCategory;
      if (!matchCat) return false;
      if (!q) return true;
      return (
        game.title.toLowerCase().includes(q) ||
        game.developer.toLowerCase().includes(q) ||
        game.category.toLowerCase().includes(q) ||
        game.description.toLowerCase().includes(q) ||
        game.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [activeCatalog, selectedCategory, searchQuery]);

  const suggestions = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return [];
    return activeCatalog
      .filter(
        (g) =>
          g.title.toLowerCase().includes(q) ||
          g.developer.toLowerCase().includes(q) ||
          g.tags.some((t) => t.toLowerCase().includes(q)),
      )
      .slice(0, 6);
  }, [activeCatalog, searchQuery]);

  const handleSignIn = async () => {
    try {
      const loggedIn = await signInWithGoogle();
      pushNotification({
        title: loggedIn.emailVerified && loggedIn.email === ADMIN_EMAIL ? 'Admin Unlocked' : 'Signed In',
        message: `Welcome, ${loggedIn.displayName || loggedIn.email}!`,
      });
    } catch {
      pushNotification({
        title: 'Sign-In Cancelled',
        message: 'Google Sign-In did not complete.',
      });
    }
  };

  const handleOpenUpload = async () => {
    if (!isAdmin) {
      try {
        const loggedIn = await signInWithGoogle();
        if (!loggedIn.emailVerified || loggedIn.email !== ADMIN_EMAIL) {
          pushNotification({
            title: 'Admin Access Required',
            message: 'Only the store admin can upload or edit games.',
          });
          return;
        }
      } catch {
        return;
      }
    }
    setEditingGame(null);
    setUploadModalOpen(true);
  };

  const handleSeedStarter = async () => {
    if (!user || !isAdmin) return;
    setSeeding(true);
    try {
      const batch = writeBatch(db);
      for (const item of STARTER_GAMES) {
        const ref = doc(collection(db, 'games'));
        batch.set(ref, {
          ownerId: user.uid,
          title: item.title,
          developer: item.developer,
          category: item.category,
          version: item.version,
          platform: item.platform,
          rating: item.rating,
          tags: item.tags,
          description: item.description,
          features: item.features,
          guide: item.guide,
          changelog: item.changelog,
          coverUrl: item.coverUrl,
          screenshots: item.screenshots,
          downloadUrl: item.downloadUrl,
          fileSize: item.fileSize,
          fileName: item.fileName,
          downloads: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      await loadGames();
      pushNotification({
        title: 'Starter Games Saved',
        message: 'Your starter catalog is now stored in Firestore.',
      });
    } catch (err) {
      pushNotification({
        title: 'Could Not Save Starter Games',
        message: formatFriendlyFirestoreError(err),
      });
    } finally {
      setSeeding(false);
    }
  };

  const handleSaveGame = async (payload: SaveGamePayload, existingId: string | null) => {
    if (!user || !isAdmin) {
      throw new Error('Admin sign-in is required.');
    }

    if (existingId) {
      await updateDoc(doc(db, 'games', existingId), {
        ...payload,
        updatedAt: serverTimestamp(),
      });
      pushNotification({
        title: 'Game Updated',
        message: `${payload.title} has been updated.`,
        iconUrl: payload.coverUrl,
      });
    } else {
      await addDoc(collection(db, 'games'), {
        ...payload,
        ownerId: user.uid,
        downloads: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      pushNotification({
        title: 'New Game Published',
        message: `${payload.title} is now live on AS Games Store.`,
        iconUrl: payload.coverUrl,
      });
    }
    await loadGames();
    setDetailsGame(null);
  };

  const handleDeleteGame = async (gameId: string) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'games', gameId));
      setGames((prev) => prev.filter((g) => g.id !== gameId));
      setDetailsGame(null);
      pushNotification({
        title: 'Game Removed',
        message: 'The listing has been deleted from the store.',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `games/${gameId}`);
    }
  };

  const handleDownloadGame = async (game: GameItem) => {
    pushNotification({
      title: `Downloading ${game.title}`,
      message: game.fileSize ? `Preparing ${game.fileSize} package...` : 'Opening download link...',
      iconUrl: game.coverUrl,
      showProgress: true,
    });

    if (!game.isStarter) {
      try {
        await updateDoc(doc(db, 'games', game.id), {
          downloads: increment(1),
        });
        setGames((prev) =>
          prev.map((item) =>
            item.id === game.id ? { ...item, downloads: item.downloads + 1 } : item,
          ),
        );
        setDetailsGame((prev) =>
          prev && prev.id === game.id ? { ...prev, downloads: prev.downloads + 1 } : prev,
        );
      } catch (err) {
        console.error('Download count update failed:', err);
      }
    }

    const safeUrl = /^https?:\/\//i.test(game.downloadUrl || '') ? game.downloadUrl : '';
    if (safeUrl) {
      const a = document.createElement('a');
      a.href = safeUrl;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } else {
      pushNotification({
        title: 'Link Unavailable',
        message: 'No download URL has been added for this game yet.',
      });
    }
  };

  return (
    <div className="min-h-screen bg-as-bg text-[#f8fafc] pb-16">
      {/* Sticky Navbar */}
      <header className="sticky top-0 z-40 bg-as-card/90 backdrop-blur-md border-b border-as-border px-4 sm:px-6 py-3">
        <div className="max-w-[1280px] mx-auto flex flex-wrap items-center justify-between gap-3.5">
          <div className="flex items-center gap-3 shrink-0">
            <BrandLogo size="sm" />
            <div className="text-xl font-extrabold tracking-tight text-white whitespace-nowrap">
              AS <span className="text-as-accent">Games Store</span>
            </div>
          </div>

          {/* Search Bar with Autocomplete */}
          <div ref={searchBoxRef} className="relative flex-1 max-w-[440px] min-w-[220px] order-3 md:order-2 basis-full md:basis-auto">
            <Search className="w-4 h-4 text-as-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onFocus={() => {
                if (searchQuery.trim()) setSuggestionsOpen(true);
              }}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSuggestionsOpen(e.target.value.trim().length > 0);
              }}
              placeholder="Search games, developers, tags... (Press /)"
              aria-label="Search games"
              className="w-full py-2.5 pl-10 pr-10 rounded-xl bg-as-input border border-as-border text-sm text-white placeholder:text-as-muted focus:border-as-accent focus:shadow-[0_0_0_3px_rgba(99,102,241,0.22)] transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setSearchQuery('');
                  setSuggestionsOpen(false);
                  searchInputRef.current?.focus();
                }}
                className="w-5 h-5 rounded-full bg-slate-400/20 hover:bg-as-danger text-white flex items-center justify-center absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            {suggestionsOpen && suggestions.length > 0 && (
              <div className="absolute top-[calc(100%+7px)] left-0 right-0 rounded-xl bg-as-card border border-as-border shadow-2xl overflow-hidden z-50 max-h-80 overflow-y-auto">
                {suggestions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setDetailsGame(item);
                      setSuggestionsOpen(false);
                    }}
                    className="w-full flex items-center gap-3 px-3.5 py-2.5 text-left border-b border-as-border last:border-b-0 hover:bg-as-input transition-colors cursor-pointer"
                  >
                    <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0">
                      <GameCover
                        src={item.coverUrl}
                        alt={item.title}
                        category={item.category}
                        compact
                        className="w-full h-full"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-white truncate">{item.title}</p>
                      <p className="text-xs text-as-muted truncate">
                        {item.developer} · {item.category}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right Actions */}
          <div className="flex items-center gap-2.5 order-2 md:order-3 flex-wrap shrink-0">
            {/* Notifications */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setUnreadCount(0);
                }}
                className="w-10 h-10 rounded-xl bg-as-input border border-as-border text-white flex items-center justify-center hover:bg-slate-800 transition-colors relative cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-as-danger text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute top-12 right-0 w-[310px] rounded-2xl bg-as-card border border-as-border shadow-2xl overflow-hidden z-50">
                  <div className="px-4 py-3 border-b border-as-border flex items-center justify-between text-sm font-bold">
                    <span>Notifications</span>
                    <button
                      type="button"
                      onClick={() => setNotifications([])}
                      className="text-xs font-semibold text-as-accent hover:underline cursor-pointer"
                    >
                      Clear All
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-as-border">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-4 text-xs text-as-muted">
                        No notifications yet.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div key={n.id} className="px-4 py-3 text-xs">
                          <p className="font-semibold text-white">{n.title}</p>
                          <p className="text-as-muted mt-0.5">{n.message}</p>
                          <span className="block text-[10px] text-slate-500 mt-1 tabular-nums">
                            {n.timeStr}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleOpenUpload}
              className="px-3.5 py-2.5 rounded-xl bg-as-accent hover:bg-as-accent-hover text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Upload Game</span>
            </button>

            {user ? (
              <div className="flex items-center gap-2 bg-as-input border border-as-border rounded-full pl-1.5 pr-2.5 py-1">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'User'}
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-7 h-7 rounded-full bg-as-accent text-white text-xs font-bold flex items-center justify-center">
                    {(user.displayName || user.email || 'U')[0].toUpperCase()}
                  </div>
                )}
                <span className="text-xs font-medium text-white max-w-[96px] truncate hidden sm:inline">
                  {user.displayName || user.email}
                </span>
                <button
                  type="button"
                  onClick={() => signOut()}
                  aria-label="Logout"
                  className="p-1 rounded-full text-as-muted hover:text-white transition-colors cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                className="px-3.5 py-2.5 rounded-xl border border-as-border hover:bg-as-input text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                Sign in with Google
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-[1280px] mx-auto px-4 sm:px-5 mt-6">
        {/* Hero */}
        <section className="rounded-2xl border border-as-border p-6 sm:p-7 mb-6 flex flex-wrap items-center justify-between gap-5 bg-gradient-to-br from-[#1e1b4b] via-[#312e81] to-[#121826]">
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-5">
            <BrandLogo size="lg" />
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mb-1.5">
                Welcome to AS Games Store
              </h1>
              <p className="text-sm sm:text-base text-slate-300 max-w-[600px]">
                Explore detailed game guides, reviews, screenshots, and download your favorite games with instant download notifications.
              </p>
            </div>
          </div>

          {isAdmin && (
            <div className="px-4 py-2 rounded-xl bg-emerald-500/20 text-emerald-300 text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap">
              <LockOpen className="w-4 h-4" />
              <span>Admin Mode Unlocked</span>
            </div>
          )}
        </section>

        {/* Admin starter seed banner */}
        {isAdmin && isShowingStarter && (
          <div className="mb-5 rounded-xl bg-as-card border border-as-border px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-as-muted">
              Showing starter preview games. Save them to Firestore to edit or delete them anytime.
            </p>
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedStarter}
              className="px-4 py-2 rounded-lg bg-as-accent hover:bg-as-accent-hover disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              {seeding ? 'Saving...' : 'Save Starter Games to Cloud'}
            </button>
          </div>
        )}

        {/* Categories Bar */}
        <div className="flex gap-2.5 overflow-x-auto pb-3 mb-5">
          {(['All', ...GAME_CATEGORIES] as const).map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-semibold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-as-accent text-white border-as-accent'
                    : 'bg-as-card text-as-muted border-as-border hover:bg-as-accent hover:text-white hover:border-as-accent'
                }`}
              >
                {cat === 'All' ? 'All Games' : cat}
              </button>
            );
          })}
        </div>

        {/* Search Status Bar */}
        {(searchQuery.trim() || selectedCategory !== 'All') && (
          <div className="mb-4 px-4 py-2.5 rounded-xl bg-as-card border border-as-border flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-as-muted">
            <span className="tabular-nums">
              Showing {filteredGames.length} {filteredGames.length === 1 ? 'game' : 'games'}
              {selectedCategory !== 'All' ? ` in ${selectedCategory}` : ''}
              {searchQuery.trim() ? ` matching "${searchQuery.trim()}"` : ''}
            </span>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('All');
              }}
              className="text-as-accent font-semibold hover:underline cursor-pointer"
            >
              Clear Filters
            </button>
          </div>
        )}

        {/* Games Grid */}
        {loading ? (
          <div className="rounded-2xl border border-dashed border-as-border bg-as-card py-14 flex items-center justify-center gap-2 text-sm text-as-muted">
            <Loader2 className="w-4 h-4 animate-spin text-as-accent" />
            <span>Loading games...</span>
          </div>
        ) : filteredGames.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-as-border bg-as-card py-14 px-5 text-center text-sm text-as-muted">
            No games match your current search or category filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredGames.map((game) => (
              <article
                key={game.id}
                onClick={() => setDetailsGame(game)}
                className="rounded-2xl bg-as-card border border-as-border overflow-hidden flex flex-col cursor-pointer transition-all hover:-translate-y-1 hover:border-as-accent"
              >
                <GameCover
                  src={game.coverUrl}
                  alt={game.title}
                  category={game.category}
                  className="w-full h-[165px]"
                />
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="text-base font-bold text-white leading-snug mb-0.5 truncate">
                      {game.title}
                    </h3>
                    <p className="text-xs text-as-muted mb-2.5 truncate">{game.developer}</p>
                    {game.description && game.description.trim() !== game.title.trim() && (
                      <p className="text-xs text-as-muted line-clamp-2 mb-3 leading-relaxed">
                        {game.description}
                      </p>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 pt-2.5 mb-2.5 border-t border-as-border text-xs text-as-muted">
                      <span className="px-2 py-0.5 rounded-md bg-as-accent/20 text-indigo-300 font-semibold text-[11px]">
                        {game.category}
                      </span>
                      <span className="tabular-nums truncate">
                        {game.version} · {game.downloads} DL
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDownloadGame(game);
                      }}
                      className="w-full py-2 rounded-xl bg-as-success hover:bg-as-success-hover text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download {game.fileSize ? `(${game.fileSize})` : ''}</span>
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      {/* Floating Download Toast Notifications */}
      <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-3 max-w-[360px] w-[calc(100%-40px)] pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="toast-enter pointer-events-auto rounded-xl bg-[#161f33] border border-as-accent border-l-[5px] border-l-as-success p-3.5 shadow-2xl flex items-center gap-3"
          >
            <div className="w-11 h-11 rounded-lg overflow-hidden shrink-0">
              {toast.iconUrl ? (
                <img
                  src={toast.iconUrl}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <BrandLogo size="sm" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-white truncate">{toast.title}</p>
              <p className="text-[11px] text-as-muted break-words">{toast.message}</p>
              {toast.showProgress && (
                <div className="w-full h-1 rounded bg-[#0f172a] overflow-hidden mt-2">
                  <div className="h-full w-full bg-as-success animate-pulse" />
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Modals */}
      <GameDetailsModal
        game={detailsGame}
        isAdmin={isAdmin}
        onClose={() => setDetailsGame(null)}
        onDownload={handleDownloadGame}
        onEdit={(game) => {
          setDetailsGame(null);
          setEditingGame(game);
          setUploadModalOpen(true);
        }}
        onDelete={handleDeleteGame}
      />

      <UploadGameModal
        open={uploadModalOpen}
        editingGame={editingGame}
        onClose={() => {
          setUploadModalOpen(false);
          setEditingGame(null);
        }}
        onSave={handleSaveGame}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AsGamesStore />
    </ErrorBoundary>
  );
}
