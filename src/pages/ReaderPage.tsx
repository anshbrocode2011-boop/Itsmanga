import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  deleteComment,
  fetchComments,
  fetchMangaDetail,
  postComment,
  recordMangaView,
} from '../api';
import type { CommentItem, MangaDetail, User } from '../types';
import { Icon } from '../components/Icons';

type FitMode = 'height' | 'width' | 'original';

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

  // Full screen reading mode state
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showHud, setShowHud] = useState(true);
  const [fitMode, setFitMode] = useState<FitMode>('width');
  const fsStageRef = useRef<HTMLDivElement | null>(null);
  const enteredNativeFs = useRef(false);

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

  const enterFullscreen = useCallback(() => {
    setIsFullscreen(true);
    setShowHud(true);
    setFitMode((prev) => (mode === 'single' ? 'height' : prev));
    if (document.documentElement.requestFullscreen) {
      document.documentElement
        .requestFullscreen()
        .then(() => {
          enteredNativeFs.current = true;
        })
        .catch(() => {
          // Iframe or browser blocked native fullscreen; fixed overlay still provides full-screen reading
          enteredNativeFs.current = false;
        });
    }
  }, [mode]);

  const exitFullscreen = useCallback(() => {
    setIsFullscreen(false);
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
    enteredNativeFs.current = false;
  }, []);

  // Sync if user exits native browser fullscreen via Escape/browser UI
  useEffect(() => {
    function onFsChange() {
      if (!document.fullscreenElement && enteredNativeFs.current) {
        enteredNativeFs.current = false;
        setIsFullscreen(false);
      }
    }
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Lock background scroll while in full-screen reading mode and clean up on unmount
  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isFullscreen]);

  useEffect(() => {
    return () => {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    setPageIndex(0);
    if (fsStageRef.current) {
      fsStageRef.current.scrollTo({ top: 0 });
    }
  }, [chapterIndex, mode]);

  // Keyboard shortcuts: F fullscreen, Esc exit fullscreen, H toggle HUD, Arrows navigate pages
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        if (isFullscreen) exitFullscreen();
        else enterFullscreen();
      } else if (e.key === 'Escape' && isFullscreen) {
        e.preventDefault();
        exitFullscreen();
      } else if ((e.key === 'h' || e.key === 'H') && isFullscreen) {
        e.preventDefault();
        setShowHud((v) => !v);
      } else if (mode === 'single' && pages.length > 0) {
        if (e.key === 'ArrowRight') {
          setPageIndex((p) => Math.min(pages.length - 1, p + 1));
        } else if (e.key === 'ArrowLeft') {
          setPageIndex((p) => Math.max(0, p - 1));
        }
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen, enterFullscreen, exitFullscreen, mode, pages.length]);

  function changeChapter(nextIdx: number) {
    setChapterIndex(nextIdx);
    if (isFullscreen && fsStageRef.current) {
      fsStageRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function handleModeSwitch(nextMode: 'strip' | 'single') {
    setMode(nextMode);
    if (isFullscreen) {
      setFitMode(nextMode === 'single' ? 'height' : 'width');
    }
  }

  function handleStageClick(e: React.MouseEvent<HTMLDivElement>) {
    if (mode === 'single' && pages.length > 1) {
      const rect = e.currentTarget.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / rect.width;
      if (relX < 0.25) {
        setPageIndex((p) => Math.max(0, p - 1));
        return;
      }
      if (relX > 0.75) {
        setPageIndex((p) => Math.min(pages.length - 1, p + 1));
        return;
      }
    }
    setShowHud((v) => !v);
  }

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
            onClick={() => changeChapter(Math.max(0, chapterIndex - 1))}
          >
            Prev Ch
          </button>
          <select
            aria-label="Select chapter"
            value={chapterIndex}
            onChange={(e) => changeChapter(Number(e.target.value))}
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
            onClick={() => changeChapter(Math.min(manga.chapters.length - 1, chapterIndex + 1))}
          >
            Next Ch
          </button>
        </div>

        <div className="actions">
          <button
            type="button"
            className={`ghost ${mode === 'strip' ? 'active-pill' : ''}`}
            onClick={() => handleModeSwitch('strip')}
          >
            Vertical Strip
          </button>
          <button
            type="button"
            className={`ghost ${mode === 'single' ? 'active-pill' : ''}`}
            onClick={() => handleModeSwitch('single')}
          >
            Single Page
          </button>
          <button
            type="button"
            className="btn"
            style={{ padding: '.5em 1.15em', fontSize: '0.92em' }}
            onClick={enterFullscreen}
            title="Enter Full Screen Reading Mode (shortcut: F)"
          >
            <Icon name="expand" />
            Full Screen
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
            onClick={() => changeChapter(chapterIndex + 1)}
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

      {/* Immersive Full Screen Reading Mode Overlay */}
      {isFullscreen ? (
        <div className="fs-reader" role="dialog" aria-modal="true" aria-label={`Full screen reader: ${manga.title}`}>
          {!showHud ? (
            <button
              type="button"
              className="fs-show-btn"
              onClick={() => setShowHud(true)}
            >
              Show Controls (H)
            </button>
          ) : null}

          <div className={`fs-hud fs-hud-top ${showHud ? '' : 'hidden-hud'}`}>
            <div className="actions">
              <strong style={{ maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {manga.title}
              </strong>
              <select
                aria-label="Full screen chapter selector"
                value={chapterIndex}
                onChange={(e) => changeChapter(Number(e.target.value))}
              >
                {manga.chapters.map((ch, idx) => (
                  <option key={ch.id} value={idx}>
                    Ch. {ch.chapterNumber}: {ch.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="actions">
              <button
                type="button"
                className={`ghost ${mode === 'strip' ? 'active-pill' : ''}`}
                onClick={() => handleModeSwitch('strip')}
              >
                Strip
              </button>
              <button
                type="button"
                className={`ghost ${mode === 'single' ? 'active-pill' : ''}`}
                onClick={() => handleModeSwitch('single')}
              >
                Single
              </button>
              <button
                type="button"
                className={`ghost ${fitMode === 'height' ? 'active-pill' : ''}`}
                onClick={() => setFitMode('height')}
              >
                Fit Height
              </button>
              <button
                type="button"
                className={`ghost ${fitMode === 'width' ? 'active-pill' : ''}`}
                onClick={() => setFitMode('width')}
              >
                Fit Width
              </button>
              <button
                type="button"
                className={`ghost ${fitMode === 'original' ? 'active-pill' : ''}`}
                onClick={() => setFitMode('original')}
              >
                Original
              </button>
              <button
                type="button"
                className="btn"
                style={{ padding: '.45em 1.05em', fontSize: '0.9em' }}
                onClick={exitFullscreen}
              >
                <Icon name="shrink" />
                Exit
              </button>
            </div>
          </div>

          <div
            ref={fsStageRef}
            className={`fs-stage ${mode === 'single' ? 'fs-single' : ''} ${showHud ? '' : 'hud-off'}`}
            onClick={handleStageClick}
            title={
              mode === 'single'
                ? 'Click left/right edge to change page, or center to hide/show controls'
                : 'Click anywhere to hide/show controls'
            }
          >
            {currentChapter && pages.length > 0 ? (
              mode === 'strip' ? (
                <div className={`fs-strip-wrap fit-${fitMode}`}>
                  {pages.map((p, idx) => (
                    <img
                      key={p.id}
                      src={p.imageUrl}
                      alt={`${currentChapter.title} - Page ${idx + 1}`}
                      loading={idx < 3 ? 'eager' : 'lazy'}
                    />
                  ))}
                  {chapterIndex < manga.chapters.length - 1 ? (
                    <div
                      className="actions center spaced"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        className="btn"
                        onClick={() => changeChapter(chapterIndex + 1)}
                      >
                        Next Chapter: Ch. {manga.chapters[chapterIndex + 1].chapterNumber}
                      </button>
                    </div>
                  ) : null}
                </div>
              ) : (
                <img
                  className={`fs-single-img fit-${fitMode}`}
                  src={pages[pageIndex].imageUrl}
                  alt={`${currentChapter.title} - Page ${pageIndex + 1}`}
                />
              )
            ) : (
              <p className="muted">This chapter has no pages.</p>
            )}
          </div>

          <div className={`fs-hud fs-hud-bottom ${showHud ? '' : 'hidden-hud'}`}>
            <button
              type="button"
              className="ghost"
              disabled={chapterIndex <= 0}
              onClick={() => changeChapter(Math.max(0, chapterIndex - 1))}
            >
              Prev Ch
            </button>

            {mode === 'single' && pages.length > 0 ? (
              <>
                <button
                  type="button"
                  className="ghost"
                  disabled={pageIndex <= 0}
                  onClick={() => setPageIndex((p) => Math.max(0, p - 1))}
                >
                  <Icon name="left" /> Prev Page
                </button>
                <span className="muted" style={{ fontSize: '0.92em' }}>
                  Page {pageIndex + 1} / {pages.length}
                </span>
                <button
                  type="button"
                  className="ghost"
                  disabled={pageIndex >= pages.length - 1}
                  onClick={() => setPageIndex((p) => Math.min(pages.length - 1, p + 1))}
                >
                  Next Page <Icon name="right" />
                </button>
              </>
            ) : (
              <span className="muted" style={{ fontSize: '0.9em' }}>
                {currentChapter
                  ? `Ch. ${currentChapter.chapterNumber} · ${pages.length} ${pages.length === 1 ? 'page' : 'pages'} · Tap page to hide/show controls`
                  : ''}
              </span>
            )}

            <button
              type="button"
              className="ghost"
              disabled={chapterIndex >= manga.chapters.length - 1}
              onClick={() => changeChapter(Math.min(manga.chapters.length - 1, chapterIndex + 1))}
            >
              Next Ch
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
