import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  addChapter,
  createManga,
  deleteAllMyManga,
  deleteChapter,
  deleteManga,
  fetchMangaDetail,
  fetchMangaList,
  updateChapter,
  updateManga,
  updateMangaStatus,
} from '../api';
import { GENRES } from '../types';
import type { Chapter, MangaDetail, MangaSummary, User } from '../types';
import { Icon } from '../components/Icons';

export function SettingsStudioPage({
  user,
  onToast,
  onLibraryChanged,
  onRead,
  onGoLogin,
  onRequestConfirm,
}: {
  user: User | null;
  onToast: (msg: string) => void;
  onLibraryChanged: () => void;
  onRead: (id: string) => void;
  onGoLogin: () => void;
  onRequestConfirm: (opts: {
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void> | void;
  }) => void;
}) {
  const [myManga, setMyManga] = useState<MangaSummary[]>([]);
  const [loadingMine, setLoadingMine] = useState(false);

  // Manga upload / edit form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [genre, setGenre] = useState<string>(GENRES[0]);
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<'published' | 'draft'>('published');
  const [chapterNumber, setChapterNumber] = useState('1');
  const [chapterTitle, setChapterTitle] = useState('Chapter 1');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [pageFiles, setPageFiles] = useState<File[]>([]);
  const [formErr, setFormErr] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const pagesInputRef = useRef<HTMLInputElement | null>(null);

  // Chapter manager state
  const [managingManga, setManagingManga] = useState<MangaDetail | null>(null);
  const [loadingChapters, setLoadingChapters] = useState(false);
  const [editingChapter, setEditingChapter] = useState<Chapter | null>(null);
  const [chNumInput, setChNumInput] = useState('2');
  const [chTitleInput, setChTitleInput] = useState('');
  const [chFiles, setChFiles] = useState<File[]>([]);
  const [chErr, setChErr] = useState('');
  const [chBusy, setChBusy] = useState(false);
  const chFilesInputRef = useRef<HTMLInputElement | null>(null);

  const loadMine = useCallback(async () => {
    if (!user) {
      setMyManga([]);
      return;
    }
    setLoadingMine(true);
    try {
      const list = await fetchMangaList({ mine: true });
      setMyManga(list);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load your uploads.');
    } finally {
      setLoadingMine(false);
    }
  }, [user, onToast]);

  useEffect(() => {
    loadMine();
  }, [loadMine]);

  function resetMangaForm() {
    setEditingId(null);
    setTitle('');
    setAuthor(user?.username ?? '');
    setGenre(GENRES[0]);
    setDescription('');
    setStatus('published');
    setChapterNumber('1');
    setChapterTitle('Chapter 1');
    setCoverFile(null);
    setPageFiles([]);
    setFormErr('');
    if (coverInputRef.current) coverInputRef.current.value = '';
    if (pagesInputRef.current) pagesInputRef.current.value = '';
  }

  useEffect(() => {
    if (user && !editingId && !author) {
      setAuthor(user.username);
    }
  }, [user, editingId, author]);

  function startEditManga(m: MangaSummary) {
    setEditingId(m.id);
    setTitle(m.title);
    setAuthor(m.author);
    setGenre(m.genre);
    setDescription(m.description);
    setStatus(m.status);
    setCoverFile(null);
    setPageFiles([]);
    setFormErr('');
    if (coverInputRef.current) coverInputRef.current.value = '';
    if (pagesInputRef.current) pagesInputRef.current.value = '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function openChapterManager(mangaId: string) {
    if (managingManga?.id === mangaId) {
      setManagingManga(null);
      setEditingChapter(null);
      return;
    }
    setLoadingChapters(true);
    setChErr('');
    setEditingChapter(null);
    try {
      const detail = await fetchMangaDetail(mangaId);
      setManagingManga(detail);
      const nextNum =
        detail.chapters.length > 0
          ? Math.floor(Math.max(...detail.chapters.map((c) => c.chapterNumber))) + 1
          : 1;
      setChNumInput(String(nextNum));
      setChTitleInput(`Chapter ${nextNum}`);
      setChFiles([]);
      if (chFilesInputRef.current) chFilesInputRef.current.value = '';
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not load chapters.');
    } finally {
      setLoadingChapters(false);
    }
  }

  async function handleMangaSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setFormErr('');

    const cleanTitle = title.trim();
    const cleanAuthor = author.trim();
    if (!cleanTitle) {
      setFormErr('Enter a title.');
      return;
    }
    if (!cleanAuthor) {
      setFormErr('Enter the author name.');
      return;
    }
    if (!editingId && pageFiles.length === 0) {
      setFormErr('Choose at least one page image for Chapter 1.');
      return;
    }

    const fd = new FormData();
    fd.append('title', cleanTitle);
    fd.append('author', cleanAuthor);
    fd.append('genre', genre);
    fd.append('description', description.trim());
    fd.append('status', status);
    if (coverFile) fd.append('cover', coverFile);

    if (!editingId) {
      fd.append('chapterNumber', chapterNumber.trim() || '1');
      fd.append('chapterTitle', chapterTitle.trim() || 'Chapter 1');
      const sorted = [...pageFiles].sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true })
      );
      sorted.forEach((f) => fd.append('pages', f));
    }

    setSubmitting(true);
    try {
      if (editingId) {
        const updated = await updateManga(editingId, fd);
        if (managingManga?.id === updated.id) setManagingManga(updated);
        onToast('Changes saved.');
      } else {
        await createManga(fd);
        onToast(
          status === 'published'
            ? 'Published! Find it in Manga and Top 20.'
            : 'Saved as draft. Publish it anytime from Your uploads.'
        );
      }
      resetMangaForm();
      await loadMine();
      onLibraryChanged();
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleStatus(m: MangaSummary) {
    const nextStatus = m.status === 'published' ? 'draft' : 'published';
    try {
      const updated = await updateMangaStatus(m.id, nextStatus);
      if (managingManga?.id === updated.id) setManagingManga(updated);
      await loadMine();
      onLibraryChanged();
      onToast(
        nextStatus === 'published'
          ? `“${m.title}” is now published!`
          : `“${m.title}” moved to drafts.`
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update status.');
    }
  }

  function handleDeleteManga(m: MangaSummary) {
    onRequestConfirm({
      title: 'Delete manga?',
      message: `Delete “${m.title}” along with all its chapters, pages, likes, and comments? This cannot be undone.`,
      confirmLabel: 'Delete permanently',
      onConfirm: async () => {
        try {
          await deleteManga(m.id);
          if (editingId === m.id) resetMangaForm();
          if (managingManga?.id === m.id) setManagingManga(null);
          await loadMine();
          onLibraryChanged();
          onToast('Manga deleted.');
        } catch (err) {
          onToast(err instanceof Error ? err.message : 'Could not delete manga.');
        }
      },
    });
  }

  function handleClearAll() {
    onRequestConfirm({
      title: 'Delete all your uploads?',
      message: 'This will permanently delete all manga and chapters uploaded by your account. This cannot be undone.',
      confirmLabel: 'Delete all',
      onConfirm: async () => {
        try {
          await deleteAllMyManga();
          resetMangaForm();
          setManagingManga(null);
          await loadMine();
          onLibraryChanged();
          onToast('All your uploads were deleted.');
        } catch (err) {
          onToast(err instanceof Error ? err.message : 'Could not delete uploads.');
        }
      },
    });
  }

  async function handleChapterSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!managingManga || chBusy) return;
    setChErr('');

    if (!editingChapter && chFiles.length === 0) {
      setChErr('Choose at least one page image for this chapter.');
      return;
    }

    const fd = new FormData();
    fd.append('chapterNumber', chNumInput.trim() || '1');
    fd.append('title', chTitleInput.trim() || `Chapter ${chNumInput.trim() || '1'}`);
    const sorted = [...chFiles].sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true })
    );
    sorted.forEach((f) => fd.append('pages', f));

    setChBusy(true);
    try {
      const updated = editingChapter
        ? await updateChapter(editingChapter.id, fd)
        : await addChapter(managingManga.id, fd);

      setManagingManga(updated);
      setEditingChapter(null);
      const nextNum =
        updated.chapters.length > 0
          ? Math.floor(Math.max(...updated.chapters.map((c) => c.chapterNumber))) + 1
          : 1;
      setChNumInput(String(nextNum));
      setChTitleInput(`Chapter ${nextNum}`);
      setChFiles([]);
      if (chFilesInputRef.current) chFilesInputRef.current.value = '';
      await loadMine();
      onLibraryChanged();
      onToast(editingChapter ? 'Chapter updated.' : 'Chapter added!');
    } catch (err) {
      setChErr(err instanceof Error ? err.message : 'Could not save chapter.');
    } finally {
      setChBusy(false);
    }
  }

  function handleDeleteChapter(ch: Chapter) {
    onRequestConfirm({
      title: 'Delete chapter?',
      message: `Delete “${ch.title}” (${ch.pages.length} pages)? This cannot be undone.`,
      confirmLabel: 'Delete chapter',
      onConfirm: async () => {
        try {
          const updated = await deleteChapter(ch.id);
          setManagingManga(updated);
          if (editingChapter?.id === ch.id) setEditingChapter(null);
          await loadMine();
          onLibraryChanged();
          onToast('Chapter deleted.');
        } catch (err) {
          onToast(err instanceof Error ? err.message : 'Could not delete chapter.');
        }
      },
    });
  }

  if (!user) {
    return (
      <div className="page page-settings">
        <div className="head">
          <h1>Settings</h1>
          <p>Upload and manage your manga and chapters.</p>
        </div>
        <div className="glass empty">
          <h2>Account required to upload</h2>
          <p className="muted">
            Log in or create an account with your email/username and password to upload manga,
            manage chapters, edit covers, and publish to the library.
          </p>
          <a
            className="btn"
            href="#login"
            onClick={(e) => {
              e.preventDefault();
              onGoLogin();
            }}
          >
            Log in / Sign up
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="page page-settings">
      <div className="head">
        <h1>Settings</h1>
        <p>Upload and manage your manga, chapters, and publishing status.</p>
      </div>

      <form className="glass upload" onSubmit={handleMangaSubmit} noValidate>
        <h2>
          {editingId
            ? 'Edit manga details'
            : myManga.length > 0
            ? 'Upload manga'
            : 'Upload your first manga'}
        </h2>

        <div className="upload-grid-2">
          <label>
            Title
            <input
              name="title"
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Crimson Blade"
            />
          </label>
          <label>
            Author
            <input
              name="author"
              maxLength={60}
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="Creator name"
            />
          </label>
        </div>

        <div className="upload-grid-2">
          <label>
            Genre
            <select name="genre" value={genre} onChange={(e) => setGenre(e.target.value)}>
              {GENRES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </label>
          <label>
            Visibility
            <select
              name="status"
              value={status}
              onChange={(e) => setStatus(e.target.value === 'draft' ? 'draft' : 'published')}
            >
              <option value="published">Published (visible in Library &amp; Top 20)</option>
              <option value="draft">Draft (private until published)</option>
            </select>
          </label>
        </div>

        <label>
          Description (optional)
          <textarea
            name="desc"
            maxLength={500}
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief synopsis of your manga…"
          />
        </label>

        <label>
          Cover image {editingId ? '(leave empty to keep current cover)' : '(optional, first page is used if empty)'}
          <input
            ref={coverInputRef}
            type="file"
            name="cover"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={(e) => setCoverFile(e.target.files?.[0] ?? null)}
          />
        </label>

        {!editingId ? (
          <>
            <div className="upload-grid-2">
              <label>
                First chapter number
                <input
                  type="number"
                  min="0.1"
                  step="0.5"
                  value={chapterNumber}
                  onChange={(e) => setChapterNumber(e.target.value)}
                />
              </label>
              <label>
                First chapter title
                <input
                  maxLength={100}
                  value={chapterTitle}
                  onChange={(e) => setChapterTitle(e.target.value)}
                  placeholder="Chapter 1"
                />
              </label>
            </div>
            <label>
              Chapter 1 pages (select all page images, ordered naturally by file name)
              <input
                ref={pagesInputRef}
                type="file"
                name="pages"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                onChange={(e) => setPageFiles(Array.from(e.target.files ?? []))}
              />
            </label>
            {pageFiles.length > 0 ? (
              <p className="muted">
                {pageFiles.length} {pageFiles.length === 1 ? 'page' : 'pages'} selected (sorted by
                filename)
              </p>
            ) : null}
          </>
        ) : (
          <p className="muted">
            To add, edit, or replace chapter pages, use the “Chapters” button on this manga below.
          </p>
        )}

        <p className="error" role="alert">
          {formErr}
        </p>

        <div className="actions">
          <button className="btn" type="submit" disabled={submitting}>
            {submitting
              ? 'Uploading…'
              : editingId
              ? 'Save changes'
              : status === 'published'
              ? 'Publish'
              : 'Save Draft'}
          </button>
          {editingId ? (
            <button type="button" className="ghost" onClick={resetMangaForm}>
              Cancel
            </button>
          ) : null}
        </div>
      </form>

      <p className="muted note">
        Signed in as <b>{user.username}</b>. All uploads, covers, chapters, and pages are saved
        persistently in the server database.
      </p>

      <h2 className="sub">Your uploads</h2>

      {loadingMine ? (
        <div className="list">
          <div className="glass item muted">Loading your uploads…</div>
        </div>
      ) : myManga.length === 0 ? (
        <div className="list">
          <div className="glass item">No publish yet.</div>
        </div>
      ) : (
        <>
          <div className="list">
            {myManga.map((x) => (
              <div key={x.id} className="glass item">
                <div className="mine">
                  <img src={x.coverUrl} alt={`Cover of ${x.title}`} />
                  <div className="mine-info">
                    <div className="actions">
                      <b>{x.title}</b>
                      <span className={`status-tag ${x.status}`}>{x.status}</span>
                    </div>
                    <small className="muted">
                      {x.author} · {x.genre} · {x.chaptersCount}{' '}
                      {x.chaptersCount === 1 ? 'chapter' : 'chapters'} · {x.pagesCount}{' '}
                      {x.pagesCount === 1 ? 'page' : 'pages'} · {x.views} views
                    </small>
                  </div>
                  <div className="actions">
                    <a
                      className="ghost"
                      href={`#read/${x.id}`}
                      onClick={(e) => {
                        e.preventDefault();
                        onRead(x.id);
                      }}
                    >
                      Read now
                    </a>
                    <button
                      type="button"
                      className={`ghost ${managingManga?.id === x.id ? 'active-pill' : ''}`}
                      onClick={() => openChapterManager(x.id)}
                    >
                      <Icon name="layers" />
                      Chapters
                    </button>
                    <button
                      type="button"
                      className="ghost"
                      onClick={() => handleToggleStatus(x)}
                    >
                      {x.status === 'published' ? 'Move to Draft' : 'Publish'}
                    </button>
                    <button type="button" className="ghost" onClick={() => startEditManga(x)}>
                      Edit
                    </button>
                    <button
                      type="button"
                      className="ghost danger"
                      onClick={() => handleDeleteManga(x)}
                    >
                      Delete
                    </button>
                  </div>
                </div>

                {managingManga?.id === x.id ? (
                  <div className="chapter-panel">
                    <div className="actions" style={{ justifyContent: 'space-between' }}>
                      <h3>Chapters for “{managingManga.title}”</h3>
                      <button
                        type="button"
                        className="ghost"
                        onClick={() => {
                          setManagingManga(null);
                          setEditingChapter(null);
                        }}
                      >
                        Close
                      </button>
                    </div>

                    {loadingChapters ? (
                      <p className="muted">Loading chapters…</p>
                    ) : (
                      <>
                        {managingManga.chapters.map((ch) => (
                          <div key={ch.id} className="chapter-row">
                            <div>
                              <b>
                                Ch. {ch.chapterNumber}: {ch.title}
                              </b>
                              <div className="muted" style={{ fontSize: '0.88em' }}>
                                {ch.pages.length} {ch.pages.length === 1 ? 'page' : 'pages'}
                              </div>
                            </div>
                            <div className="actions">
                              <button
                                type="button"
                                className="ghost"
                                onClick={() => {
                                  setEditingChapter(ch);
                                  setChNumInput(String(ch.chapterNumber));
                                  setChTitleInput(ch.title);
                                  setChFiles([]);
                                  setChErr('');
                                  if (chFilesInputRef.current) chFilesInputRef.current.value = '';
                                }}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="ghost danger"
                                onClick={() => handleDeleteChapter(ch)}
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        ))}

                        <form className="upload" style={{ padding: '12px 0 0' }} onSubmit={handleChapterSubmit}>
                          <h4>
                            {editingChapter
                              ? `Edit Chapter ${editingChapter.chapterNumber}`
                              : 'Add a new chapter'}
                          </h4>
                          <div className="upload-grid-2">
                            <label>
                              Chapter number
                              <input
                                type="number"
                                min="0.1"
                                step="0.5"
                                value={chNumInput}
                                onChange={(e) => setChNumInput(e.target.value)}
                              />
                            </label>
                            <label>
                              Chapter title
                              <input
                                maxLength={100}
                                value={chTitleInput}
                                onChange={(e) => setChTitleInput(e.target.value)}
                                placeholder="e.g. Chapter 2: Awakening"
                              />
                            </label>
                          </div>
                          <label>
                            {editingChapter
                              ? 'Replace chapter pages (optional — leave empty to keep current pages)'
                              : 'Chapter page images (JPG, PNG, WEBP, or GIF)'}
                            <input
                              ref={chFilesInputRef}
                              type="file"
                              accept="image/jpeg,image/png,image/webp,image/gif"
                              multiple
                              onChange={(e) => setChFiles(Array.from(e.target.files ?? []))}
                            />
                          </label>
                          {chFiles.length > 0 ? (
                            <p className="muted">
                              {chFiles.length} {chFiles.length === 1 ? 'page' : 'pages'} selected
                            </p>
                          ) : null}
                          <p className="error" role="alert">
                            {chErr}
                          </p>
                          <div className="actions">
                            <button type="submit" className="btn" disabled={chBusy}>
                              {chBusy
                                ? 'Saving…'
                                : editingChapter
                                ? 'Save chapter'
                                : 'Add chapter'}
                            </button>
                            {editingChapter ? (
                              <button
                                type="button"
                                className="ghost"
                                onClick={() => {
                                  setEditingChapter(null);
                                  const nextNum =
                                    Math.floor(
                                      Math.max(...managingManga.chapters.map((c) => c.chapterNumber))
                                    ) + 1;
                                  setChNumInput(String(nextNum));
                                  setChTitleInput(`Chapter ${nextNum}`);
                                  setChFiles([]);
                                  if (chFilesInputRef.current) chFilesInputRef.current.value = '';
                                }}
                              >
                                Cancel edit
                              </button>
                            ) : null}
                          </div>
                        </form>
                      </>
                    )}
                  </div>
                ) : null}
              </div>
            ))}
          </div>

          <div className="actions spaced">
            <button type="button" className="ghost danger" onClick={handleClearAll}>
              Delete all uploads
            </button>
          </div>
        </>
      )}
    </div>
  );
}
