// Animated illustrated scenes, drawn with inline SVG + CSS so they take the site's theme colours.
// Used in the header (along the bottom of the photo) or as their own strip between sections.

export const SCENES = ["road", "sky", "coffee", "petals", "bubbles", "waves", "sparkles"];

// Same "random" layout on the server and in the browser.
const rnd = (i, salt = 1) => { const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453; return x - Math.floor(x); };

const car = (color, kind = 0) => {
  const body = kind === 1
    ? `<path d="M6 30 L10 18 Q12 14 18 14 L62 14 Q70 14 74 22 L80 30 Z" fill="${color}"/><rect x="2" y="28" width="82" height="12" rx="5" fill="${color}"/>`
    : `<path d="M8 28 Q10 22 18 20 L26 12 Q29 9 34 9 L54 9 Q59 9 62 13 L70 20 Q80 21 84 27 L84 36 L4 36 L4 31 Z" fill="${color}"/>`;
  const windows = kind === 1
    ? `<rect x="16" y="17" width="20" height="9" rx="2" fill="#dff3ff" opacity=".85"/><rect x="40" y="17" width="22" height="9" rx="2" fill="#dff3ff" opacity=".85"/>`
    : `<path d="M29 13 L36 12 L46 12 L46 20 L24 20 Z" fill="#dff3ff" opacity=".85"/><path d="M50 12 L55 12 Q58 12 60 15 L64 20 L50 20 Z" fill="#dff3ff" opacity=".85"/>`;
  const wheel = (x) => `<g transform="translate(${x} 37)"><circle r="7.5" fill="#1b1b20"/><g class="hub"><circle r="3.2" fill="#c9c9d1"/><rect x="-0.8" y="-6.5" width="1.6" height="13" fill="#c9c9d1"/></g></g>`;
  return `<svg viewBox="0 0 88 46" class="car-svg">${body}${windows}<rect x="78" y="25" width="6" height="3" rx="1" fill="#ffe08a"/><rect x="4" y="28" width="4" height="3" rx="1" fill="#ff6b6b"/>${wheel(22)}${wheel(66)}</svg>`;
};

const plane = `<svg viewBox="0 0 120 40" class="plane-svg"><path d="M8 22 Q4 22 4 19 Q4 16 10 16 L86 16 Q100 16 112 20 Q116 22 112 24 Q100 27 86 27 L10 27 Q4 27 4 24 Z" fill="var(--surface)"/><path d="M48 18 L64 2 L72 2 L64 18 Z" fill="var(--accent)"/><path d="M48 25 L60 38 L68 38 L62 25 Z" fill="var(--accent)"/><path d="M8 17 L4 6 L12 6 L20 17 Z" fill="var(--accent)"/>${[0, 1, 2, 3, 4, 5].map((i) => `<circle cx="${74 + i * 0 - i * 8}" cy="20" r="1.8" fill="#9cc6e8"/>`).join("")}</svg>`;

const cup = `<svg viewBox="0 0 70 60" class="cup-svg"><path d="M8 18 L54 18 L50 48 Q49 54 42 54 L20 54 Q13 54 12 48 Z" fill="var(--surface)" stroke="var(--text)" stroke-width="2.5"/><path d="M53 24 Q66 24 64 34 Q62 42 51 41" fill="none" stroke="var(--text)" stroke-width="2.5"/><rect x="14" y="30" width="34" height="6" fill="var(--accent)" opacity=".9"/><ellipse cx="31" cy="57" rx="28" ry="3" fill="var(--text)" opacity=".15"/></svg>`;

function inner(scene) {
  switch (scene) {
    case "road": {
      const cars = [["var(--accent)", 0, 9, 0, 0], ["#4c9be8", 1, 13, -4, 0], ["#e8e8ee", 0, 11, -8, 0], ["#ff8a5c", 0, 10, -2, 1], ["var(--text)", 1, 14, -9, 1]];
      const city = Array.from({ length: 18 }, (_, i) => { const h = 30 + Math.round(rnd(i, 3) * 60); const w = 26 + Math.round(rnd(i, 4) * 26); return `<rect x="${i * 56}" y="${100 - h}" width="${w}" height="${h}" rx="2"/>${h > 55 ? `<rect x="${i * 56 + 8}" y="${100 - h + 10}" width="4" height="4" fill="var(--soft)"/><rect x="${i * 56 + 16}" y="${100 - h + 22}" width="4" height="4" fill="var(--soft)"/>` : ""}`; }).join("");
      return `<div class="sc-city"><svg viewBox="0 0 1008 100" preserveAspectRatio="none">${city}</svg><svg viewBox="0 0 1008 100" preserveAspectRatio="none">${city}</svg></div>
        <div class="sc-road"><div class="lane"></div></div>
        ${cars.map(([c, k, d, delay, back]) => `<div class="sc-car ${back ? "back" : ""}" style="animation-duration:${d}s;animation-delay:${delay}s"><div class="flip">${car(c, k)}</div></div>`).join("")}`;
    }
    case "sky":
      return `${[0, 1, 2, 3, 4].map((i) => `<div class="sc-cloud" style="top:${10 + rnd(i, 7) * 55}%;animation-duration:${28 + rnd(i, 8) * 22}s;animation-delay:${-rnd(i, 9) * 40}s;transform:scale(${0.6 + rnd(i, 2) * 0.8})"></div>`).join("")}
        <div class="sc-plane" style="top:22%;animation-duration:14s">${plane}<i class="trail"></i></div>
        <div class="sc-plane small" style="top:58%;animation-duration:19s;animation-delay:-8s">${plane}<i class="trail"></i></div>`;
    case "coffee":
      return `<div class="sc-cups">${[0, 1, 2].map((i) => `<div class="sc-cup" style="--d:${i * 0.7}s">${[0, 1, 2].map((j) => `<i class="steam" style="left:${34 + j * 14}%;animation-delay:calc(var(--d) + ${j * 0.6}s)"></i>`).join("")}${cup}</div>`).join("")}</div>`;
    case "petals":
      return Array.from({ length: 26 }, (_, i) => `<i class="sc-petal" style="left:${rnd(i, 1) * 100}%;animation-duration:${6 + rnd(i, 2) * 6}s;animation-delay:${-rnd(i, 3) * 12}s;--s:${0.6 + rnd(i, 4) * 0.9};--drift:${(rnd(i, 5) - 0.5) * 160}px"></i>`).join("");
    case "bubbles":
      return Array.from({ length: 24 }, (_, i) => `<i class="sc-bubble" style="left:${rnd(i, 1) * 100}%;width:${10 + rnd(i, 2) * 34}px;height:${10 + rnd(i, 2) * 34}px;animation-duration:${5 + rnd(i, 3) * 7}s;animation-delay:${-rnd(i, 4) * 12}s"></i>`).join("");
    case "waves":
      return [0, 1, 2].map((i) => `<div class="sc-wave w${i}"><svg viewBox="0 0 1200 120" preserveAspectRatio="none"><path d="M0 60 Q150 ${20 + i * 12} 300 60 T600 60 T900 60 T1200 60 L1200 120 L0 120 Z"/></svg><svg viewBox="0 0 1200 120" preserveAspectRatio="none"><path d="M0 60 Q150 ${20 + i * 12} 300 60 T600 60 T900 60 T1200 60 L1200 120 L0 120 Z"/></svg></div>`).join("");
    case "sparkles":
      return Array.from({ length: 30 }, (_, i) => `<i class="sc-spark" style="left:${rnd(i, 1) * 100}%;top:${rnd(i, 2) * 100}%;animation-duration:${1.6 + rnd(i, 3) * 2.4}s;animation-delay:${-rnd(i, 4) * 4}s;--s:${0.4 + rnd(i, 5) * 1.1}"></i>`).join("");
    default: return "";
  }
}

export const renderScene = (scene, where = "strip") => SCENES.includes(scene) ? `<div class="scene scene-${scene} scene-${where}" aria-hidden="true">${inner(scene)}</div>` : "";

export const SCENE_CSS = `
.site .scene{position:relative;overflow:hidden;pointer-events:none}
.site .scene-strip{height:230px;background:linear-gradient(180deg,var(--soft),var(--bg))}
.site .scene-header{position:absolute;left:0;right:0;bottom:0;height:42%;z-index:1}
.site .s-scene{padding:0}
.site .s-scene .scene-caption{position:absolute;top:22px;left:0;right:0;text-align:center;z-index:2;font-family:var(--hfont);font-size:22px;color:var(--text)}
/* road */
.site .sc-city{position:absolute;left:0;bottom:62px;width:200%;height:90px;display:flex;animation:pan 60s linear infinite;opacity:.55}
.site .sc-city svg{width:50%;height:100%;fill:color-mix(in srgb,var(--text) 55%,var(--bg))}
.site .scene-header .sc-city{display:none}
.site .sc-road{position:absolute;left:0;right:0;bottom:0;height:66px;background:#2c2d33;border-top:4px solid #44454d}
.site .sc-road .lane{position:absolute;left:0;right:0;top:29px;height:4px;background:repeating-linear-gradient(90deg,#f3d36b 0 34px,transparent 34px 70px);animation:lane .6s linear infinite}
.site .sc-car{position:absolute;bottom:30px;left:0;width:116px;animation:drive 10s linear infinite;z-index:2}
.site .sc-car.back{bottom:4px;animation-name:driveBack;z-index:3}
.site .sc-car.back .flip{transform:scaleX(-1)}
.site .car-svg{display:block;width:100%;animation:bump .35s ease-in-out infinite alternate}
.site .car-svg .hub{transform-box:fill-box;transform-origin:center;animation:spin .4s linear infinite}
.site .sc-car.back .car-svg .hub{animation-direction:reverse}
@keyframes drive{from{transform:translateX(-140px)}to{transform:translateX(calc(100vw + 40px))}}
@keyframes driveBack{from{transform:translateX(calc(100vw + 40px))}to{transform:translateX(-140px)}}
@keyframes lane{to{background-position:-70px 0}}
@keyframes bump{to{transform:translateY(-1.5px)}}
@keyframes spin{to{transform:rotate(360deg)}}
@keyframes pan{to{transform:translateX(-50%)}}
/* sky */
.site .scene-sky.scene-strip{background:linear-gradient(180deg,color-mix(in srgb,#7ec8f2 55%,var(--soft)),var(--bg))}
.site .sc-cloud{position:absolute;left:0;width:120px;height:36px;border-radius:40px;background:#fff;opacity:.85;animation:cloud 40s linear infinite}
.site .sc-cloud::before,.site .sc-cloud::after{content:"";position:absolute;background:#fff;border-radius:50%}
.site .sc-cloud::before{width:56px;height:56px;left:18px;top:-26px}.site .sc-cloud::after{width:40px;height:40px;left:62px;top:-16px}
@keyframes cloud{from{translate:-160px 0}to{translate:calc(100vw + 40px) 0}}
.site .sc-plane{position:absolute;left:0;width:150px;animation:fly 14s linear infinite}
.site .sc-plane.small{width:90px;opacity:.8}
.site .plane-svg{display:block;width:100%;animation:bump 1.2s ease-in-out infinite alternate}
.site .sc-plane .trail{position:absolute;right:96%;top:48%;width:220px;height:3px;background:linear-gradient(90deg,transparent,rgba(255,255,255,.9));border-radius:3px}
@keyframes fly{from{transform:translateX(-400px)}to{transform:translateX(calc(100vw + 60px))}}
/* coffee */
.site .sc-cups{position:absolute;inset:auto 0 18px 0;display:flex;justify-content:center;gap:12%}
.site .sc-cup{position:relative;width:110px}
.site .cup-svg{display:block;width:100%}
.site .steam{position:absolute;bottom:72%;width:10px;height:60px;border-radius:10px;background:linear-gradient(0deg,color-mix(in srgb,var(--text) 35%,transparent),transparent);filter:blur(3px);opacity:0;animation:steam 2.6s ease-out infinite}
@keyframes steam{0%{transform:translateY(10px) scaleY(.6) skewX(0);opacity:0}30%{opacity:.8}100%{transform:translateY(-50px) scaleY(1.2) skewX(14deg);opacity:0}}
/* petals */
.site .sc-petal{position:absolute;top:-30px;width:14px;height:20px;border-radius:14px 0;background:color-mix(in srgb,var(--accent) 70%,#ffd6e6);transform:scale(var(--s));animation:petal 9s linear infinite}
@keyframes petal{0%{transform:translate(0,0) rotate(0) scale(var(--s));opacity:0}10%{opacity:1}100%{transform:translate(var(--drift),calc(100% + 280px)) rotate(540deg) scale(var(--s));opacity:.2}}
.site .scene-petals{min-height:100%}
.site .scene-header.scene-petals,.site .scene-header.scene-sparkles,.site .scene-header.scene-bubbles{height:100%}
/* bubbles */
.site .sc-bubble{position:absolute;bottom:-50px;border-radius:50%;background:radial-gradient(circle at 32% 30%,rgba(255,255,255,.95) 0 12%,color-mix(in srgb,var(--accent) 18%,transparent) 45%,color-mix(in srgb,var(--accent) 45%,transparent));box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--accent) 55%,#fff);animation:bubble 8s ease-in infinite}
@keyframes bubble{0%{transform:translate(0,0);opacity:0}10%{opacity:1}50%{transform:translate(18px,-140px)}100%{transform:translate(-12px,-320px);opacity:0}}
/* waves */
.site .sc-wave{position:absolute;left:0;bottom:0;width:200%;height:70%;display:flex;animation:pan 14s linear infinite}
.site .sc-wave svg{width:50%;height:100%}
.site .sc-wave.w0 path{fill:color-mix(in srgb,var(--accent) 35%,transparent)}
.site .sc-wave.w1{height:55%;animation-duration:10s;animation-direction:reverse}.site .sc-wave.w1 path{fill:color-mix(in srgb,var(--accent) 55%,transparent)}
.site .sc-wave.w2{height:40%;animation-duration:7s}.site .sc-wave.w2 path{fill:var(--accent)}
/* sparkles */
.site .sc-spark{position:absolute;width:28px;height:28px;transform:scale(var(--s));animation:twinkle 3s ease-in-out infinite;background:var(--accent);clip-path:polygon(50% 0,61% 39%,100% 50%,61% 61%,50% 100%,39% 61%,0 50%,39% 39%)}
.site .scene-header .sc-spark{background:#fff}
@keyframes twinkle{0%,100%{opacity:.15;transform:scale(calc(var(--s)*.35)) rotate(0)}50%{opacity:1;transform:scale(var(--s)) rotate(90deg)}}
@media (prefers-reduced-motion:reduce){.site .scene *{animation-play-state:paused!important}}
`;
