import React, { useEffect, useRef, useState } from 'react';
import { Icon } from './Icons';

interface BotMessage {
  id: number;
  role: 'assistant' | 'user';
  text: string;
}

const QUICK_TOPICS: Array<{ label: string; prompt: string }> = [
  { label: 'How to upload manga', prompt: 'How do I upload a manga?' },
  { label: 'Add chapters', prompt: 'How do I add more chapters?' },
  { label: 'File formats & order', prompt: 'What file formats and page order work?' },
  { label: 'Edit / Publish / Delete', prompt: 'How do I edit, publish, or delete manga?' },
  { label: 'Account & Reading', prompt: 'How do accounts and reading work?' },
];

function getAppOnlyAnswer(rawInput: string): string {
  const q = rawInput.toLowerCase().trim();

  if (!q) {
    return 'Ask me anything about uploading manga files or using the features inside It’s Manga Time.';
  }

  // Greeting
  if (/^(hi|hello|hey|yo|help|start|menu)\b/.test(q)) {
    return (
      'Welcome to It’s Manga Time! I can guide you step by step on:\n' +
      '1. Uploading a new manga & cover image\n' +
      '2. Adding, editing, or deleting chapters\n' +
      '3. Supported image formats & page ordering\n' +
      '4. Signing up, publishing drafts, reading, comments, forums & analytics.'
    );
  }

  // Chapter upload / management
  if (/(chapter|add chapter|next chapter|episode|replace page|manage chapter)/.test(q)) {
    return (
      'Steps to add or manage chapters:\n' +
      '1. Log in and open Settings from the left sidebar.\n' +
      '2. Scroll to "Your uploads" and click "Chapters" on your manga.\n' +
      '3. Enter the chapter number and title, then select all page images for that chapter.\n' +
      '4. Click "Add chapter" to save it to the database.\n' +
      '5. You can also edit any chapter title/pages or delete extra chapters right inside that panel.'
    );
  }

  // File formats, sizes, page sorting
  if (/(format|file type|jpg|jpeg|png|webp|gif|pdf|cbz|zip|size|limit|order|sort|name|naming)/.test(q)) {
    return (
      'Supported files & page order rules:\n' +
      '• Formats: JPG, PNG, WEBP, and GIF images (up to 10 MB per image, up to 120 pages per chapter upload).\n' +
      '• PDF and CBZ archives are not accepted directly—extract pages as images first.\n' +
      '• Page order: Pages are sorted naturally by filename (e.g., 01.jpg, 02.jpg, 03.jpg ... 10.jpg).\n' +
      '• Cover image: Optional—if left blank, the first page of Chapter 1 is used automatically.'
    );
  }

  // Edit, publish, draft, delete
  if (/(edit|delete|remove|draft|unpublish|publish|update|change cover|status)/.test(q)) {
    return (
      'How to edit, publish/unpublish, or delete your manga:\n' +
      '1. Open Settings (while logged in) and scroll to "Your uploads".\n' +
      '2. Click "Edit" to change title, author, genre, description, status, or cover image.\n' +
      '3. Use "Publish" or "Move to Draft" to control whether readers can see your manga in the Library & Top 20.\n' +
      '4. Click "Delete" on a manga (or "Delete all uploads") and confirm in the popup to remove it permanently from the database.'
    );
  }

  // Upload new manga
  if (/(upload|how to|step|add manga|new manga|submit|create manga|post manga|cover)/.test(q)) {
    return (
      'Step-by-step guide to upload your manga:\n' +
      '1. Click "Login" in the top bar and sign in (or switch to "Sign Up" with username, email & password).\n' +
      '2. Open "Settings" in the sidebar.\n' +
      '3. Fill in Title, Author, Genre, Description (optional), and choose "Publish now" or "Save as Draft".\n' +
      '4. Choose a Cover image (optional—first page is used if left empty).\n' +
      '5. Select all Chapter 1 page images (JPG, PNG, WEBP, or GIF). Name them 01, 02, 03… so they stay in order.\n' +
      '6. Click "Publish" (or "Save Draft"). Published manga immediately appear in Manga, Search, and TOP 20 of this month!'
    );
  }

  // Account / signup / login
  if (/(account|login|log in|sign up|signup|register|password|username|email|logout|google)/.test(q)) {
    return (
      'Accounts & Login in It’s Manga Time:\n' +
      '1. Click "Login" in the top bar or "Log In" in the sidebar.\n' +
      '2. Choose "Sign Up" to create an account with a username, email, and password (8+ characters).\n' +
      '3. Log in anytime using either your email or username plus password.\n' +
      '4. Signing in unlocks uploading/editing manga, managing chapters, liking titles, commenting, and posting in Forums.'
    );
  }

  // Reader, search, top 20, comments, forums, analytics
  if (/(read|reader|view|like|comment|forum|thread|analytic|stats|search|top 20|dashboard|help|about|app|feature)/.test(q)) {
    return (
      'Navigating It’s Manga Time:\n' +
      '• Dashboard: Browse featured banners and TOP 20 of this month (ranked by likes, views, and newest).\n' +
      '• Manga & Search: Filter by genre or search by title, author, or genre.\n' +
      '• Reader: Click "Read now" on any manga to switch chapters, toggle Vertical Strip or Single Page view, enter Full Screen reading mode (press F), like, and comment.\n' +
      '• Forums & Comments: Start discussion threads, post replies, and comment on published titles.\n' +
      '• Analytics: Track real likes, comments, views, chapters, and pages across the platform or your own uploads.'
    );
  }

  // Strictly refuse non-app / off-topic questions
  return (
    'I’m the It’s Manga Time Upload Guide Bot. I can only help with step-by-step file upload instructions and using features inside this app.\n\n' +
    'Try tapping one of the quick buttons below, or ask about uploading manga, adding chapters, supported image formats, or managing your account.'
  );
}

export function UploadGuideBot({
  isOpen,
  onToggle,
}: {
  isOpen: boolean;
  onToggle: (open: boolean) => void;
}) {
  const [messages, setMessages] = useState<BotMessage[]>([
    {
      id: 1,
      role: 'assistant',
      text:
        'Hi! I’m the Upload Guide Bot for It’s Manga Time. Ask me how to upload manga files, add chapters, or use any feature in this app.',
    },
  ]);
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  function sendPrompt(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    const reply = getAppOnlyAnswer(trimmed);
    setMessages((prev) => [
      ...prev,
      { id: Date.now(), role: 'user', text: trimmed },
      { id: Date.now() + 1, role: 'assistant', text: reply },
    ]);
    setInput('');
  }

  return (
    <>
      {isOpen ? (
        <aside className="guide-bot-panel" aria-label="Upload Guide Bot">
          <div className="guide-bot-head">
            <div className="guide-bot-title">
              <div className="guide-bot-avatar">
                <Icon name="bot" />
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '14.5px' }}>Upload Guide Bot</div>
                <div style={{ fontSize: '11.5px', color: '#e5d4f7' }}>
                  App &amp; file upload steps only
                </div>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close Upload Guide Bot"
              onClick={() => onToggle(false)}
              style={{ padding: '4px' }}
            >
              <Icon name="close" />
            </button>
          </div>

          <div className="guide-bot-messages">
            {messages.map((m) => (
              <div key={m.id} className={`bot-msg ${m.role}`}>
                {m.text}
              </div>
            ))}
            <div ref={endRef} />
          </div>

          <div className="guide-bot-chips">
            {QUICK_TOPICS.map((t) => (
              <button key={t.label} type="button" onClick={() => sendPrompt(t.prompt)}>
                {t.label}
              </button>
            ))}
          </div>

          <form
            className="guide-bot-input"
            onSubmit={(e) => {
              e.preventDefault();
              sendPrompt(input);
            }}
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask how to upload or use the app…"
              aria-label="Ask the Upload Guide Bot"
              maxLength={180}
            />
            <button type="submit" aria-label="Send question">
              <Icon name="send" />
            </button>
          </form>
        </aside>
      ) : null}

      <button
        type="button"
        className="guide-bot-fab"
        aria-expanded={isOpen}
        aria-label="Open Upload Guide Bot"
        onClick={() => onToggle(!isOpen)}
      >
        <Icon name="bot" />
        <span>Upload Bot</span>
      </button>
    </>
  );
}
