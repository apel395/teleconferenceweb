import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Pause, Play } from 'lucide-react';

const newsSite = 'https://riau.haji.go.id';
const publication = 'https://haji.go.id/berita/dua-tahun-pemerintahan-prabowo-gibran-kemenhaj-benahi-tata-kelola-dan-perkuat-layanan-jemaah-1792484128681';

const feature = {
  title: '10 Langkah Transformasi Haji',
  label: 'Informasi Umum',
  href: publication,
  image: '/ilustrasi-jemaah.svg',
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
  const slide = slides[index] ?? feature;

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

  function move(offset: number) {
    setPaused(true);
    setIndex(current => (current + offset + slides.length) % slides.length);
  }

  return <section className="section portal-transformation" aria-labelledby="kanwil-news-title">
    <div className="portal-news-heading">
      <h2 id="kanwil-news-title">Transformasi Haji &amp; Berita Terkini</h2>
      <a href={newsSite + '/berita'}>Semua berita <ArrowUpRight size={16} aria-hidden="true"/></a>
    </div>
    <div className="portal-news-carousel" aria-label="Sorotan Kanwil Riau"
      onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocusCapture={event => {
        if (event.target instanceof HTMLElement && event.target.matches(':focus-visible')) setPaused(true);
      }}>
      <article className="portal-news-slide" aria-live={paused ? 'polite' : 'off'}>
        <div className="portal-news-copy">
          <span className="kicker">{slide.label}</span>
          <h3>{slide.title}</h3>
          {index === 0 && <p>Ringkasan pembenahan penyelenggaraan haji dan umrah dari Kemenhaj RI.</p>}
          <a href={slide.href} className="btn primary">Baca selengkapnya <ArrowUpRight size={16} aria-hidden="true"/></a>
        </div>
        <div className="portal-news-visual" aria-hidden="true">
          {slide.image && <img key={slide.image} src={slide.image} alt="" loading="lazy" onError={event => {event.currentTarget.hidden = true;}}/>}
        </div>
      </article>
      {slides.length > 1 && <div className="portal-news-controls">
        <button type="button" onClick={() => move(-1)} aria-label="Berita sebelumnya"><ArrowLeft size={18}/></button>
        <span aria-label="Urutan sorotan">{index + 1} / {slides.length}</span>
        <button type="button" onClick={() => move(1)} aria-label="Berita berikutnya"><ArrowRight size={18}/></button>
        <button type="button" onClick={() => setPaused(value => !value)} aria-label={paused ? 'Putar otomatis' : 'Jeda putar otomatis'}>
          {paused ? <Play size={16}/> : <Pause size={16}/>}
        </button>
      </div>}
    </div>
  </section>;
}
