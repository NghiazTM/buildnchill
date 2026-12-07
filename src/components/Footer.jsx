import { Link } from 'react-router-dom';
import { FaDiscord, FaFacebookF, FaTiktok, FaYoutube } from 'react-icons/fa';
import { BiCopy } from 'react-icons/bi';
import { useData } from '../context/DataContext';
import { useCopy } from './ui';

const COLS = [
  { h: 'Máy chủ', links: [['/about', 'Giới thiệu'], ['/rules', 'Luật chơi'], ['/faq', 'Hỏi đáp'], ['/news', 'Tin tức']] },
  { h: 'Cộng đồng', links: [['/leaderboard', 'Bảng xếp hạng'], ['/clans', 'Clan'], ['/events', 'Sự kiện'], ['/builds', 'Công trình'], ['/stats', 'Thống kê'], ['/vote', 'Bình chọn']] },
  { h: 'Hỗ trợ', links: [['/shop', 'Cửa hàng'], ['/recharge', 'Nạp tiền'], ['/profile', 'Lịch sử đơn hàng'], ['/contact', 'Liên hệ']] },
];

const Footer = () => {
  const { siteSettings, serverStatus } = useData();
  const copy = useCopy();
  const title = siteSettings?.site_title || 'BuildnChill';
  const ip = siteSettings?.server_ip || 'buildnchill.id.vn';
  const online = serverStatus?.status === 'Online';

  const socials = [
    { icon: FaDiscord, href: siteSettings?.discord_url || 'https://discord.gg/buildnchill', label: 'Discord' },
    siteSettings?.facebook_url && { icon: FaFacebookF, href: siteSettings.facebook_url, label: 'Facebook' },
    siteSettings?.youtube_url && { icon: FaYoutube, href: siteSettings.youtube_url, label: 'YouTube' },
    siteSettings?.tiktok_url && { icon: FaTiktok, href: siteSettings.tiktok_url, label: 'TikTok' },
  ].filter(Boolean);

  return (
    <>
      <div className="mc-stripe" aria-hidden="true" />
      <footer className="mc-footer">
        <div className="container">
          <div className="mc-foot">
            <div>
              <Link to="/" className="bnc-brand mb-3">
                <img src="/img/logo.png" alt="" width="34" height="34" />
                <span>{title}</span>
              </Link>
              <p className="mb-3">Máy chủ Minecraft sinh tồn cộng đồng. Không liên kết với Mojang hay Microsoft.</p>
              <button type="button" className="mc-foot-ip" onClick={() => copy(ip, 'Đã sao chép IP máy chủ')} title="Sao chép IP">
                <span className={`mc-dot ${online ? '' : 'off'}`} />
                <span className="mc-pf">{ip}</span>
                <BiCopy />
              </button>
              <div className="d-flex gap-2 mt-3">
                {socials.map((s) => (
                  <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" className="mc-social mc-notch" aria-label={s.label}>
                    <s.icon size={17} />
                  </a>
                ))}
              </div>
            </div>
            {COLS.map((c) => (
              <div key={c.h}>
                <h4>{c.h}</h4>
                {c.links.map(([to, l]) => <Link key={to} to={to}>{l}</Link>)}
              </div>
            ))}
          </div>
          <div className="mc-fine">
            <span>© {new Date().getFullYear()} {title} · buildnchill.id.vn</span>
            <span>Phát triển bởi <strong className="text-accent">T-Dev29</strong>{siteSettings?.contact_email?.includes('@') ? <> · <a href={`mailto:${siteSettings.contact_email}`}>{siteSettings.contact_email}</a></> : null}</span>
          </div>
        </div>
      </footer>
    </>
  );
};

export default Footer;
