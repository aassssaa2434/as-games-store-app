import { useEffect, useState } from 'react';
import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { Loader2, Upload, X } from 'lucide-react';
import { storage } from '../lib/firebase';
import {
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
  if (!bytes || bytes <= 0) return '';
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
        const pct =
          snap.totalBytes > 0 ? Math.round((snap.bytesTransferred / snap.totalBytes) * 100) : 0;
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
  const [coverUrl, setCoverUrl] = useState('');
  const [downloadUrl, setDownloadUrl] = useState('');

  const [coverFile, setCoverFile] = useState<File | null>(null);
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
    setGameFile(null);

    if (editingGame) {
      setTitle(editingGame.title);
      setDeveloper(editingGame.developer);
      setCoverUrl(editingGame.coverUrl);
      setDownloadUrl(editingGame.downloadUrl);
    } else {
      setTitle('');
      setDeveloper('');
      setCoverUrl('');
      setDownloadUrl('');
    }
  }, [open, editingGame]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanTitle = title.trim().slice(0, GAME_CONSTRAINTS.title.max);
    const cleanDev = developer.trim().slice(0, GAME_CONSTRAINTS.developer.max);

    if (!cleanTitle || !cleanDev) {
      setErrorMsg('Please enter the app name and developer name.');
      return;
    }

    setSubmitting(true);
    try {
      let finalCoverUrl = normalizeUrl(coverUrl);
      if (coverFile) {
        setProgressText('Uploading image...');
        setProgressPct(10);
        try {
          finalCoverUrl = await uploadFileToStorage(coverFile, 'covers', (pct) => {
            setProgressPct(pct);
          });
        } catch {
          throw new Error(
            'Image upload failed (Firebase Storage rules may not be enabled yet). Paste an HTTPS image link instead.',
          );
        }
      } else if (coverUrl.trim() && !finalCoverUrl) {
        throw new Error('Image URL must start with http:// or https://');
      }

      let finalDownloadUrl = normalizeUrl(downloadUrl);
      let finalFileSize = editingGame?.fileSize ?? '';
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
            'File upload failed (Firebase Storage rules may not be enabled yet). Paste a download link instead.',
          );
        }
      } else if (downloadUrl.trim() && !finalDownloadUrl) {
        throw new Error('Download link must start with http:// or https://');
      }

      if (!finalDownloadUrl) {
        throw new Error('Please upload an app file or enter a download link.');
      }

      setProgressText('Saving to AS Games Store...');
      setProgressPct(100);

      await onSave(
        {
          title: cleanTitle,
          developer: cleanDev,
          category: editingGame?.category ?? 'Other',
          version: editingGame?.version ?? 'v1.0',
          platform: editingGame?.platform ?? '',
          rating: editingGame?.rating ?? 'Everyone',
          tags: editingGame?.tags ?? [],
          description: editingGame?.description || cleanTitle,
          features: editingGame?.features ?? '',
          guide: editingGame?.guide ?? '',
          changelog: editingGame?.changelog ?? '',
          coverUrl: finalCoverUrl.slice(0, GAME_CONSTRAINTS.urlMaxLen),
          screenshots: editingGame?.screenshots ?? [],
          downloadUrl: finalDownloadUrl.slice(0, GAME_CONSTRAINTS.urlMaxLen),
          fileSize: finalFileSize || 'Link',
          fileName: finalFileName,
        },
        editingGame && !editingGame.isStarter ? editingGame.id : null,
      );

      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save app.');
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
      <div className="w-full max-w-[460px] max-h-[90vh] overflow-y-auto rounded-2xl bg-as-card border border-as-border p-6 relative">
        <div className="flex items-center justify-between pb-3 mb-5 border-b border-as-border">
          <h3 id="upload-modal-title" className="text-lg font-bold text-white">
            {editingGame && !editingGame.isStarter ? 'Edit App' : 'Upload App / Game'}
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
          <div>
            <label htmlFor="g-title" className="block text-xs font-semibold text-as-muted mb-1.5">
              App / Game Name *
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
              Developer Name *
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

          <div>
            <label htmlFor="g-cover-url" className="block text-xs font-semibold text-as-muted mb-1.5">
              Image (Upload or Paste Link)
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setCoverFile(e.target.files?.[0] ?? null)}
              className="w-full p-2.5 rounded-xl bg-as-input border border-dashed border-as-border text-xs text-as-muted cursor-pointer mb-2"
            />
            <input
              id="g-cover-url"
              type="url"
              maxLength={GAME_CONSTRAINTS.urlMaxLen}
              value={coverUrl}
              onChange={(e) => setCoverUrl(e.target.value)}
              placeholder="Or paste image URL (https://...)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-as-input border border-as-border text-sm text-white placeholder:text-slate-500 focus:border-as-accent"
            />
          </div>

          <div>
            <label htmlFor="g-download-url" className="block text-xs font-semibold text-as-muted mb-1.5">
              Download File or App Link *
            </label>
            <input
              type="file"
              onChange={(e) => setGameFile(e.target.files?.[0] ?? null)}
              className="w-full p-2.5 rounded-xl bg-as-input border border-dashed border-as-border text-xs text-as-muted cursor-pointer mb-2"
            />
            <input
              id="g-download-url"
              type="url"
              maxLength={GAME_CONSTRAINTS.urlMaxLen}
              value={downloadUrl}
              onChange={(e) => setDownloadUrl(e.target.value)}
              placeholder="Or paste download / app link (https://...)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-as-input border border-as-border text-sm text-white placeholder:text-slate-500 focus:border-as-accent"
            />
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
