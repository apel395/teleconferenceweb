import { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, Pause, Play } from 'lucide-react';

const newsSite = 'https://riau.haji.go.id';
const publication = 'https://haji.go.id/berita/dua-tahun-pemerintahan-prabowo-gibran-kemenhaj-benahi-tata-kelola-dan-perkuat-layanan-jemaah-1792484128681';
const featureTitle = 'Transformasi Haji di Era Prabowo';
const mobileQuery = '(max-width: 720px)';
const dateFormat = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta',
});

type News = { title: string; href: string; image: string; date: number; category: string; summary: string };

function parseNews(payload: unknown): News[] {
  const news = (payload as { data?: { news?: unknown } } | null)?.data?.news;
  if (!Array.isArray(news)) return [];
  const articles = new Map<string, News>();
  for (const item of news) {
    const title = typeof item?.title === 'string' ? item.title : item?.title?.id;
    const slug = item?.slug;
    if (item?.status !== 'published' || typeof title !== 'string' || !title.trim()
      || typeof slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(slug)) continue;
    let image = '';
    if (typeof item.thumbnail === 'string' && item.thumbnail) {
      try {
        const url = new URL(item.thumbnail, newsSite);
        if (url.origin === newsSite && url.pathname.startsWith('/uploads/')) image = url.href;
      } catch { /* An article can be displayed without its thumbnail. */ }
    }
    const body = typeof item.content === 'string' ? item.content : item.content?.id;
    const firstParagraph = typeof body === 'string' ? body.trim().split(/\r?\n\s*\r?\n/, 1)[0] : '';
    const summary = firstParagraph.length <= 280 ? firstParagraph : '';
    articles.set(slug, {
      title: title.trim(), href: newsSite + '/berita/' + slug, image,
      date: Date.parse(item.publishDate) || 0, summary,
      category: typeof item.category === 'string' && item.category.trim() ? item.category.trim() : 'Kanwil Riau',
    });
  }
  return [...articles.values()].sort((a, b) => b.date - a.date).slice(0, 5);
}

function NewsImage({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  const [portrait, setPortrait] = useState(false);
  return src && !failed
    ? <div className="portal-news-visual" data-portrait={portrait || undefined}>
      <img src={src} alt="" loading="lazy"
        onLoad={({currentTarget: image}) => setPortrait(image.naturalHeight > image.naturalWidth)}
        onError={() => setFailed(true)}/>
    </div>
    : null;
}

function FeaturedNews({ active = true }: { active?: boolean }) {
  return <article className="portal-news-slide portal-news-feature" aria-hidden={!active}>
    <div className="portal-news-copy portal-news-feature-copy">
      <span className="portal-news-number" aria-hidden="true">10</span>
      <div className="portal-news-feature-text">
        <h3>{featureTitle}</h3>
        <p>Pembenahan penyelenggaraan haji dan umrah agar layanan jemaah lebih transparan dan mudah diakses.</p>
        <a href={publication} className="btn gold" tabIndex={active ? 0 : -1}>Lihat Selengkapnya <ArrowRight size={16} aria-hidden="true"/></a>
      </div>
    </div>
    <NewsImage src="/beranda-transformasi-kaaba.webp"/>
  </article>;
}

function NewsStory({ story, active = true }: { story: News; active?: boolean }) {
  return <article className="portal-news-slide portal-news-story" aria-hidden={!active}>
    <NewsImage src={story.image}/>
    <div className="portal-news-copy">
      <p className="portal-news-meta">
        <span>{story.category}</span>
        {story.date > 0 && <time dateTime={new Date(story.date).toISOString()}>{dateFormat.format(story.date)}</time>}
      </p>
      <h3>{story.title}</h3>
      {story.summary && <p className="portal-news-summary">{story.summary}</p>}
      <a href={story.href} className="portal-news-link" tabIndex={active ? 0 : -1}>Baca selengkapnya <ArrowUpRight size={16} aria-hidden="true"/></a>
    </div>
  </article>;
}

export function KanwilNewsCarousel() {
  const [news, setNews] = useState<News[]>([]);
  const [mobile, setMobile] = useState(() => window.matchMedia(mobileQuery).matches);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const slideCount = news.length + 1;

  useEffect(() => {
    const query = window.matchMedia(mobileQuery);
    const update = (event: MediaQueryListEvent) => setMobile(event.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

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
      .catch(() => { /* The featured article and news index remain available. */ })
      .finally(() => window.clearTimeout(timeout));
    return () => {
      controller.abort();
      window.clearTimeout(timeout);
    };
  }, []);

  useEffect(() => {
    if (mobile || paused || slideCount < 2) return;
    const interval = window.setInterval(() => {
      if (!document.hidden) setIndex(current => (current + 1) % slideCount);
    }, 7500);
    return () => window.clearInterval(interval);
  }, [mobile, paused, slideCount]);

  return <section className="section portal-transformation" aria-label="Transformasi Haji & Berita Terkini">
    {mobile ? <>
      <FeaturedNews/>
      <div className="portal-news-list">
        <div className="portal-news-list-heading">
          <h2>Berita Terkini</h2>
          <a href={newsSite + '/berita'}>Semua berita <ArrowUpRight size={15} aria-hidden="true"/></a>
        </div>
        {news.slice(0, 3).map(story => <NewsStory key={story.href} story={story}/>)}
      </div>
    </> : <>
      <div className="portal-news-carousel" aria-label="Sorotan Kanwil Riau"
        onFocusCapture={event => {
          if (event.target instanceof HTMLAnchorElement) setPaused(true);
        }}>
        <div className="portal-news-viewport">
          <div className="portal-news-track" style={{transform: `translateX(-${index * 100}%)`}} aria-live={paused ? 'polite' : 'off'}>
            <FeaturedNews active={index === 0}/>
            {news.map((story, position) => <NewsStory key={story.href} story={story} active={position + 1 === index}/>)}
          </div>
        </div>
      </div>
      {news.length > 0 && <div className="portal-news-controls">
        <div className="portal-news-dots" role="group" aria-label="Pilih sorotan">
          {[featureTitle, ...news.map(story => story.title)].map((title, position) => <button type="button" key={position}
            className="portal-news-dot" onClick={() => setIndex(position)}
            aria-current={position === index ? 'true' : undefined} aria-label={`Sorotan ${position + 1}: ${title}`}/>)}
        </div>
        <button type="button" className="portal-news-play" onClick={() => setPaused(value => !value)}
          aria-label={paused ? 'Putar otomatis' : 'Jeda putar otomatis'}>{paused ? <Play size={15}/> : <Pause size={15}/>}</button>
      </div>}
    </>}
  </section>;
}
