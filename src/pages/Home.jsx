import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BiCopy, BiCheck } from 'react-icons/bi';
import { FaDiscord } from 'react-icons/fa';
import { useData } from '../context/DataContext';
import { supabase } from '../supabaseClient';
import { Seo, useCopy } from '../components/ui';
import { formatVnd, plainText } from '../lib/api';
import { formatDuration } from '../lib/playtime';
import { STAT_CATEGORIES, formatStat } from '../lib/gameStats';
import { countdown, describeEvent, useNow } from '../lib/community';
import PixelIcon from '../components/PixelIcon';
import OnlinePlayers from '../components/OnlinePlayers';

// ---------- Cảnh pixel (tạo một lần, cố định theo seed) ----------
const SCENE = (() => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ridge = (n, a, b, c) => Array.from({ length: n }, (_, x) => `${Math.round(a + b * Math.sin(x / c) + 18 * Math.sin(x / 2.3 + 1.7) + rnd() * 10)}%`);
  const COLS = 48;
  const ROWS = 10;
  const h = Array.from({ length: COLS }, (_, x) => Math.round(2 + 1.3 * Math.sin(x / 4.2) + 0.8 * Math.sin(x / 1.7 + 1)));
  const cave = (x, y) => y >= 5 && y <= 7 && x >= 8 && x <= 19 && !(y === 5 && (x < 10 || x > 17));
  const terrain = [];
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      const r = rnd();
      const depth = y - h[x];
      if (depth < 0) { terrain.push({ k: '', bg: 'transparent' }); continue; }
      if (cave(x, y)) {
        const lava = y === 7 && x >= 12 && x <= 15;
        const torch = y === 6 && (x === 9 || x === 18);
        terrain.push({ k: lava ? 'b lit' : torch ? 'torch' : '', bg: lava ? '#ff9f2e' : '#110f0d' });
        continue;
      }
      let bg = '#26231f';
      let k = 'b';
      if (depth === 0) bg = '#4d6b2a';
      else if (depth === 1) bg = r < 0.5 ? '#5a3d22' : '#4e351e';
      else {
        bg = r < 0.33 ? '#2b2a2e' : r < 0.66 ? '#25242a' : '#1f1e23';
        if (r > 0.85) k = 'b ore';
        if (depth > 4 && r > 0.975) { bg = '#f2c14e'; k = 'b lit'; }
      }
      terrain.push({ k, bg });
    }
  }
  return {
    terrain,
    far: ridge(64, 38, 22, 6),
    mid: ridge(48, 24, 14, 4.5),
    dust: Array.from({ length: 14 }, () => ({ x: `${Math.round(rnd() * 100)}%`, y: `${Math.round(20 + rnd() * 30)}%`, t: `${(-rnd() * 9).toFixed(1)}s` })),
    edge: Array.from({ length: 48 }, (_, i) => [8, 16, 24, 16, 24, 8][i % 6]),
  };
})();

const HOTBAR = [
  { to: '/', l: 'Trang chủ', icon: 'block' },
  { to: '/shop', l: 'Cửa hàng', icon: 'chest' },
  { to: '/leaderboard', l: 'Xếp hạng', icon: 'trophy' },
  { to: '/clans', l: 'Clan', icon: 'banner' },
  { to: '/news', l: 'Tin tức', icon: 'scroll' },
  { to: '/rules', l: 'Luật', icon: 'book' },
  { discord: true, l: 'Discord', icon: 'bubble' },
];

const FEATURES = [
  { to: '/events', t: 'Sự kiện mỗi tuần', d: 'Đua đào khoáng, PvP đấu trường, xây theo chủ đề.', icon: 'sword' },
  { to: '/leaderboard', t: 'Bảng xếp hạng', d: 'Giờ chơi, khối đã đào, thành tựu cập nhật tự động.', icon: 'trophy' },
  { to: '/clans', t: 'Clan', d: 'Lập clan, gắn tag trước tên, cùng nhau leo hạng.', icon: 'banner' },
  { to: '/shop', t: 'Ví và cửa hàng', d: 'Nạp một lần, mua vật phẩm ngay trên web, giao tự động.', icon: 'ingot' },
];

const SHOP_ICONS = ['ingot', 'gem', 'chest', 'key'];
const PEDESTAL = [['#f2c14e', 96], ['#cfd3d6', 70], ['#c46a3a', 52]];
const BOARD_TABS = [
  { id: 'play', label: 'Giờ chơi' },
  { id: 'blocks_mined', label: 'Khối đã đào' },
  { id: 'adv_done', label: 'Thành tựu' },
];

const cleanName = (n) => String(n || '').replace(/^[.*]/, '');
const bodyUrl = (n, w) => `https://minotar.net/armor/body/${encodeURIComponent(cleanName(n) || 'MHF_Steve')}/${w}.png`;
// Ảnh nhân vật 3D (visage); lỗi thì quay về ảnh phẳng của minotar
const SkinImg = ({ name, size, alt = '', lazy = false }) => {
  const [fallback, setFallback] = useState(false);
  const n = cleanName(name) || 'MHF_Steve';
  return (
    <img
      className={fallback ? 'flat' : 'v3d'}
      src={fallback ? bodyUrl(n, Math.round(size * 0.75)) : `https://vzge.me/full/${size}/${encodeURIComponent(n)}.png`}
      alt={alt}
      loading={lazy ? 'lazy' : undefined}
      onError={() => !fallback && setFallback(true)}
    />
  );
};
const helmUrl = (n, s) => `https://minotar.net/helm/${encodeURIComponent(cleanName(n) || 'MHF_Steve')}/${s}.png`;
const playerUrl = (n) => `/player/${encodeURIComponent(n)}`;

const perksOf = (desc) => {
  const text = plainText(desc || '');
  const parts = text.split(/\n|•|;|(?<=\.)\s+/).map((s) => s.replace(/^[-+*\s]+/, '').replace(/\.$/, '').trim()).filter(Boolean);
  return parts.length >= 2 ? { list: parts.slice(0, 3) } : { text };
};

const Home = () => {
  const { news, serverStatus, siteSettings } = useData();
  const copy = useCopy();
  const navigate = useNavigate();
  const now = useNow();
  const [copied, setCopied] = useState(false);
  const [products, setProducts] = useState([]);
  const [cats, setCats] = useState({});
  const [hot, setHot] = useState(null);
  const [weekTop, setWeekTop] = useState(undefined);
  const [toast, setToast] = useState(null);
  const [nextEvent, setNextEvent] = useState(undefined);
  const [tab, setTab] = useState('play');
  const [hasStats, setHasStats] = useState(false);
  const [board, setBoard] = useState(null);
  const [clans, setClans] = useState({});

  const ip = siteSettings?.server_ip || 'buildnchill.id.vn';
  const title = siteSettings?.site_title || 'BuildnChill';
  const online = serverStatus?.status === 'Online';
  const rawVersion = String(serverStatus?.version || siteSettings?.server_version || '26.2');
  const version = rawVersion.match(/\d+(\.\d+)+/)?.[0] || rawVersion;
  const players = Number(serverStatus?.players || 0);
  const maxPlayers = Number(serverStatus?.maxPlayers || serverStatus?.max_players || 0);
  const discord = siteSettings?.discord_url || 'https://discord.gg/buildnchill';

  useEffect(() => {
    let alive = true;
    Promise.all([
      supabase.from('products').select('id, name, price, display_price, image_url, description, category_id')
        .eq('active', true).eq('is_deleted', false).order('display_order').limit(4),
      supabase.from('categories').select('id, name').eq('is_deleted', false),
      supabase.rpc('bnc_recent_purchases', { p_limit: 20 }),
    ]).then(([p, c, r]) => {
      if (!alive) return;
      setProducts(p.data || []);
      setCats(Object.fromEntries((c.data || []).map((x) => [x.id, x.name])));
      const count = {};
      (r.data || []).forEach((x) => { count[x.product] = (count[x.product] || 0) + 1; });
      const best = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
      setHot(best ? best[0] : null);
    });
    supabase.rpc('bnc_playtime_top', { p_period: 'week', p_limit: 1 })
      .then(({ data }) => alive && setWeekTop(data?.[0] || null));
    supabase.rpc('bnc_activity_feed', { p_limit: 15, p_joins: false }).then(({ data }) => {
      if (!alive) return;
      setToast((data || []).find((e) => ['advancement', 'milestone', 'top1'].includes(e.kind)) || null);
    });
    supabase.from('server_events').select('id,title,description,starts_at,location')
      .gte('starts_at', new Date().toISOString()).order('starts_at').limit(1).maybeSingle()
      .then(({ data }) => alive && setNextEvent(data || null));
    supabase.rpc('bnc_stat_extras').then(({ error }) => alive && !error && setHasStats(true));
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    let alive = true;
    setBoard(null);
    const req = tab === 'play'
      ? supabase.rpc('bnc_playtime_top', { p_period: 'all', p_limit: 5 })
      : supabase.rpc('bnc_stat_top', { p_stat: tab, p_limit: 5 });
    req.then(({ data }) => {
      if (!alive) return;
      const rows = (data || []).map((r) => ({ name: r.mc_username, value: Number(tab === 'play' ? r.seconds : r.value) || 0 }));
      setBoard(rows);
      rows.slice(3).forEach((r) => {
        supabase.rpc('bnc_player_clan', { p_name: r.name })
          .then(({ data: c }) => alive && setClans((m) => ({ ...m, [r.name]: c?.name || null })), () => {});
      });
    });
    return () => { alive = false; };
  }, [tab]);

  // Phím 1–7 chuyển trang như hotbar trong game
  useEffect(() => {
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || /input|textarea|select/i.test(e.target.tagName) || e.target.isContentEditable) return;
      const i = Number(e.key) - 1;
      const item = HOTBAR[i];
      if (!item || i === 0) return;
      if (item.discord) window.open(discord, '_blank', 'noopener');
      else navigate(item.to);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [navigate, discord]);

  const copyIp = () => {
    copy(ip, `Đã sao chép IP: ${ip}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const fmt = (v) => {
    if (tab === 'play') return formatDuration(v, { coarse: true });
    return formatStat(STAT_CATEGORIES.find((c) => c.id === tab), v, { short: true });
  };
  const tabs = hasStats ? BOARD_TABS : BOARD_TABS.slice(0, 1);
  const podium = board ? [1, 0, 2].map((i) => board[i] && { ...board[i], rank: i + 1, ped: PEDESTAL[i] }).filter(Boolean) : [];
  const rest = board ? board.slice(3) : [];
  const latestNews = (news || []).slice(0, 4);
  const toastMsg = toast ? describeEvent(toast) : null;
  const ev = nextEvent && new Date(nextEvent.starts_at).getTime() > now ? nextEvent : null;
  const cd = ev ? countdown(new Date(ev.starts_at).getTime() - now) : null;
  const fill = online && maxPlayers > 0 ? Math.min(18, Math.max(players > 0 ? 1 : 0, Math.round((players / maxPlayers) * 18))) : 0;
  const heroName = weekTop?.mc_username;
  const xpCells = useMemo(() => Array.from({ length: 18 }, (_, i) => i < fill), [fill]);

  return (
    <div className="mc-home">
      <Seo
        description="BuildnChill là máy chủ Minecraft Sinh Tồn Việt Nam: xây dựng, cày cuốc, chill cùng cộng đồng thân thiện. Gameplay mượt mà, cửa hàng giao vật phẩm tự động 24/7."
        path="/"
      />

      {/* ================= HERO ================= */}
      <header className="mc-hero">
        <div className="mc-stars" />
        <div className="mc-glow" />
        <div className="mc-moon" />
        <div className="mc-ridge far">{SCENE.far.map((h, i) => <i key={i} style={{ height: h }} />)}</div>
        <div className="mc-ridge mid">{SCENE.mid.map((h, i) => <i key={i} style={{ height: h }} />)}</div>
        <div className="mc-dust" aria-hidden="true">{SCENE.dust.map((d, i) => <i key={i} style={{ left: d.x, bottom: d.y, animationDelay: d.t }} />)}</div>

        <div className="container mc-hero-in">
          <div className="mc-hero-copy">
            <span className="mc-chip mc-slot mc-notch">
              <span className={`mc-dot ${online ? '' : 'off'}`} /> {online ? 'Máy chủ đang mở' : 'Máy chủ đang bảo trì'} · Java {version}
            </span>
            <h1>Đào sâu, xây lớn,<br /><span className="g">chill</span> cùng anh em.</h1>
            <p className="mc-lead">{title} là máy chủ Minecraft sinh tồn Việt Nam: clan, bảng xếp hạng, sự kiện mỗi tuần và cửa hàng nạp nhanh qua ví. Không cần cài mod, vào là chơi.</p>

            <div className="mc-srv mc-notch">
              <img className="mc-srv-ico" src="/img/logo.png" alt="" width="64" height="64" />
              <div className="min-w-0">
                <div className="mc-srv-top">
                  <b>{title}</b>
                  <span className="cnt mc-pf">{online ? `${players}/${maxPlayers || '?'}` : 'Bảo trì'}</span>
                  <span className={`mc-sig ${online ? '' : 'off'}`} aria-label={online ? 'Đang online' : 'Offline'}>
                    {[5, 8, 11, 14, 16].map((h) => <i key={h} style={{ height: h }} />)}
                  </span>
                </div>
                <div className="mc-motd">
                  <span className="a">Sinh tồn · Clan · Sự kiện mỗi tuần</span><br />
                  <span className="b">Java {version} · Vật phẩm cửa hàng giao tự động 24/7</span>
                </div>
              </div>
              <div className="mc-srv-ip">
                <span className="ip mc-pf">{ip}</span>
                <button type="button" className="mc-btn mc-notch" onClick={copyIp}>
                  {copied ? <BiCheck size={18} /> : <BiCopy size={16} />} {copied ? 'Đã chép IP' : 'Chép IP'}
                </button>
              </div>
              {online && serverStatus?.hasPlayerList && (serverStatus.onlinePlayers || []).length > 0 && (
                <div className="mc-srv-online"><OnlinePlayers names={serverStatus.onlinePlayers} /></div>
              )}
            </div>
          </div>

          <div className="mc-player">
            <div className="mc-player-fig">
              {heroName && <Link to={playerUrl(heroName)} className="mc-tag mc-pf">{heroName}</Link>}
              <SkinImg name={heroName} size={400} alt={heroName ? `Nhân vật ${heroName}` : ''} />
            </div>
            <div className="mc-player-side">
              {weekTop && (
                <Link to={playerUrl(weekTop.mc_username)} className="mc-mini mc-slot mc-notch">
                  <b className="mc-pf">#1</b>Giờ chơi tuần này · {formatDuration(weekTop.seconds, { coarse: true })}
                </Link>
              )}
              {toast && toastMsg && (
                <Link to={playerUrl(toast.mc_username)} className="mc-adv">
                  <PixelIcon name="block" className="mc-icon" />
                  <div className="min-w-0">
                    <small>{toastMsg.label || 'Thành tựu'} mới!</small>
                    <span><b>{toast.mc_username}</b> {toastMsg.text}</span>
                  </div>
                </Link>
              )}
            </div>
          </div>
        </div>

        <div className="mc-terrain" aria-hidden="true">
          {SCENE.terrain.map((c, i) => <div key={i} className={`c ${c.k}`} style={{ backgroundColor: c.bg }} />)}
        </div>
      </header>

      {/* ================= HOTBAR ================= */}
      <nav className="mc-hotbar" aria-label="Lối tắt">
        {HOTBAR.map((h, i) => {
          const inner = (
            <>
              <span className="k mc-pf">{i + 1}</span>
              <PixelIcon name={h.icon} className="mc-icon" />
              <span className="l">{h.l}</span>
            </>
          );
          return h.discord
            ? <a key={h.l} className="mc-hb" href={discord} target="_blank" rel="noopener noreferrer">{inner}</a>
            : <Link key={h.l} className={`mc-hb ${i === 0 ? 'on' : ''}`} to={h.to}>{inner}</Link>;
        })}
      </nav>

      {/* ================= TÍNH NĂNG + SỰ KIỆN ================= */}
      <section className="mc-band" id="features">
        <div className="container">
          <h2 className="mc-h2">Có gì ở {title}</h2>
          <p className="mc-sub">Một thế giới sinh tồn giữ nguyên chất vanilla, thêm vừa đủ tính năng để chơi lâu dài cùng bạn bè.</p>
          <div className="mc-bento">
            <div className="mc-feat big mc-slot">
              <PixelIcon name="pick" className="mc-icon" />
              <h3>Sinh tồn thuần, giữ nhà an toàn</h3>
              <p>Gameplay gần vanilla, bảo vệ đất chống phá nhà, kinh tế do người chơi tự vận hành. Mọi giờ chơi, khối đã đào và thành tựu được ghi lại trên hồ sơ web của bạn.</p>
              <div className="mc-facts">
                <div><b className="mc-pf">{version}</b>Phiên bản Java</div>
                <div><b className="mc-pf">24/7</b>Máy chủ chạy</div>
                <div><b className="mc-pf">0</b>Mod cần cài</div>
              </div>
            </div>
            {FEATURES.map((f) => (
              <Link key={f.t} to={f.to} className="mc-feat mc-slot">
                <PixelIcon name={f.icon} className="mc-icon" />
                <h3>{f.t}</h3>
                <p>{f.d}</p>
              </Link>
            ))}
          </div>

          {nextEvent !== undefined && (
            <Link to={ev ? `/events#${ev.id}` : '/events'} className="mc-event">
              <div className="min-w-0">
                <span className="mc-kind ember">{ev ? 'Sự kiện sắp diễn ra' : 'Sự kiện'}</span>
                <h3>{ev ? ev.title : 'Chưa có sự kiện mới'}</h3>
                <p>
                  {ev
                    ? <>{new Date(ev.starts_at).toLocaleString('vi-VN', { weekday: 'long', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}{ev.location ? ` · ${ev.location}` : ''}{ev.description ? `. ${plainText(ev.description).slice(0, 140)}` : ''}</>
                    : 'Theo dõi trang Sự kiện hoặc Discord để không bỏ lỡ hoạt động tiếp theo.'}
                </p>
              </div>
              {cd && (
                <div className="mc-count" role="timer" aria-label={`Còn ${cd.d} ngày ${cd.h} giờ ${cd.m} phút`}>
                  {[['Ngày', cd.d], ['Giờ', cd.h], ['Phút', cd.m], ['Giây', cd.s]].map(([l, v]) => (
                    <div key={l}><b className="mc-pf">{String(v).padStart(2, '0')}</b><small>{l}</small></div>
                  ))}
                </div>
              )}
            </Link>
          )}
        </div>
      </section>

      {/* ================= CỬA HÀNG ================= */}
      {products.length > 0 && (
        <>
          <div className="mc-edge" aria-hidden="true">{SCENE.edge.map((h, i) => <i key={i} style={{ height: h }} />)}</div>
          <section className="mc-band alt" id="shop">
            <div className="container">
              <div className="mc-head">
                <div><h2 className="mc-h2">Cửa hàng</h2><p className="mc-sub mb-0">Nạp ví một lần, mua trên web, vật phẩm về thẳng trong game.</p></div>
                <Link to="/shop" className="mc-btn ghost mc-notch">Xem tất cả</Link>
              </div>
              <div className="mc-shop">
                {products.map((p, i) => {
                  const perks = perksOf(p.description);
                  const isHot = hot && hot === p.name;
                  return (
                    <Link key={p.id} to={`/shop?product=${p.id}`} className={`mc-item ${isHot ? 'hot' : ''}`}>
                      {isHot && <span className="mc-ribbon">Bán chạy</span>}
                      <div className="mc-art">
                        {p.image_url ? <img src={p.image_url} alt={p.name} loading="lazy" /> : <PixelIcon name={SHOP_ICONS[i % 4]} className="mc-icon" />}
                      </div>
                      <h3>{p.name}</h3>
                      {cats[p.category_id] && <span className="mc-rar">{cats[p.category_id]}</span>}
                      {perks.list
                        ? <ul>{perks.list.map((k) => <li key={k}>{k}</li>)}</ul>
                        : perks.text && <p className="mc-desc">{perks.text}</p>}
                      <div className="mc-price">
                        <b className="mc-pf">{p.display_price || formatVnd(p.price)}</b>
                        <span className="mc-btn mc-notch">Mua</span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          </section>
        </>
      )}

      {/* ================= XẾP HẠNG + TIN TỨC ================= */}
      <section className="mc-band" id="bxh">
        <div className="container mc-two">
          <div className="mc-panel mc-slot">
            <div className="mc-head mb-3">
              <h2 className="mc-h2 sm">Bảng xếp hạng</h2>
              <Link to="/leaderboard" className="mc-more">Xem đầy đủ</Link>
            </div>
            {tabs.length > 1 && (
              <div className="mc-tabs" role="tablist" aria-label="Mục xếp hạng">
                {tabs.map((t) => (
                  <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>{t.label}</button>
                ))}
              </div>
            )}
            {board === null ? (
              <div className="mc-podium skel" aria-busy="true"><div /><div /><div /></div>
            ) : board.length === 0 ? (
              <p className="mc-empty">Chưa có dữ liệu xếp hạng. Vào game chơi để ghi tên mình lên đây!</p>
            ) : (
              <>
                <div className="mc-podium">
                  {podium.map((p) => (
                    <Link key={p.name} to={playerUrl(p.name)} className="mc-pod">
                      <SkinImg name={p.name} size={256} lazy />
                      <span className="nm">{p.name}</span>
                      <span className="v mc-pf">{fmt(p.value)}</span>
                      <div className="mc-ped mc-pf" style={{ height: p.ped[1], background: p.ped[0] }}>{p.rank}</div>
                    </Link>
                  ))}
                </div>
                {rest.map((r, i) => (
                  <Link key={r.name} to={playerUrl(r.name)} className="mc-row">
                    <span className="rk mc-pf">{i + 4}</span>
                    <img src={helmUrl(r.name, 64)} alt="" loading="lazy" width="40" height="40" />
                    <div className="nm">{r.name}<small>{clans[r.name] ? `Clan ${clans[r.name]}` : 'Chưa có clan'}</small></div>
                    <span className="v mc-pf">{fmt(r.value)}</span>
                  </Link>
                ))}
              </>
            )}
          </div>

          <div id="news">
            <div className="mc-head mb-3">
              <h2 className="mc-h2 sm">Tin tức</h2>
              <Link to="/news" className="mc-more">Tất cả tin</Link>
            </div>
            {latestNews.length === 0 ? (
              <p className="mc-empty">Chưa có bài viết nào.</p>
            ) : (
              <div className="mc-news">
                {latestNews.map((post) => {
                  const d = new Date(post.date || post.created_at);
                  return (
                    <Link key={post.id} to={`/news/${post.slug || post.id}`} className="mc-post mc-slot">
                      <div className="mc-date"><b className="mc-pf">{String(d.getDate()).padStart(2, '0')}</b><small>Th{d.getMonth() + 1}</small></div>
                      <div className="min-w-0">
                        <span className="mc-kind">{post.category || 'Tin tức'}</span>
                        <h3>{post.title}</h3>
                        {post.description && <p>{post.description}</p>}
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ================= CTA ================= */}
      <section className="mc-band mc-cta">
        <div className="container mc-cta-in">
          <div>
            <h2 className="mc-h2">Thế giới đang chờ bạn đặt khối đầu tiên.</h2>
            <p className="mc-sub mb-0">Tham gia Discord để nhận thông báo sự kiện, tìm clan và hỏi admin trực tiếp.</p>
            <div className="mc-xp">
              <div className="bar">{xpCells.map((f, i) => <i key={i} className={f ? 'f' : ''} />)}</div>
              <small>
                <span>{online ? 'Người chơi đang online' : 'Máy chủ đang bảo trì'}</span>
                {online && <b className="mc-pf">{players}{maxPlayers ? `/${maxPlayers}` : ''}</b>}
              </small>
            </div>
          </div>
          <div className="mc-cta-act">
            <button type="button" className="mc-btn mc-notch" onClick={copyIp}>{copied ? <BiCheck size={18} /> : <BiCopy size={16} />} {copied ? 'Đã chép IP' : 'Chép IP'}</button>
            <a className="mc-btn discord mc-notch" href={discord} target="_blank" rel="noopener noreferrer"><FaDiscord size={18} /> Vào Discord</a>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Home;
