import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, Pause, Play } from 'lucide-react';

const newsSite = 'https://riau.haji.go.id';
const publication = 'https://haji.go.id/berita/dua-tahun-pemerintahan-prabowo-gibran-kemenhaj-benahi-tata-kelola-dan-perkuat-layanan-jemaah-1792484128681';

const feature = {
  title: 'Transformasi Haji di Era Prabowo',
  label: 'Informasi Umum',
  href: publication,
  image: '/beranda-transformasi-kaaba.webp',
};
type Slide = typeof feature;

function parseNews(payload: unknown): Slide[] {
  const news = (payload as { data?: { news?: unknown } } | null)?.data?.news;
  if (!Array.isArray(news)) return [];
  const slides = new Map<string, Slide & { date: number }>();
  for (const item of news) {
    const title = typeof item?.title === 'string' ? item.title : item?.title?.id;
    const slug = item?.slug;
    if (item?.status !== 'published' || typeof title !== 'string' || !title.trim()
      || typeof slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(slug)) continue;
    const picture = typeof item.thumbnail === 'string' ? item.thumbnail : '';
    let image = '';
    if (picture) {
      try {
        const url = new URL(picture, newsSite);
        if (url.origin === newsSite && url.pathname.startsWith('/uploads/')) image = url.href;
      } catch { /* The story can be displayed without its thumbnail. */ }
    }
    slides.set(slug, {
      title: title.trim(), label: 'Berita Kanwil Riau', href: newsSite + '/berita/' + slug,
      image, date: Date.parse(item.publishDate) || 0,
    });
  }
  return [...slides.values()].sort((a, b) => b.date - a.date).slice(0, 5);
}

export function KanwilNewsCarousel() {
  const [news, setNews] = useState<Slide[]>([]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [hovered, setHovered] = useState(false);
  const slides = [feature, ...news];
  const touchStart = useRef<{x:number;y:number}|null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 6000);
    fetch('/public-feed/kanwil-news', { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error('News feed unavailable');
        return response.json();
      })
      .then(payload => {
        if (!controller.signal.aborted) setNews(parseNews(payload));
      })
      .catch(() => { /* Keep the featured publication and official news link available. */ })
      .finally(() => window.clearTimeout(timeout));
    return () => {
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, []);

  useEffect(() => {
    if (paused || hovered || slides.length < 2) return;
    const interval = window.setInterval(() => {
      if (!document.hidden) setIndex(current => (current + 1) % slides.length);
    }, 7500);
    return () => window.clearInterval(interval);
  }, [paused, hovered, slides.length]);

  function selectSlide(next:number) {
    setPaused(true);
    setIndex(next);
  }

  return <section className="section portal-transformation" aria-label="Transformasi Haji & Berita Terkini">
    <div className="portal-news-carousel" aria-label="Sorotan Kanwil Riau"
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocusCapture={event => {
        if (event.target instanceof HTMLElement && event.target.matches(':focus-visible')) setPaused(true);
      }}>
      <div className="portal-news-viewport"
        onTouchStart={event => {
          const touch=event.touches[0];
          touchStart.current=touch?{x:touch.clientX,y:touch.clientY}:null;
        }}
        onTouchCancel={() => {touchStart.current=null}}
        onTouchEnd={event => {
          const start=touchStart.current;
          touchStart.current=null;
          const touch=event.changedTouches[0];
          if (!start||!touch||slides.length<2) return;
          const distance=touch.clientX-start.x;
          if (Math.abs(distance)>42&&Math.abs(distance)>Math.abs(touch.clientY-start.y)) {
            selectSlide((index+(distance<0?1:-1)+slides.length)%slides.length);
          }
        }}>
        <div className="portal-news-track" style={{transform:`translateX(-${index*100}%)`}} aria-live={paused?'polite':'off'}>
          {slides.map((slide,position)=>{
            const featured=position===0;
            return <article key={slide.href} className={'portal-news-slide'+(featured?' portal-news-feature':'')} aria-hidden={position!==index}>
              {featured?<div className="portal-news-copy portal-news-feature-copy">
                <span className="portal-news-number" aria-hidden="true">10</span>
                <div className="portal-news-feature-text">
                  <h3>{slide.title}</h3>
                  <p>Arah baru penyelenggaraan haji dan umrah yang lebih adil, transparan, modern, dan berorientasi pada pelayanan jemaah.</p>
                  <a href={slide.href} className="btn gold" tabIndex={position===index?0:-1}>Lihat Selengkapnya <ArrowRight size={16} aria-hidden="true"/></a>
                </div>
              </div>:<div className="portal-news-copy">
                <span className="kicker">{slide.label}</span>
                <h3>{slide.title}</h3>
                <a href={slide.href} className="btn primary" tabIndex={position===index?0:-1}>Baca selengkapnya <ArrowUpRight size={16} aria-hidden="true"/></a>
              </div>}
              <div className="portal-news-visual" aria-hidden="true">
                {slide.image&&<img src={slide.image} alt="" loading="lazy" onError={event => {event.currentTarget.hidden=true}}/>}
              </div>
            </article>;
          })}
        </div>
      </div>
    </div>
    {slides.length>1&&<div className="portal-news-controls">
      <div className="portal-news-dots" role="group" aria-label="Pilih sorotan">
        {slides.map((entry,position)=><button type="button" key={entry.href} className="portal-news-dot"
          onClick={() => selectSlide(position)} aria-current={position===index?'true':undefined}
          aria-label={`Sorotan ${position+1}: ${entry.title}`}/>)}
      </div>
      <button type="button" className="portal-news-play" onClick={() => setPaused(value=>!value)}
        aria-label={paused?'Putar otomatis':'Jeda putar otomatis'}>{paused?<Play size={15}/>:<Pause size={15}/>}</button>
    </div>}
  </section>;
}
