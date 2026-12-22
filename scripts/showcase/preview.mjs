// Render the share card with the same logo, fonts and still frame as the site.
// Only the resulting PNG is served. A normal website build needs no browser.
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';

const features = [
  ['7TV Emotes', '<circle cx="12" cy="12" r="9.5"/><path d="M8.5 10v-1m7 1v-1M8 14q4 5 8 0"/>'],
  ['ALT Chat Pause', '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M10 9v6m4-6v6"/>'],
  ['Live Analytics', '<path d="M3 20h18M5 15v-4m7 4V4m7 11V8"/>'],
  ['Free Extension', '<path d="M4 4h6a2.5 2.5 0 1 1 5 0h5v6a2.5 2.5 0 1 1 0 5v5h-6a2.5 2.5 0 1 0-5 0H4v-5a2.5 2.5 0 1 0 0-5Z"/>']
];

export async function renderPreview() {
  const data = (file,type) => 'data:'+type+';base64,'+readFileSync('website/'+file).toString('base64');
  const browser = await chromium.launch({channel:'chrome',headless:true});
  try {
    const page = await browser.newPage({viewport:{width:1200,height:630},deviceScaleFactor:1,reducedMotion:'reduce'});
    await page.setContent(`<!doctype html><html lang="en"><meta charset="utf-8">
      <style>
        @font-face {font-family:Unbounded; font-weight:400 900; src:url(${data('fonts/unbounded-latin.woff2','font/woff2')})}
        @font-face {font-family:Onest; font-weight:300 700; src:url(${data('fonts/onest-latin.woff2','font/woff2')})}
        body {
          margin:0; color:#f5f7f6; background:#0b0e0f; font-family:Onest;
          display:flex; flex-direction:column; align-items:center; justify-content:center;
          height:100vh; white-space:nowrap; overflow:hidden;
        }
        canvas,body::before {position:absolute; inset:0; width:100%; height:100%; z-index:-1}
        body::before {content:""; background:radial-gradient(ellipse at center,#070c0ce6 5%,#080d0eb3 42%,transparent 80%)}
        canvas {z-index:-2}
        h1 {display:flex; align-items:center; gap:26px; margin:0; font:800 118px/1 Unbounded; letter-spacing:-.016em}
        img {clip-path:inset(5% round 20%); position:relative; top:-4px}
        p {font-size:41px; font-weight:500; letter-spacing:-.025em; margin:26px 0 48px; color:#e4ede9}
        div,span {display:flex; align-items:center; gap:14px}
        span {
          gap:10px; height:58px; padding:0 23px; border-radius:36px;
          font-size:24px; font-weight:600; letter-spacing:-.02em;
          border:1.5px solid #ffffff40; background:#111e1df2;
        }
        svg {color:#53fc18}
        span:last-child {color:#09100a; background:#53fc18; border-color:#53fc18}
        span:last-child svg {color:inherit}
      </style>
      <canvas id="silk"></canvas>
      <h1><img src="${data('icon128.png','image/png')}" width="128" height="128" alt="">KickMod</h1>
      <p>All-in-One Chat &amp; Moderation Tools for Kick</p>
      <div>${features.map(([label,shape])=>`<span><svg width="26" height="26" viewBox="0 0 24 24"
        fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${shape}</svg>${label}</span>`).join('')}</div>
      </html>`);
    await page.addScriptTag({path:'website/silk.js'});
    await page.waitForFunction(()=>document.querySelector('canvas').width===1200,null,{timeout:5000});
    await page.evaluate(async()=>{
      await document.images[0].decode();
      await document.fonts.ready;
      if ([...document.fonts].some(font=>font.status!=='loaded')) throw Error('Preview font failed to load');
      if (document.body.scrollWidth>1200) throw Error('Preview overflows');
    });
    await page.screenshot({path:'website/og-preview.png'});
  } finally {
    await browser.close();
  }
}
