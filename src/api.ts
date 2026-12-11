import type {
  AnalyticsData,
  CommentItem,
  ForumReply,
  ForumThreadDetail,
  ForumThreadSummary,
  MangaDetail,
  MangaSummary,
  User,
} from './types';

// Keep auth token strictly in memory (never localStorage or sessionStorage)
let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function apiFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }
  if (!(init.body instanceof FormData) && init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...init, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : `Request failed (${res.status})`);
  }
  return data as T;
}

// Auth
export async function signup(payload: {
  username: string;
  email: string;
  password: string;
}): Promise<{ token: string; user: User }> {
  const data = await apiFetch<{ token: string; user: User }>('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setAuthToken(data.token);
  return data;
}

export async function login(payload: {
  identifier: string;
  password: string;
}): Promise<{ token: string; user: User }> {
  const data = await apiFetch<{ token: string; user: User }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setAuthToken(data.token);
  return data;
}

export async function logout(): Promise<void> {
  try {
    await apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
  } finally {
    setAuthToken(null);
  }
}

// Manga
export async function fetchMangaList(params?: {
  q?: string;
  genre?: string;
  topMonth?: boolean;
  mine?: boolean;
}): Promise<MangaSummary[]> {
  const sp = new URLSearchParams();
  if (params?.q) sp.set('q', params.q);
  if (params?.genre && params.genre !== 'All') sp.set('genre', params.genre);
  if (params?.topMonth) sp.set('topMonth', '1');
  if (params?.mine) sp.set('mine', '1');
  const qs = sp.toString();
  const data = await apiFetch<{ manga: MangaSummary[] }>(`/api/manga${qs ? `?${qs}` : ''}`);
  return data.manga;
}

export async function fetchMangaDetail(id: string): Promise<MangaDetail> {
  const data = await apiFetch<{ manga: MangaDetail }>(`/api/manga/${encodeURIComponent(id)}`);
  return data.manga;
}

export async function createManga(formData: FormData): Promise<MangaDetail> {
  const data = await apiFetch<{ manga: MangaDetail }>('/api/manga', {
    method: 'POST',
    body: formData,
  });
  return data.manga;
}

export async function updateManga(id: string, formData: FormData): Promise<MangaDetail> {
  const data = await apiFetch<{ manga: MangaDetail }>(`/api/manga/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: formData,
  });
  return data.manga;
}

export async function updateMangaStatus(
  id: string,
  status: 'published' | 'draft'
): Promise<MangaDetail> {
  const data = await apiFetch<{ manga: MangaDetail }>(
    `/api/manga/${encodeURIComponent(id)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }
  );
  return data.manga;
}

export async function deleteManga(id: string): Promise<void> {
  await apiFetch<{ ok: boolean }>(`/api/manga/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export async function deleteAllMyManga(): Promise<void> {
  await apiFetch<{ ok: boolean }>('/api/manga', { method: 'DELETE' });
}

export async function recordMangaView(id: string): Promise<number> {
  const data = await apiFetch<{ views: number }>(`/api/manga/${encodeURIComponent(id)}/view`, {
    method: 'POST',
  });
  return data.views;
}

export async function toggleMangaLike(
  id: string
): Promise<{ liked: boolean; likesCount: number }> {
  return apiFetch<{ liked: boolean; likesCount: number }>(
    `/api/manga/${encodeURIComponent(id)}/like`,
    { method: 'POST' }
  );
}

// Chapters
export async function addChapter(mangaId: string, formData: FormData): Promise<MangaDetail> {
  const data = await apiFetch<{ manga: MangaDetail }>(
    `/api/manga/${encodeURIComponent(mangaId)}/chapters`,
    {
      method: 'POST',
      body: formData,
    }
  );
  return data.manga;
}

export async function updateChapter(chapterId: string, formData: FormData): Promise<MangaDetail> {
  const data = await apiFetch<{ manga: MangaDetail }>(
    `/api/chapters/${encodeURIComponent(chapterId)}`,
    {
      method: 'PUT',
      body: formData,
    }
  );
  return data.manga;
}

export async function deleteChapter(chapterId: string): Promise<MangaDetail> {
  const data = await apiFetch<{ manga: MangaDetail }>(
    `/api/chapters/${encodeURIComponent(chapterId)}`,
    { method: 'DELETE' }
  );
  return data.manga;
}

// Comments
export async function fetchComments(mangaId?: string): Promise<CommentItem[]> {
  const qs = mangaId ? `?mangaId=${encodeURIComponent(mangaId)}` : '';
  const data = await apiFetch<{ comments: CommentItem[] }>(`/api/comments${qs}`);
  return data.comments;
}

export async function postComment(mangaId: string, content: string): Promise<CommentItem> {
  const data = await apiFetch<{ comment: CommentItem }>('/api/comments', {
    method: 'POST',
    body: JSON.stringify({ mangaId, content }),
  });
  return data.comment;
}

export async function deleteComment(commentId: string): Promise<void> {
  await apiFetch<{ ok: boolean }>(`/api/comments/${encodeURIComponent(commentId)}`, {
    method: 'DELETE',
  });
}

// Forums
export async function fetchForumThreads(): Promise<ForumThreadSummary[]> {
  const data = await apiFetch<{ threads: ForumThreadSummary[] }>('/api/forums');
  return data.threads;
}

export async function fetchForumThread(threadId: string): Promise<ForumThreadDetail> {
  const data = await apiFetch<{ thread: ForumThreadDetail }>(
    `/api/forums/${encodeURIComponent(threadId)}`
  );
  return data.thread;
}

export async function createForumThread(payload: {
  title: string;
  body: string;
  category: string;
}): Promise<ForumThreadSummary> {
  const data = await apiFetch<{ thread: ForumThreadSummary }>('/api/forums', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.thread;
}

export async function postForumReply(threadId: string, body: string): Promise<ForumReply> {
  const data = await apiFetch<{ reply: ForumReply }>(
    `/api/forums/${encodeURIComponent(threadId)}/replies`,
    {
      method: 'POST',
      body: JSON.stringify({ body }),
    }
  );
  return data.reply;
}

export async function deleteForumThread(threadId: string): Promise<void> {
  await apiFetch<{ ok: boolean }>(`/api/forums/${encodeURIComponent(threadId)}`, {
    method: 'DELETE',
  });
}

export async function deleteForumReply(replyId: string): Promise<void> {
  await apiFetch<{ ok: boolean }>(`/api/forums/replies/${encodeURIComponent(replyId)}`, {
    method: 'DELETE',
  });
}

// Analytics
export async function fetchAnalytics(scope: 'all' | 'mine'): Promise<AnalyticsData> {
  return apiFetch<AnalyticsData>(`/api/analytics?scope=${scope}`);
}
