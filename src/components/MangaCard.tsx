import React from 'react';
import type { MangaSummary } from '../types';
import { Icon } from './Icons';

export function MangaCard({
  manga,
  rank,
  onOpen,
  onLike,
  onRead,
}: {
  manga: MangaSummary;
  rank?: number;
  onOpen: (m: MangaSummary) => void;
  onLike: (id: string) => void;
  onRead: (id: string) => void;
}) {
  return (
    <article className="card">
      {rank ? <span className="rank">{rank}</span> : null}
      <button
        type="button"
        className="open"
        aria-label={`Open ${manga.title}`}
        onClick={() => onOpen(manga)}
      />
      <div className="cover">
        <img src={manga.coverUrl} alt={`Cover of ${manga.title}`} draggable={false} />
      </div>
      <h3>{manga.title}</h3>
      <p>
        {manga.author} · {manga.chaptersCount} {manga.chaptersCount === 1 ? 'ch' : 'chs'}
      </p>
      <div className="stats">
        <button
          type="button"
          className={`stat like ${manga.liked ? 'on' : ''}`}
          aria-pressed={manga.liked}
          aria-label={`Like ${manga.title}`}
          onClick={(e) => {
            e.stopPropagation();
            onLike(manga.id);
          }}
        >
          <Icon name="heart" />
          <span>{manga.likesCount}</span>
        </button>
        <span className="stat" title={`${manga.commentsCount} comments`}>
          <Icon name="comment" />
          <span>{manga.commentsCount}</span>
        </span>
        <span className="stat views" title={`${manga.views} views`}>
          <Icon name="eye" />
          <span>{manga.views}</span>
        </span>
      </div>
      <a
        className="btn read-now"
        href={`#read/${manga.id}`}
        onClick={(e) => {
          e.preventDefault();
          onRead(manga.id);
        }}
      >
        Read now
      </a>
    </article>
  );
}

export function EmptySlotCard({
  rank,
  onUpload,
}: {
  rank: number;
  onUpload: () => void;
}) {
  return (
    <article className="card slot">
      <span className="rank">{rank}</span>
      <div className="cover soon-cover">
        <strong>
          Coming
          <br />
          soon
        </strong>
      </div>
      <h3>No publish yet</h3>
      <p>This spot is open</p>
      <a
        className="btn read-now"
        href="#settings"
        onClick={(e) => {
          e.preventDefault();
          onUpload();
        }}
      >
        Upload
      </a>
    </article>
  );
}

export function MangaPreviewModal({
  manga,
  onClose,
  onLike,
  onRead,
}: {
  manga: MangaSummary | null;
  onClose: () => void;
  onLike: (id: string) => void;
  onRead: (id: string) => void;
}) {
  if (!manga) return null;

  return (
    <div
      className="modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="glass dialog" role="dialog" aria-modal="true" aria-label={manga.title}>
        <button type="button" className="close" aria-label="Close" onClick={onClose}>
          <Icon name="close" />
        </button>
        <div className="cover">
          <img src={manga.coverUrl} alt={`Cover of ${manga.title}`} draggable={false} />
        </div>
        <div>
          <small>
            {manga.genre} · {manga.chaptersCount} {manga.chaptersCount === 1 ? 'chapter' : 'chapters'} · {manga.pagesCount}{' '}
            {manga.pagesCount === 1 ? 'page' : 'pages'}
          </small>
          <h2>{manga.title}</h2>
          <p>by {manga.author}</p>
          <p className="muted">{manga.description || 'No description.'}</p>
          <div className="stats">
            <button
              type="button"
              className={`stat like ${manga.liked ? 'on' : ''}`}
              aria-pressed={manga.liked}
              aria-label={`Like ${manga.title}`}
              onClick={() => onLike(manga.id)}
            >
              <Icon name="heart" />
              <span>{manga.likesCount}</span>
            </button>
            <span className="stat">
              <Icon name="comment" />
              <span>{manga.commentsCount}</span>
            </span>
            <span className="stat">
              <Icon name="eye" />
              <span>{manga.views}</span>
            </span>
          </div>
          <a
            className="btn"
            href={`#read/${manga.id}`}
            onClick={(e) => {
              e.preventDefault();
              onClose();
              onRead(manga.id);
            }}
          >
            Read now
          </a>
        </div>
      </div>
    </div>
  );
}

export function ConfirmModal({
  title,
  message,
  confirmLabel = 'Confirm',
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div
      className="modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="glass dialog confirm-dialog" role="dialog" aria-modal="true" aria-label={title}>
        <button type="button" className="close" aria-label="Close" onClick={onCancel}>
          <Icon name="close" />
        </button>
        <div>
          <h2>{title}</h2>
          <p className="muted">{message}</p>
          <div className="actions" style={{ marginTop: '8px' }}>
            <button type="button" className="btn" onClick={onConfirm}>
              {confirmLabel}
            </button>
            <button type="button" className="ghost" onClick={onCancel}>
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
