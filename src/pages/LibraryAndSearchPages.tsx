import React, { useEffect, useState } from 'react';
import { fetchMangaList } from '../api';
import { GENRES } from '../types';
import type { MangaSummary } from '../types';
import { MangaCard } from '../components/MangaCard';

export function MangaLibraryPage({
  mangaList,
  loading,
  onOpenModal,
  onLike,
  onRead,
  onGoUpload,
}: {
  mangaList: MangaSummary[];
  loading: boolean;
  onOpenModal: (m: MangaSummary) => void;
  onLike: (id: string) => void;
  onRead: (id: string) => void;
  onGoUpload: () => void;
}) {
  const [selectedGenre, setSelectedGenre] = useState<string>('All');
  const filtered =
    selectedGenre === 'All'
      ? mangaList
      : mangaList.filter((m) => m.genre === selectedGenre);

  return (
    <div className="page page-manga">
      <div className="head">
        <h1>Manga</h1>
        <p>
          {mangaList.length} published {mangaList.length === 1 ? 'title' : 'titles'} in this library
        </p>
      </div>

      {loading ? (
        <div className="glass empty">
          <p className="muted">Loading library…</p>
        </div>
      ) : mangaList.length === 0 ? (
        <div className="glass empty">
          <h2>No publish yet</h2>
          <p>Your uploaded manga will appear here.</p>
          <a
            className="btn"
            href="#settings"
            onClick={(e) => {
              e.preventDefault();
              onGoUpload();
            }}
          >
            Upload your first manga
          </a>
        </div>
      ) : (
        <>
          <div className="actions spaced">
            <a
              className="btn"
              href="#settings"
              onClick={(e) => {
                e.preventDefault();
                onGoUpload();
              }}
            >
              Upload manga
            </a>
            <button
              type="button"
              className={`ghost ${selectedGenre === 'All' ? 'active-pill' : ''}`}
              onClick={() => setSelectedGenre('All')}
            >
              All ({mangaList.length})
            </button>
            {GENRES.map((g) => (
              <button
                key={g}
                type="button"
                className={`ghost ${selectedGenre === g ? 'active-pill' : ''}`}
                onClick={() => setSelectedGenre(g)}
              >
                {g}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div className="glass empty">
              <h2>No {selectedGenre} titles yet</h2>
              <p className="muted">Try another genre or upload a new {selectedGenre} manga.</p>
              <button type="button" className="ghost" onClick={() => setSelectedGenre('All')}>
                Show all genres
              </button>
            </div>
          ) : (
            <div className="grid">
              {filtered.map((m) => (
                <MangaCard
                  key={m.id}
                  manga={m}
                  onOpen={onOpenModal}
                  onLike={onLike}
                  onRead={onRead}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function SearchPage({
  query,
  totalPublished,
  refreshKey,
  onOpenModal,
  onLike,
  onRead,
  onGoDashboard,
  onGoUpload,
}: {
  query: string;
  totalPublished: number;
  refreshKey: number;
  onOpenModal: (m: MangaSummary) => void;
  onLike: (id: string) => void;
  onRead: (id: string) => void;
  onGoDashboard: () => void;
  onGoUpload: () => void;
}) {
  const [results, setResults] = useState<MangaSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchMangaList({ q: query.trim() || undefined })
      .then((list) => {
        if (active) setResults(list);
      })
      .catch(() => {
        if (active) setResults([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [query, refreshKey]);

  const trimmed = query.trim();

  return (
    <div className="page page-search">
      <div className="head">
        <h1>Search results</h1>
        <p>
          {trimmed
            ? `${results.length} ${results.length === 1 ? 'title' : 'titles'} for “${trimmed}”`
            : 'All titles'}
        </p>
      </div>

      {loading ? (
        <div className="glass empty">
          <p className="muted">Searching database…</p>
        </div>
      ) : results.length > 0 ? (
        <div className="grid">
          {results.map((m) => (
            <MangaCard
              key={m.id}
              manga={m}
              onOpen={onOpenModal}
              onLike={onLike}
              onRead={onRead}
            />
          ))}
        </div>
      ) : totalPublished > 0 ? (
        <div className="glass empty">
          <h2>No titles found</h2>
          <p>Try a title, an author or a genre.</p>
          <a
            className="btn"
            href="#dashboard"
            onClick={(e) => {
              e.preventDefault();
              onGoDashboard();
            }}
          >
            Back to Dashboard
          </a>
        </div>
      ) : (
        <div className="glass empty">
          <h2>No publish yet</h2>
          <p>There is nothing to search until a manga is uploaded.</p>
          <a
            className="btn"
            href="#settings"
            onClick={(e) => {
              e.preventDefault();
              onGoUpload();
            }}
          >
            Upload your first manga
          </a>
        </div>
      )}
    </div>
  );
}
