import React, { useCallback, useEffect, useRef, useState } from 'react';
import { HERO_SLIDES } from '../types';
import type { MangaSummary } from '../types';
import { Icon } from '../components/Icons';
import { EmptySlotCard, MangaCard } from '../components/MangaCard';

export function DashboardPage({
  topManga,
  totalPublished,
  loading,
  onOpenModal,
  onLike,
  onRead,
  onGoUpload,
}: {
  topManga: MangaSummary[];
  totalPublished: number;
  loading: boolean;
  onOpenModal: (m: MangaSummary) => void;
  onLike: (id: string) => void;
  onRead: (id: string) => void;
  onGoUpload: () => void;
}) {
  const [slide, setSlide] = useState(0);
  const [paused, setPaused] = useState(false);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);
  const touchStartX = useRef<number | null>(null);
  const rowRef = useRef<HTMLDivElement | null>(null);

  const goSlide = useCallback((nextIndex: number) => {
    setSlide((nextIndex + HERO_SLIDES.length) % HERO_SLIDES.length);
  }, []);

  // Autoplay hero carousel unless paused or reduced motion
  useEffect(() => {
    if (paused) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => {
      setSlide((s) => (s + 1) % HERO_SLIDES.length);
    }, 6000);
    return () => window.clearInterval(id);
  }, [paused]);

  // Curved 3D perspective on the TOP 20 row
  const applyCurveAndSync = useCallback(() => {
    const row = rowRef.current;
    if (!row) return;
    setCanPrev(row.scrollLeft >= 4);
    setCanNext(row.scrollLeft <= row.scrollWidth - row.clientWidth - 4);

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const box = row.getBoundingClientRect();
    const mid = box.left + box.width / 2;
    row.querySelectorAll<HTMLElement>('.card').forEach((c) => {
      const x = c.offsetLeft - row.offsetLeft - row.scrollLeft + c.offsetWidth / 2 + box.left;
      const d = Math.max(-1, Math.min(1, (x - mid) / (box.width / 2 || 1)));
      c.style.rotate = `y ${(-d * 14).toFixed(2)}deg`;
    });
  }, []);

  useEffect(() => {
    applyCurveAndSync();
    window.addEventListener('resize', applyCurveAndSync);
    return () => window.removeEventListener('resize', applyCurveAndSync);
  }, [applyCurveAndSync, topManga]);

  function scrollRow(dir: number) {
    const row = rowRef.current;
    if (!row) return;
    row.scrollBy({ left: dir * row.clientWidth * 0.8, behavior: 'smooth' });
  }

  return (
    <div className="page page-dashboard">
      <section
        className="hero"
        id="hero"
        aria-roledescription="carousel"
        aria-label="Featured"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') goSlide(slide - 1);
          if (e.key === 'ArrowRight') goSlide(slide + 1);
        }}
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0].clientX;
          setPaused(true);
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current !== null) {
            const delta = e.changedTouches[0].clientX - touchStartX.current;
            if (Math.abs(delta) > 40) {
              goSlide(slide - Math.sign(delta));
            }
          }
          touchStartX.current = null;
          setPaused(false);
        }}
      >
        <div className="viewport">
          <div className="track" style={{ transform: `translateX(${-100 * slide}%)` }}>
            {HERO_SLIDES.map((s, i) => (
              <div className="slide" key={s.title} aria-label={s.title} aria-hidden={i !== slide}>
                {s.covers ? (
                  <div className="art collage">
                    {s.covers.map((n) => (
                      <img key={n} src={`/assets/c${n}.jpg`} alt="" draggable={false} />
                    ))}
                    <strong>{s.title}</strong>
                  </div>
                ) : (
                  <div className="art">
                    <img
                      src={s.img}
                      alt="Winking anime hero with teal hair against a comic burst"
                      style={s.filter ? { filter: s.filter } : undefined}
                      draggable={false}
                    />
                  </div>
                )}
                <div className="panel">
                  <img
                    className="bg"
                    src={s.img || `/assets/c${s.covers![0]}.jpg`}
                    alt=""
                    draggable={false}
                  />
                  <dl>
                    <div>
                      <Icon name="heart" />
                      <dt>Likes</dt>
                      <dd>{s.likes}</dd>
                    </div>
                    <div>
                      <Icon name="comment" />
                      <dt>Comments</dt>
                      <dd>{s.comments}</dd>
                    </div>
                    <div>
                      <Icon name="eye" />
                      <dt>Views</dt>
                      <dd>{s.views}</dd>
                    </div>
                  </dl>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            className="arrow prev"
            aria-label="Previous slide"
            onClick={() => goSlide(slide - 1)}
          >
            <Icon name="left" />
          </button>
          <button
            type="button"
            className="arrow next"
            aria-label="Next slide"
            onClick={() => goSlide(slide + 1)}
          >
            <Icon name="right" />
          </button>
        </div>

        <div className="dots">
          {HERO_SLIDES.map((s, i) => (
            <button
              key={s.title}
              type="button"
              className={i === slide ? 'on' : ''}
              aria-label={`Slide ${i + 1}`}
              onClick={() => goSlide(i)}
            />
          ))}
        </div>
      </section>

      <section>
        <div className="row-head">
          <h2>TOP 20 of this month</h2>
          <div>
            <button
              type="button"
              aria-label="Scroll left"
              disabled={!canPrev}
              onClick={() => scrollRow(-1)}
            >
              <Icon name="left" />
            </button>
            <button
              type="button"
              aria-label="Scroll right"
              disabled={!canNext}
              onClick={() => scrollRow(1)}
            >
              <Icon name="right" />
            </button>
          </div>
        </div>

        {!loading && totalPublished === 0 ? (
          <div className="first">
            <span>No publish yet.</span>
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
        ) : null}

        <div
          className="row"
          id="row"
          ref={rowRef}
          tabIndex={0}
          onScroll={applyCurveAndSync}
        >
          {Array.from({ length: 20 }, (_, i) => {
            const m = topManga[i];
            if (m) {
              return (
                <MangaCard
                  key={m.id}
                  manga={m}
                  rank={i + 1}
                  onOpen={onOpenModal}
                  onLike={onLike}
                  onRead={onRead}
                />
              );
            }
            return <EmptySlotCard key={`slot-${i + 1}`} rank={i + 1} onUpload={onGoUpload} />;
          })}
        </div>
      </section>
    </div>
  );
}
