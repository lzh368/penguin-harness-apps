import { createHash } from "node:crypto";
import type { ShotItem } from "./preset.js";

export type SceneTheme =
  "rooftop-noir" | "temple-wuxia" | "cardboard-cat" | "cinema-custom";

export function detectSceneTheme(
  shot: ShotItem,
  projectTitle = "",
): SceneTheme {
  const combined =
    `${projectTitle} ${shot.title} ${shot.videoPrompt} ${shot.compiledPrompt} ${shot.subtitleText}`.toLowerCase();
  if (
    combined.includes("纸箱") ||
    combined.includes("小橘") ||
    combined.includes("kitten") ||
    combined.includes("tabby") ||
    combined.includes("便利店")
  ) {
    return "cardboard-cat";
  }
  if (
    combined.includes("天台") ||
    combined.includes("暴雨") ||
    combined.includes("林深") ||
    combined.includes("周岚") ||
    combined.includes("密钥") ||
    combined.includes("霓虹") ||
    combined.includes("rooftop")
  ) {
    return "rooftop-noir";
  }
  if (
    combined.includes("山寺") ||
    combined.includes("古寺") ||
    combined.includes("竹林") ||
    combined.includes("沈青") ||
    combined.includes("禅师") ||
    combined.includes("老僧") ||
    combined.includes("古铜") ||
    combined.includes("剑") ||
    combined.includes("古风")
  ) {
    return "temple-wuxia";
  }
  return "cinema-custom";
}

function escapeXml(raw: string): string {
  return String(raw || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function detectShotFramingScale(
  cameraShot: string,
): "wide" | "medium" | "closeup" {
  const s = String(cameraShot || "");
  if (
    s.includes("特写") ||
    s.includes("近景") ||
    s.toLowerCase().includes("close")
  ) {
    return "closeup";
  }
  if (
    s.includes("远景") ||
    s.includes("全景") ||
    s.toLowerCase().includes("wide")
  ) {
    return "wide";
  }
  return "medium";
}

export function generateShotKeyframeSvgDataUrl(
  shot: ShotItem,
  projectTitle = "",
): string {
  const theme = detectSceneTheme(shot, projectTitle);
  const scale = detectShotFramingScale(shot.cameraShot);
  const hash = Buffer.from(
    createHash("sha256")
      .update(
        `${shot.shotId}:v${shot.version}:${shot.title}:${shot.videoPrompt}:${shot.visualGrade}:${shot.motionEffect}:${shot.subtitleText}`,
      )
      .digest("hex"),
    "hex",
  );

  const seedA = hash[0];
  const seedB = hash[1];
  const seedC = hash[2];

  // Grade color adjustments
  let skyTop = "#090f1d";
  let skyBottom = "#162944";
  let accentA = "#38bdf8";
  let accentB = "#f43f5e";
  let groundColor = "#0b1322";
  let themeBadge = "AI 电影分镜渲染";

  if (theme === "rooftop-noir") {
    skyTop = shot.visualGrade === "warm-amber" ? "#1c1624" : "#070d1c";
    skyBottom = shot.visualGrade === "warm-amber" ? "#3b2638" : "#122744";
    accentA = "#22d3ee";
    accentB = "#ec4899";
    groundColor = "#080f1d";
    themeBadge = "雨夜霓虹悬疑 · 实景合成";
  } else if (theme === "temple-wuxia") {
    skyTop = "#08181d";
    skyBottom = "#16353a";
    accentA = "#f59e0b";
    accentB = "#34d399";
    groundColor = "#0b191c";
    themeBadge = "古风山寺夜灯 · 实景合成";
  } else if (theme === "cardboard-cat") {
    skyTop = "#111b2e";
    skyBottom = "#2e241d";
    accentA = "#fbbf24";
    accentB = "#fb923c";
    groundColor = "#171412";
    themeBadge = "都市治愈暖光 · 实景分镜";
  } else {
    const palettes = [
      { top: "#0b1326", bot: "#1e3a5f", a: "#38bdf8", b: "#a855f7" },
      { top: "#181224", bot: "#38203c", a: "#f472b6", b: "#fbbf24" },
      { top: "#0c1f24", bot: "#1b4348", a: "#2dd4bf", b: "#60a5fa" },
    ];
    const p = palettes[seedA % palettes.length];
    skyTop = p.top;
    skyBottom = p.bot;
    accentA = p.a;
    accentB = p.b;
    themeBadge = "AI 导演定制分镜";
  }

  let sceneIllustration = "";

  if (theme === "rooftop-noir") {
    // Cyberpunk skyline + lightning + rain streaks + rooftop characters
    const bldgHeights = [260, 340, 290, 410, 320, 370, 280, 350].map(
      (h, i) => h + ((hash[(i + 3) % 16] % 50) - 25),
    );
    const buildingsSvg = bldgHeights
      .map((bh, idx) => {
        const bx = 60 + idx * 145;
        const by = 540 - bh;
        const neonColor = idx % 2 === 0 ? accentA : accentB;
        return `<g>
          <rect x="${bx}" y="${by}" width="118" height="${bh}" fill="#0a1324" stroke="${neonColor}" stroke-opacity="0.28" stroke-width="1.5"/>
          <rect x="${bx + 14}" y="${by + 18}" width="90" height="10" fill="${neonColor}" fill-opacity="0.45"/>
          <rect x="${bx + 20}" y="${by + 46}" width="18" height="26" fill="${neonColor}" fill-opacity="0.25"/>
          <rect x="${bx + 52}" y="${by + 46}" width="18" height="26" fill="#e2e8f0" fill-opacity="0.18"/>
          <rect x="${bx + 80}" y="${by + 84}" width="18" height="32" fill="${neonColor}" fill-opacity="0.32"/>
        </g>`;
      })
      .join("\n");

    const lightningSvg =
      shot.order === 1 || shot.order === 6
        ? `<polyline points="920,45 875,145 915,155 845,285" fill="none" stroke="#e0f2fe" stroke-width="4" stroke-opacity="0.88" filter="url(#glow)"/>`
        : "";

    const shotVariant = ((Math.max(1, shot.order) - 1) % 6) + 1;
    let characterLayer = "";
    if (shotVariant === 1) {
      characterLayer = `
        <!-- Shot 1: Wide Rooftop Ledge & Lightning Skyline -->
        <rect x="0" y="500" width="1280" height="220" fill="#070d19"/>
        <line x1="0" y1="472" x2="1280" y2="472" stroke="#38bdf8" stroke-opacity="0.55" stroke-width="3"/>
        <ellipse cx="440" cy="560" rx="190" ry="26" fill="${accentA}" fill-opacity="0.26"/>
        <g transform="translate(380, 310)">
          <circle cx="36" cy="26" r="20" fill="#0f172a" stroke="${accentA}" stroke-width="2.5"/>
          <path d="M8,54 L64,54 L78,185 L-6,185 Z" fill="#0f172a" stroke="${accentA}" stroke-width="2.5"/>
          <rect x="64" y="96" width="22" height="12" rx="3" fill="#38bdf8" filter="url(#glow)"/>
        </g>
      `;
    } else if (shotVariant === 2) {
      characterLayer = `
        <!-- Shot 2: Steel Rooftop Door Opens & Black Umbrella Silhouette -->
        <rect x="0" y="490" width="1280" height="230" fill="#070b14"/>
        <rect x="680" y="170" width="240" height="330" fill="#0f172a" stroke="#f43f5e" stroke-width="3"/>
        <polygon points="680,170 790,145 790,500 680,500" fill="#1e293b" stroke="#38bdf8" stroke-width="2"/>
        <g transform="translate(720, 230)">
          <path d="M-75,25 Q65,-75 205,25 Z" fill="#050811" stroke="${accentB}" stroke-width="3"/>
          <line x1="65" y1="25" x2="65" y2="120" stroke="#cbd5e1" stroke-width="3"/>
          <circle cx="65" cy="65" r="32" fill="#141225" stroke="${accentB}" stroke-width="2.5"/>
          <path d="M22,108 L108,108 L125,275 L5,275 Z" fill="#1a1429" stroke="${accentB}" stroke-width="2.5"/>
        </g>
      `;
    } else if (shotVariant === 3) {
      characterLayer = `
        <!-- Shot 3: Over-the-Shoulder Two-Shot Confrontation -->
        <rect x="0" y="490" width="1280" height="230" fill="#070d19"/>
        <ellipse cx="380" cy="545" rx="210" ry="32" fill="${accentA}" fill-opacity="0.28"/>
        <ellipse cx="890" cy="545" rx="210" ry="32" fill="${accentB}" fill-opacity="0.28"/>
        <g transform="translate(240, 180)">
          <circle cx="90" cy="58" r="44" fill="#0b1324" stroke="${accentA}" stroke-width="3"/>
          <path d="M22,115 L158,115 L182,335 L2,335 Z" fill="#0b1528" stroke="${accentA}" stroke-width="2.5"/>
          <rect x="160" y="172" width="42" height="20" rx="4" fill="#38bdf8" filter="url(#glow)"/>
        </g>
        <g transform="translate(760, 165)">
          <path d="M-65,35 Q95,-75 255,35 Z" fill="#070b14" stroke="${accentB}" stroke-width="3"/>
          <circle cx="95" cy="82" r="40" fill="#141225" stroke="${accentB}" stroke-width="3"/>
          <path d="M35,136 L155,136 L175,355 L15,355 Z" fill="#1a1429" stroke="${accentB}" stroke-width="2.5"/>
        </g>
      `;
    } else if (shotVariant === 4) {
      characterLayer = `
        <!-- Shot 4: Extreme Macro Close-Up of Glowing Blue Encrypted Drive in Hand -->
        <rect x="0" y="530" width="1280" height="190" fill="#050912"/>
        <circle cx="640" cy="340" r="270" fill="url(#accentGlow)" opacity="0.78"/>
        <g transform="translate(360, 210)">
          <path d="M40,220 Q160,130 290,150 L460,150 Q510,165 490,210 L260,260 Z" fill="#0f172a" stroke="#38bdf8" stroke-width="3"/>
          <rect x="230" y="75" width="220" height="96" rx="16" fill="#0369a1" stroke="#e0f2fe" stroke-width="4" filter="url(#glow)"/>
          <rect x="258" y="98" width="110" height="50" rx="6" fill="#022c43" stroke="#38bdf8" stroke-width="2"/>
          <circle cx="408" cy="123" r="16" fill="#4ade80" filter="url(#glow)"/>
          <line x1="190" y1="123" x2="230" y2="123" stroke="#bae6fd" stroke-width="8"/>
        </g>
      `;
    } else if (shotVariant === 5) {
      characterLayer = `
        <!-- Shot 5: Extreme Eyes Close-Up & Neon Countdown Reflection -->
        <rect x="0" y="130" width="1280" height="360" fill="#060c18" fill-opacity="0.88" stroke="#38bdf8" stroke-opacity="0.5" stroke-width="2"/>
        <circle cx="640" cy="310" r="260" fill="url(#accentGlow)" opacity="0.65"/>
        <ellipse cx="470" cy="310" rx="78" ry="32" fill="#0f172a" stroke="#38bdf8" stroke-width="3"/>
        <circle cx="478" cy="310" r="22" fill="#0284c7"/>
        <circle cx="484" cy="304" r="7" fill="#ffffff"/>
        <ellipse cx="790" cy="310" rx="78" ry="32" fill="#0f172a" stroke="#f43f5e" stroke-width="3"/>
        <circle cx="782" cy="310" r="22" fill="#be123c"/>
        <circle cx="788" cy="304" r="7" fill="#ffffff"/>
      `;
    } else {
      characterLayer = `
        <!-- Shot 6: Panoramic Skyline Searchlight & Thunder Finale -->
        <polygon points="180,720 560,720 1020,0 760,0" fill="#38bdf8" fill-opacity="0.16"/>
        <polygon points="1080,720 820,720 320,0 520,0" fill="#f43f5e" fill-opacity="0.14"/>
        <rect x="0" y="510" width="1280" height="210" fill="#060a14"/>
        <line x1="0" y1="510" x2="1280" y2="510" stroke="#e0f2fe" stroke-opacity="0.6" stroke-width="2.5"/>
        <g transform="translate(460, 360)">
          <circle cx="30" cy="22" r="15" fill="#0f172a" stroke="${accentA}" stroke-width="2"/>
          <path d="M10,42 L50,42 L60,150 L0,150 Z" fill="#0f172a" stroke="${accentA}" stroke-width="2"/>
        </g>
        <g transform="translate(760, 350)">
          <path d="M-35,12 Q30,-35 95,12 Z" fill="#090d16" stroke="${accentB}" stroke-width="2"/>
          <circle cx="30" cy="34" r="15" fill="#0f172a" stroke="${accentB}" stroke-width="2"/>
          <path d="M10,54 L50,54 L58,160 L2,160 Z" fill="#1e1b2e" stroke="${accentB}" stroke-width="2"/>
        </g>
      `;
    }

    const rainLines = Array.from({ length: 34 })
      .map((_, i) => {
        const rx = ((i * 41 + seedA * 7) % 1260) + 10;
        const ry = ((i * 29 + seedB * 5) % 520) + 20;
        return `<line x1="${rx}" y1="${ry}" x2="${rx - 18}" y2="${ry + 52}" stroke="#bae6fd" stroke-opacity="0.34" stroke-width="1.5"/>`;
      })
      .join("");

    sceneIllustration = `${buildingsSvg}${lightningSvg}${characterLayer}${rainLines}`;
  } else if (theme === "temple-wuxia") {
    // Misty mountains + bamboo + glowing temple lantern + swordswoman/monk
    const bambooStalks = Array.from({ length: 14 })
      .map((_, i) => {
        const bx = i < 7 ? 45 + i * 38 : 980 + (i - 7) * 42;
        return `<line x1="${bx}" y1="40" x2="${bx + (i % 2 === 0 ? 12 : -10)}" y2="560" stroke="#10b981" stroke-opacity="0.28" stroke-width="6"/>`;
      })
      .join("");

    const fireflies = Array.from({ length: 18 })
      .map((_, i) => {
        const fx = ((i * 73 + seedA * 11) % 1140) + 70;
        const fy = ((i * 43 + seedB * 9) % 440) + 80;
        const r = (i % 3) + 2.5;
        return `<circle cx="${fx}" cy="${fy}" r="${r}" fill="#fde68a" fill-opacity="0.82" filter="url(#glow)"/>`;
      })
      .join("");

    const shotNumMatch = shot.shotId.match(/(\d+)/);
    const shotNum = shotNumMatch ? parseInt(shotNumMatch[1], 10) : 1;
    const shotVariant = ((shotNum - 1) % 6) + 1;

    let wuxiaForeground = "";
    if (shotVariant === 1) {
      wuxiaForeground = `
        <!-- Shot 1: Wide Misty Bamboo Forest & Distant Temple Lantern -->
        <circle cx="940" cy="145" r="58" fill="#fef3c7" fill-opacity="0.85" filter="url(#glow)"/>
        <path d="M0,490 Q240,300 520,440 T1040,360 L1280,470 L1280,580 L0,580 Z" fill="#0c2228"/>
        <path d="M620,210 Q790,245 960,185 L920,250 L640,250 Z" fill="#172026" stroke="#f59e0b" stroke-opacity="0.55" stroke-width="2"/>
        <circle cx="655" cy="265" r="22" fill="#f59e0b" fill-opacity="0.95" filter="url(#glow)"/>
      `;
    } else if (shotVariant === 2) {
      wuxiaForeground = `
        <!-- Shot 2: Swordswoman in Bamboo Hat Walking Stone Steps -->
        <path d="M220,580 L540,380 L820,380 L1040,580 Z" fill="#112226" stroke="#34d399" stroke-opacity="0.3" stroke-width="2"/>
        <g transform="translate(460, 200)">
          <path d="M10,42 Q95,-12 180,42 Z" fill="#0f292e" stroke="#34d399" stroke-width="3"/>
          <circle cx="95" cy="68" r="28" fill="#0f172a" stroke="#34d399" stroke-width="2.5"/>
          <path d="M42,105 L148,105 L172,310 L18,310 Z" fill="#0d262b" stroke="#34d399" stroke-width="2.5"/>
          <line x1="-10" y1="205" x2="210" y2="140" stroke="#fbbf24" stroke-width="5" filter="url(#glow)"/>
        </g>
      `;
    } else if (shotVariant === 3) {
      wuxiaForeground = `
        <!-- Shot 3: Temple Courtyard Two-Shot — Monk With Lantern & Swordswoman -->
        <path d="M520,175 Q790,225 1040,155 L990,235 L560,235 Z" fill="#172026" stroke="#f59e0b" stroke-opacity="0.6" stroke-width="2.5"/>
        <rect x="610" y="235" width="320" height="285" fill="#131c21" stroke="#f59e0b" stroke-opacity="0.38" stroke-width="2"/>
        <g transform="translate(290, 225)">
          <path d="M15,42 Q85,-8 155,42 Z" fill="#0f292e" stroke="#34d399" stroke-width="2.5"/>
          <circle cx="85" cy="66" r="26" fill="#0f172a" stroke="#34d399" stroke-width="2"/>
          <path d="M40,98 L130,98 L152,285 L18,285 Z" fill="#0d262b" stroke="#34d399" stroke-width="2.5"/>
        </g>
        <g transform="translate(760, 220)">
          <circle cx="75" cy="62" r="28" fill="#1f2937" stroke="#fbbf24" stroke-width="2.5"/>
          <path d="M28,98 L122,98 L145,290 L10,290 Z" fill="#27201c" stroke="#f59e0b" stroke-width="2.5"/>
          <circle cx="-15" cy="145" r="24" fill="#f59e0b" filter="url(#glow)"/>
        </g>
      `;
    } else if (shotVariant === 4) {
      wuxiaForeground = `
        <!-- Shot 4: Extreme Close-Up of Bronze Sword Hilt & Jade Pendant -->
        <circle cx="640" cy="340" r="250" fill="url(#accentGlow)" opacity="0.72"/>
        <line x1="220" y1="420" x2="1060" y2="240" stroke="#e2e8f0" stroke-width="22" stroke-linecap="round"/>
        <line x1="220" y1="420" x2="1060" y2="240" stroke="#34d399" stroke-width="6" filter="url(#glow)"/>
        <rect x="440" y="295" width="46" height="120" rx="10" transform="rotate(-12 460 355)" fill="#f59e0b" stroke="#fef3c7" stroke-width="3"/>
        <circle cx="580" cy="390" r="38" fill="#10b981" stroke="#a7f3d0" stroke-width="4" filter="url(#glow)"/>
      `;
    } else if (shotVariant === 5) {
      wuxiaForeground = `
        <!-- Shot 5: Warm Paper Window Silhouette & Tea Steam -->
        <rect x="280" y="120" width="720" height="420" rx="10" fill="#291d12" stroke="#f59e0b" stroke-width="4"/>
        <rect x="310" y="145" width="660" height="370" fill="#f59e0b" fill-opacity="0.22"/>
        <line x1="640" y1="145" x2="640" y2="515" stroke="#78350f" stroke-width="4"/>
        <line x1="310" y1="330" x2="970" y2="330" stroke="#78350f" stroke-width="4"/>
        <circle cx="520" cy="360" r="46" fill="#0f172a" fill-opacity="0.75"/>
        <circle cx="760" cy="360" r="46" fill="#0f172a" fill-opacity="0.75"/>
      `;
    } else {
      wuxiaForeground = `
        <!-- Shot 6: Dawn Horizon Over Mountain Peaks & Lone Swordswoman -->
        <circle cx="640" cy="420" r="150" fill="#fbbf24" fill-opacity="0.75" filter="url(#glow)"/>
        <path d="M0,510 Q320,320 640,450 T1280,370 L1280,580 L0,580 Z" fill="#09191f"/>
        <g transform="translate(595, 310)">
          <path d="M12,24 Q45,-6 78,24 Z" fill="#0f292e" stroke="#fbbf24" stroke-width="2"/>
          <path d="M25,45 L65,45 L78,165 L12,165 Z" fill="#0f172a" stroke="#34d399" stroke-width="2"/>
        </g>
      `;
    }

    sceneIllustration = `
      ${bambooStalks}
      ${wuxiaForeground}
      ${fireflies}
    `;
  } else if (theme === "cardboard-cat") {
    // Warm convenience store & kitten scene
    sceneIllustration = `
      <rect x="110" y="130" width="680" height="390" rx="8" fill="#1e293b" stroke="${accentA}" stroke-opacity="0.55" stroke-width="2.5"/>
      <rect x="135" y="155" width="630" height="340" fill="${accentA}" fill-opacity="0.14"/>
      <!-- Warm Cardboard House & Kitten Silhouette -->
      <g transform="translate(520, 320)">
        <polygon points="0,60 150,60 175,175 -20,175" fill="#92400e" stroke="#fbbf24" stroke-width="2.5"/>
        <circle cx="76" cy="115" r="24" fill="#fb923c" stroke="#fef3c7" stroke-width="2"/>
        <polygon points="56,98 66,78 74,95" fill="#fb923c"/>
        <polygon points="78,95 88,78 96,98" fill="#fb923c"/>
      </g>
      <!-- Gentle Clerk Silhouette -->
      <g transform="translate(270, 210)">
        <circle cx="70" cy="48" r="32" fill="#0f172a" stroke="${accentA}" stroke-width="2.5"/>
        <path d="M22,92 L118,92 L134,295 L8,295 Z" fill="#064e3b" stroke="${accentA}" stroke-width="2"/>
      </g>
    `;
  } else {
    // Custom AI Short Drama Storyboard Keyframe (6 distinct cinematic compositions based on shot number & framing)
    const shotNumMatch = shot.shotId.match(/(\d+)/);
    const shotNum = shotNumMatch ? parseInt(shotNumMatch[1], 10) : 1;
    const shotVariant = ((shotNum - 1) % 6) + 1;
    const descPreview = escapeXml(
      (shot.startFrameDesc || shot.videoPrompt || shot.title || "").slice(
        0,
        52,
      ),
    );
    const angleLabel = escapeXml(
      (shot.cameraAngle || "平视机位").split("(")[0].trim(),
    );

    let customComp = "";
    if (shotVariant === 1) {
      // Shot 1: Wide Establishing Architectural / Horizon Perspective
      customComp = `
        <polygon points="0,560 440,260 840,260 1280,560" fill="#0b1528" fill-opacity="0.78" stroke="${accentA}" stroke-opacity="0.38" stroke-width="2"/>
        <line x1="640" y1="260" x2="640" y2="560" stroke="${accentA}" stroke-opacity="0.3" stroke-dasharray="8 6" stroke-width="2"/>
        <rect x="140" y="130" width="210" height="390" fill="#0f172a" stroke="${accentA}" stroke-opacity="0.4" stroke-width="2"/>
        <rect x="930" y="150" width="210" height="370" fill="#0f172a" stroke="${accentB}" stroke-opacity="0.4" stroke-width="2"/>
        <circle cx="640" cy="240" r="85" fill="${accentA}" fill-opacity="0.22" filter="url(#glow)"/>
        <g transform="translate(595, 310)">
          <circle cx="45" cy="30" r="22" fill="#0f172a" stroke="${accentA}" stroke-width="3"/>
          <path d="M12,62 L78,62 L92,220 L-2,220 Z" fill="#1e293b" stroke="${accentA}" stroke-width="2.5"/>
        </g>
      `;
    } else if (shotVariant === 2) {
      // Shot 2: Medium Character Entrance / Portal Light Beam
      customComp = `
        <polygon points="360,90 780,90 980,580 180,580" fill="${accentA}" fill-opacity="0.16"/>
        <rect x="380" y="95" width="380" height="445" rx="8" fill="#091326" stroke="${accentA}" stroke-width="3"/>
        <g transform="translate(475, 175)">
          <circle cx="95" cy="54" r="36" fill="#0f172a" stroke="${accentB}" stroke-width="3"/>
          <path d="M32,102 L158,102 L182,340 L8,340 Z" fill="#172554" stroke="${accentA}" stroke-width="3"/>
          <circle cx="152" cy="185" r="18" fill="${accentB}" filter="url(#glow)"/>
        </g>
      `;
    } else if (shotVariant === 3) {
      // Shot 3: Over-the-Shoulder Dramatic Two-Shot Dialogue
      customComp = `
        <g transform="translate(140, 190)">
          <circle cx="110" cy="70" r="56" fill="#060b16" stroke="${accentA}" stroke-opacity="0.55" stroke-width="2.5"/>
          <path d="M10,140 L210,140 L245,380 L-25,380 Z" fill="#060b16" stroke="${accentA}" stroke-opacity="0.55" stroke-width="2.5"/>
        </g>
        <g transform="translate(720, 155)">
          <circle cx="105" cy="64" r="44" fill="#0f172a" stroke="${accentB}" stroke-width="3.5"/>
          <path d="M35,122 L175,122 L202,375 L10,375 Z" fill="#1e1b4b" stroke="${accentB}" stroke-width="3"/>
          <line x1="-140" y1="95" x2="45" y2="75" stroke="${accentA}" stroke-opacity="0.55" stroke-dasharray="6 6" stroke-width="2"/>
        </g>
      `;
    } else if (shotVariant === 4) {
      // Shot 4: Macro Key Prop / Hand Action Detail Close-Up
      customComp = `
        <circle cx="640" cy="330" r="240" fill="url(#accentGlow)" opacity="0.82"/>
        <rect x="330" y="145" width="620" height="350" rx="18" fill="#091020" fill-opacity="0.72" stroke="${accentA}" stroke-width="2.5" stroke-dasharray="10 6"/>
        <path d="M370,410 Q510,310 630,335 L820,335 Q875,355 845,405 L590,450 Z" fill="#1e293b" stroke="${accentA}" stroke-width="3"/>
        <rect x="530" y="210" width="220" height="125" rx="16" fill="#0f172a" stroke="${accentB}" stroke-width="4" filter="url(#glow)"/>
        <circle cx="640" cy="272" r="32" fill="${accentA}" filter="url(#glow)"/>
      `;
    } else if (shotVariant === 5) {
      // Shot 5: Extreme Close-Up Character Eyes & Emotional Tension
      customComp = `
        <rect x="140" y="135" width="1000" height="370" rx="12" fill="#050b16" fill-opacity="0.86" stroke="${accentA}" stroke-width="3"/>
        <ellipse cx="470" cy="315" rx="95" ry="42" fill="#0f172a" stroke="${accentA}" stroke-width="3.5"/>
        <circle cx="480" cy="315" r="28" fill="${accentA}"/>
        <circle cx="488" cy="306" r="9" fill="#ffffff"/>
        <ellipse cx="810" cy="315" rx="95" ry="42" fill="#0f172a" stroke="${accentB}" stroke-width="3.5"/>
        <circle cx="800" cy="315" r="28" fill="${accentB}"/>
        <circle cx="808" cy="306" r="9" fill="#ffffff"/>
      `;
    } else {
      // Shot 6: Climax Low-Angle Backlit Silhouette & Horizon Finale
      customComp = `
        <polygon points="640,90 1120,580 160,580" fill="${accentA}" fill-opacity="0.18"/>
        <circle cx="640" cy="240" r="145" fill="${accentB}" fill-opacity="0.35" filter="url(#glow)"/>
        <g transform="translate(540, 195)">
          <circle cx="100" cy="52" r="38" fill="#090d16" stroke="${accentA}" stroke-width="3.5"/>
          <path d="M28,104 L172,104 L210,365 L-10,365 Z" fill="#090d16" stroke="${accentB}" stroke-width="3"/>
        </g>
      `;
    }

    sceneIllustration = `
      ${customComp}
      <!-- Director Storyboard Framing Annotation Pill -->
      <rect x="46" y="74" width="540" height="40" rx="8" fill="#030712" fill-opacity="0.76" stroke="${accentA}" stroke-opacity="0.45"/>
      <text x="64" y="100" fill="#bae6fd" font-family="-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif" font-size="16" font-weight="600">🎯 构图：${angleLabel} · ${descPreview}</text>
    `;
  }

  const subtitleDisplay = escapeXml(
    (shot.subtitleText || shot.title || "").slice(0, 46),
  );
  const titleDisplay = escapeXml(
    `${shot.shotId} · ${shot.title || shot.sceneId}`,
  );
  const cameraBadge = escapeXml(
    `${shot.cameraShot.split("(")[0].trim()} | ${shot.cameraMovement.split("(")[0].trim()} | ${shot.durationSec}s`,
  );

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
    <defs>
      <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${skyTop}"/>
        <stop offset="72%" stop-color="${skyBottom}"/>
        <stop offset="100%" stop-color="${groundColor}"/>
      </linearGradient>
      <radialGradient id="accentGlow" cx="50%" cy="45%" r="50%">
        <stop offset="0%" stop-color="${accentA}" stop-opacity="0.42"/>
        <stop offset="100%" stop-color="${accentA}" stop-opacity="0"/>
      </radialGradient>
      <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="6" result="blur"/>
        <feMerge>
          <feMergeNode in="blur"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      </filter>
    </defs>

    <!-- Sky & Ground -->
    <rect width="1280" height="720" fill="url(#skyGrad)"/>
    <circle cx="${340 + (seedA % 500)}" cy="260" r="340" fill="url(#accentGlow)"/>

    <!-- Scene Illustration -->
    ${sceneIllustration}

    <!-- Rule-of-Thirds Subtle Director Grid -->
    <line x1="426" y1="56" x2="426" y2="620" stroke="#ffffff" stroke-opacity="0.07" stroke-width="1"/>
    <line x1="853" y1="56" x2="853" y2="620" stroke="#ffffff" stroke-opacity="0.07" stroke-width="1"/>
    <line x1="0" y1="244" x2="1280" y2="244" stroke="#ffffff" stroke-opacity="0.07" stroke-width="1"/>
    <line x1="0" y1="432" x2="1280" y2="432" stroke="#ffffff" stroke-opacity="0.07" stroke-width="1"/>

    <!-- Top Cinema Slate HUD -->
    <rect x="0" y="0" width="1280" height="54" fill="#030712" fill-opacity="0.78"/>
    <rect x="20" y="12" width="10" height="30" rx="3" fill="${accentA}"/>
    <text x="42" y="34" fill="#f8fafc" font-family="-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif" font-size="21" font-weight="700">${titleDisplay}</text>
    <text x="640" y="33" fill="#94a3b8" font-family="-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif" font-size="17" text-anchor="middle">${cameraBadge}</text>
    <rect x="1050" y="12" width="206" height="30" rx="15" fill="${accentA}" fill-opacity="0.18" stroke="${accentA}" stroke-opacity="0.55"/>
    <text x="1153" y="32" fill="#e0f2fe" font-family="-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif" font-size="14" font-weight="600" text-anchor="middle">${escapeXml(themeBadge)} · v${shot.version}</text>

    <!-- Bottom Cinema Subtitle Bar -->
    <rect x="0" y="622" width="1280" height="98" fill="#030712" fill-opacity="0.82"/>
    <text x="640" y="678" fill="#fef08a" font-family="-apple-system, BlinkMacSystemFont, 'PingFang SC', sans-serif" font-size="26" font-weight="600" text-anchor="middle">${subtitleDisplay}</text>
  </svg>`;

  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}

export function buildProceduralScenePpmBuffer(
  shot: ShotItem,
  projectTitle = "",
): Buffer {
  const w = 640;
  const h = 360;
  const theme = detectSceneTheme(shot, projectTitle);
  const scale = detectShotFramingScale(shot.cameraShot);
  const hash = Buffer.from(
    createHash("sha256")
      .update(
        `${shot.shotId}:v${shot.version}:${shot.title}:${shot.videoPrompt}:${shot.visualGrade}`,
      )
      .digest("hex"),
    "hex",
  );

  const header = Buffer.from(`P6\n${w} ${h}\n255\n`, "ascii");
  const pixels = Buffer.alloc(w * h * 3);

  const setPixel = (
    x: number,
    y: number,
    r: number,
    g: number,
    b: number,
    alpha = 1,
  ) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    const idx = (y * w + x) * 3;
    if (alpha >= 1) {
      pixels[idx] = Math.max(0, Math.min(255, r));
      pixels[idx + 1] = Math.max(0, Math.min(255, g));
      pixels[idx + 2] = Math.max(0, Math.min(255, b));
    } else {
      pixels[idx] = Math.max(
        0,
        Math.min(255, Math.round(pixels[idx] * (1 - alpha) + r * alpha)),
      );
      pixels[idx + 1] = Math.max(
        0,
        Math.min(255, Math.round(pixels[idx + 1] * (1 - alpha) + g * alpha)),
      );
      pixels[idx + 2] = Math.max(
        0,
        Math.min(255, Math.round(pixels[idx + 2] * (1 - alpha) + b * alpha)),
      );
    }
  };

  const fillRect = (
    x0: number,
    y0: number,
    rw: number,
    rh: number,
    r: number,
    g: number,
    b: number,
    alpha = 1,
  ) => {
    const xEnd = Math.min(w, Math.round(x0 + rw));
    const yEnd = Math.min(h, Math.round(y0 + rh));
    for (let y = Math.max(0, Math.round(y0)); y < yEnd; y++) {
      for (let x = Math.max(0, Math.round(x0)); x < xEnd; x++) {
        setPixel(x, y, r, g, b, alpha);
      }
    }
  };

  const fillCircle = (
    cx: number,
    cy: number,
    radius: number,
    r: number,
    g: number,
    b: number,
    alpha = 1,
  ) => {
    const r2 = radius * radius;
    for (
      let y = Math.max(0, Math.floor(cy - radius));
      y <= Math.min(h - 1, Math.ceil(cy + radius));
      y++
    ) {
      for (
        let x = Math.max(0, Math.floor(cx - radius));
        x <= Math.min(w - 1, Math.ceil(cx + radius));
        x++
      ) {
        const dx = x - cx;
        const dy = y - cy;
        if (dx * dx + dy * dy <= r2) {
          setPixel(x, y, r, g, b, alpha);
        }
      }
    }
  };

  // 1. Paint sky & ground gradient
  for (let y = 0; y < h; y++) {
    const t = y / h;
    let r = 10;
    let g = 20;
    let b = 38;
    if (theme === "rooftop-noir") {
      r = Math.round(8 + t * 24 + (shot.visualGrade === "warm-amber" ? 28 : 0));
      g = Math.round(16 + t * 38);
      b = Math.round(34 + t * 68);
    } else if (theme === "temple-wuxia") {
      r = Math.round(9 + t * 22);
      g = Math.round(26 + t * 48);
      b = Math.round(30 + t * 44);
    } else {
      r = Math.round(24 + t * 52);
      g = Math.round(22 + t * 38);
      b = Math.round(28 + t * 34);
    }
    for (let x = 0; x < w; x++) {
      setPixel(x, y, r, g, b);
    }
  }

  // 2. Paint theme-specific architecture & characters
  if (theme === "rooftop-noir") {
    // City skyline buildings with neon cyan & magenta windows
    for (let i = 0; i < 8; i++) {
      const bx = 25 + i * 74;
      const bh = 130 + ((hash[i % 16] * 19 + i * 31) % 95);
      const by = 275 - bh;
      fillRect(bx, by, 60, bh, 8, 15, 28, 0.94);
      // Top neon sign bar
      if (i % 2 === 0) {
        fillRect(bx + 6, by + 8, 48, 6, 34, 211, 238, 0.78);
      } else {
        fillRect(bx + 6, by + 8, 48, 6, 236, 72, 153, 0.78);
      }
      // Lit windows
      for (let wy = by + 24; wy < 265; wy += 18) {
        for (let wx = bx + 8; wx < bx + 50; wx += 14) {
          if ((wx + wy + hash[0]) % 3 === 0) {
            fillRect(wx, wy, 7, 10, 125, 211, 252, 0.45);
          }
        }
      }
    }
    // Rooftop floor & neon reflections
    fillRect(0, 265, w, 95, 7, 12, 22, 0.96);
    fillRect(0, 263, w, 3, 56, 189, 248, 0.65);
    fillRect(110, 285, 160, 14, 34, 211, 238, 0.28);
    fillRect(370, 285, 160, 14, 236, 72, 153, 0.28);

    // Characters según framing scale
    const charScale =
      scale === "closeup" ? 1.45 : scale === "wide" ? 0.78 : 1.05;
    const leftX = scale === "closeup" ? 235 : 185;
    const rightX = scale === "closeup" ? 415 : 435;
    const baseY = 270;

    // Lin Shen silhouette + glowing blue key
    fillCircle(
      leftX,
      baseY - Math.round(92 * charScale),
      Math.round(18 * charScale),
      16,
      28,
      48,
    );
    fillRect(
      leftX - Math.round(24 * charScale),
      baseY - Math.round(70 * charScale),
      Math.round(48 * charScale),
      Math.round(75 * charScale),
      14,
      25,
      44,
    );
    // Glowing encrypted drive
    fillRect(
      leftX + Math.round(24 * charScale),
      baseY - Math.round(45 * charScale),
      18,
      10,
      56,
      189,
      248,
      0.95,
    );

    // Zhou Lan silhouette + umbrella
    fillCircle(
      rightX,
      baseY - Math.round(88 * charScale),
      Math.round(17 * charScale),
      26,
      20,
      42,
    );
    fillRect(
      rightX - Math.round(22 * charScale),
      baseY - Math.round(68 * charScale),
      Math.round(44 * charScale),
      Math.round(73 * charScale),
      24,
      18,
      38,
    );
    // Umbrella canopy
    fillRect(
      rightX - Math.round(48 * charScale),
      baseY - Math.round(118 * charScale),
      Math.round(96 * charScale),
      Math.round(14 * charScale),
      12,
      14,
      24,
      0.95,
    );

    // Rain streaks
    for (let rIdx = 0; rIdx < 70; rIdx++) {
      const rx = (rIdx * 37 + hash[1] * 13) % (w - 20);
      const ry = (rIdx * 23 + hash[2] * 7) % (h - 60);
      for (let step = 0; step < 16; step++) {
        setPixel(rx - Math.floor(step * 0.4), ry + step, 186, 230, 253, 0.36);
      }
    }
  } else if (theme === "temple-wuxia") {
    // Full moon
    fillCircle(480 - (hash[2] % 60), 76, 32, 254, 243, 199, 0.85);
    // Temple eaves & warm lantern
    fillRect(320, 115, 190, 18, 30, 41, 48, 0.95);
    fillRect(340, 133, 150, 140, 20, 30, 36, 0.92);
    fillCircle(335, 148, 16, 245, 158, 11, 0.92);
    fillCircle(335, 148, 32, 251, 191, 36, 0.28);
    // Bamboo stalks
    for (let b = 0; b < 8; b++) {
      const bx = 25 + b * 24;
      fillRect(bx, 20, 4, 260, 16, 185, 129, 0.35);
    }
    // Swordswoman figure
    const cx = scale === "closeup" ? 260 : 210;
    fillCircle(cx, 175, 19, 15, 38, 42);
    fillRect(cx - 28, 155, 56, 8, 20, 83, 75, 0.95);
    fillRect(cx - 22, 195, 44, 85, 13, 48, 54, 0.95);
    // Glowing golden fireflies
    for (let f = 0; f < 24; f++) {
      const fx = (f * 53 + hash[3] * 11) % (w - 30);
      const fy = (f * 31 + hash[4] * 9) % (h - 80);
      fillCircle(fx, fy, 2.5, 253, 230, 138, 0.85);
    }
  } else {
    // Warm indoor / custom drama scene
    fillRect(70, 65, 360, 205, 30, 41, 59, 0.9);
    fillRect(85, 80, 330, 175, 251, 191, 36, 0.22);
    fillRect(280, 185, 95, 70, 146, 64, 14, 0.92);
    fillCircle(328, 215, 18, 251, 146, 60, 0.95);
  }

  return Buffer.concat([header, pixels]);
}
