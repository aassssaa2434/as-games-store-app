import { useState } from 'react';
import {
  AlertTriangle,
  Download,
  ExternalLink,
  PackageCheck,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { GameCover } from './GameCover';
import { validateDownloadLink } from '../lib/downloadLinks';
import type { GameItem } from '../types';

interface GameDetailsModalProps {
  game: GameItem | null;
  isOwner: boolean;
  onClose: () => void;
  onDownload: (game: GameItem) => void;
  onEdit: (game: GameItem) => void;
  onDelete: (gameId: string) => Promise<void>;
}

export function GameDetailsModal({
  game,
  isOwner,
  onClose,
  onDownload,
  onEdit,
  onDelete,
}: GameDetailsModalProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (!game) return null;

  const linkInfo = validateDownloadLink(game.downloadUrl, game.fileName);
  const hasUniqueDesc =
    Boolean(game.description) && game.description.trim() !== game.title.trim();

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await onDelete(game.id);
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="details-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setConfirmDelete(false);
          onClose();
        }
      }}
    >
      <div className="w-full max-w-[560px] max-h-[90vh] overflow-y-auto rounded-2xl bg-as-card border border-as-border p-6 relative">
        <div className="flex items-center justify-between pb-3 mb-5 border-b border-as-border">
          <h3 className="text-lg font-bold text-white">Game Details</h3>
          <button
            type="button"
            onClick={() => {
              setConfirmDelete(false);
              onClose();
            }}
            aria-label="Close details"
            className="p-1.5 rounded-lg text-as-muted hover:text-white hover:bg-as-input transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Square 310x310-friendly Header */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-4 mb-5">
          <div className="w-[104px] h-[104px] rounded-2xl overflow-hidden border border-as-border shrink-0">
            <GameCover
              src={game.coverUrl}
              alt={game.title}
              compact
              className="w-full h-full aspect-square"
            />
          </div>
          <div className="min-w-0 flex-1">
            <h2 id="details-modal-title" className="text-2xl font-extrabold text-white break-words">
              {game.title}
            </h2>
            <p className="text-sm text-as-muted mt-0.5">{game.developer}</p>
            <div className="flex flex-wrap items-center gap-2 mt-2 text-xs">
              {linkInfo.isDirectApk && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 font-semibold">
                  <PackageCheck className="w-3.5 h-3.5" />
                  <span>Direct APK</span>
                </span>
              )}
              <span className="text-as-muted tabular-nums">
                {game.downloads} {game.downloads === 1 ? 'download' : 'downloads'}
              </span>
              {game.isStarter && (
                <span className="text-amber-300">· Preview item</span>
              )}
            </div>
          </div>
        </div>

        {/* Description (only shown if meaningful) */}
        {hasUniqueDesc && (
          <div className="bg-as-input rounded-xl p-4 mb-5">
            <h4 className="text-xs font-bold text-indigo-300 mb-2">Description</h4>
            <p className="text-sm text-neutral-200 whitespace-pre-line leading-relaxed">
              {game.description}
            </p>
          </div>
        )}

        {/* Primary Download / Open Store Link Button */}
        <button
          type="button"
          disabled={!linkInfo.valid}
          onClick={() => onDownload(game)}
          className="w-full py-3 rounded-xl bg-as-success hover:bg-as-success-hover disabled:bg-slate-700 disabled:text-slate-400 disabled:cursor-not-allowed text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          {linkInfo.valid ? (
            linkInfo.kind === 'external' ? (
              <ExternalLink className="w-4 h-4" />
            ) : (
              <Download className="w-4 h-4" />
            )
          ) : (
            <AlertTriangle className="w-4 h-4" />
          )}
          <span>
            {!linkInfo.valid
              ? 'Link Unavailable'
              : linkInfo.isDirectApk
                ? 'Download APK'
                : linkInfo.kind === 'direct_file'
                  ? `Download ${linkInfo.extension}`
                  : 'Open App Store Link'}
          </span>
        </button>

        {linkInfo.valid ? (
          <p className="mt-2 text-center text-[11px] text-as-muted truncate">
            {linkInfo.isDirectApk
              ? `Direct APK download from ${linkInfo.host}`
              : linkInfo.kind === 'direct_file'
                ? `Direct ${linkInfo.extension} file from ${linkInfo.host}`
                : `Opens link on ${linkInfo.host}`}
          </p>
        ) : (
          <p role="alert" className="mt-2 text-center text-[11px] text-amber-300">
            {linkInfo.error || 'This listing does not have a valid link.'}
          </p>
        )}

        {/* Owner Edit / Delete Actions */}
        {isOwner && !game.isStarter && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
            <button
              type="button"
              onClick={() => {
                setConfirmDelete(false);
                onEdit(game);
              }}
              className="py-2.5 rounded-xl bg-as-warning text-[#111827] font-semibold text-sm flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
            >
              <Pencil className="w-4 h-4" />
              <span>Edit Game</span>
            </button>

            {confirmDelete ? (
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleConfirmDelete}
                  className="flex-1 py-2.5 rounded-xl bg-as-danger text-white font-semibold text-sm hover:opacity-90 disabled:opacity-60 cursor-pointer"
                >
                  {deleting ? 'Deleting...' : 'Confirm'}
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setConfirmDelete(false)}
                  className="px-4 py-2.5 rounded-xl bg-as-input border border-as-border text-sm text-neutral-200 cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="py-2.5 rounded-xl bg-as-danger text-white font-semibold text-sm flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Delete Game</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
