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
  fileSize: string;
  fileName: string;
}

interface UploadGameModalProps {
  open: boolean;
  editingGame: GameItem | null;
  onClose: () => void;
  onSave: (payload: SaveGamePayload, existingId: string | null) => Promise<void>;
}

function normalizeImageUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(trimmed)) return `https://${trimmed}`;
  return '';
}

/**
 * Center-crops and compresses any picked image to exactly 310x310 JPEG
 * guaranteed to fit inside Firestore's coverUrl rule (<= 60000 chars).
 */
function compressToSquare310(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (JPG, PNG, or WebP).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected photo.'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const img = new Image();
      img.onerror = () => reject(new Error('Could not load the selected photo.'));
      img.onload = () => {
        const size = GAME_CONSTRAINTS.coverSizePx; // 310x310
        const minSide = Math.min(img.width, img.height);
        const sx = Math.max(0, Math.round((img.width - minSide) / 2));
        const sy = Math.max(0, Math.round((img.height - minSide) / 2));

        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not process image on this device.'));
          return;
        }
        ctx.fillStyle = '#121826';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        const qualities = [0.78, 0.65, 0.52, 0.4, 0.3];
        for (const q of qualities) {
          const out = canvas.toDataURL('image/jpeg', q);
          if (out.length <= GAME_CONSTRAINTS.coverDataUrlMaxLen) {
            resolve(out);
            return;
          }
        }
        reject(new Error('Photo is still too large after 310x310 compression. Try another photo or paste an HTTPS link.'));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function UploadGameModal({ open, editingGame, onClose, onSave }: UploadGameModalProps) {
  const [title, setTitle] = useState('');
  const [downloadUrl, setDownloadUrl] = useState('');
  const [developer, setDeveloper] = useState('');
  const [description, setDescription] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [photoLink, setPhotoLink] = useState('');

  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setProcessingPhoto(false);
    setSubmitting(false);

    if (editingGame) {
      setTitle(editingGame.title);
      setDeveloper(editingGame.developer);
      setDescription(
        editingGame.description.trim() === editingGame.title.trim() ? '' : editingGame.description,
      );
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
      const compressed = await compressToSquare310(file);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const cleanTitle = title.trim().slice(0, GAME_CONSTRAINTS.title.max);
    if (!cleanTitle) {
      setErrorMsg('Please enter the game or app name.');
      return;
    }

    const cleanDev = (developer.trim() || 'AS Games Store').slice(0, GAME_CONSTRAINTS.developer.max);
    const cleanDesc = (description.trim() || cleanTitle).slice(0, GAME_CONSTRAINTS.description.max);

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
      setErrorMsg(validation.error || 'Please enter a valid download or app store link.');
      return;
    }

    setSubmitting(true);
    try {
      await onSave(
        {
          title: cleanTitle,
          developer: cleanDev,
          description: cleanDesc,
          coverUrl: finalCoverUrl,
          downloadUrl: validation.normalizedUrl,
          fileSize: validation.isDirectApk ? 'APK' : 'Link',
          fileName: validation.fileName.slice(0, GAME_CONSTRAINTS.fileNameMaxLen),
        },
        editingGame && !editingGame.isStarter ? editingGame.id : null,
      );
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save to Firebase.');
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
        if (e.target === e.currentTarget && !processingPhoto && !submitting) onClose();
      }}
    >
      <div className="w-full max-w-[480px] max-h-[90vh] overflow-y-auto rounded-2xl bg-as-card border border-as-border p-6 relative">
        <div className="flex items-center justify-between pb-3 mb-5 border-b border-as-border">
          <h3 id="upload-modal-title" className="text-lg font-bold text-white">
            {editingGame && !editingGame.isStarter ? 'Edit Game' : 'Add Game'}
          </h3>
          <button
            type="button"
            disabled={processingPhoto || submitting}
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-as-muted hover:text-white hover:bg-as-input transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* 1. Photo (310 x 310) */}
          <div>
            <label htmlFor="g-cover-url" className="block text-xs font-semibold text-as-muted mb-1.5">
              Game Photo (310 × 310)
            </label>
            <div className="flex items-start gap-3">
              <div className="w-[78px] h-[78px] rounded-xl overflow-hidden border border-as-border bg-as-input shrink-0 flex items-center justify-center">
                {processingPhoto ? (
                  <Loader2 className="w-5 h-5 animate-spin text-as-accent" />
                ) : previewPhotoSrc ? (
                  <img
                    src={previewPhotoSrc}
                    alt="310x310 preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="text-center">
                    <ImagePlus className="w-5 h-5 text-slate-500 mx-auto" />
                    <span className="block text-[9px] text-slate-500 mt-0.5 tabular-nums">310×310</span>
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoChange}
                    aria-label="Choose 310x310 photo from device"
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
                {photoDataUrl && (
                  <p className="text-[11px] text-emerald-300 font-medium">
                    Resized to 310 × 310 — ready to save to Firebase
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* 2. Game / App Name */}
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
              placeholder="e.g. Escape from Playtime"
              className="w-full px-3.5 py-2.5 rounded-xl bg-as-input border border-as-border text-sm text-white placeholder:text-slate-500 focus:border-as-accent"
            />
          </div>

          {/* 3. Download / App Store Link */}
          <div>
            <label htmlFor="g-download-url" className="block text-xs font-semibold text-as-muted mb-1.5">
              Download / App Store Link *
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
                        : `Valid link (${downloadLinkStatus.host})`}
                  </span>
                </p>
              ) : (
                <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-red-300">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{downloadLinkStatus.error}</span>
                </p>
              ))}
          </div>

          {/* 4. Optional Developer Name */}
          <div>
            <label htmlFor="g-dev" className="block text-xs font-semibold text-as-muted mb-1.5">
              Developer Name (Optional)
            </label>
            <input
              id="g-dev"
              type="text"
              maxLength={GAME_CONSTRAINTS.developer.max}
              value={developer}
              onChange={(e) => setDeveloper(e.target.value)}
              placeholder="e.g. Mon1ka"
              className="w-full px-3.5 py-2.5 rounded-xl bg-as-input border border-as-border text-sm text-white placeholder:text-slate-500 focus:border-as-accent"
            />
          </div>

          {/* 5. Optional Description */}
          <div>
            <label htmlFor="g-desc" className="block text-xs font-semibold text-as-muted mb-1.5">
              Description (Optional)
            </label>
            <textarea
              id="g-desc"
              rows={2}
              maxLength={GAME_CONSTRAINTS.description.max}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description about the game..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-as-input border border-as-border text-sm text-white placeholder:text-slate-500 focus:border-as-accent resize-y"
            />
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
            disabled={processingPhoto || submitting}
            className="w-full py-3 rounded-xl bg-as-success hover:bg-as-success-hover disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {submitting || processingPhoto ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
            <span>
              {submitting
                ? 'Saving to Cloud...'
                : editingGame && !editingGame.isStarter
                  ? 'Save Changes'
                  : 'Publish to Store'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
