import { Resvg } from "@resvg/resvg-js";

const cache = new Map();

const ROLES = {
  leo: {
    body: "#2563EB",
    bodyDark: "#1D4ED8",
    tie: "#EF4444",
    hair: "#4B2E1E",
    hat: null,
  },
  coworker: {
    body: "#F59E0B",
    bodyDark: "#D97706",
    tie: null,
    hair: "#1F2937",
    hat: "sunglasses",
  },
  engineer: {
    body: "#10B981",
    bodyDark: "#059669",
    tie: null,
    hair: "#374151",
    hat: "hardhat",
  },
};

function renderEyes(expr, blink) {
  if (blink) {
    return `
      <line x1="168" y1="158" x2="192" y2="158" stroke="#1A1A1A" stroke-width="6" stroke-linecap="round"/>
      <line x1="228" y1="158" x2="252" y2="158" stroke="#1A1A1A" stroke-width="6" stroke-linecap="round"/>
    `;
  }
  switch (expr) {
    case "kaget":
      return `
        <circle cx="180" cy="156" r="15" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="5"/>
        <circle cx="180" cy="156" r="5" fill="#1A1A1A"/>
        <circle cx="240" cy="156" r="15" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="5"/>
        <circle cx="240" cy="156" r="5" fill="#1A1A1A"/>
        <path d="M164 132 Q180 122 196 132" fill="none" stroke="#1A1A1A" stroke-width="5" stroke-linecap="round"/>
        <path d="M224 132 Q240 122 256 132" fill="none" stroke="#1A1A1A" stroke-width="5" stroke-linecap="round"/>
      `;
    case "sombong":
      return `
        <path d="M166 156 Q180 148 194 156" fill="none" stroke="#1A1A1A" stroke-width="5"/>
        <circle cx="180" cy="158" r="5" fill="#1A1A1A"/>
        <path d="M226 156 Q240 148 254 156" fill="none" stroke="#1A1A1A" stroke-width="5"/>
        <circle cx="240" cy="158" r="5" fill="#1A1A1A"/>
        <line x1="164" y1="138" x2="196" y2="144" stroke="#1A1A1A" stroke-width="5" stroke-linecap="round"/>
        <line x1="224" y1="144" x2="256" y2="138" stroke="#1A1A1A" stroke-width="5" stroke-linecap="round"/>
      `;
    case "ngakak":
      return `
        <path d="M166 150 L190 158 L166 166" fill="none" stroke="#1A1A1A" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M254 150 L230 158 L254 166" fill="none" stroke="#1A1A1A" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      `;
    case "marah":
      return `
        <circle cx="180" cy="158" r="7" fill="#1A1A1A"/>
        <circle cx="240" cy="158" r="7" fill="#1A1A1A"/>
        <line x1="162" y1="136" x2="196" y2="148" stroke="#1A1A1A" stroke-width="6" stroke-linecap="round"/>
        <line x1="258" y1="136" x2="224" y2="148" stroke="#1A1A1A" stroke-width="6" stroke-linecap="round"/>
      `;
    case "cemas":
      return `
        <circle cx="180" cy="158" r="8" fill="#1A1A1A"/>
        <circle cx="240" cy="158" r="8" fill="#1A1A1A"/>
        <path d="M164 142 Q180 132 196 140" fill="none" stroke="#1A1A1A" stroke-width="5" stroke-linecap="round"/>
        <path d="M224 140 Q240 132 256 142" fill="none" stroke="#1A1A1A" stroke-width="5" stroke-linecap="round"/>
        <path d="M286 128 Q296 146 286 156 Q276 146 286 128 Z" fill="#38BDF8" stroke="#1A1A1A" stroke-width="3"/>
      `;
    default:
      return `
        <ellipse cx="180" cy="156" rx="6.5" ry="8" fill="#1A1A1A"/>
        <ellipse cx="240" cy="156" rx="6.5" ry="8" fill="#1A1A1A"/>
        <path d="M166 138 Q180 134 194 138" fill="none" stroke="#1A1A1A" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M226 138 Q240 134 254 138" fill="none" stroke="#1A1A1A" stroke-width="4.5" stroke-linecap="round"/>
      `;
  }
}

function renderMouth(expr, mouthShape) {
  if (mouthShape === "wide_open") {
    return `<ellipse cx="210" cy="196" rx="18" ry="14" fill="#7F1D1D" stroke="#1A1A1A" stroke-width="4.5"/>`;
  }
  if (mouthShape === "mid_open") {
    return `<ellipse cx="210" cy="195" rx="14" ry="9" fill="#7F1D1D" stroke="#1A1A1A" stroke-width="4.5"/>`;
  }
  if (mouthShape === "round_o") {
    return `<circle cx="210" cy="196" r="10" fill="#7F1D1D" stroke="#1A1A1A" stroke-width="4.5"/>`;
  }
  if (mouthShape === "small_open") {
    return `<ellipse cx="210" cy="195" rx="9" ry="5" fill="#7F1D1D" stroke="#1A1A1A" stroke-width="4"/>`;
  }
  if (mouthShape === "smile_e") {
    return `<path d="M190 192 Q210 212 230 192 Z" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="4.5"/>`;
  }

  switch (expr) {
    case "kaget":
      return `<circle cx="210" cy="196" r="11" fill="#7F1D1D" stroke="#1A1A1A" stroke-width="4.5"/>`;
    case "ngakak":
      return `<path d="M186 190 Q210 216 234 190 Z" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="4.5"/>`;
    case "sombong":
      return `<path d="M192 196 Q214 202 228 190" fill="none" stroke="#1A1A1A" stroke-width="5" stroke-linecap="round"/>`;
    case "marah":
    case "cemas":
      return `<path d="M192 200 Q210 188 228 200" fill="none" stroke="#1A1A1A" stroke-width="5" stroke-linecap="round"/>`;
    case "senang":
      return `<path d="M190 192 Q210 208 230 192" fill="none" stroke="#1A1A1A" stroke-width="5" stroke-linecap="round"/>`;
    default:
      return `<line x1="196" y1="196" x2="224" y2="196" stroke="#1A1A1A" stroke-width="5" stroke-linecap="round"/>`;
  }
}

function renderLimbs(pose, legPhase, pressPhase = 0) {
  const swing = Math.sin(legPhase) * 20;
  let leftArm = `M152 252 Q118 292 114 338`;
  let rightArm = `M268 252 Q302 292 306 338`;

  if (pose === "press") {
    const tap = Math.sin(pressPhase) * 18;
    rightArm = `M268 252 Q${324 + tap * 0.5} ${238 - tap * 0.4} ${354 + tap} ${218 - tap * 0.5}`;
    leftArm = `M152 252 Q122 292 128 332`;
  } else if (pose === "point") {
    rightArm = `M268 252 Q328 222 362 208`;
  } else if (pose === "wave") {
    rightArm = `M268 252 Q314 198 332 154`;
  } else if (pose === "celebrate") {
    leftArm = `M152 252 Q106 198 88 152`;
    rightArm = `M268 252 Q314 198 332 152`;
  } else if (pose === "coffee") {
    rightArm = `M268 252 Q308 272 324 248`;
  }

  const lLegX = 186 + (pose === "run" ? swing : 0);
  const rLegX = 234 - (pose === "run" ? swing : 0);

  return `
    <!-- Thin black stick limbs with rounded ends -->
    <path d="${leftArm}" fill="none" stroke="#1A1A1A" stroke-width="10" stroke-linecap="round"/>
    <path d="${rightArm}" fill="none" stroke="#1A1A1A" stroke-width="10" stroke-linecap="round"/>
    ${pose === "coffee" ? `<rect x="316" y="226" width="22" height="28" rx="4" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="4"/>` : ""}
    <line x1="186" y1="364" x2="${lLegX}" y2="442" stroke="#1A1A1A" stroke-width="11" stroke-linecap="round"/>
    <line x1="234" y1="364" x2="${rLegX}" y2="442" stroke="#1A1A1A" stroke-width="11" stroke-linecap="round"/>
    <ellipse cx="${lLegX - 6}" cy="444" rx="14" ry="7" fill="#1A1A1A"/>
    <ellipse cx="${rLegX + 6}" cy="444" rx="14" ry="7" fill="#1A1A1A"/>
  `;
}

export function getCharacterDataUrl(role, expr = "netral", mouthShape = "closed", pose = "idle", blink = false, legPhase = 0, pressPhase = 0) {
  const quantizedPhase = pose === "run" ? Math.round(legPhase * 4) : 0;
  const quantizedPress = pose === "press" ? Math.round(pressPhase * 3) : 0;
  const key = `${role}_${expr}_${mouthShape}_${pose}_${blink ? 1 : 0}_${quantizedPhase}_${quantizedPress}`;
  if (cache.has(key)) return cache.get(key);

  const cfg = ROLES[role] || ROLES.leo;
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="420" height="480" viewBox="0 0 420 480">
      <!-- Subtle outer white rim for contrast on dark 3D backgrounds -->
      ${renderLimbs(pose, quantizedPhase / 4, quantizedPress / 3)}

      <!-- Bean/Capsule Body -->
      <rect x="148" y="232" width="124" height="142" rx="58" fill="${cfg.body}" stroke="#1A1A1A" stroke-width="6"/>
      <path d="M168 340 Q210 366 252 340 L252 356 Q210 376 168 356 Z" fill="${cfg.bodyDark}" opacity="0.55"/>

      ${cfg.tie ? `<polygon points="210,238 200,262 210,318 220,262" fill="${cfg.tie}" stroke="#1A1A1A" stroke-width="3.5" stroke-linejoin="round"/>` : ""}
      ${role === "leo" ? `<rect x="228" y="268" width="24" height="16" rx="3" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="3"/>` : ""}
      ${role === "engineer" ? `<rect x="166" y="268" width="88" height="12" rx="4" fill="#FDE047" stroke="#1A1A1A" stroke-width="3"/>` : ""}

      <!-- Round/Oval White Head -->
      <ellipse cx="210" cy="154" rx="84" ry="80" fill="#FFFFFF" stroke="#1A1A1A" stroke-width="6"/>
      <!-- Soft grey bottom shading -->
      <path d="M132 174 Q210 232 288 174 Q282 226 210 232 Q138 226 132 174 Z" fill="#E2E8F0" opacity="0.65"/>

      <!-- Hair / Identity Accessory -->
      ${
        cfg.hat === "hardhat"
          ? `<path d="M132 122 Q210 56 288 122 Z" fill="#FBBF24" stroke="#1A1A1A" stroke-width="5.5"/>
             <rect x="122" y="116" width="176" height="14" rx="7" fill="#F59E0B" stroke="#1A1A1A" stroke-width="5"/>`
          : `<path d="M150 92 Q185 58 214 78 Q242 60 270 92 Q232 82 150 92 Z" fill="${cfg.hair}" stroke="#1A1A1A" stroke-width="4.5" stroke-linejoin="round"/>`
      }

      ${renderEyes(expr, blink)}
      ${
        cfg.hat === "sunglasses"
          ? `<rect x="158" y="144" width="44" height="24" rx="6" fill="#0F172A" stroke="#1A1A1A" stroke-width="4"/>
             <rect x="218" y="144" width="44" height="24" rx="6" fill="#0F172A" stroke="#1A1A1A" stroke-width="4"/>
             <line x1="202" y1="154" x2="218" y2="154" stroke="#1A1A1A" stroke-width="4"/>`
          : ""
      }
      ${renderMouth(expr, mouthShape)}
    </svg>
  `;

  const resvg = new Resvg(svg, { fitTo: { mode: "width", value: 420 } });
  const pngBuffer = resvg.render().asPng();
  const dataUrl = `data:image/png;base64,${pngBuffer.toString("base64")}`;
  cache.set(key, dataUrl);
  return dataUrl;
}
