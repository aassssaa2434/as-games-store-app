import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ImagePlus,
  Loader2,
  PackageCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { validateDownloadLink } from '../lib/downloadLinks';
import { isSafeImageSrc } from './GameCover';
import { GAME_CONSTRAINTS, type GameItem } from '../types';

export interface SaveGamePayload {
  title: string;
  developer: string;
  description: string;
  coverUrl: string;
  downloadUrl: string;
}

interface UploadGameModalProps {
  open: boolean;
  editingGame: GameItem | null;
  onClose: () => void;
  onSave: (payload: SaveGamePayload, existingId: string | null) => void;
}

function normalizeImageUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(trimmed)) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(trimmed)) return `https://${trimmed}`;
  return '';
}

function compressImageFile(file: File, maxDimension = 640, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (JPG, PNG, WebP, or GIF).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected photo.'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const img = new Image();
      img.onerror = () => reject(new Error('Could not load the selected photo.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function UploadGameModal({ open, editingGame, onClose, onSave }: UploadGameModalProps) {
  const [title, setTitle] = useState('');
  const [developer, setDeveloper] = useState('');
  const [description, setDescription] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [photoLink, setPhotoLink] = useState('');
  const [downloadUrl, setDownloadUrl] = useState('');

  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setProcessingPhoto(false);

    if (editingGame) {
      setTitle(editingGame.title);
      setDeveloper(editingGame.developer);
      setDescription(editingGame.description);
      if (editingGame.coverUrl.startsWith('data:image/')) {
        setPhotoDataUrl(editingGame.coverUrl);
        setPhotoLink('');
      } else {
        setPhotoDataUrl('');
        setPhotoLink(editingGame.coverUrl);
      }
      setDownloadUrl(editingGame.downloadUrl);
    } else {
      setTitle('');
      setDeveloper('');
      setDescription('');
      setPhotoDataUrl('');
      setPhotoLink('');
      setDownloadUrl('');
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [open, editingGame]);

  const previewPhotoSrc = useMemo(() => {
    if (photoDataUrl) return isSafeImageSrc(photoDataUrl);
    return isSafeImageSrc(normalizeImageUrl(photoLink));
  }, [photoDataUrl, photoLink]);

  const downloadLinkStatus = useMemo(() => {
    if (!downloadUrl.trim()) return null;
    return validateDownloadLink(downloadUrl);
  }, [downloadUrl]);

  if (!open) return null;

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setProcessingPhoto(true);
    try {
      const compressed = await compressImageFile(file);
      setPhotoDataUrl(compressed);
      setPhotoLink('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to process photo.');
      if (fileInputRef.current) fileInputRef.current.value = '';
    } finally {
      setProcessingPhoto(false);
    }
  };

  const clearPhoto = () => {
    setPhotoDataUrl('');
    setPhotoLink('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanTitle = title.trim().slice(0, GAME_CONSTRAINTS.title.max);
    const cleanDev = developer.trim().slice(0, GAME_CONSTRAINTS.developer.max);
    const cleanDesc = description.trim().slice(0, GAME_CONSTRAINTS.description.max);

    if (!cleanTitle || !cleanDev || !cleanDesc) {
      setErrorMsg('Please enter the app name, developer name, and description.');
      return;
    }

    let finalCoverUrl = '';
    if (photoDataUrl) {
      finalCoverUrl = photoDataUrl;
    } else if (photoLink.trim()) {
      const normalized = normalizeImageUrl(photoLink);
      if (!normalized || !isSafeImageSrc(normalized)) {
        setErrorMsg('Photo link must be a valid http:// or https:// image URL.');
        return;
      }
      finalCoverUrl = normalized.slice(0, GAME_CONSTRAINTS.urlMaxLen);
    }

    const validation = validateDownloadLink(downloadUrl);
    if (!validation.valid) {
      setErrorMsg(validation.error || 'Please enter a valid app store or download link.');
      return;
    }

    try {
      onSave(
        {
          title: cleanTitle,
          developer: cleanDev,
          description: cleanDesc,
          coverUrl: finalCoverUrl,
          downloadUrl: validation.normalizedUrl,
        },
        editingGame ? editingGame.id : null,
      );
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not save app locally. Try using a smaller photo or an image link.',
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !processingPhoto) onClose();
      }}
    >
      <div className="w-full max-w-[480px] max-h-[90vh] overflow-y-auto rounded-2xl bg-as-card border border-as-border p-6 relative">
        <div className="flex items-center justify-between pb-3 mb-5 border-b border-as-border">
          <h3 id="upload-modal-title" className="text-lg font-bold text-white">
            {editingGame ? 'Edit App' : 'Add App'}
          </h3>
          <button
            type="button"
            disabled={processingPhoto}
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-as-muted hover:text-white hover:bg-as-input transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* 1. Photo */}
          <div>
            <label htmlFor="g-cover-url" className="block text-xs font-semibold text-as-muted mb-1.5">
              Photo
            </label>
            <div className="flex items-start gap-3">
              <div className="w-16 h-16 rounded-xl overflow-hidden border border-as-border bg-as-input shrink-0 flex items-center justify-center">
                {processingPhoto ? (
                  <Loader2 className="w-5 h-5 animate-spin text-as-accent" />
                ) : previewPhotoSrc ? (
                  <img
                    src={previewPhotoSrc}
                    alt="App preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ImagePlus className="w-6 h-6 text-slate-500" />
                )}
              </div>
              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                    aria-label="Choose photo from device"
                    className="w-full p-2 rounded-xl bg-as-input border border-dashed border-as-border text-xs text-as-muted cursor-pointer file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:bg-as-accent/20 file:text-indigo-200 file:text-xs file:font-semibold hover:file:bg-as-accent/30"
                  />
                  {(photoDataUrl || photoLink) && (
                    <button
                      type="button"
                      onClick={clearPhoto}
                      aria-label="Remove photo"
                      className="p-2 rounded-xl bg-as-input border border-as-border text-as-muted hover:text-red-300 hover:border-red-500/40 transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <input
                  id="g-cover-url"
                  type="text"
                  inputMode="url"
                  maxLength={GAME_CONSTRAINTS.urlMaxLen}
                  value={photoLink}
                  onChange={(e) => {
                    setPhotoLink(e.target.value);
                    if (photoDataUrl) setPhotoDataUrl('');
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  placeholder="Or paste photo URL (https://...)"
                  className="w-full px-3.5 py-2 rounded-xl bg-as-input border border-as-border text-xs text-white placeholder:text-slate-500 focus:border-as-accent"
                />
              </div>
            </div>
          </div>

          {/* 2. App Name */}
          <div>
            <label htmlFor="g-title" className="block text-xs font-semibold text-as-muted mb-1.5">
              App Name *
            </label>
            <input
              id="g-title"
              type="text"
              required
              maxLength={GAME_CONSTRAINTS.title.max}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Escape from Playtime"
              className="w-full px-3.5 py-2.5 rounded-xl bg-as-input border border-as-border text-sm text-white placeholder:text-slate-500 focus:border-as-accent"
            />
          </div>

          {/* 3. Developer Name */}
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
              placeholder="e.g. Mon1ka"
              className="w-full px-3.5 py-2.5 rounded-xl bg-as-input border border-as-border text-sm text-white placeholder:text-slate-500 focus:border-as-accent"
            />
          </div>

          {/* 4. Description */}
          <div>
            <label htmlFor="g-desc" className="block text-xs font-semibold text-as-muted mb-1.5">
              Description *
            </label>
            <textarea
              id="g-desc"
              required
              rows={3}
              maxLength={GAME_CONSTRAINTS.description.max}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Write a short description about this app..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-as-input border border-as-border text-sm text-white placeholder:text-slate-500 focus:border-as-accent resize-y"
            />
          </div>

          {/* 5. App Store / Download Link */}
          <div>
            <label htmlFor="g-download-url" className="block text-xs font-semibold text-as-muted mb-1.5">
              App Store Link *
            </label>
            <input
              id="g-download-url"
              type="text"
              inputMode="url"
              required
              maxLength={GAME_CONSTRAINTS.urlMaxLen}
              value={downloadUrl}
              onChange={(e) => setDownloadUrl(e.target.value)}
              placeholder="https://play.google.com/... or direct .apk link"
              aria-invalid={Boolean(downloadLinkStatus && !downloadLinkStatus.valid)}
              className={`w-full px-3.5 py-2.5 rounded-xl bg-as-input border text-sm text-white placeholder:text-slate-500 transition-colors ${
                downloadLinkStatus && !downloadLinkStatus.valid
                  ? 'border-red-500/70 focus:border-red-400'
                  : downloadLinkStatus?.isDirectApk
                    ? 'border-emerald-500/60 focus:border-emerald-400'
                    : 'border-as-border focus:border-as-accent'
              }`}
            />
            {downloadLinkStatus &&
              (downloadLinkStatus.valid ? (
                <p
                  className={`mt-1.5 flex items-center gap-1.5 text-[11px] font-medium ${
                    downloadLinkStatus.isDirectApk
                      ? 'text-emerald-300'
                      : downloadLinkStatus.kind === 'direct_file'
                        ? 'text-indigo-300'
                        : 'text-as-muted'
                  }`}
                >
                  {downloadLinkStatus.isDirectApk ? (
                    <PackageCheck className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="truncate">
                    {downloadLinkStatus.isDirectApk
                      ? `Direct APK download link verified (${downloadLinkStatus.host})`
                      : downloadLinkStatus.kind === 'direct_file'
                        ? `Direct ${downloadLinkStatus.extension} file link verified (${downloadLinkStatus.host})`
                        : `Valid app store link (${downloadLinkStatus.host})`}
                  </span>
                </p>
              ) : (
                <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-red-300">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{downloadLinkStatus.error}</span>
                </p>
              ))}
          </div>

          {errorMsg && (
            <p
              role="alert"
              className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200"
            >
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={processingPhoto}
            className="w-full py-3 rounded-xl bg-as-success hover:bg-as-success-hover disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {processingPhoto ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
            <span>{editingGame ? 'Save Changes' : 'Add to Store'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
