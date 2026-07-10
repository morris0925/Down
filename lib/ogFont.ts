// Fetch a Noto Sans TC subset containing exactly the glyphs we need,
// via Google Fonts' text= subsetting. Required because next/og (satori)
// has no built-in CJK font.
export async function loadGoogleFont(text: string, weight = 700, family = 'Noto+Sans+TC'): Promise<ArrayBuffer> {
  const url = `https://fonts.googleapis.com/css2?family=${family}:wght@${weight}&text=${encodeURIComponent(text)}`;
  const css = await (await fetch(url)).text();
  const match = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/);
  if (!match) throw new Error('font subset fetch failed');
  const res = await fetch(match[1]);
  if (!res.ok) throw new Error('font download failed');
  return res.arrayBuffer();
}
