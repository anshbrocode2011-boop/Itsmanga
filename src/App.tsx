import React, { useCallback, useEffect, useRef, useState } from 'react';
import { fetchMangaList, logout, toggleMangaLike } from './api';
import type { MangaSummary, RouteName, User } from './types';
import { Icon } from './components/Icons';
import type { IconName } from './components/Icons';
import { ConfirmModal, MangaPreviewModal } from './components/MangaCard';
import { UploadGuideBot } from './components/UploadGuideBot';
import { DashboardPage } from './pages/DashboardPage';
import { MangaLibraryPage, SearchPage } from './pages/LibraryAndSearchPages';
import { SettingsStudioPage } from './pages/SettingsStudioPage';
import { ReaderPage } from './pages/ReaderPage';
import {
  AboutPage,
  AnalyticsPage,
  AuthPage,
  CommentsPage,
  ForumsPage,
  HelpPage,
} from './pages/CommunityAndInfoPages';

const SIDEBAR_NAV: Array<{ route: RouteName; label: string; icon: IconName }> = [
  { route: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { route: 'manga', label: 'Manga', icon: 'book' },
  { route: 'settings', label: 'Settings', icon: 'settings' },
  { route: 'login', label: 'Log In', icon: 'lock' },
  { route: 'analytics', label: 'Analytics', icon: 'chart' },
  { route: 'forums', label: 'Forums', icon: 'chat' },
  { route: 'help', label: 'Help Centre', icon: 'help' },
  { route: 'about', label: 'About Us', icon: 'info' },
];

const TOP_NAV: Array<{ route: RouteName; label: string }> = [
  { route: 'dashboard', label: 'Home' },
  { route: 'manga', label: 'Manga' },
  { route: 'comments', label: 'Comments' },
  { route: 'forums', label: 'Forums' },
  { route: 'help', label: 'Help' },
];

const VALID_ROUTES = new Set<RouteName>([
  'dashboard',
  'manga',
  'search',
  'settings',
  'read',
  'login',
  'comments',
  'forums',
  'analytics',
  'help',
  'about',
]);

function parseHash(): { route: RouteName; param: string } {
  const raw = window.location.hash.replace(/^#/, '');
  const [r, param = ''] = raw.split('/');
  if (VALID_ROUTES.has(r as RouteName)) {
    return { route: r as RouteName, param };
  }
  return { route: 'dashboard', param: '' };
}

export default function App() {
  const [{ route, param }, setLocation] = useState(parseHash);
  const [user, setUser] = useState<User | null>(null);
  const [mangaList, setMangaList] = useState<MangaSummary[]>([]);
  const [topMonthManga, setTopMonthManga] = useState<MangaSummary[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [modalManga, setModalManga] = useState<MangaSummary | null>(null);
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void> | void;
  } | null>(null);
  const [botOpen, setBotOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);

  const toastTimerRef = useRef<number | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastVisible(false), 2800);
  }, []);

  const navigate = useCallback((nextRoute: RouteName, nextParam = '') => {
    const hash = nextParam ? `#${nextRoute}/${nextParam}` : `#${nextRoute}`;
    if (window.location.hash !== hash) {
      window.location.hash = hash;
    } else {
      setLocation({ route: nextRoute, param: nextParam });
    }
    setMenuOpen(false);
    setModalManga(null);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  useEffect(() => {
    function onHashChange() {
      const parsed = parseHash();
      setLocation(parsed);
      setMenuOpen(false);
      setModalManga(null);
      if (parsed.route !== 'search') {
        setSearchQuery('');
      }
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    document.body.classList.toggle('menu-open', menuOpen);
    return () => document.body.classList.remove('menu-open');
  }, [menuOpen]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setModalManga(null);
        setConfirmState(null);
        setMenuOpen(false);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const loadLibrary = useCallback(async () => {
    setLoadingLibrary(true);
    try {
      const [all, top] = await Promise.all([
        fetchMangaList(),
        fetchMangaList({ topMonth: true }),
      ]);
      setMangaList(all);
      setTopMonthManga(top);
    } catch {
      // Keep previous list on transient error
    } finally {
      setLoadingLibrary(false);
    }
  }, []);

  useEffect(() => {
    loadLibrary();
  }, [loadLibrary, user, refreshKey]);

  const triggerLibraryRefresh = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  // Light 3D motion: mouse tilt on cards/tiles and scroll reveal (matching attached reference)
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const view = mainRef.current;
    if (!view) return;

    let tilted: HTMLElement | null = null;
    const resetTilt = () => {
      if (tilted) {
        tilted.style.transform = '';
        tilted = null;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const target = (e.target as HTMLElement | null)?.closest<HTMLElement>(
        '.card:not(.slot),.card.slot,.tile'
      );
      if (target !== tilted) resetTilt();
      if (!target) return;
      const r = target.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      target.style.transform = `perspective(700px) rotateX(${(-y * 10).toFixed(2)}deg) rotateY(${(x * 12).toFixed(2)}deg) translateY(-6px)`;
      tilted = target;
    };

    view.addEventListener('pointermove', onPointerMove);
    view.addEventListener('pointerleave', resetTilt);

    return () => {
      resetTilt();
      view.removeEventListener('pointermove', onPointerMove);
      view.removeEventListener('pointerleave', resetTilt);
    };
  }, [route]);

  const handleLike = useCallback(
    async (mangaId: string): Promise<{ liked: boolean; likesCount: number } | null> => {
      if (!user) {
        showToast('Log in to like manga.');
        navigate('login');
        return null;
      }
      try {
        const res = await toggleMangaLike(mangaId);
        const patch = (list: MangaSummary[]) =>
          list.map((m) =>
            m.id === mangaId ? { ...m, liked: res.liked, likesCount: res.likesCount } : m
          );
        setMangaList(patch);
        setTopMonthManga(patch);
        setModalManga((prev) =>
          prev && prev.id === mangaId
            ? { ...prev, liked: res.liked, likesCount: res.likesCount }
            : prev
        );
        return res;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not update like.');
        return null;
      }
    },
    [user, showToast, navigate]
  );

  const handleLogout = useCallback(async () => {
    await logout();
    setUser(null);
    showToast('Logged out.');
    navigate('dashboard');
  }, [showToast, navigate]);

  return (
    <>
      <div className="app">
        <aside className="sidebar" id="sidebar" aria-label="Sidebar">
          <a
            className="logo"
            href="#dashboard"
            onClick={(e) => {
              e.preventDefault();
              navigate('dashboard');
            }}
          >
            It’s Manga Time
          </a>
          <button
            type="button"
            className="close"
            id="closeMenu"
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
          >
            <Icon name="close" />
          </button>
          <nav>
            {SIDEBAR_NAV.map((item) => {
              const label = item.route === 'login' && user ? user.username : item.label;
              const isActive = route === item.route;
              return (
                <a
                  key={item.route}
                  href={`#${item.route}`}
                  className={isActive ? 'active' : ''}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(item.route);
                  }}
                >
                  <Icon name={item.icon} />
                  {label}
                </a>
              );
            })}
            <a
              href="#comments"
              className={`mobile-only ${route === 'comments' ? 'active' : ''}`}
              aria-current={route === 'comments' ? 'page' : undefined}
              onClick={(e) => {
                e.preventDefault();
                navigate('comments');
              }}
            >
              <Icon name="comment" />
              Comments
            </a>
          </nav>
        </aside>

        <div className="scrim" id="scrim" onClick={() => setMenuOpen(false)} />

        <div className="main">
          <header className="topbar" id="topbar">
            <button
              type="button"
              className="burger"
              id="burger"
              aria-label="Open menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(true)}
            >
              <Icon name="menu" />
            </button>
            <a
              className="logo mini"
              href="#dashboard"
              onClick={(e) => {
                e.preventDefault();
                navigate('dashboard');
              }}
            >
              It’s Manga Time
            </a>
            <form
              className="search"
              id="searchForm"
              role="search"
              onSubmit={(e) => {
                e.preventDefault();
                navigate('search');
              }}
            >
              <input
                id="q"
                type="search"
                placeholder="SEARCH TITLES"
                aria-label="Search titles"
                autoComplete="off"
                value={searchQuery}
                onChange={(e) => {
                  const val = e.target.value;
                  setSearchQuery(val);
                  if (val.trim() || route === 'search') {
                    if (route !== 'search') navigate('search');
                  }
                }}
              />
              <button type="submit" aria-label="Search">
                <Icon name="search" />
              </button>
            </form>

            {user ? (
              <div className="user-chip">
                <a
                  href="#settings"
                  className="user-badge"
                  title="Open Settings & Uploads"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('settings');
                  }}
                >
                  <span className="user-avatar">{user.username[0].toUpperCase()}</span>
                  <span>{user.username}</span>
                </a>
                <button type="button" className="logout-btn" onClick={handleLogout}>
                  Logout
                </button>
              </div>
            ) : (
              <a
                className="login-btn"
                href="#login"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('login');
                }}
              >
                Login
              </a>
            )}

            <nav>
              {TOP_NAV.map((item) => {
                const isActive = route === item.route;
                return (
                  <a
                    key={item.route}
                    href={`#${item.route}`}
                    className={isActive ? 'active' : ''}
                    aria-current={isActive ? 'page' : undefined}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(item.route);
                    }}
                  >
                    {item.label}
                  </a>
                );
              })}
            </nav>
          </header>

          <main id="view" ref={mainRef} tabIndex={-1}>
            {route === 'dashboard' ? (
              <DashboardPage
                topManga={topMonthManga}
                totalPublished={mangaList.length}
                loading={loadingLibrary}
                onOpenModal={setModalManga}
                onLike={(id) => void handleLike(id)}
                onRead={(id) => navigate('read', id)}
                onGoUpload={() => navigate('settings')}
              />
            ) : null}

            {route === 'manga' ? (
              <MangaLibraryPage
                mangaList={mangaList}
                loading={loadingLibrary}
                onOpenModal={setModalManga}
                onLike={(id) => void handleLike(id)}
                onRead={(id) => navigate('read', id)}
                onGoUpload={() => navigate('settings')}
              />
            ) : null}

            {route === 'search' ? (
              <SearchPage
                query={searchQuery}
                totalPublished={mangaList.length}
                refreshKey={refreshKey}
                onOpenModal={setModalManga}
                onLike={(id) => void handleLike(id)}
                onRead={(id) => navigate('read', id)}
                onGoDashboard={() => navigate('dashboard')}
                onGoUpload={() => navigate('settings')}
              />
            ) : null}

            {route === 'settings' ? (
              <SettingsStudioPage
                user={user}
                onToast={showToast}
                onLibraryChanged={triggerLibraryRefresh}
                onRead={(id) => navigate('read', id)}
                onGoLogin={() => navigate('login')}
                onRequestConfirm={setConfirmState}
              />
            ) : null}

            {route === 'read' ? (
              <ReaderPage
                mangaId={param}
                user={user}
                onBackToManga={() => navigate('manga')}
                onLike={handleLike}
                onGoLogin={() => navigate('login')}
                onToast={showToast}
                onLibraryChanged={triggerLibraryRefresh}
              />
            ) : null}

            {route === 'login' ? (
              <AuthPage
                user={user}
                onAuthSuccess={(authedUser, message) => {
                  setUser(authedUser);
                  showToast(message);
                  navigate('dashboard');
                }}
                onLogout={handleLogout}
                onGoSettings={() => navigate('settings')}
              />
            ) : null}

            {route === 'comments' ? (
              <CommentsPage
                mangaList={mangaList}
                user={user}
                onGoUpload={() => navigate('settings')}
                onGoLogin={() => navigate('login')}
                onToast={showToast}
                onLibraryChanged={triggerLibraryRefresh}
              />
            ) : null}

            {route === 'forums' ? (
              <ForumsPage
                user={user}
                onGoLogin={() => navigate('login')}
                onToast={showToast}
              />
            ) : null}

            {route === 'analytics' ? (
              <AnalyticsPage user={user} onGoUpload={() => navigate('settings')} />
            ) : null}

            {route === 'help' ? <HelpPage onOpenBot={() => setBotOpen(true)} /> : null}

            {route === 'about' ? <AboutPage /> : null}
          </main>

          <footer className="credits">
            UI Designer: Ishant Saini | Developer &amp; Coder: Ansh Pawar | Concept Idea: Ishant
            Saini | Published by: Ansh Pawar
          </footer>
        </div>
      </div>

      <MangaPreviewModal
        manga={modalManga}
        onClose={() => setModalManga(null)}
        onLike={(id) => void handleLike(id)}
        onRead={(id) => navigate('read', id)}
      />

      {confirmState ? (
        <ConfirmModal
          title={confirmState.title}
          message={confirmState.message}
          confirmLabel={confirmState.confirmLabel}
          onCancel={() => setConfirmState(null)}
          onConfirm={() => {
            const action = confirmState.onConfirm;
            setConfirmState(null);
            void action();
          }}
        />
      ) : null}

      <UploadGuideBot isOpen={botOpen} onToggle={setBotOpen} />

      <div className={`toast ${toastVisible ? 'show' : ''}`} role="status">
        {toastMsg}
      </div>
    </>
  );
}
