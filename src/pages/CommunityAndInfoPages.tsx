import React, { useCallback, useEffect, useState } from 'react';
import {
  createForumThread,
  deleteComment,
  deleteForumReply,
  deleteForumThread,
  fetchAnalytics,
  fetchComments,
  fetchForumThread,
  fetchForumThreads,
  login,
  postComment,
  postForumReply,
  signup,
} from '../api';
import { FORUM_CATEGORIES } from '../types';
import type {
  AnalyticsData,
  CommentItem,
  ForumThreadDetail,
  ForumThreadSummary,
  MangaSummary,
  User,
} from '../types';

export function AuthPage({
  user,
  onAuthSuccess,
  onLogout,
  onGoSettings,
}: {
  user: User | null;
  onAuthSuccess: (user: User, message: string) => void;
  onLogout: () => void;
  onGoSettings: () => void;
}) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) {
    return (
      <div className="page page-login">
        <section className="login glass">
          <div className="login-art">
            <img src="/assets/hero.jpg" alt="" />
            <h2>Welcome back, {user.username}.</h2>
          </div>
          <div style={{ padding: '36px', display: 'grid', gap: '16px', alignContent: 'center' }}>
            <h1>Your Account</h1>
            <p className="muted">
              Signed in as <b>{user.username}</b> ({user.email})
            </p>
            <div className="actions">
              <button type="button" className="btn" onClick={onGoSettings}>
                Manage Uploads
              </button>
              <button type="button" className="ghost danger" onClick={onLogout}>
                Log out
              </button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError('');

    if (mode === 'login') {
      if (!identifier.trim()) {
        setError('Enter your email or username.');
        return;
      }
      if (!password) {
        setError('Enter your password.');
        return;
      }
      setBusy(true);
      try {
        const res = await login({ identifier: identifier.trim(), password });
        onAuthSuccess(res.user, `Welcome back, ${res.user.username}!`);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Login failed.');
      } finally {
        setBusy(false);
      }
    } else {
      if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(username.trim())) {
        setError('Username must be 3–30 characters (letters, numbers, _, ., -).');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setError('Enter a valid email address.');
        return;
      }
      if (password.length < 8) {
        setError('Password must be at least 8 characters.');
        return;
      }
      if (password !== confirmPw) {
        setError('Passwords do not match.');
        return;
      }
      setBusy(true);
      try {
        const res = await signup({
          username: username.trim(),
          email: email.trim(),
          password,
        });
        onAuthSuccess(res.user, `Account created! Welcome, ${res.user.username}.`);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Signup failed.');
      } finally {
        setBusy(false);
      }
    }
  }

  return (
    <div className="page page-login">
      <section className="login glass">
        <div className="login-art">
          <img src="/assets/hero.jpg" alt="" />
          <h2>{mode === 'login' ? 'Welcome back, reader.' : 'Join It’s Manga Time.'}</h2>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="auth-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={mode === 'login' ? 'active' : ''}
              onClick={() => {
                setMode('login');
                setError('');
              }}
            >
              Log in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              className={mode === 'signup' ? 'active' : ''}
              onClick={() => {
                setMode('signup');
                setError('');
              }}
            >
              Sign up
            </button>
          </div>

          <h1>{mode === 'login' ? 'Log in' : 'Create account'}</h1>
          <p className="muted">
            {mode === 'login'
              ? 'Sign in with your email or username and password.'
              : 'Create your account to upload manga, manage chapters, like, comment, and post in forums.'}
          </p>

          {mode === 'login' ? (
            <label>
              Email or Username
              <input
                type="text"
                name="identifier"
                placeholder="you@example.com or username"
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />
            </label>
          ) : (
            <>
              <label>
                Username
                <input
                  type="text"
                  name="username"
                  placeholder="mangacreator"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </label>
              <label>
                Email
                <input
                  type="email"
                  name="email"
                  placeholder="you@example.com"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
            </>
          )}

          <label>
            Password
            <span className="pw">
              <input
                type={showPw ? 'text' : 'password'}
                name="pw"
                placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button type="button" onClick={() => setShowPw((s) => !s)}>
                {showPw ? 'Hide' : 'Show'}
              </button>
            </span>
          </label>

          {mode === 'signup' ? (
            <label>
              Confirm password
              <input
                type={showPw ? 'text' : 'password'}
                name="confirmPw"
                placeholder="Re-enter password"
                autoComplete="new-password"
                value={confirmPw}
                onChange={(e) => setConfirmPw(e.target.value)}
              />
            </label>
          ) : null}

          <p className="error" role="alert">
            {error}
          </p>

          <button className="btn" type="submit" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}
          </button>
        </form>
      </section>
    </div>
  );
}

export function CommentsPage({
  mangaList,
  user,
  onGoUpload,
  onGoLogin,
  onToast,
  onLibraryChanged,
}: {
  mangaList: MangaSummary[];
  user: User | null;
  onGoUpload: () => void;
  onGoLogin: () => void;
  onToast: (msg: string) => void;
  onLibraryChanged: () => void;
}) {
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMangaId, setSelectedMangaId] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchComments();
      setComments(list);
    } catch {
      setComments([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!selectedMangaId && mangaList.length > 0) {
      setSelectedMangaId(mangaList[0].id);
    }
  }, [mangaList, selectedMangaId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedMangaId || !text.trim() || busy) return;
    setBusy(true);
    try {
      const created = await postComment(selectedMangaId, text.trim());
      setComments((prev) => [created, ...prev]);
      setText('');
      onLibraryChanged();
      onToast('Comment posted.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not post comment.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteComment(id);
      setComments((prev) => prev.filter((c) => c.id !== id));
      onLibraryChanged();
      onToast('Comment deleted.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not delete comment.');
    }
  }

  if (mangaList.length === 0) {
    return (
      <div className="page page-comments">
        <div className="head">
          <h1>Comments</h1>
          <p>Community comments on published manga.</p>
        </div>
        <div className="glass empty">
          <h2>No publish yet</h2>
          <p>Upload a manga to start commenting.</p>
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
      </div>
    );
  }

  return (
    <div className="page page-comments">
      <div className="head">
        <h1>Comments</h1>
        <p>Live reader comments stored in the database.</p>
      </div>

      {user ? (
        <form className="glass composer" onSubmit={handleSubmit}>
          <select
            aria-label="Manga"
            value={selectedMangaId}
            onChange={(e) => setSelectedMangaId(e.target.value)}
          >
            {mangaList.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title}
              </option>
            ))}
          </select>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={500}
            placeholder="Write a comment…"
            aria-label="Write a comment"
          />
          <button type="submit" className="btn" disabled={busy || !text.trim()}>
            Post
          </button>
        </form>
      ) : (
        <div className="glass item" style={{ maxWidth: '880px', marginBottom: '18px' }}>
          <div className="actions" style={{ justifyContent: 'space-between' }}>
            <span className="muted">Log in to post comments on manga.</span>
            <button type="button" className="btn" onClick={onGoLogin}>
              Log in
            </button>
          </div>
        </div>
      )}

      <div className="list">
        {loading ? (
          <div className="glass item muted">Loading comments…</div>
        ) : comments.length === 0 ? (
          <div className="glass item">No comments yet.</div>
        ) : (
          comments.map((c) => (
            <div key={c.id} className="glass item comment">
              <i>{c.username[0]}</i>
              <div className="comment-body">
                <div className="actions" style={{ justifyContent: 'space-between' }}>
                  <div>
                    <b>{c.username}</b> <small>on {c.mangaTitle}</small>
                  </div>
                  {user?.id === c.userId ? (
                    <button
                      type="button"
                      className="ghost danger"
                      style={{ padding: '2px 10px', fontSize: '12px' }}
                      onClick={() => handleDelete(c.id)}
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
    </div>
  );
}

export function ForumsPage({
  user,
  onGoLogin,
  onToast,
}: {
  user: User | null;
  onGoLogin: () => void;
  onToast: (msg: string) => void;
}) {
  const [threads, setThreads] = useState<ForumThreadSummary[]>([]);
  const [selectedThread, setSelectedThread] = useState<ForumThreadDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('All');

  // New thread form
  const [showComposer, setShowComposer] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<string>(FORUM_CATEGORIES[0]);
  const [busy, setBusy] = useState(false);

  // Reply form
  const [replyText, setReplyText] = useState('');
  const [replyBusy, setReplyBusy] = useState(false);

  const loadThreads = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchForumThreads();
      setThreads(list);
    } catch {
      setThreads([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadThreads();
  }, [loadThreads]);

  async function openThread(id: string) {
    try {
      const detail = await fetchForumThread(id);
      setSelectedThread(detail);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not load thread.');
    }
  }

  async function handleCreateThread(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !body.trim() || busy) return;
    setBusy(true);
    try {
      const created = await createForumThread({
        title: title.trim(),
        body: body.trim(),
        category,
      });
      setThreads((prev) => [created, ...prev]);
      setTitle('');
      setBody('');
      setShowComposer(false);
      onToast('Thread published!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not create thread.');
    } finally {
      setBusy(false);
    }
  }

  async function handleReply(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedThread || !replyText.trim() || replyBusy) return;
    setReplyBusy(true);
    try {
      const reply = await postForumReply(selectedThread.id, replyText.trim());
      setSelectedThread((prev) => (prev ? { ...prev, replies: [...prev.replies, reply] } : prev));
      setThreads((prev) =>
        prev.map((t) =>
          t.id === selectedThread.id ? { ...t, repliesCount: t.repliesCount + 1 } : t
        )
      );
      setReplyText('');
      onToast('Reply posted.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not post reply.');
    } finally {
      setReplyBusy(false);
    }
  }

  async function handleDeleteThread(id: string) {
    try {
      await deleteForumThread(id);
      setThreads((prev) => prev.filter((t) => t.id !== id));
      if (selectedThread?.id === id) setSelectedThread(null);
      onToast('Thread deleted.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not delete thread.');
    }
  }

  async function handleDeleteReply(replyId: string) {
    if (!selectedThread) return;
    try {
      await deleteForumReply(replyId);
      setSelectedThread((prev) =>
        prev ? { ...prev, replies: prev.replies.filter((r) => r.id !== replyId) } : prev
      );
      setThreads((prev) =>
        prev.map((t) =>
          t.id === selectedThread.id
            ? { ...t, repliesCount: Math.max(0, t.repliesCount - 1) }
            : t
        )
      );
      onToast('Reply deleted.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not delete reply.');
    }
  }

  if (selectedThread) {
    return (
      <div className="page page-forums">
        <div className="head">
          <div className="actions" style={{ marginBottom: '10px' }}>
            <button type="button" className="ghost" onClick={() => setSelectedThread(null)}>
              Back to Forums
            </button>
            {user?.id === selectedThread.userId ? (
              <button
                type="button"
                className="ghost danger"
                onClick={() => handleDeleteThread(selectedThread.id)}
              >
                Delete thread
              </button>
            ) : null}
          </div>
          <h1>{selectedThread.title}</h1>
          <p>
            {selectedThread.category} · Started by {selectedThread.username} on{' '}
            {new Date(selectedThread.createdAt).toLocaleDateString()}
          </p>
        </div>

        <div className="list">
          <div className="glass item">
            <p style={{ whiteSpace: 'pre-line', lineHeight: 1.6 }}>{selectedThread.body}</p>
          </div>

          <h2 className="sub">Replies ({selectedThread.replies.length})</h2>

          {user ? (
            <form className="glass composer" onSubmit={handleReply}>
              <input
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                maxLength={1500}
                placeholder="Write a reply…"
                aria-label="Write a reply"
              />
              <button type="submit" className="btn" disabled={replyBusy || !replyText.trim()}>
                Reply
              </button>
            </form>
          ) : (
            <div className="glass item">
              <div className="actions" style={{ justifyContent: 'space-between' }}>
                <span className="muted">Log in to reply to this discussion.</span>
                <button type="button" className="btn" onClick={onGoLogin}>
                  Log in
                </button>
              </div>
            </div>
          )}

          {selectedThread.replies.length === 0 ? (
            <div className="glass item muted">No replies yet.</div>
          ) : (
            selectedThread.replies.map((r) => (
              <div key={r.id} className="glass item comment">
                <i>{r.username[0]}</i>
                <div className="comment-body">
                  <div className="actions" style={{ justifyContent: 'space-between' }}>
                    <div>
                      <b>{r.username}</b>{' '}
                      <small>{new Date(r.createdAt).toLocaleDateString()}</small>
                    </div>
                    {user?.id === r.userId ? (
                      <button
                        type="button"
                        className="ghost danger"
                        style={{ padding: '2px 10px', fontSize: '12px' }}
                        onClick={() => handleDeleteReply(r.id)}
                      >
                        Delete
                      </button>
                    ) : null}
                  </div>
                  <p style={{ marginTop: '4px', whiteSpace: 'pre-line' }}>{r.body}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  const visibleThreads =
    categoryFilter === 'All'
      ? threads
      : threads.filter((t) => t.category === categoryFilter);

  return (
    <div className="page page-forums">
      <div className="head">
        <h1>Forums</h1>
        <p>Community discussions, release announcements, and creator tips.</p>
      </div>

      <div className="actions spaced">
        {user ? (
          <button
            type="button"
            className="btn"
            onClick={() => setShowComposer((s) => !s)}
          >
            {showComposer ? 'Close Composer' : 'New Thread'}
          </button>
        ) : (
          <button type="button" className="btn" onClick={onGoLogin}>
            Log in to Start a Thread
          </button>
        )}

        <button
          type="button"
          className={`ghost ${categoryFilter === 'All' ? 'active-pill' : ''}`}
          onClick={() => setCategoryFilter('All')}
        >
          All
        </button>
        {FORUM_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            className={`ghost ${categoryFilter === cat ? 'active-pill' : ''}`}
            onClick={() => setCategoryFilter(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      {showComposer && user ? (
        <form
          className="glass upload"
          style={{ marginBottom: '20px' }}
          onSubmit={handleCreateThread}
        >
          <h2>Start a discussion</h2>
          <div className="upload-grid-2">
            <label>
              Thread title
              <input
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="What would you like to discuss?"
              />
            </label>
            <label>
              Category
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                {FORUM_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Message
            <textarea
              rows={4}
              maxLength={2000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Share your thoughts, chapter updates, or tips…"
            />
          </label>
          <div className="actions">
            <button
              type="submit"
              className="btn"
              disabled={busy || !title.trim() || !body.trim()}
            >
              {busy ? 'Publishing…' : 'Publish Thread'}
            </button>
            <button type="button" className="ghost" onClick={() => setShowComposer(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      <div className="list">
        {loading ? (
          <div className="glass item muted">Loading discussions…</div>
        ) : visibleThreads.length === 0 ? (
          <div className="glass item">No threads yet. Start the first discussion!</div>
        ) : (
          visibleThreads.map((t) => (
            <button
              key={t.id}
              type="button"
              className="glass item thread"
              onClick={() => openThread(t.id)}
            >
              <small>{t.category}</small>
              <b>{t.title}</b>
              <p className="muted" style={{ fontSize: '0.92em' }}>
                {t.body.length > 140 ? `${t.body.slice(0, 140)}…` : t.body}
              </p>
              <span>
                <span>by {t.username}</span>
                <span>·</span>
                <span>
                  {t.repliesCount} {t.repliesCount === 1 ? 'reply' : 'replies'}
                </span>
                <span>·</span>
                <span>{new Date(t.createdAt).toLocaleDateString()}</span>
              </span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}

export function AnalyticsPage({
  user,
  onGoUpload,
}: {
  user: User | null;
  onGoUpload: () => void;
}) {
  const [scope, setScope] = useState<'all' | 'mine'>('all');
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const activeScope = scope === 'mine' && user ? 'mine' : 'all';
    let mounted = true;
    setLoading(true);
    fetchAnalytics(activeScope)
      .then((res) => {
        if (mounted) setData(res);
      })
      .catch(() => {
        if (mounted) setData(null);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [scope, user]);

  const totals = data?.totals ?? {
    mangaCount: 0,
    chapterCount: 0,
    pageCount: 0,
    likes: 0,
    comments: 0,
    views: 0,
  };
  const top = data?.topByViews ?? [];
  const maxViews = Math.max(1, ...top.map((t) => t.views));

  return (
    <div className="page page-analytics">
      <div className="head">
        <h1>Analytics</h1>
        <p>Live platform and creator metrics from the database.</p>
      </div>

      {user ? (
        <div className="actions spaced">
          <button
            type="button"
            className={`ghost ${scope === 'all' ? 'active-pill' : ''}`}
            onClick={() => setScope('all')}
          >
            All Published
          </button>
          <button
            type="button"
            className={`ghost ${scope === 'mine' ? 'active-pill' : ''}`}
            onClick={() => setScope('mine')}
          >
            My Uploads ({user.username})
          </button>
        </div>
      ) : null}

      <div className="tiles">
        <div className="glass tile">
          <span>Likes</span>
          <b>{totals.likes.toLocaleString('en-IN')}</b>
        </div>
        <div className="glass tile">
          <span>Comments</span>
          <b>{totals.comments.toLocaleString('en-IN')}</b>
        </div>
        <div className="glass tile">
          <span>Views</span>
          <b>{totals.views.toLocaleString('en-IN')}</b>
        </div>
      </div>

      {loading ? (
        <div className="glass empty">
          <p className="muted">Loading analytics…</p>
        </div>
      ) : totals.mangaCount > 0 ? (
        <div className="glass bars">
          <h2>
            Views by title ({totals.mangaCount} manga, {totals.chapterCount}{' '}
            {totals.chapterCount === 1 ? 'chapter' : 'chapters'}, {totals.pageCount} pages)
          </h2>
          {top.map((m) => (
            <div className="bar-row" key={m.id}>
              <span>{m.title}</span>
              <i style={{ width: `${Math.max(4, (m.views / maxViews) * 100)}%` }} />
              <em>{m.views}</em>
            </div>
          ))}
        </div>
      ) : (
        <div className="glass empty">
          <h2>No publish yet</h2>
          <p>Figures appear after your first upload.</p>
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

export function HelpPage({ onOpenBot }: { onOpenBot: () => void }) {
  const faqs = [
    [
      'How do I upload manga?',
      'Create an account or log in via Log In, open Settings, fill in your title, author, genre, cover (optional), and Chapter 1 page images, then press Publish (or Save Draft).',
    ],
    [
      'How do I add more chapters to my manga?',
      'Open Settings, find your manga under Your uploads, click Chapters, enter the chapter number and title, select all page images, and click Add chapter.',
    ],
    [
      'Which files can I upload?',
      'JPG, PNG, WEBP, or GIF images (up to 10 MB per image and 120 pages per chapter). Pages are automatically ordered naturally by filename. PDF and CBZ archives are not supported directly.',
    ],
    [
      'Who can see my uploads?',
      'Published manga are stored in the server database and visible to all readers in Manga, Search, and TOP 20 of this month. Drafts remain private to your account until you publish them.',
    ],
    [
      'How do accounts work?',
      'Use Sign Up with a username, email, and password (8+ characters). You can log in using either your email or username plus password.',
    ],
  ];

  return (
    <div className="page page-help">
      <div className="head">
        <h1>Help Centre</h1>
        <p>Quick answers and step-by-step upload help.</p>
      </div>

      <div className="actions spaced">
        <button type="button" className="btn" onClick={onOpenBot}>
          Ask Upload Guide Bot
        </button>
      </div>

      <div className="list">
        {faqs.map(([q, a]) => (
          <details key={q} className="glass item">
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
    </div>
  );
}

export function AboutPage() {
  return (
    <div className="page page-about">
      <div className="head">
        <h1>About Us</h1>
        <p>A home for manga lovers.</p>
      </div>
      <div className="glass item about" style={{ maxWidth: '880px' }}>
        <p>
          It&apos;s Manga Time is a full-stack manga uploading and reading platform built for
          discovering, publishing, and sharing manga with the community.
        </p>
        <dl>
          <dt>Concept idea and UI design</dt>
          <dd>Ishant Saini</dd>
          <dt>Developer, coder and publisher</dt>
          <dd>Ansh Pawar</dd>
        </dl>
      </div>
    </div>
  );
}
