import React, { useCallback, useEffect, useState } from 'react';
import {
  deleteComment,
  fetchComments,
  fetchMangaDetail,
  postComment,
  recordMangaView,
} from '../api';
import type { CommentItem, MangaDetail, User } from '../types';
import { Icon } from '../components/Icons';

export function ReaderPage({
  mangaId,
  user,
  onBackToManga,
  onLike,
  onGoLogin,
  onToast,
  onLibraryChanged,
}: {
  mangaId: string;
  user: User | null;
  onBackToManga: () => void;
  onLike: (id: string) => Promise<{ liked: boolean; likesCount: number } | null>;
  onGoLogin: () => void;
  onToast: (msg: string) => void;
  onLibraryChanged: () => void;
}) {
  const [manga, setManga] = useState<MangaDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [chapterIndex, setChapterIndex] = useState(0);
  const [mode, setMode] = useState<'strip' | 'single'>('strip');
  const [pageIndex, setPageIndex] = useState(0);

  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentText, setCommentText] = useState('');
  const [posting, setPosting] = useState(false);

  const loadComments = useCallback(async () => {
    try {
      const list = await fetchComments(mangaId);
      setComments(list);
    } catch {
      // Ignore comment fetch failure
    }
  }, [mangaId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setChapterIndex(0);
    setPageIndex(0);

    fetchMangaDetail(mangaId)
      .then((detail) => {
        if (!active) return;
        setManga(detail);
        recordMangaView(mangaId)
          .then((views) => {
            if (!active) return;
            setManga((prev) => (prev ? { ...prev, views } : prev));
            onLibraryChanged();
          })
          .catch(() => {});
      })
      .catch(() => {
        if (active) setManga(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    loadComments();
    return () => {
      active = false;
    };
  }, [mangaId, loadComments, onLibraryChanged]);

  const currentChapter = manga?.chapters[chapterIndex] ?? null;
  const pages = currentChapter?.pages ?? [];

  useEffect(() => {
    setPageIndex(0);
  }, [chapterIndex, mode]);

  useEffect(() => {
    if (mode !== 'single' || pages.length === 0) return;
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'ArrowRight') {
        setPageIndex((p) => Math.min(pages.length - 1, p + 1));
      } else if (e.key === 'ArrowLeft') {
        setPageIndex((p) => Math.max(0, p - 1));
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, pages.length]);

  async function handleToggleLike() {
    if (!manga) return;
    const res = await onLike(manga.id);
    if (res) {
      setManga((prev) =>
        prev ? { ...prev, liked: res.liked, likesCount: res.likesCount } : prev
      );
    }
  }

  async function handlePostComment(e: React.FormEvent) {
    e.preventDefault();
    if (!manga || !commentText.trim() || posting) return;
    setPosting(true);
    try {
      const created = await postComment(manga.id, commentText.trim());
      setComments((prev) => [created, ...prev]);
      setCommentText('');
      setManga((prev) => (prev ? { ...prev, commentsCount: prev.commentsCount + 1 } : prev));
      onLibraryChanged();
      onToast('Comment posted.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not post comment.');
    } finally {
      setPosting(false);
    }
  }

  async function handleDeleteComment(id: string) {
    try {
      await deleteComment(id);
      setComments((prev) => prev.filter((c) => c.id !== id));
      setManga((prev) =>
        prev ? { ...prev, commentsCount: Math.max(0, prev.commentsCount - 1) } : prev
      );
      onLibraryChanged();
      onToast('Comment deleted.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not delete comment.');
    }
  }

  if (loading) {
    return (
      <div className="page page-read">
        <div className="glass empty">
          <p className="muted">Loading chapters…</p>
        </div>
      </div>
    );
  }

  if (!manga) {
    return (
      <div className="page page-read">
        <div className="glass empty">
          <h2>Manga not found</h2>
          <p>It may have been deleted or set to draft.</p>
          <a
            className="btn"
            href="#manga"
            onClick={(e) => {
              e.preventDefault();
              onBackToManga();
            }}
          >
            Back to Manga
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="page page-read">
      <div className="head">
        <h1>{manga.title}</h1>
        <p>
          by {manga.author} · {manga.genre} · {manga.chapters.length}{' '}
          {manga.chapters.length === 1 ? 'chapter' : 'chapters'} · {manga.views} views
        </p>
      </div>

      <div className="glass reader-bar">
        <div className="actions">
          <a
            className="ghost"
            href="#manga"
            onClick={(e) => {
              e.preventDefault();
              onBackToManga();
            }}
          >
            Back to Manga
          </a>
          <button
            type="button"
            className={`ghost stat like ${manga.liked ? 'on' : ''}`}
            aria-pressed={manga.liked}
            onClick={handleToggleLike}
          >
            <Icon name="heart" />
            <span>{manga.likesCount}</span>
          </button>
        </div>

        <div className="actions">
          <button
            type="button"
            className="ghost"
            disabled={chapterIndex <= 0}
            onClick={() => {
              setChapterIndex((i) => Math.max(0, i - 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            Prev Ch
          </button>
          <select
            aria-label="Select chapter"
            value={chapterIndex}
            onChange={(e) => {
              setChapterIndex(Number(e.target.value));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            {manga.chapters.map((ch, idx) => (
              <option key={ch.id} value={idx}>
                Ch. {ch.chapterNumber}: {ch.title} ({ch.pages.length}p)
              </option>
            ))}
          </select>
          <button
            type="button"
            className="ghost"
            disabled={chapterIndex >= manga.chapters.length - 1}
            onClick={() => {
              setChapterIndex((i) => Math.min(manga.chapters.length - 1, i + 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            Next Ch
          </button>
        </div>

        <div className="actions">
          <button
            type="button"
            className={`ghost ${mode === 'strip' ? 'active-pill' : ''}`}
            onClick={() => setMode('strip')}
          >
            Vertical Strip
          </button>
          <button
            type="button"
            className={`ghost ${mode === 'single' ? 'active-pill' : ''}`}
            onClick={() => setMode('single')}
          >
            Single Page
          </button>
        </div>
      </div>

      {currentChapter && pages.length > 0 ? (
        mode === 'strip' ? (
          <div className="reader">
            {pages.map((p, idx) => (
              <img
                key={p.id}
                src={p.imageUrl}
                alt={`${currentChapter.title} - Page ${idx + 1}`}
                loading={idx < 3 ? 'eager' : 'lazy'}
              />
            ))}
          </div>
        ) : (
          <div className="reader">
            <div className="actions center spaced">
              <button
                type="button"
                className="ghost"
                disabled={pageIndex <= 0}
                onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
              >
                <Icon name="left" /> Previous page
              </button>
              <span className="muted">
                Page {pageIndex + 1} of {pages.length}
              </span>
              <button
                type="button"
                className="ghost"
                disabled={pageIndex >= pages.length - 1}
                onClick={() => setPageIndex((p) => Math.min(pages.length - 1, p + 1))}
              >
                Next page <Icon name="right" />
              </button>
            </div>
            <img
              src={pages[pageIndex].imageUrl}
              alt={`${currentChapter.title} - Page ${pageIndex + 1}`}
            />
          </div>
        )
      ) : (
        <div className="glass empty">
          <p className="muted">This chapter has no pages.</p>
        </div>
      )}

      <div className="actions center spaced">
        {chapterIndex < manga.chapters.length - 1 ? (
          <button
            type="button"
            className="btn"
            onClick={() => {
              setChapterIndex((i) => i + 1);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            Next Chapter: Ch. {manga.chapters[chapterIndex + 1].chapterNumber}
          </button>
        ) : null}
        <a
          className="ghost"
          href="#manga"
          onClick={(e) => {
            e.preventDefault();
            onBackToManga();
          }}
        >
          Finished. Back to Manga
        </a>
      </div>

      <section style={{ maxWidth: '840px', margin: '34px auto 0' }}>
        <h2 className="sub">Comments ({comments.length})</h2>
        {user ? (
          <form className="glass composer" onSubmit={handlePostComment}>
            <input
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              maxLength={500}
              placeholder={`Write a comment on ${manga.title}…`}
              aria-label="Write a comment"
            />
            <button type="submit" className="btn" disabled={posting || !commentText.trim()}>
              Post
            </button>
          </form>
        ) : (
          <div className="glass item" style={{ marginBottom: '16px' }}>
            <div className="actions" style={{ justifyContent: 'space-between' }}>
              <span className="muted">Log in to comment on this manga.</span>
              <button type="button" className="btn" onClick={onGoLogin}>
                Log in
              </button>
            </div>
          </div>
        )}

        <div className="list">
          {comments.length === 0 ? (
            <div className="glass item muted">No comments yet. Be the first!</div>
          ) : (
            comments.map((c) => (
              <div key={c.id} className="glass item comment">
                <i>{c.username[0]}</i>
                <div className="comment-body">
                  <div className="actions" style={{ justifyContent: 'space-between' }}>
                    <div>
                      <b>{c.username}</b>{' '}
                      <small>{new Date(c.createdAt).toLocaleDateString()}</small>
                    </div>
                    {user?.id === c.userId ? (
                      <button
                        type="button"
                        className="ghost danger"
                        style={{ padding: '2px 10px', fontSize: '12px' }}
                        onClick={() => handleDeleteComment(c.id)}
                      >
                        Delete
                      </button>
                    ) : null}
                  </div>
                  <p style={{ marginTop: '4px' }}>{c.content}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
