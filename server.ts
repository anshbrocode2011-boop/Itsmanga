import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { ALLOWED_FORUM_CATEGORIES, ALLOWED_GENRES, db } from './server/db.ts';
import {
  createSession,
  hashPassword,
  optionalAuth,
  requireAuth,
  revokeSession,
  verifyPassword,
} from './server/auth.ts';
import type { AuthedRequest } from './server/auth.ts';
import {
  deleteUploadFiles,
  resolveSafeUploadPath,
  saveValidatedImage,
  sortUploadedFilesNaturally,
  uploadMiddleware,
} from './server/uploads.ts';

const PORT = Number(process.env.PORT) || 3000;
const app = express();

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

// Security headers
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Helper: Build full manga summary payload
interface MangaRow {
  id: string;
  user_id: string;
  owner_username: string;
  title: string;
  author: string;
  genre: string;
  description: string;
  cover_filename: string;
  status: 'published' | 'draft';
  views: number;
  created_at: number;
  updated_at: number;
  likes_count: number;
  comments_count: number;
  chapters_count: number;
  pages_count: number;
  liked_by_me: number;
}

function serializeMangaRow(row: MangaRow) {
  return {
    id: row.id,
    userId: row.user_id,
    ownerUsername: row.owner_username,
    title: row.title,
    author: row.author,
    genre: row.genre,
    description: row.description,
    coverUrl: `/api/uploads/${row.cover_filename}`,
    status: row.status,
    views: row.views,
    likesCount: row.likes_count,
    commentsCount: row.comments_count,
    chaptersCount: row.chapters_count,
    pagesCount: row.pages_count,
    liked: Boolean(row.liked_by_me),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function getMangaList(options: {
  viewerId?: string | null;
  onlyMine?: boolean;
  query?: string;
  genre?: string;
  topMonth?: boolean;
}) {
  const viewerId = options.viewerId ?? '';
  const whereClauses: string[] = [];
  const params: (string | number)[] = [viewerId];

  if (options.onlyMine) {
    whereClauses.push('m.user_id = ?');
    params.push(viewerId);
  } else {
    whereClauses.push(`m.status = 'published'`);
  }

  if (options.query && options.query.trim().length > 0) {
    const q = `%${options.query.trim().toLowerCase()}%`;
    whereClauses.push(
      '(LOWER(m.title) LIKE ? OR LOWER(m.author) LIKE ? OR LOWER(m.genre) LIKE ? OR LOWER(m.description) LIKE ?)'
    );
    params.push(q, q, q, q);
  }

  if (options.genre && options.genre !== 'All') {
    whereClauses.push('m.genre = ?');
    params.push(options.genre);
  }

  if (options.topMonth) {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    whereClauses.push('m.created_at >= ?');
    params.push(startOfMonth);
  }

  const orderBy = options.topMonth
    ? 'likes_count DESC, m.views DESC, m.created_at DESC LIMIT 20'
    : 'm.created_at DESC';

  const sql = `
    SELECT
      m.id,
      m.user_id,
      u.username AS owner_username,
      m.title,
      m.author,
      m.genre,
      m.description,
      m.cover_filename,
      m.status,
      m.views,
      m.created_at,
      m.updated_at,
      (SELECT COUNT(*) FROM manga_likes ml WHERE ml.manga_id = m.id) AS likes_count,
      (SELECT COUNT(*) FROM comments c WHERE c.manga_id = m.id) AS comments_count,
      (SELECT COUNT(*) FROM chapters ch WHERE ch.manga_id = m.id) AS chapters_count,
      (SELECT COUNT(*) FROM chapter_pages cp JOIN chapters ch ON ch.id = cp.chapter_id WHERE ch.manga_id = m.id) AS pages_count,
      EXISTS(SELECT 1 FROM manga_likes ml WHERE ml.manga_id = m.id AND ml.user_id = ?) AS liked_by_me
    FROM manga m
    JOIN users u ON u.id = m.user_id
    WHERE ${whereClauses.join(' AND ')}
    ORDER BY ${orderBy}
  `;

  const rows = db.prepare(sql).all(...params) as MangaRow[];
  return rows.map(serializeMangaRow);
}

function getMangaDetail(mangaId: string, viewerId?: string | null) {
  const row = db
    .prepare(
      `SELECT
        m.id,
        m.user_id,
        u.username AS owner_username,
        m.title,
        m.author,
        m.genre,
        m.description,
        m.cover_filename,
        m.status,
        m.views,
        m.created_at,
        m.updated_at,
        (SELECT COUNT(*) FROM manga_likes ml WHERE ml.manga_id = m.id) AS likes_count,
        (SELECT COUNT(*) FROM comments c WHERE c.manga_id = m.id) AS comments_count,
        (SELECT COUNT(*) FROM chapters ch WHERE ch.manga_id = m.id) AS chapters_count,
        (SELECT COUNT(*) FROM chapter_pages cp JOIN chapters ch ON ch.id = cp.chapter_id WHERE ch.manga_id = m.id) AS pages_count,
        EXISTS(SELECT 1 FROM manga_likes ml WHERE ml.manga_id = m.id AND ml.user_id = ?) AS liked_by_me
      FROM manga m
      JOIN users u ON u.id = m.user_id
      WHERE m.id = ?`
    )
    .get(viewerId ?? '', mangaId) as MangaRow | undefined;

  if (!row) return null;
  if (row.status === 'draft' && row.user_id !== viewerId) return null;

  const chapterRows = db
    .prepare(
      `SELECT id, manga_id, chapter_number, title, created_at
       FROM chapters
       WHERE manga_id = ?
       ORDER BY chapter_number ASC, created_at ASC`
    )
    .all(mangaId) as Array<{
    id: string;
    manga_id: string;
    chapter_number: number;
    title: string;
    created_at: number;
  }>;

  const pageStmt = db.prepare(
    `SELECT id, page_order, filename
     FROM chapter_pages
     WHERE chapter_id = ?
     ORDER BY page_order ASC`
  );

  const chapters = chapterRows.map((ch) => {
    const pages = (
      pageStmt.all(ch.id) as Array<{ id: string; page_order: number; filename: string }>
    ).map((p) => ({
      id: p.id,
      pageOrder: p.page_order,
      imageUrl: `/api/uploads/${p.filename}`,
    }));
    return {
      id: ch.id,
      mangaId: ch.manga_id,
      chapterNumber: ch.chapter_number,
      title: ch.title,
      createdAt: ch.created_at,
      pages,
    };
  });

  return {
    ...serializeMangaRow(row),
    chapters,
  };
}

// ==========================================
// UPLOADS SERVING (path-confined)
// ==========================================
app.get('/api/uploads/:filename', (req: Request, res: Response) => {
  const filename = String(req.params.filename || '');
  const resolved = resolveSafeUploadPath(filename);
  if (!resolved || !fs.existsSync(resolved)) {
    res.status(404).json({ error: 'File not found.' });
    return;
  }
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(resolved);
});

// ==========================================
// AUTHENTICATION (Normal Email/Username + Password — NO Google Auth)
// ==========================================
app.post('/api/auth/signup', (req: Request, res: Response) => {
  const username = String(req.body?.username ?? '').trim();
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');

  if (!/^[a-zA-Z0-9_.-]{3,30}$/.test(username)) {
    res.status(400).json({
      error: 'Username must be 3–30 characters using letters, numbers, underscores, dots, or hyphens.',
    });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) {
    res.status(400).json({ error: 'Enter a valid email address.' });
    return;
  }
  if (password.length < 8 || password.length > 128) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }

  const existing = db
    .prepare('SELECT id, username, email FROM users WHERE LOWER(username) = LOWER(?) OR LOWER(email) = LOWER(?)')
    .get(username, email) as { id: string; username: string; email: string } | undefined;

  if (existing) {
    if (existing.email.toLowerCase() === email) {
      res.status(409).json({ error: 'An account with that email already exists.' });
    } else {
      res.status(409).json({ error: 'That username is already taken.' });
    }
    return;
  }

  const id = crypto.randomUUID();
  const now = Date.now();
  const passwordHash = hashPassword(password);

  db.prepare(
    'INSERT INTO users (id, username, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(id, username, email, passwordHash, now);

  const session = createSession(id);
  res.status(201).json({
    token: session.token,
    user: { id, username, email, createdAt: now },
  });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const identifier = String(req.body?.identifier ?? '').trim();
  const password = String(req.body?.password ?? '');

  if (!identifier || !password) {
    res.status(400).json({ error: 'Enter your email or username and password.' });
    return;
  }

  const user = db
    .prepare(
      'SELECT id, username, email, password_hash, created_at FROM users WHERE LOWER(email) = LOWER(?) OR LOWER(username) = LOWER(?)'
    )
    .get(identifier, identifier) as
    | { id: string; username: string; email: string; password_hash: string; created_at: number }
    | undefined;

  if (!user || !verifyPassword(password, user.password_hash)) {
    res.status(401).json({ error: 'Invalid email/username or password.' });
    return;
  }

  const session = createSession(user.id);
  res.json({
    token: session.token,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      createdAt: user.created_at,
    },
  });
});

app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res: Response) => {
  if (req.tokenHash) {
    revokeSession(req.tokenHash);
  }
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
  const u = req.user!;
  res.json({
    user: {
      id: u.id,
      username: u.username,
      email: u.email,
      createdAt: u.created_at,
    },
  });
});

// ==========================================
// MANGA CRUD, PUBLISH, LIKES, VIEWS
// ==========================================
app.get('/api/manga', optionalAuth, (req: AuthedRequest, res: Response) => {
  const onlyMine = req.query.mine === '1';
  if (onlyMine && !req.user) {
    res.status(401).json({ error: 'Please log in to view your uploads.' });
    return;
  }
  const list = getMangaList({
    viewerId: req.user?.id,
    onlyMine,
    query: typeof req.query.q === 'string' ? req.query.q : undefined,
    genre: typeof req.query.genre === 'string' ? req.query.genre : undefined,
    topMonth: req.query.topMonth === '1',
  });
  res.json({ manga: list });
});

app.get('/api/manga/:id', optionalAuth, (req: AuthedRequest, res: Response) => {
  const detail = getMangaDetail(String(req.params.id), req.user?.id);
  if (!detail) {
    res.status(404).json({ error: 'Manga not found.' });
    return;
  }
  res.json({ manga: detail });
});

app.post(
  '/api/manga',
  requireAuth,
  uploadMiddleware.fields([
    { name: 'cover', maxCount: 1 },
    { name: 'pages', maxCount: 120 },
  ]),
  (req: AuthedRequest, res: Response) => {
    const title = String(req.body?.title ?? '').trim();
    const author = String(req.body?.author ?? '').trim();
    const genre = String(req.body?.genre ?? 'Action').trim();
    const description = String(req.body?.description ?? '').trim();
    const statusRaw = String(req.body?.status ?? 'published').trim();
    const chapterTitle = String(req.body?.chapterTitle ?? 'Chapter 1').trim() || 'Chapter 1';
    const chapterNumRaw = Number(req.body?.chapterNumber ?? 1);
    const chapterNumber = Number.isFinite(chapterNumRaw) && chapterNumRaw > 0 ? chapterNumRaw : 1;

    if (!title || title.length > 80) {
      res.status(400).json({ error: 'Enter a manga title (1–80 characters).' });
      return;
    }
    if (!author || author.length > 60) {
      res.status(400).json({ error: 'Enter the author name (1–60 characters).' });
      return;
    }
    if (!ALLOWED_GENRES.includes(genre as (typeof ALLOWED_GENRES)[number])) {
      res.status(400).json({ error: 'Select a valid genre.' });
      return;
    }
    if (description.length > 500) {
      res.status(400).json({ error: 'Description must be 500 characters or fewer.' });
      return;
    }
    const status: 'published' | 'draft' = statusRaw === 'draft' ? 'draft' : 'published';

    const filesMap = (req.files ?? {}) as Record<string, Express.Multer.File[]>;
    const coverFiles = filesMap.cover ?? [];
    const pageFiles = sortUploadedFilesNaturally(filesMap.pages ?? []);

    if (pageFiles.length === 0) {
      res.status(400).json({ error: 'Choose at least one page image for Chapter 1.' });
      return;
    }

    const savedFiles: string[] = [];
    try {
      const savedPages = pageFiles.map((f) => {
        const name = saveValidatedImage(f);
        savedFiles.push(name);
        return name;
      });

      let coverFilename = savedPages[0];
      if (coverFiles.length > 0) {
        coverFilename = saveValidatedImage(coverFiles[0]);
        savedFiles.push(coverFilename);
      }

      const mangaId = crypto.randomUUID();
      const chapterId = crypto.randomUUID();
      const now = Date.now();

      const insertTx = db.transaction(() => {
        db.prepare(
          `INSERT INTO manga (id, user_id, title, author, genre, description, cover_filename, status, views, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
        ).run(mangaId, req.user!.id, title, author, genre, description, coverFilename, status, now, now);

        db.prepare(
          `INSERT INTO chapters (id, manga_id, chapter_number, title, created_at)
           VALUES (?, ?, ?, ?, ?)`
        ).run(chapterId, mangaId, chapterNumber, chapterTitle.slice(0, 100), now);

        const insertPage = db.prepare(
          `INSERT INTO chapter_pages (id, chapter_id, page_order, filename)
           VALUES (?, ?, ?, ?)`
        );
        savedPages.forEach((filename, idx) => {
          insertPage.run(crypto.randomUUID(), chapterId, idx + 1, filename);
        });
      });

      insertTx();
      const created = getMangaDetail(mangaId, req.user!.id);
      res.status(201).json({ manga: created });
    } catch (err) {
      deleteUploadFiles(savedFiles);
      const message = err instanceof Error ? err.message : 'Could not upload manga.';
      res.status(400).json({ error: message });
    }
  }
);

app.put(
  '/api/manga/:id',
  requireAuth,
  uploadMiddleware.fields([
    { name: 'cover', maxCount: 1 },
  ]),
  (req: AuthedRequest, res: Response) => {
    const mangaId = String(req.params.id);
    const existing = db
      .prepare('SELECT id, user_id, cover_filename, status FROM manga WHERE id = ?')
      .get(mangaId) as
      | { id: string; user_id: string; cover_filename: string; status: 'published' | 'draft' }
      | undefined;

    if (!existing) {
      res.status(404).json({ error: 'Manga not found.' });
      return;
    }
    if (existing.user_id !== req.user!.id) {
      res.status(403).json({ error: 'You can only edit your own manga.' });
      return;
    }

    const title = String(req.body?.title ?? '').trim();
    const author = String(req.body?.author ?? '').trim();
    const genre = String(req.body?.genre ?? '').trim();
    const description = String(req.body?.description ?? '').trim();
    const statusRaw = String(req.body?.status ?? existing.status).trim();

    if (!title || title.length > 80) {
      res.status(400).json({ error: 'Enter a manga title (1–80 characters).' });
      return;
    }
    if (!author || author.length > 60) {
      res.status(400).json({ error: 'Enter the author name (1–60 characters).' });
      return;
    }
    if (!ALLOWED_GENRES.includes(genre as (typeof ALLOWED_GENRES)[number])) {
      res.status(400).json({ error: 'Select a valid genre.' });
      return;
    }
    if (description.length > 500) {
      res.status(400).json({ error: 'Description must be 500 characters or fewer.' });
      return;
    }
    const status: 'published' | 'draft' = statusRaw === 'draft' ? 'draft' : 'published';

    const filesMap = (req.files ?? {}) as Record<string, Express.Multer.File[]>;
    const coverFiles = filesMap.cover ?? [];

    let newCoverFilename: string | null = null;
    try {
      if (coverFiles.length > 0) {
        newCoverFilename = saveValidatedImage(coverFiles[0]);
      }

      const finalCover = newCoverFilename ?? existing.cover_filename;
      db.prepare(
        `UPDATE manga
         SET title = ?, author = ?, genre = ?, description = ?, cover_filename = ?, status = ?, updated_at = ?
         WHERE id = ?`
      ).run(title, author, genre, description, finalCover, status, Date.now(), mangaId);

      // Clean up old cover if replaced and not referenced as a chapter page
      if (newCoverFilename && existing.cover_filename !== newCoverFilename) {
        const stillUsed = db
          .prepare('SELECT 1 FROM chapter_pages WHERE filename = ? LIMIT 1')
          .get(existing.cover_filename);
        if (!stillUsed) {
          deleteUploadFiles([existing.cover_filename]);
        }
      }

      const updated = getMangaDetail(mangaId, req.user!.id);
      res.json({ manga: updated });
    } catch (err) {
      if (newCoverFilename) deleteUploadFiles([newCoverFilename]);
      const message = err instanceof Error ? err.message : 'Could not update manga.';
      res.status(400).json({ error: message });
    }
  }
);

app.patch('/api/manga/:id/status', requireAuth, (req: AuthedRequest, res: Response) => {
  const mangaId = String(req.params.id);
  const existing = db
    .prepare('SELECT id, user_id FROM manga WHERE id = ?')
    .get(mangaId) as { id: string; user_id: string } | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Manga not found.' });
    return;
  }
  if (existing.user_id !== req.user!.id) {
    res.status(403).json({ error: 'You can only update your own manga.' });
    return;
  }

  const statusRaw = String(req.body?.status ?? '');
  if (statusRaw !== 'published' && statusRaw !== 'draft') {
    res.status(400).json({ error: 'Invalid status.' });
    return;
  }

  db.prepare('UPDATE manga SET status = ?, updated_at = ? WHERE id = ?').run(
    statusRaw,
    Date.now(),
    mangaId
  );
  res.json({ manga: getMangaDetail(mangaId, req.user!.id) });
});

app.delete('/api/manga/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const mangaId = String(req.params.id);
  const existing = db
    .prepare('SELECT id, user_id, cover_filename FROM manga WHERE id = ?')
    .get(mangaId) as { id: string; user_id: string; cover_filename: string } | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Manga not found.' });
    return;
  }
  if (existing.user_id !== req.user!.id) {
    res.status(403).json({ error: 'You can only delete your own manga.' });
    return;
  }

  const pageFiles = (
    db
      .prepare(
        `SELECT cp.filename
         FROM chapter_pages cp
         JOIN chapters ch ON ch.id = cp.chapter_id
         WHERE ch.manga_id = ?`
      )
      .all(mangaId) as Array<{ filename: string }>
  ).map((r) => r.filename);

  db.prepare('DELETE FROM manga WHERE id = ?').run(mangaId);
  deleteUploadFiles([existing.cover_filename, ...pageFiles]);
  res.json({ ok: true });
});

app.delete('/api/manga', requireAuth, (req: AuthedRequest, res: Response) => {
  const userId = req.user!.id;
  const covers = (
    db.prepare('SELECT cover_filename FROM manga WHERE user_id = ?').all(userId) as Array<{
      cover_filename: string;
    }>
  ).map((r) => r.cover_filename);

  const pages = (
    db
      .prepare(
        `SELECT cp.filename
         FROM chapter_pages cp
         JOIN chapters ch ON ch.id = cp.chapter_id
         JOIN manga m ON m.id = ch.manga_id
         WHERE m.user_id = ?`
      )
      .all(userId) as Array<{ filename: string }>
  ).map((r) => r.filename);

  db.prepare('DELETE FROM manga WHERE user_id = ?').run(userId);
  deleteUploadFiles([...covers, ...pages]);
  res.json({ ok: true });
});

app.post('/api/manga/:id/view', optionalAuth, (req: AuthedRequest, res: Response) => {
  const mangaId = String(req.params.id);
  const existing = db
    .prepare('SELECT id, status, user_id, views FROM manga WHERE id = ?')
    .get(mangaId) as { id: string; status: string; user_id: string; views: number } | undefined;

  if (!existing || (existing.status === 'draft' && existing.user_id !== req.user?.id)) {
    res.status(404).json({ error: 'Manga not found.' });
    return;
  }

  db.prepare('UPDATE manga SET views = views + 1 WHERE id = ?').run(mangaId);
  res.json({ views: existing.views + 1 });
});

app.post('/api/manga/:id/like', requireAuth, (req: AuthedRequest, res: Response) => {
  const mangaId = String(req.params.id);
  const existing = db
    .prepare('SELECT id, status, user_id FROM manga WHERE id = ?')
    .get(mangaId) as { id: string; status: string; user_id: string } | undefined;

  if (!existing || (existing.status === 'draft' && existing.user_id !== req.user!.id)) {
    res.status(404).json({ error: 'Manga not found.' });
    return;
  }

  const already = db
    .prepare('SELECT 1 FROM manga_likes WHERE user_id = ? AND manga_id = ?')
    .get(req.user!.id, mangaId);

  let liked: boolean;
  if (already) {
    db.prepare('DELETE FROM manga_likes WHERE user_id = ? AND manga_id = ?').run(
      req.user!.id,
      mangaId
    );
    liked = false;
  } else {
    db.prepare('INSERT INTO manga_likes (user_id, manga_id, created_at) VALUES (?, ?, ?)').run(
      req.user!.id,
      mangaId,
      Date.now()
    );
    liked = true;
  }

  const countRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM manga_likes WHERE manga_id = ?')
    .get(mangaId) as { cnt: number };

  res.json({ liked, likesCount: countRow.cnt });
});

// ==========================================
// CHAPTER MANAGEMENT (Add / Edit / Delete)
// ==========================================
app.post(
  '/api/manga/:id/chapters',
  requireAuth,
  uploadMiddleware.fields([{ name: 'pages', maxCount: 120 }]),
  (req: AuthedRequest, res: Response) => {
    const mangaId = String(req.params.id);
    const manga = db
      .prepare('SELECT id, user_id FROM manga WHERE id = ?')
      .get(mangaId) as { id: string; user_id: string } | undefined;

    if (!manga) {
      res.status(404).json({ error: 'Manga not found.' });
      return;
    }
    if (manga.user_id !== req.user!.id) {
      res.status(403).json({ error: 'You can only add chapters to your own manga.' });
      return;
    }

    const chapterNumRaw = Number(req.body?.chapterNumber);
    const maxCh = db
      .prepare('SELECT COALESCE(MAX(chapter_number), 0) AS max_num FROM chapters WHERE manga_id = ?')
      .get(mangaId) as { max_num: number };
    const chapterNumber =
      Number.isFinite(chapterNumRaw) && chapterNumRaw > 0
        ? chapterNumRaw
        : Math.floor(maxCh.max_num) + 1;
    const chapterTitle =
      String(req.body?.title ?? '').trim() || `Chapter ${chapterNumber}`;

    const filesMap = (req.files ?? {}) as Record<string, Express.Multer.File[]>;
    const pageFiles = sortUploadedFilesNaturally(filesMap.pages ?? []);

    if (pageFiles.length === 0) {
      res.status(400).json({ error: 'Choose at least one page image for this chapter.' });
      return;
    }

    const savedFiles: string[] = [];
    try {
      const savedPages = pageFiles.map((f) => {
        const name = saveValidatedImage(f);
        savedFiles.push(name);
        return name;
      });

      const chapterId = crypto.randomUUID();
      const now = Date.now();

      const tx = db.transaction(() => {
        db.prepare(
          'INSERT INTO chapters (id, manga_id, chapter_number, title, created_at) VALUES (?, ?, ?, ?, ?)'
        ).run(chapterId, mangaId, chapterNumber, chapterTitle.slice(0, 100), now);

        const insertPage = db.prepare(
          'INSERT INTO chapter_pages (id, chapter_id, page_order, filename) VALUES (?, ?, ?, ?)'
        );
        savedPages.forEach((filename, idx) => {
          insertPage.run(crypto.randomUUID(), chapterId, idx + 1, filename);
        });

        db.prepare('UPDATE manga SET updated_at = ? WHERE id = ?').run(now, mangaId);
      });

      tx();
      res.status(201).json({ manga: getMangaDetail(mangaId, req.user!.id) });
    } catch (err) {
      deleteUploadFiles(savedFiles);
      const message = err instanceof Error ? err.message : 'Could not add chapter.';
      res.status(400).json({ error: message });
    }
  }
);

app.put(
  '/api/chapters/:chapterId',
  requireAuth,
  uploadMiddleware.fields([{ name: 'pages', maxCount: 120 }]),
  (req: AuthedRequest, res: Response) => {
    const chapterId = String(req.params.chapterId);
    const chapter = db
      .prepare(
        `SELECT ch.id, ch.manga_id, ch.chapter_number, ch.title, m.user_id, m.cover_filename
         FROM chapters ch
         JOIN manga m ON m.id = ch.manga_id
         WHERE ch.id = ?`
      )
      .get(chapterId) as
      | {
          id: string;
          manga_id: string;
          chapter_number: number;
          title: string;
          user_id: string;
          cover_filename: string;
        }
      | undefined;

    if (!chapter) {
      res.status(404).json({ error: 'Chapter not found.' });
      return;
    }
    if (chapter.user_id !== req.user!.id) {
      res.status(403).json({ error: 'You can only edit chapters on your own manga.' });
      return;
    }

    const chapterNumRaw = Number(req.body?.chapterNumber ?? chapter.chapter_number);
    const chapterNumber =
      Number.isFinite(chapterNumRaw) && chapterNumRaw > 0 ? chapterNumRaw : chapter.chapter_number;
    const title = String(req.body?.title ?? chapter.title).trim() || `Chapter ${chapterNumber}`;

    const filesMap = (req.files ?? {}) as Record<string, Express.Multer.File[]>;
    const pageFiles = sortUploadedFilesNaturally(filesMap.pages ?? []);

    const savedFiles: string[] = [];
    try {
      const oldPages = (
        db.prepare('SELECT filename FROM chapter_pages WHERE chapter_id = ?').all(chapterId) as Array<{
          filename: string;
        }>
      ).map((r) => r.filename);

      const newPages = pageFiles.map((f) => {
        const name = saveValidatedImage(f);
        savedFiles.push(name);
        return name;
      });

      const tx = db.transaction(() => {
        db.prepare('UPDATE chapters SET chapter_number = ?, title = ? WHERE id = ?').run(
          chapterNumber,
          title.slice(0, 100),
          chapterId
        );

        if (newPages.length > 0) {
          db.prepare('DELETE FROM chapter_pages WHERE chapter_id = ?').run(chapterId);
          const insertPage = db.prepare(
            'INSERT INTO chapter_pages (id, chapter_id, page_order, filename) VALUES (?, ?, ?, ?)'
          );
          newPages.forEach((filename, idx) => {
            insertPage.run(crypto.randomUUID(), chapterId, idx + 1, filename);
          });
        }

        db.prepare('UPDATE manga SET updated_at = ? WHERE id = ?').run(
          Date.now(),
          chapter.manga_id
        );
      });

      tx();

      if (newPages.length > 0) {
        const deletable = oldPages.filter((f) => f !== chapter.cover_filename);
        deleteUploadFiles(deletable);
      }

      res.json({ manga: getMangaDetail(chapter.manga_id, req.user!.id) });
    } catch (err) {
      deleteUploadFiles(savedFiles);
      const message = err instanceof Error ? err.message : 'Could not update chapter.';
      res.status(400).json({ error: message });
    }
  }
);

app.delete('/api/chapters/:chapterId', requireAuth, (req: AuthedRequest, res: Response) => {
  const chapterId = String(req.params.chapterId);
  const chapter = db
    .prepare(
      `SELECT ch.id, ch.manga_id, m.user_id, m.cover_filename
       FROM chapters ch
       JOIN manga m ON m.id = ch.manga_id
       WHERE ch.id = ?`
    )
    .get(chapterId) as
    | { id: string; manga_id: string; user_id: string; cover_filename: string }
    | undefined;

  if (!chapter) {
    res.status(404).json({ error: 'Chapter not found.' });
    return;
  }
  if (chapter.user_id !== req.user!.id) {
    res.status(403).json({ error: 'You can only delete chapters on your own manga.' });
    return;
  }

  const countRow = db
    .prepare('SELECT COUNT(*) AS cnt FROM chapters WHERE manga_id = ?')
    .get(chapter.manga_id) as { cnt: number };

  if (countRow.cnt <= 1) {
    res.status(400).json({
      error: 'A manga must have at least one chapter. Delete the manga instead or add another chapter first.',
    });
    return;
  }

  const pageFiles = (
    db.prepare('SELECT filename FROM chapter_pages WHERE chapter_id = ?').all(chapterId) as Array<{
      filename: string;
    }>
  )
    .map((r) => r.filename)
    .filter((f) => f !== chapter.cover_filename);

  db.prepare('DELETE FROM chapters WHERE id = ?').run(chapterId);
  db.prepare('UPDATE manga SET updated_at = ? WHERE id = ?').run(Date.now(), chapter.manga_id);
  deleteUploadFiles(pageFiles);

  res.json({ manga: getMangaDetail(chapter.manga_id, req.user!.id) });
});

// ==========================================
// COMMENTS
// ==========================================
app.get('/api/comments', optionalAuth, (req: AuthedRequest, res: Response) => {
  const mangaId = typeof req.query.mangaId === 'string' ? req.query.mangaId.trim() : '';

  const where = mangaId
    ? `WHERE c.manga_id = ? AND (m.status = 'published' OR m.user_id = ?)`
    : `WHERE m.status = 'published'`;
  const params = mangaId ? [mangaId, req.user?.id ?? ''] : [];

  const rows = db
    .prepare(
      `SELECT
        c.id,
        c.manga_id,
        m.title AS manga_title,
        c.user_id,
        u.username,
        c.content,
        c.created_at
      FROM comments c
      JOIN manga m ON m.id = c.manga_id
      JOIN users u ON u.id = c.user_id
      ${where}
      ORDER BY c.created_at DESC
      LIMIT 200`
    )
    .all(...params) as Array<{
    id: string;
    manga_id: string;
    manga_title: string;
    user_id: string;
    username: string;
    content: string;
    created_at: number;
  }>;

  res.json({
    comments: rows.map((r) => ({
      id: r.id,
      mangaId: r.manga_id,
      mangaTitle: r.manga_title,
      userId: r.user_id,
      username: r.username,
      content: r.content,
      createdAt: r.created_at,
    })),
  });
});

app.post('/api/comments', requireAuth, (req: AuthedRequest, res: Response) => {
  const mangaId = String(req.body?.mangaId ?? '').trim();
  const content = String(req.body?.content ?? '').trim();

  if (!mangaId) {
    res.status(400).json({ error: 'Select a manga to comment on.' });
    return;
  }
  if (!content || content.length > 500) {
    res.status(400).json({ error: 'Comment must be between 1 and 500 characters.' });
    return;
  }

  const manga = db
    .prepare('SELECT id, title, status, user_id FROM manga WHERE id = ?')
    .get(mangaId) as { id: string; title: string; status: string; user_id: string } | undefined;

  if (!manga || (manga.status === 'draft' && manga.user_id !== req.user!.id)) {
    res.status(404).json({ error: 'Manga not found.' });
    return;
  }

  const id = crypto.randomUUID();
  const now = Date.now();
  db.prepare(
    'INSERT INTO comments (id, manga_id, user_id, content, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(id, mangaId, req.user!.id, content, now);

  res.status(201).json({
    comment: {
      id,
      mangaId,
      mangaTitle: manga.title,
      userId: req.user!.id,
      username: req.user!.username,
      content,
      createdAt: now,
    },
  });
});

app.delete('/api/comments/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const id = String(req.params.id);
  const existing = db
    .prepare('SELECT id, user_id FROM comments WHERE id = ?')
    .get(id) as { id: string; user_id: string } | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Comment not found.' });
    return;
  }
  if (existing.user_id !== req.user!.id) {
    res.status(403).json({ error: 'You can only delete your own comments.' });
    return;
  }

  db.prepare('DELETE FROM comments WHERE id = ?').run(id);
  res.json({ ok: true });
});

// ==========================================
// FORUMS (Threads + Replies)
// ==========================================
app.get('/api/forums', (_req: Request, res: Response) => {
  const rows = db
    .prepare(
      `SELECT
        t.id,
        t.user_id,
        u.username,
        t.title,
        t.body,
        t.category,
        t.created_at,
        (SELECT COUNT(*) FROM forum_replies r WHERE r.thread_id = t.id) AS replies_count
      FROM forum_threads t
      JOIN users u ON u.id = t.user_id
      ORDER BY t.created_at DESC
      LIMIT 100`
    )
    .all() as Array<{
    id: string;
    user_id: string;
    username: string;
    title: string;
    body: string;
    category: string;
    created_at: number;
    replies_count: number;
  }>;

  res.json({
    threads: rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      username: r.username,
      title: r.title,
      body: r.body,
      category: r.category,
      repliesCount: r.replies_count,
      createdAt: r.created_at,
    })),
  });
});

app.get('/api/forums/:id', (req: Request, res: Response) => {
  const threadId = String(req.params.id);
  const thread = db
    .prepare(
      `SELECT t.id, t.user_id, u.username, t.title, t.body, t.category, t.created_at
       FROM forum_threads t
       JOIN users u ON u.id = t.user_id
       WHERE t.id = ?`
    )
    .get(threadId) as
    | {
        id: string;
        user_id: string;
        username: string;
        title: string;
        body: string;
        category: string;
        created_at: number;
      }
    | undefined;

  if (!thread) {
    res.status(404).json({ error: 'Thread not found.' });
    return;
  }

  const replies = db
    .prepare(
      `SELECT r.id, r.thread_id, r.user_id, u.username, r.body, r.created_at
       FROM forum_replies r
       JOIN users u ON u.id = r.user_id
       WHERE r.thread_id = ?
       ORDER BY r.created_at ASC`
    )
    .all(threadId) as Array<{
    id: string;
    thread_id: string;
    user_id: string;
    username: string;
    body: string;
    created_at: number;
  }>;

  res.json({
    thread: {
      id: thread.id,
      userId: thread.user_id,
      username: thread.username,
      title: thread.title,
      body: thread.body,
      category: thread.category,
      createdAt: thread.created_at,
      replies: replies.map((r) => ({
        id: r.id,
        threadId: r.thread_id,
        userId: r.user_id,
        username: r.username,
        body: r.body,
        createdAt: r.created_at,
      })),
    },
  });
});

app.post('/api/forums', requireAuth, (req: AuthedRequest, res: Response) => {
  const title = String(req.body?.title ?? '').trim();
  const body = String(req.body?.body ?? '').trim();
  const categoryRaw = String(req.body?.category ?? 'General').trim();
  const category = ALLOWED_FORUM_CATEGORIES.includes(
    categoryRaw as (typeof ALLOWED_FORUM_CATEGORIES)[number]
  )
    ? categoryRaw
    : 'General';

  if (!title || title.length > 120) {
    res.status(400).json({ error: 'Thread title must be 1–120 characters.' });
    return;
  }
  if (!body || body.length > 2000) {
    res.status(400).json({ error: 'Thread message must be 1–2000 characters.' });
    return;
  }

  const id = crypto.randomUUID();
  const now = Date.now();
  db.prepare(
    'INSERT INTO forum_threads (id, user_id, title, body, category, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(id, req.user!.id, title, body, category, now);

  res.status(201).json({
    thread: {
      id,
      userId: req.user!.id,
      username: req.user!.username,
      title,
      body,
      category,
      repliesCount: 0,
      createdAt: now,
    },
  });
});

app.post('/api/forums/:id/replies', requireAuth, (req: AuthedRequest, res: Response) => {
  const threadId = String(req.params.id);
  const body = String(req.body?.body ?? '').trim();

  if (!body || body.length > 1500) {
    res.status(400).json({ error: 'Reply must be 1–1500 characters.' });
    return;
  }

  const thread = db.prepare('SELECT id FROM forum_threads WHERE id = ?').get(threadId);
  if (!thread) {
    res.status(404).json({ error: 'Thread not found.' });
    return;
  }

  const id = crypto.randomUUID();
  const now = Date.now();
  db.prepare(
    'INSERT INTO forum_replies (id, thread_id, user_id, body, created_at) VALUES (?, ?, ?, ?, ?)'
  ).run(id, threadId, req.user!.id, body, now);

  res.status(201).json({
    reply: {
      id,
      threadId,
      userId: req.user!.id,
      username: req.user!.username,
      body,
      createdAt: now,
    },
  });
});

app.delete('/api/forums/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const id = String(req.params.id);
  const thread = db
    .prepare('SELECT id, user_id FROM forum_threads WHERE id = ?')
    .get(id) as { id: string; user_id: string } | undefined;

  if (!thread) {
    res.status(404).json({ error: 'Thread not found.' });
    return;
  }
  if (thread.user_id !== req.user!.id) {
    res.status(403).json({ error: 'You can only delete your own threads.' });
    return;
  }

  db.prepare('DELETE FROM forum_threads WHERE id = ?').run(id);
  res.json({ ok: true });
});

app.delete('/api/forums/replies/:id', requireAuth, (req: AuthedRequest, res: Response) => {
  const id = String(req.params.id);
  const reply = db
    .prepare('SELECT id, user_id FROM forum_replies WHERE id = ?')
    .get(id) as { id: string; user_id: string } | undefined;

  if (!reply) {
    res.status(404).json({ error: 'Reply not found.' });
    return;
  }
  if (reply.user_id !== req.user!.id) {
    res.status(403).json({ error: 'You can only delete your own replies.' });
    return;
  }

  db.prepare('DELETE FROM forum_replies WHERE id = ?').run(id);
  res.json({ ok: true });
});

// ==========================================
// ANALYTICS
// ==========================================
app.get('/api/analytics', optionalAuth, (req: AuthedRequest, res: Response) => {
  const scope = req.query.scope === 'mine' && req.user ? 'mine' : 'all';
  const where = scope === 'mine' ? 'WHERE m.user_id = ?' : `WHERE m.status = 'published'`;
  const params = scope === 'mine' ? [req.user!.id] : [];

  const totals = db
    .prepare(
      `SELECT
        COUNT(DISTINCT m.id) AS manga_count,
        COALESCE(SUM(m.views), 0) AS total_views,
        (SELECT COUNT(*) FROM manga_likes ml JOIN manga m2 ON m2.id = ml.manga_id ${where.replace(/m\./g, 'm2.')}) AS total_likes,
        (SELECT COUNT(*) FROM comments c JOIN manga m2 ON m2.id = c.manga_id ${where.replace(/m\./g, 'm2.')}) AS total_comments,
        (SELECT COUNT(*) FROM chapters ch JOIN manga m2 ON m2.id = ch.manga_id ${where.replace(/m\./g, 'm2.')}) AS chapter_count,
        (SELECT COUNT(*) FROM chapter_pages cp JOIN chapters ch ON ch.id = cp.chapter_id JOIN manga m2 ON m2.id = ch.manga_id ${where.replace(/m\./g, 'm2.')}) AS page_count
      FROM manga m
      ${where}`
    )
    .get(...params, ...params, ...params, ...params, ...params) as {
    manga_count: number;
    total_views: number;
    total_likes: number;
    total_comments: number;
    chapter_count: number;
    page_count: number;
  };

  const topByViews = db
    .prepare(
      `SELECT m.id, m.title, m.views,
        (SELECT COUNT(*) FROM manga_likes ml WHERE ml.manga_id = m.id) AS likes_count
       FROM manga m
       ${where}
       ORDER BY m.views DESC, likes_count DESC, m.created_at DESC
       LIMIT 10`
    )
    .all(...params) as Array<{ id: string; title: string; views: number; likes_count: number }>;

  res.json({
    scope,
    totals: {
      mangaCount: totals.manga_count,
      chapterCount: totals.chapter_count,
      pageCount: totals.page_count,
      likes: totals.total_likes,
      comments: totals.total_comments,
      views: totals.total_views,
    },
    topByViews: topByViews.map((r) => ({
      id: r.id,
      title: r.title,
      views: r.views,
      likesCount: r.likes_count,
    })),
  });
});

// Health check for Render and uptime monitors
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

// Multer & Express error handler for API routes
app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof Error) {
    res.status(400).json({ error: err.message });
    return;
  }
  res.status(500).json({ error: 'Unexpected server error.' });
});

async function startServer() {
  const distDir = path.resolve(process.cwd(), 'dist');
  const indexHtmlPath = path.join(distDir, 'index.html');
  const hasDistBuild = fs.existsSync(indexHtmlPath);
  const useViteDev =
    process.env.VITE_DEV === 'true' ||
    (process.env.NODE_ENV !== 'production' && !hasDistBuild);

  if (useViteDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    if (!hasDistBuild) {
      console.log('dist/index.html not found — running Vite production build...');
      const { build } = await import('vite');
      await build();
    }
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(indexHtmlPath);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`It's Manga Time server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
