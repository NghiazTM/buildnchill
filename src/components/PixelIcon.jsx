// Icon pixel 8×8 tự vẽ (không dùng tài nguyên của Mojang)
const PAL = {
  g: '#f2c14e', d: '#9a6b12', w: '#8a5a2b', s: '#d9dde3', k: '#2a1d0e', m: '#4d6b2a',
  l: '#ffe08a', e: '#ff9f2e', b: '#5865f2', n: '#1d1a24', p: '#f4efe4',
};

export const PIXEL_ICONS = {
  logo: ['mmmmmmmm', 'mmgmmmmm', 'kkkkkkkk', 'kwwlgwwk', 'kwgggdwk', 'kwwdgwwk', 'knnnnnnk', 'kkkkkkkk'],
  pick: ['.gggg...', '....gg..', '...w.gg.', '..w...g.', '.w....g.', 'w.......', '........', '........'],
  sword: ['......ss', '.....sss', '....sss.', '.g.sss..', '..gss...', '..wg....', '.w..g...', 'w.......'],
  trophy: ['gggggggg', 'g.glgg.g', 'g.gggg.g', '.gggggg.', '..gggg..', '...gg...', '..dddd..', '.dddddd.'],
  banner: ['wwwwwwww', '.gggggg.', '.gddddg.', '.gdggdg.', '.gddddg.', '.gggggg.', '.gg..gg.', '.g....g.'],
  chest: ['........', 'wwwwwwww', 'wwwwwwww', 'kkkggkkk', 'wwwggwww', 'wwwwwwww', 'wwwwwwww', 'kkkkkkkk'],
  ingot: ['........', '........', '..llllg.', '.lgggggd', 'gggggddd', 'dddddd..', '........', '........'],
  gem: ['........', '..llll..', '.lggggd.', 'lgggggdd', '.gggddd.', '..gddd..', '...dd...', '........'],
  key: ['........', '.ggg....', 'g...g...', 'g...gggg', 'g...g.g.', '.ggg..g.', '........', '........'],
  book: ['.wwwwww.', 'wppppppw', 'wpkkkkpw', 'wppppppw', 'wpkkkppw', 'wppppppw', 'wwwwwwww', '.dddddd.'],
  bubble: ['.bbbbbb.', 'bbbbbbbb', 'bpbbbbpb', 'bbbbbbbb', 'bpppppbb', '.bbbbbb.', '..bb....', '.b......'],
  scroll: ['.pppppp.', 'pkkkkkkp', 'pppppppp', 'pkkkkkpp', 'pppppppp', 'pkkkkkkp', 'pppppppp', '.dddddd.'],
  block: ['llllllld', 'lggggggd', 'lgdgggdd', 'lggggggd', 'lggdgggd', 'lggggdgd', 'lggggggd', 'dddddddd'],
};

const PixelIcon = ({ name, className = '', size, title }) => {
  const rows = PIXEL_ICONS[name] || PIXEL_ICONS.block;
  const rects = [];
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (PAL[ch]) rects.push(<rect key={`${x}-${y}`} x={x} y={y} width="1.02" height="1.02" fill={PAL[ch]} />);
  }));
  return (
    <svg className={`mc-px ${className}`} viewBox="0 0 8 8" width={size} height={size} shapeRendering="crispEdges" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      {rects}
    </svg>
  );
};

export default PixelIcon;
