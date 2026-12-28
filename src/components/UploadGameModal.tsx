import { useEffect, useState } from 'react';
import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { Loader2, Upload, X } from 'lucide-react';
import { storage } from '../lib/firebase';
import {
  AGE_RATINGS,
  GAME_CATEGORIES,
  GAME_CONSTRAINTS,
  type AgeRating,
  type GameCategory,
  type GameItem,
} from '../types';

export interface SaveGamePayload {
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
}

interface UploadGameModalProps {
  open: boolean;
  editingGame: GameItem | null;
  onClose: () => void;
  onSave: (payload: SaveGamePayload, existingId: string | null) => Promise<void>;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return 'Unknown';
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), sizes.length - 1);
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${sizes[i]}`;
}

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(trimmed)) return `https://${trimmed}`;
  return '';
}

function uploadFileToStorage(
  file: File,
  folder: string,
  onProgress: (pct: number) => void,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, '_');
    const storageRef = ref(storage, `${folder}/${Date.now()}_${safeName}`);
    const task = uploadBytesResumable(storageRef, file);
    task.on(
      'state_changed',
      (snap) => {
        const pct = snap.totalBytes > 0 ? Math.round((snap.bytesTransferred / snap.totalBytes) * 100) : 0;
        onProgress(pct);
      },
      (error) => reject(error),
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve(url);
        } catch (err) {
          reject(err);
        }
      },
    );
  });
}

export function UploadGameModal({ open, editingGame, onClose, onSave }: UploadGameModalProps) {
  const [title, setTitle] = useState('');
  const [developer, setDeveloper] = useState('');
  const [category, setCategory] = useState<GameCategory>('Action');
  const [version, setVersion] = useState('v1.0.0');
  const [platform, setPlatform] = useState('');
  const [rating, setRating] = useState<AgeRating>('Everyone');
  const [tagsInput, setTagsInput] = useState('');
  const [description, setDescription] = useState('');
  const [features, setFeatures] = useState('');
  const [guide, setGuide] = useState('');
  const [changelog, setChangelog] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [screenshotUrls, setScreenshotUrls] = useState('');
  const [downloadUrl, setDownloadUrl] = useState('');
  const [fileSize, setFileSize] = useState('');

  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [screenshotFiles, setScreenshotFiles] = useState<FileList | null>(null);
  const [gameFile, setGameFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [progressPct, setProgressPct] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setProgressText('');
    setProgressPct(0);
    setCoverFile(null);
    setScreenshotFiles(null);
    setGameFile(null);

    if (editingGame) {
      setTitle(editingGame.title);
      setDeveloper(editingGame.developer);
      setCategory(editingGame.category);
      setVersion(editingGame.version);
      setPlatform(editingGame.platform);
      setRating(editingGame.rating);
      setTagsInput(editingGame.tags.join(', '));
      setDescription(editingGame.description);
      setFeatures(editingGame.features);
      setGuide(editingGame.guide);
      setChangelog(editingGame.changelog);
      setCoverUrl(editingGame.coverUrl);
      setScreenshotUrls(editingGame.screenshots.join('\n'));
      setDownloadUrl(editingGame.downloadUrl);
      setFileSize(editingGame.fileSize);
    } else {
      setTitle('');
      setDeveloper('');
      setCategory('Action');
      setVersion('v1.0.0');
      setPlatform('');
      setRating('Everyone');
      setTagsInput('');
      setDescription('');
      setFeatures('');
      setGuide('');
      setChangelog('');
      setCoverUrl('');
      setScreenshotUrls('');
      setDownloadUrl('');
      setFileSize('');
    }
  }, [open, editingGame]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanTitle = title.trim().slice(0, GAME_CONSTRAINTS.title.max);
    const cleanDev = developer.trim().slice(0, GAME_CONSTRAINTS.developer.max);
    const cleanVersion = version.trim().slice(0, GAME_CONSTRAINTS.version.max);
    const cleanDesc = description.trim().slice(0, GAME_CONSTRAINTS.description.max);

    if (!cleanTitle || !cleanDev || !cleanVersion || !cleanDesc) {
      setErrorMsg('Please fill in Game Name, Developer, Version, and About This Game.');
      return;
    }

    setSubmitting(true);
    try {
      let finalCoverUrl = normalizeUrl(coverUrl);
      if (coverFile) {
        setProgressText('Uploading cover image...');
        setProgressPct(10);
        try {
          finalCoverUrl = await uploadFileToStorage(coverFile, 'covers', (pct) => {
            setProgressPct(pct);
          });
        } catch {
          throw new Error(
            'Storage upload failed (Firebase Storage rules may not be enabled yet). Paste an HTTPS cover image URL instead or leave blank.',
          );
        }
      } else if (coverUrl.trim() && !finalCoverUrl) {
        throw new Error('Cover image URL must start with http:// or https://');
      }

      const parsedShotUrls = screenshotUrls
        .split(/[\n,]+/)
        .map((s) => normalizeUrl(s))
        .filter((s) => s.length > 0 && s.length <= GAME_CONSTRAINTS.urlMaxLen);

      if (screenshotFiles && screenshotFiles.length > 0) {
        const count = Math.min(screenshotFiles.length, GAME_CONSTRAINTS.screenshotsMaxCount - parsedShotUrls.length);
        for (let i = 0; i < count; i++) {
          setProgressText(`Uploading screenshot ${i + 1} of ${count}...`);
          try {
            const url = await uploadFileToStorage(screenshotFiles[i], 'screenshots', (pct) => {
              setProgressPct(pct);
            });
            parsedShotUrls.push(url);
          } catch {
            throw new Error(
              'Screenshot upload failed. You can paste direct HTTPS screenshot URLs instead.',
            );
          }
        }
      }

      let finalDownloadUrl = normalizeUrl(downloadUrl);
      let finalFileSize = fileSize.trim().slice(0, GAME_CONSTRAINTS.fileSizeMaxLen);
      let finalFileName = editingGame?.fileName ?? '';

      if (gameFile) {
        setProgressText(`Uploading ${gameFile.name}...`);
        try {
          finalDownloadUrl = await uploadFileToStorage(gameFile, 'files', (pct) => {
            setProgressPct(pct);
          });
          finalFileSize = formatBytes(gameFile.size);
          finalFileName = gameFile.name.slice(0, GAME_CONSTRAINTS.fileNameMaxLen);
        } catch {
          throw new Error(
            'Game file upload failed (Firebase Storage rules may not be enabled yet). Paste an External Download URL instead.',
          );
        }
      } else if (downloadUrl.trim() && !finalDownloadUrl) {
        throw new Error('Download URL must start with http:// or https://');
      }

      setProgressText('Publishing to AS Games Store...');
      setProgressPct(100);

      const cleanTags = tagsInput
        .split(',')
        .map((t) => t.trim().slice(0, GAME_CONSTRAINTS.tagMaxLen))
        .filter(Boolean)
        .slice(0, GAME_CONSTRAINTS.tagsMaxCount);

      await onSave(
        {
          title: cleanTitle,
          developer: cleanDev,
          category,
          version: cleanVersion,
          platform: platform.trim().slice(0, GAME_CONSTRAINTS.platform.max),
          rating,
          tags: cleanTags,
          description: cleanDesc,
          features: features.trim().slice(0, GAME_CONSTRAINTS.features.max),
          guide: guide.trim().slice(0, GAME_CONSTRAINTS.guide.max),
          changelog: changelog.trim().slice(0, GAME_CONSTRAINTS.changelog.max),
          coverUrl: finalCoverUrl.slice(0, GAME_CONSTRAINTS.urlMaxLen),
          screenshots: parsedShotUrls.slice(0, GAME_CONSTRAINTS.screenshotsMaxCount),
          downloadUrl: finalDownloadUrl.slice(0, GAME_CONSTRAINTS.urlMaxLen),
          fileSize: finalFileSize || 'External',
          fileName: finalFileName,
        },
        editingGame && !editingGame.isStarter ? editingGame.id : null,
      );

      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save game.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="w-full max-w-[700px] max-h-[90vh] overflow-y-auto rounded-2xl bg-as-card border border-as-border p-6 relative">
        <div className="flex items-center justify-between pb-3 mb-5 border-b border-as-border">
          <h3 id="upload-modal-title" className="text-lg font-bold text-white">
            {editingGame && !editingGame.isStarter ? 'Edit Game' : 'Upload New Game / App'}
          </h3>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close upload modal"
            className="p-1.5 rounded-lg text-as-muted hover:text-white hover:bg-as-input transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="g-title" className="block text-xs font-semibold text-as-muted mb-1.5">
                Game / App Name *
              </label>
              <input
                id="g-title"
                type="text"
                required
                maxLength={GAME_CONSTRAINTS.title.max}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Cyber Runner 3D"
                className="w-full px-3.5 py-2.5 rounded-xl bg-as-input border border-as-border text-sm text-white placeholder:text-slate-500 focus:border-as-accent"
              />
            </div>
            <div>
              <label htmlFor="g-dev" className="block text-xs font-semibold text-as-muted mb-1.5">
                Developer / Publisher *
              </label>
              <input
                id="g-dev"
                type="text"
                required
                maxLength={GAME_CONSTRAINTS.developer.max}
                value={developer}
                onChange={(e) => setDeveloper(e.target.value)}
                placeholder="Studio or Developer Name"
                className="w-full px-3.5 py-2.5 rounded-xl bg-as-input border border-as-border text-sm text-white placeholder:text-slate-500 focus:border-as-accent"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="g-cat" className="block text-xs font-semibold text-as-muted mb-1.5">
                Category *
              </label>
              <select
                id="g-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as GameCategory)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-as-input border border-as-border text-sm text-white focus:border-as-accent"
              >
                {GAME_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="g-version" className="block text-xs font-semibold text-as-muted mb-1.5">
                Version *
              </label>
              <input
                id="g-version"
                type="text"
                required
                maxLength={GAME_CONSTRAINTS.version.max}
                value={version}
                onChange={(e) => setVersion(e.target.value)}
                placeholder="e.g. v1.0.5"
                className="w-full px-3.5 py-2.5 rounded-xl bg-as-input border border-as-border text-sm text-white placeholder:text-slate-500 focus:border-as-accent"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label htmlFor="g-platform" className="block text-xs font-semibold text-as-muted mb-1.5">
                Platform / Requirements
              </label>
              <input
                id="g-platform"
                type="text"
                maxLength={GAME_CONSTRAINTS.platform.max}
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                placeholder="Android 8.0+ / Windows 10"
                className="w-full px-3.5 py-2.5 rounded-xl bg-as-input border border-as-border text-sm text-white placeholder:text-slate-500 focus:border-as-accent"
              />
            </div>
            <div>
              <label htmlFor="g-rating" className="block text-xs font-semibold text-as-muted mb-1.5">
                Age Rating
              </label>
              <select
                id="g-rating"
                value={rating}
                onChange={(e) => setRating(e.target.value as AgeRating)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-as-input border border-as-border text-sm text-white focus:border-as-accent"
              >
                {AGE_RATINGS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="g-size" className="block text-xs font-semibold text-as-muted mb-1.5">
                File Size (optional)
              </label>
              <input
                id="g-size"
                type="text"
                maxLength={GAME_CONSTRAINTS.fileSizeMaxLen}
                value={fileSize}
                onChange={(e) => setFileSize(e.target.value)}
                placeholder="e.g. 240 MB"
                className="w-full px-3.5 py-2.5 rounded-xl bg-as-input border border-as-border text-sm text-white placeholder:text-slate-500 focus:border-as-accent"
              />
            </div>
          </div>

          <div>
            <label htmlFor="g-tags" className="block text-xs font-semibold text-as-muted mb-1.5">
              Tags (comma separated)
            </label>
            <input
              id="g-tags"
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="Offline, 3D, Free, Multiplayer"
              className="w-full px-3.5 py-2.5 rounded-xl bg-as-input border border-as-border text-sm text-white placeholder:text-slate-500 focus:border-as-accent"
            />
          </div>

          <div>
            <label htmlFor="g-desc" className="block text-xs font-semibold text-as-muted mb-1.5">
              About This Game (full story & overview) *
            </label>
            <textarea
              id="g-desc"
              required
              rows={4}
              maxLength={GAME_CONSTRAINTS.description.max}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Write everything about this game, story, gameplay experience..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-as-input border border-as-border text-sm text-white placeholder:text-slate-500 focus:border-as-accent resize-y"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="g-features" className="block text-xs font-semibold text-as-muted mb-1.5">
                Key Features (optional)
              </label>
              <textarea
                id="g-features"
                rows={3}
                maxLength={GAME_CONSTRAINTS.features.max}
                value={features}
                onChange={(e) => setFeatures(e.target.value)}
                placeholder="- HD Graphics&#10;- Smooth Controls"
                className="w-full px-3.5 py-2.5 rounded-xl bg-as-input border border-as-border text-sm text-white placeholder:text-slate-500 focus:border-as-accent resize-y"
              />
            </div>
            <div>
              <label htmlFor="g-guide" className="block text-xs font-semibold text-as-muted mb-1.5">
                How to Play / Install Guide (optional)
              </label>
              <textarea
                id="g-guide"
                rows={3}
                maxLength={GAME_CONSTRAINTS.guide.max}
                value={guide}
                onChange={(e) => setGuide(e.target.value)}
                placeholder="Step 1: Download the file...&#10;Step 2: Install and enjoy!"
                className="w-full px-3.5 py-2.5 rounded-xl bg-as-input border border-as-border text-sm text-white placeholder:text-slate-500 focus:border-as-accent resize-y"
              />
            </div>
          </div>

          <div>
            <label htmlFor="g-changelog" className="block text-xs font-semibold text-as-muted mb-1.5">
              What&apos;s New / Changelog (optional)
            </label>
            <textarea
              id="g-changelog"
              rows={2}
              maxLength={GAME_CONSTRAINTS.changelog.max}
              value={changelog}
              onChange={(e) => setChangelog(e.target.value)}
              placeholder="Bug fixes, new levels, performance improvements..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-as-input border border-as-border text-sm text-white placeholder:text-slate-500 focus:border-as-accent resize-y"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="g-cover-url" className="block text-xs font-semibold text-as-muted mb-1.5">
                Cover Image URL (or upload below)
              </label>
              <input
                id="g-cover-url"
                type="url"
                maxLength={GAME_CONSTRAINTS.urlMaxLen}
                value={coverUrl}
                onChange={(e) => setCoverUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-as-input border border-as-border text-sm text-white placeholder:text-slate-500 focus:border-as-accent mb-2"
              />
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setCoverFile(e.target.files?.[0] ?? null)}
                className="w-full p-2 rounded-xl bg-as-input border border-dashed border-as-border text-xs text-as-muted cursor-pointer"
              />
            </div>
            <div>
              <label htmlFor="g-shots" className="block text-xs font-semibold text-as-muted mb-1.5">
                Screenshot URLs (one per line or upload)
              </label>
              <textarea
                id="g-shots"
                rows={2}
                value={screenshotUrls}
                onChange={(e) => setScreenshotUrls(e.target.value)}
                placeholder="https://...&#10;https://..."
                className="w-full px-3.5 py-2 rounded-xl bg-as-input border border-as-border text-xs text-white placeholder:text-slate-500 focus:border-as-accent mb-2 resize-y"
              />
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => setScreenshotFiles(e.target.files)}
                className="w-full p-2 rounded-xl bg-as-input border border-dashed border-as-border text-xs text-as-muted cursor-pointer"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label htmlFor="g-download-url" className="block text-xs font-semibold text-as-muted mb-1.5">
                External Download URL
              </label>
              <input
                id="g-download-url"
                type="url"
                maxLength={GAME_CONSTRAINTS.urlMaxLen}
                value={downloadUrl}
                onChange={(e) => setDownloadUrl(e.target.value)}
                placeholder="https://play.google.com/..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-as-input border border-as-border text-sm text-white placeholder:text-slate-500 focus:border-as-accent"
              />
            </div>
            <div>
              <label htmlFor="g-file" className="block text-xs font-semibold text-as-muted mb-1.5">
                Or Upload Game File (.apk, .zip, .exe)
              </label>
              <input
                id="g-file"
                type="file"
                onChange={(e) => setGameFile(e.target.files?.[0] ?? null)}
                className="w-full p-2 rounded-xl bg-as-input border border-dashed border-as-border text-xs text-as-muted cursor-pointer"
              />
            </div>
          </div>

          {submitting && (
            <div className="rounded-xl bg-as-input border border-as-border p-3.5">
              <div className="text-xs text-neutral-200 flex items-center justify-between">
                <span>{progressText || 'Saving...'}</span>
                <span className="tabular-nums">{progressPct}%</span>
              </div>
              <div className="w-full h-2.5 rounded bg-[#0f172a] overflow-hidden mt-2">
                <div
                  className="h-full bg-as-success transition-all duration-200"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}

          {errorMsg && (
            <p role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-as-success hover:bg-as-success-hover disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
            <span>{editingGame && !editingGame.isStarter ? 'Save Changes' : 'Publish to Store'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
