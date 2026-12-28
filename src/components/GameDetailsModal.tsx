import { useState } from 'react';
import { Download, Pencil, Trash2, X } from 'lucide-react';
import { GameCover } from './GameCover';
import type { GameItem } from '../types';

interface GameDetailsModalProps {
  game: GameItem | null;
  isAdmin: boolean;
  onClose: () => void;
  onDownload: (game: GameItem) => void;
  onEdit: (game: GameItem) => void;
  onDelete: (gameId: string) => Promise<void>;
}

export function GameDetailsModal({
  game,
  isAdmin,
  onClose,
  onDownload,
  onEdit,
  onDelete,
}: GameDetailsModalProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (!game) return null;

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
      <div className="w-full max-w-[700px] max-h-[90vh] overflow-y-auto rounded-2xl bg-as-card border border-as-border p-6 relative">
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

        {/* Header */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-4 mb-5">
          <div className="w-[90px] h-[90px] rounded-2xl overflow-hidden border border-as-border shrink-0">
            <GameCover
              src={game.coverUrl}
              alt={game.title}
              category={game.category}
              compact
              className="w-full h-full"
            />
          </div>
          <div className="min-w-0 flex-1">
            <h2 id="details-modal-title" className="text-2xl font-extrabold text-white break-words">
              {game.title}
            </h2>
            <p className="text-sm text-as-muted mt-0.5">{game.developer}</p>
            <div className="flex flex-wrap items-center gap-2 mt-2 text-xs">
              <span className="px-2.5 py-1 rounded-md bg-as-accent/20 text-indigo-300 font-semibold">
                {game.category}
              </span>
              <span className="text-as-muted">· {game.rating}</span>
              {game.isStarter && (
                <span className="text-amber-300">· Preview item</span>
              )}
            </div>
          </div>
        </div>

        {/* Screenshots */}
        {game.screenshots && game.screenshots.length > 0 && (
          <div className="flex gap-3 overflow-x-auto pb-3 mb-4">
            {game.screenshots.map((url, idx) => (
              <img
                key={`${url}-${idx}`}
                src={url}
                alt={`${game.title} screenshot ${idx + 1}`}
                referrerPolicy="no-referrer"
                className="h-40 rounded-xl object-cover border border-as-border shrink-0 bg-[#1e293b]"
              />
            ))}
          </div>
        )}

        {/* Specs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-5">
          <div className="bg-as-input rounded-xl p-3 text-center">
            <small className="block text-[11px] text-as-muted mb-0.5">Version</small>
            <span className="text-sm font-semibold text-white tabular-nums">{game.version}</span>
          </div>
          <div className="bg-as-input rounded-xl p-3 text-center">
            <small className="block text-[11px] text-as-muted mb-0.5">Size</small>
            <span className="text-sm font-semibold text-white tabular-nums">{game.fileSize || 'Unknown'}</span>
          </div>
          <div className="bg-as-input rounded-xl p-3 text-center">
            <small className="block text-[11px] text-as-muted mb-0.5">Platform</small>
            <span className="text-sm font-semibold text-white truncate block">{game.platform || 'Multi'}</span>
          </div>
          <div className="bg-as-input rounded-xl p-3 text-center">
            <small className="block text-[11px] text-as-muted mb-0.5">Downloads</small>
            <span className="text-sm font-semibold text-as-success tabular-nums">{game.downloads}</span>
          </div>
        </div>

        {/* Description & Sections */}
        <div className="space-y-3.5 mb-5">
          {game.description && game.description.trim() !== game.title.trim() && (
            <div className="bg-as-input rounded-xl p-4">
              <h4 className="text-xs font-bold text-indigo-300 mb-2">About This Game</h4>
              <p className="text-sm text-neutral-200 whitespace-pre-line leading-relaxed">
                {game.description}
              </p>
            </div>
          )}

          {game.features && (
            <div className="bg-as-input rounded-xl p-4">
              <h4 className="text-xs font-bold text-indigo-300 mb-2">Key Features</h4>
              <p className="text-sm text-neutral-200 whitespace-pre-line leading-relaxed">
                {game.features}
              </p>
            </div>
          )}

          {game.guide && (
            <div className="bg-as-input rounded-xl p-4">
              <h4 className="text-xs font-bold text-indigo-300 mb-2">How to Play / Install Guide</h4>
              <p className="text-sm text-neutral-200 whitespace-pre-line leading-relaxed">
                {game.guide}
              </p>
            </div>
          )}

          {game.changelog && (
            <div className="bg-as-input rounded-xl p-4">
              <h4 className="text-xs font-bold text-indigo-300 mb-2">What&apos;s New</h4>
              <p className="text-sm text-neutral-200 whitespace-pre-line leading-relaxed">
                {game.changelog}
              </p>
            </div>
          )}

          {game.tags && game.tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-as-muted pt-1">
              <span className="font-semibold text-neutral-300">Tags:</span>
              <span>{game.tags.join(' · ')}</span>
            </div>
          )}
        </div>

        {/* Primary Download Button */}
        <button
          type="button"
          onClick={() => onDownload(game)}
          className="w-full py-3 rounded-xl bg-as-success hover:bg-as-success-hover text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Download {game.fileSize ? `(${game.fileSize})` : 'Game'}</span>
        </button>

        {/* Admin Actions */}
        {isAdmin && !game.isStarter && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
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
                  {deleting ? 'Deleting...' : 'Confirm Delete'}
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
