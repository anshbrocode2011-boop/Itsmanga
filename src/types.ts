export type RouteName =
  | 'dashboard'
  | 'manga'
  | 'search'
  | 'settings'
  | 'read'
  | 'login'
  | 'comments'
  | 'forums'
  | 'analytics'
  | 'help'
  | 'about';

export interface User {
  id: string;
  username: string;
  email: string;
  createdAt: number;
}

export interface MangaSummary {
  id: string;
  userId: string;
  ownerUsername: string;
  title: string;
  author: string;
  genre: string;
  description: string;
  coverUrl: string;
  status: 'published' | 'draft';
  views: number;
  likesCount: number;
  commentsCount: number;
  chaptersCount: number;
  pagesCount: number;
  liked: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ChapterPage {
  id: string;
  pageOrder: number;
  imageUrl: string;
}

export interface Chapter {
  id: string;
  mangaId: string;
  chapterNumber: number;
  title: string;
  createdAt: number;
  pages: ChapterPage[];
}

export interface MangaDetail extends MangaSummary {
  chapters: Chapter[];
}

export interface CommentItem {
  id: string;
  mangaId: string;
  mangaTitle: string;
  userId: string;
  username: string;
  content: string;
  createdAt: number;
}

export interface ForumThreadSummary {
  id: string;
  userId: string;
  username: string;
  title: string;
  body: string;
  category: string;
  repliesCount: number;
  createdAt: number;
}

export interface ForumReply {
  id: string;
  threadId: string;
  userId: string;
  username: string;
  body: string;
  createdAt: number;
}

export interface ForumThreadDetail {
  id: string;
  userId: string;
  username: string;
  title: string;
  body: string;
  category: string;
  createdAt: number;
  replies: ForumReply[];
}

export interface AnalyticsData {
  scope: 'all' | 'mine';
  totals: {
    mangaCount: number;
    chapterCount: number;
    pageCount: number;
    likes: number;
    comments: number;
    views: number;
  };
  topByViews: Array<{
    id: string;
    title: string;
    views: number;
    likesCount: number;
  }>;
}

export const GENRES = [
  'Action',
  'Comedy',
  'Fantasy',
  'Mystery',
  'Romance',
  'Drama',
  'Horror',
  'Slice of Life',
] as const;

export const FORUM_CATEGORIES = [
  'General',
  'Manga Releases',
  'Creator Tips',
  'Feedback',
] as const;

export interface HeroSlide {
  title: string;
  likes: number;
  comments: number;
  views: number;
  img?: string;
  filter?: string;
  covers?: number[];
}

export const HERO_SLIDES: HeroSlide[] = [
  {
    title: 'Featured: Rainbow Rush',
    likes: 120,
    comments: 16,
    views: 328,
    img: '/assets/hero.jpg',
  },
  {
    title: 'Midnight Remix',
    likes: 98,
    comments: 12,
    views: 284,
    img: '/assets/hero.jpg',
    filter: 'hue-rotate(140deg) saturate(1.1)',
  },
  {
    title: 'Raiikant on zakumi no michi',
    likes: 120,
    comments: 6,
    views: 906,
    covers: [3, 1, 2],
  },
  {
    title: 'The Banuta',
    likes: 120,
    comments: 5,
    views: 869,
    covers: [4, 5, 2],
  },
];
