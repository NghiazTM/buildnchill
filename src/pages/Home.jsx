import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BiCopy, BiCheck, BiStore, BiTrophy, BiGroup, BiCalendarEvent, BiNews, BiBookOpen, BiShieldQuarter, BiWallet, BiRightArrowAlt,
} from 'react-icons/bi';
import { FaDiscord } from 'react-icons/fa';
import { useData } from '../context/DataContext';
import { supabase } from '../supabaseClient';
import { Seo, useCopy } from '../components/ui';
import { formatVnd, plainText } from '../lib/api';
import { formatDuration } from '../lib/playtime';
import { STAT_CATEGORIES, formatStat } from '../lib/gameStats';
import { countdown, describeEvent, useNow } from '../lib/community';
import OnlinePlayers from '../components/OnlinePlayers';

const QUICK = [
  { to: '/shop', l: 'Cửa hàng', Icon: BiStore },
  { to: '/leaderboard', l: 'Xếp hạng', Icon: BiTrophy },
  { to: '/clans', l: 'Clan', Icon: BiGroup },
  { to: '/events', l: 'Sự kiện', Icon: BiCalendarEvent },
  { to: '/news', l: 'Tin tức', Icon: BiNews },
  { to: '/rules', l: 'Luật', Icon: BiBookOpen },
];

const FEATURES = [
  { to: '/events', t: 'Sự kiện mỗi tuần', d: 'Đua đào khoáng, PvP đấu trường, xây theo chủ đề.', Icon: BiCalendarEvent },
  { to: '/leaderboard', t: 'Bảng xếp hạng', d: 'Giờ chơi, khối đã đào, thành tựu cập nhật tự động.', Icon: BiTrophy },
  { to: '/clans', t: 'Clan', d: 'Lập clan, gắn tag trước tên, cùng nhau leo hạng.', Icon: BiGroup },
  { to: '/shop', t: 'Ví và cửa hàng', d: 'Nạp một lần, mua vật phẩm ngay trên web, giao tự động.', Icon: BiWallet },
];

const PEDESTAL = [['gold', 96], ['silver', 70], ['bronze', 52]];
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
const priceOf = (p) => p.display_price || formatVnd(p.price);

const Home = () => {
  const { news, serverStatus, siteSettings } = useData();
  const copy = useCopy();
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
  const heroName = weekTop?.mc_username;
  const pct = online && maxPlayers > 0 ? Math.min(100, Math.round((players / maxPlayers) * 100)) : 0;
  const featured = products.find((p) => p.name === hot) || products[0];
  const others = products.filter((p) => p !== featured).slice(0, 3);
  const onlineNames = serverStatus?.onlinePlayers || [];

  return (
    <div className="es-home">
      <Seo
        description="BuildnChill là máy chủ Minecraft Sinh Tồn Việt Nam: xây dựng, cày cuốc, chill cùng cộng đồng thân thiện. Gameplay mượt mà, cửa hàng giao vật phẩm tự động 24/7."
        path="/"
      />

      {/* ================= HERO ================= */}
      <header className="es-hero">
        <div className="container es-hero-in">
          <div className="es-hero-copy">
            <span className={`es-tag ${online ? '' : 'off'}`}>{online ? 'Máy chủ đang mở' : 'Đang bảo trì'} · Java {version}</span>
            <h1>Đào sâu, xây lớn,<br /><span>chill</span> cùng anh em.</h1>
            <p className="es-lead">{title} là máy chủ Minecraft sinh tồn Việt Nam: clan, bảng xếp hạng, sự kiện mỗi tuần và cửa hàng nạp nhanh qua ví. Không cần cài mod, vào là chơi.</p>

            <div className="es-srv es-cut">
              <div className="es-srv-top">
                <img src="/img/logo.png" alt="" width="52" height="52" />
                <div className="min-w-0">
                  <b>{title}</b>
                  <span>Sinh tồn · Clan · Sự kiện mỗi tuần</span>
                </div>
                <div className="es-srv-count">
                  <strong>{online ? players : '—'}</strong>
                  <small>{online ? `/ ${maxPlayers || '?'} online` : 'bảo trì'}</small>
                </div>
              </div>
              <div className="es-srv-ip">
                <code>{ip}</code>
                <button type="button" className="es-btn" onClick={copyIp}>
                  {copied ? <BiCheck size={18} /> : <BiCopy size={16} />} {copied ? 'Đã chép IP' : 'Chép IP'}
                </button>
              </div>
              {online && serverStatus?.hasPlayerList && onlineNames.length > 0 && (
                <div className="es-srv-online"><OnlinePlayers names={onlineNames} /></div>
              )}
            </div>
          </div>

          <div className="es-player">
            <div className="es-player-fig">
              {heroName && <Link to={playerUrl(heroName)} className="es-nametag">{heroName}</Link>}
              <SkinImg name={heroName} size={400} alt={heroName ? `Nhân vật ${heroName}` : ''} />
            </div>
            <div className="es-player-side">
              {weekTop && (
                <Link to={playerUrl(weekTop.mc_username)} className="es-stat es-cut">
                  <strong>#1</strong>
                  <span>Giờ chơi tuần này · {formatDuration(weekTop.seconds, { coarse: true })}</span>
                </Link>
              )}
              {toast && toastMsg && (
                <Link to={playerUrl(toast.mc_username)} className="es-toast es-cut">
                  <small>{toastMsg.label || 'Thành tựu'} mới</small>
                  <span><b>{toast.mc_username}</b> {toastMsg.text}</span>
                </Link>
              )}
            </div>
          </div>
        </div>
      </header>
      <div className="es-hazard" aria-hidden="true" />

      {/* ================= LỐI TẮT ================= */}
      <nav className="container es-quick" aria-label="Lối tắt">
        {QUICK.map(({ to, l, Icon }) => (
          <Link key={to} to={to}><Icon size={20} /> {l}</Link>
        ))}
        <a href={discord} target="_blank" rel="noopener noreferrer" className="discord"><FaDiscord size={19} /> Discord</a>
      </nav>

      {/* ================= TÍNH NĂNG + SỰ KIỆN ================= */}
      <section className="es-band">
        <div className="container">
          <h2 className="es-h2">Có gì ở <span>{title}</span></h2>
          <p className="es-sub">Một thế giới sinh tồn giữ nguyên chất vanilla, thêm vừa đủ tính năng để chơi lâu dài cùng bạn bè.</p>
          <div className="es-bento">
            <div className="es-feat big es-cut">
              <span className="es-ico"><BiShieldQuarter size={26} /></span>
              <h3>Sinh tồn thuần, giữ nhà an toàn</h3>
              <p>Gameplay gần vanilla, bảo vệ đất chống phá nhà, kinh tế do người chơi tự vận hành. Mọi giờ chơi, khối đã đào và thành tựu được ghi lại trên hồ sơ web của bạn.</p>
              <div className="es-facts">
                <div><strong>{version}</strong>Phiên bản Java</div>
                <div><strong>24/7</strong>Máy chủ chạy</div>
                <div><strong>0</strong>Mod cần cài</div>
              </div>
            </div>
            {FEATURES.map(({ to, t, d, Icon }) => (
              <Link key={t} to={to} className="es-feat es-cut">
                <span className="es-ico"><Icon size={24} /></span>
                <h3>{t}</h3>
                <p>{d}</p>
              </Link>
            ))}
          </div>

          {nextEvent !== undefined && (
            <Link to={ev ? `/events#${ev.id}` : '/events'} className="es-event es-cut">
              <div className="min-w-0">
                <span className="es-tag ember">{ev ? 'Sự kiện sắp diễn ra' : 'Sự kiện'}</span>
                <h3>{ev ? ev.title : 'Chưa có sự kiện mới'}</h3>
                <p>
                  {ev
                    ? <>{new Date(ev.starts_at).toLocaleString('vi-VN', { weekday: 'long', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}{ev.location ? ` · ${ev.location}` : ''}{ev.description ? `. ${plainText(ev.description).slice(0, 140)}` : ''}</>
                    : 'Theo dõi trang Sự kiện hoặc Discord để không bỏ lỡ hoạt động tiếp theo.'}
                </p>
              </div>
              {cd && (
                <div className="es-count" role="timer" aria-label={`Còn ${cd.d} ngày ${cd.h} giờ ${cd.m} phút`}>
                  {[['Ngày', cd.d], ['Giờ', cd.h], ['Phút', cd.m], ['Giây', cd.s]].map(([l, v]) => (
                    <div key={l}><strong>{String(v).padStart(2, '0')}</strong><small>{l}</small></div>
                  ))}
                </div>
              )}
            </Link>
          )}
        </div>
      </section>

      {/* ================= CỬA HÀNG ================= */}
      {featured && (
        <section className="es-band alt">
          <div className="container">
            <div className="es-head">
              <div><h2 className="es-h2">Cửa hàng</h2><p className="es-sub mb-0">Nạp ví một lần, mua trên web, vật phẩm về thẳng trong game.</p></div>
              <Link to="/shop" className="es-btn dark">Xem tất cả <BiRightArrowAlt size={18} /></Link>
            </div>

            <Link to={`/shop?product=${featured.id}`} className="es-feature es-cut">
              <div className="es-feature-copy">
                <span className="es-tag ember">{hot === featured.name ? 'Bán chạy' : 'Nổi bật'}</span>
                <h3>{featured.name}</h3>
                {cats[featured.category_id] && <small>{cats[featured.category_id]} · giao tự động</small>}
                {plainText(featured.description) && <p>{plainText(featured.description).slice(0, 160)}</p>}
                <div className="es-feature-buy"><strong>{priceOf(featured)}</strong><span className="es-btn">Mua ngay</span></div>
              </div>
              <div className="es-feature-art">
                {featured.image_url ? <img src={featured.image_url} alt={featured.name} loading="lazy" /> : <BiStore size={120} />}
              </div>
            </Link>

            {others.length > 0 && (
              <div className="es-cards">
                {others.map((p) => (
                  <Link key={p.id} to={`/shop?product=${p.id}`} className="es-card es-cut">
                    <div className="es-card-pic es-cut">
                      {p.image_url ? <img src={p.image_url} alt={p.name} loading="lazy" /> : <BiStore size={64} />}
                    </div>
                    <h3>{p.name}</h3>
                    <small>{cats[p.category_id] || 'Vật phẩm'} · giao tự động</small>
                    <div className="es-card-row"><strong>{priceOf(p)}</strong><span className="es-btn sm">Mua</span></div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ================= XẾP HẠNG + TIN TỨC ================= */}
      <section className="es-band">
        <div className="container es-two">
          <div className="es-panel es-cut">
            <div className="es-head sm">
              <h2 className="es-h2 sm">Bảng xếp hạng</h2>
              <Link to="/leaderboard" className="es-more">Xem đầy đủ <BiRightArrowAlt /></Link>
            </div>
            {tabs.length > 1 && (
              <div className="es-tabs" role="tablist" aria-label="Mục xếp hạng">
                {tabs.map((t) => (
                  <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>{t.label}</button>
                ))}
              </div>
            )}
            {board === null ? (
              <div className="es-podium skel" aria-busy="true"><div /><div /><div /></div>
            ) : board.length === 0 ? (
              <p className="es-empty">Chưa có dữ liệu xếp hạng. Vào game chơi để ghi tên mình lên đây!</p>
            ) : (
              <>
                <div className="es-podium">
                  {podium.map((p) => (
                    <Link key={p.name} to={playerUrl(p.name)} className="es-pod">
                      <SkinImg name={p.name} size={256} lazy />
                      <span className="nm">{p.name}</span>
                      <span className="v">{fmt(p.value)}</span>
                      <div className={`es-ped ${p.ped[0]}`} style={{ height: p.ped[1] }}>{p.rank}</div>
                    </Link>
                  ))}
                </div>
                {rest.map((r, i) => (
                  <Link key={r.name} to={playerUrl(r.name)} className="es-row">
                    <span className="rk">{i + 4}</span>
                    <img src={helmUrl(r.name, 64)} alt="" loading="lazy" width="40" height="40" />
                    <div className="nm">{r.name}<small>{clans[r.name] ? `Clan ${clans[r.name]}` : 'Chưa có clan'}</small></div>
                    <span className="v">{fmt(r.value)}</span>
                  </Link>
                ))}
              </>
            )}
          </div>

          <div>
            <div className="es-head sm">
              <h2 className="es-h2 sm">Tin tức</h2>
              <Link to="/news" className="es-more">Tất cả tin <BiRightArrowAlt /></Link>
            </div>
            {latestNews.length === 0 ? (
              <p className="es-empty">Chưa có bài viết nào.</p>
            ) : (
              <div className="es-news">
                {latestNews.map((post) => {
                  const d = new Date(post.date || post.created_at);
                  return (
                    <Link key={post.id} to={`/news/${post.slug || post.id}`} className="es-post es-cut">
                      <div className="es-date"><strong>{String(d.getDate()).padStart(2, '0')}</strong><small>Th{d.getMonth() + 1}</small></div>
                      <div className="min-w-0">
                        <span className="es-kind">{post.category || 'Tin tức'}</span>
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
      <section className="es-cta">
        <div className="container es-cta-in">
          <div>
            <h2 className="es-h2">Thế giới đang chờ bạn <span>đặt khối đầu tiên.</span></h2>
            <p className="es-sub mb-0">Tham gia Discord để nhận thông báo sự kiện, tìm clan và hỏi admin trực tiếp.</p>
            <div className="es-meter">
              <div className="bar"><i style={{ width: `${pct}%` }} /></div>
              <small><span>{online ? 'Người chơi đang online' : 'Máy chủ đang bảo trì'}</span>{online && <b>{players}{maxPlayers ? `/${maxPlayers}` : ''}</b>}</small>
            </div>
          </div>
          <div className="es-cta-act">
            <button type="button" className="es-btn" onClick={copyIp}>{copied ? <BiCheck size={18} /> : <BiCopy size={16} />} {copied ? 'Đã chép IP' : 'Chép IP'}</button>
            <a className="es-btn discord" href={discord} target="_blank" rel="noopener noreferrer"><FaDiscord size={18} /> Vào Discord</a>
          </div>
        </div>
      </section>
    </div>
  );
};

export default Home;
