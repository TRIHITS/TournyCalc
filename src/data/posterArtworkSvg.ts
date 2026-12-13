export type BackdropArtworkScene =
  | 'spider-rooftop'
  | 'shadow-assassin'
  | 'cyberpunk-anime-street'
  | 'super-saiyan-aura'
  | 'mecha-hangar'
  | 'demon-slayer-flame'
  | 'ninja-village-moon'
  | 'anime-dragon-spirit'
  | 'fox-spirit-shrine'
  | 'anime-sniper-scope'
  | 'cursed-energy-domain'
  | 'anime-valkyrie-sky'
  | 'tokyo-ghoul-crimson'
  | 'anime-thunder-god'
  | 'chibi-squad-victory'
  | 'boomboom-comic-blast'
  | 'cartoon-pirate-galleon'
  | 'spooky-cartoon-graveyard'
  | 'santa-cartoon-sleigh'
  | 'cartoon-lava-volcano'
  | 'graffiti-street-skate'
  | 'cartoon-jungle-temple'
  | 'retro-arcade-cabinet'
  | 'cartoon-monster-arena'
  | 'wild-west-canyon'
  | 'cartoon-space-alien'
  | 'mad-scientist-lab'
  | 'cartoon-viking-longship'
  | 'steampunk-clockwork'
  | 'cartoon-haunted-mansion'
  | 'sniper-ghillie-ridge'
  | 'airdrop-supply-flare'
  | 'pochinki-midnight-squad'
  | 'booyah-golden-arena'
  | 'helicopter-drop-zone'
  | 'cyber-esport-stage'
  | 'tactical-radar-bunker'
  | 'crimson-reaper-hood'
  | 'gold-squad-champions'
  | 'arctic-sniper-outpost'
  | 'desert-mirage-ruins'
  | 'neon-strike-valorant'
  | 'dragon-slayer-citadel'
  | 'venom-cobra-pit'
  | 'championship-trophy-vault'
  | 'kraken-deep-sea'
  | 'pharaoh-pyramid-gold'
  | 'blood-moon-eclipse'
  | 'glacier-ice-throne'
  | 'inferno-phoenix-wings'
  | 'samurai-bushido-dojo'
  | 'biohazard-reactor'
  | 'galactic-black-hole'
  | 'royal-crown-velvet'
  | 'thunderstorm-peak'
  | 'sakura-lantern-bridge'
  | 'diamond-prism-vault'
  | 'vampire-cathedral'
  | 'grand-prix-carbon'
  | 'world-finals-24k'
  | 'comic-speed-arena'
  | 'trophy-marble-3d';

export interface BackdropSceneColors {
  primary: string;
  secondary: string;
  glow: string;
  bgStart: string;
  bgEnd: string;
  lightSurface?: boolean;
}

export function buildIllustratedBackdropSvg(
  scene: BackdropArtworkScene,
  c: BackdropSceneColors
): string {
  const { primary, secondary, glow, bgStart, bgEnd, lightSurface } = c;
  const uid = scene.replace(/[^a-z0-9]/g, '');

  const layer = (() => {
    switch (scene) {
      case 'spider-rooftop':
        return `
          <!-- Twilight Skyline -->
          <circle cx="620" cy="190" r="120" fill="${secondary}" opacity="0.22"/>
          <path d="M0 780 V470 H75 V360 H130 V500 H185 V280 H275 V480 H335 V400 H420 V520 H500 V310 H595 V460 H670 V340 H745 V500 H800 V780 Z" fill="#070b18" opacity="0.92"/>
          <!-- Lit Skyscraper Windows -->
          <g fill="${primary}" opacity="0.32">
            <rect x="202" y="305" width="12" height="18"/><rect x="228" y="305" width="12" height="18"/>
            <rect x="202" y="340" width="12" height="18"/><rect x="242" y="340" width="12" height="18"/>
            <rect x="520" y="335" width="14" height="20"/><rect x="548" y="335" width="14" height="20"/>
            <rect x="690" y="365" width="12" height="18"/><rect x="712" y="395" width="12" height="18"/>
          </g>
          <!-- Glowing Corner Webs -->
          <g stroke="${secondary}" stroke-width="2" stroke-opacity="0.48" fill="none">
            <path d="M0 0 L260 110 M0 0 L210 210 M0 0 L120 270 M0 0 L35 280"/>
            <path d="M70 0 Q55 55 0 70 M140 0 Q105 105 0 140 M215 0 Q160 160 0 215"/>
            <path d="M800 0 L540 120 M800 0 L590 220 M800 0 L680 280"/>
            <path d="M720 0 Q745 55 800 70 M640 0 Q695 105 800 140 M565 0 Q640 160 800 215"/>
          </g>
          <!-- Hanging Spider Crest -->
          <line x1="400" y1="0" x2="400" y2="145" stroke="#ffffff" stroke-width="2" stroke-opacity="0.55"/>
          <g transform="translate(400 165)" fill="${primary}" stroke="#ffffff" stroke-width="1.5" stroke-opacity="0.7">
            <ellipse cx="0" cy="8" rx="14" ry="18"/>
            <circle cx="0" cy="-14" r="9"/>
            <path d="M-12 -6 C-32 -22 -42 -10 -46 8 M-14 2 C-36 -2 -48 14 -44 30 M-12 10 C-30 22 -36 38 -28 48 M12 -6 C32 -22 42 -10 46 8 M14 2 C36 -2 48 14 44 30 M12 10 C30 22 36 38 28 48" fill="none" stroke="${secondary}" stroke-width="2.5" stroke-linecap="round"/>
          </g>
        `;

      case 'shadow-assassin':
        return `
          <!-- Crimson Blood Moon -->
          <circle cx="400" cy="240" r="175" fill="${primary}" opacity="0.28"/>
          <circle cx="400" cy="240" r="145" fill="${glow}" opacity="0.35"/>
          <!-- Anime Katana Diagonal Slash -->
          <path d="M40 520 Q380 280 770 110 Q430 330 70 555 Z" fill="#ffffff" opacity="0.72"/>
          <path d="M10 560 Q390 310 790 80" stroke="${primary}" stroke-width="10" stroke-opacity="0.55" fill="none"/>
          <!-- Assassin Hood Silhouette + Glowing Red Anime Eyes -->
          <path d="M250 1000 L300 450 Q400 320 500 450 L550 1000 Z" fill="#060409" opacity="0.92"/>
          <path d="M352 405 L382 414 L360 422 Z" fill="${primary}"/>
          <path d="M448 405 L418 414 L440 422 Z" fill="${primary}"/>
        `;

      case 'cyberpunk-anime-street':
        return `
          <!-- Rainy Neon Street Perspective -->
          <path d="M0 0 H210 L260 640 H0 Z M800 0 H590 L540 640 H800 Z" fill="#070918" opacity="0.92"/>
          <!-- Holographic Neon Signs -->
          <rect x="42" y="130" width="130" height="58" rx="6" fill="none" stroke="${primary}" stroke-width="3"/>
          <rect x="625" y="160" width="135" height="62" rx="6" fill="none" stroke="${secondary}" stroke-width="3"/>
          <line x1="65" y1="158" x2="148" y2="158" stroke="${primary}" stroke-width="5"/>
          <line x1="650" y1="190" x2="735" y2="190" stroke="${secondary}" stroke-width="5"/>
          <!-- Anime Speed Lines & Rain Streaks -->
          <g stroke="${primary}" stroke-width="1.8" stroke-opacity="0.35">
            <line x1="120" y1="40" x2="80" y2="340"/><line x1="690" y1="30" x2="650" y2="330"/>
            <line x1="340" y1="20" x2="310" y2="260"/><line x1="470" y1="50" x2="440" y2="290"/>
          </g>
          <path d="M250 640 L550 640 L760 1000 L40 1000 Z" fill="#050814" opacity="0.85"/>
        `;

      case 'super-saiyan-aura':
        return `
          <!-- Explosive Golden Aura Flames -->
          <polygon points="400,45 480,240 630,130 555,340 730,380 545,490 610,690 400,560 190,690 255,490 70,380 245,340 170,130 320,240" fill="${primary}" opacity="0.22"/>
          <polygon points="400,120 455,270 570,190 505,360 630,410 485,485 520,620 400,520 280,620 315,485 170,410 295,360 230,190 345,270" fill="${secondary}" opacity="0.26"/>
          <!-- Electric Lightning Arcs -->
          <polyline points="140,80 210,200 170,220 250,350" fill="none" stroke="${secondary}" stroke-width="4.5" stroke-opacity="0.72"/>
          <polyline points="660,70 590,190 635,210 555,350" fill="none" stroke="${primary}" stroke-width="4.5" stroke-opacity="0.72"/>
          <!-- Floating Cracked Boulders -->
          <polygon points="110,430 155,410 175,455 125,470" fill="#18120c" opacity="0.88"/>
          <polygon points="635,445 685,420 705,475 650,490" fill="#18120c" opacity="0.88"/>
        `;

      case 'mecha-hangar':
        return `
          <!-- Hangar Beams & Spotlights -->
          <polygon points="0,0 190,0 320,440 0,440" fill="${primary}" opacity="0.09"/>
          <polygon points="800,0 610,0 480,440 800,440" fill="${secondary}" opacity="0.09"/>
          <!-- Giant Mech Bust & Glowing Visor -->
          <path d="M180 760 L235 420 L315 350 L325 220 L400 180 L475 220 L485 350 L565 420 L620 760 Z" fill="#0c1322" opacity="0.92" stroke="${primary}" stroke-width="2" stroke-opacity="0.35"/>
          <polygon points="345,260 455,260 438,288 362,288" fill="${secondary}" opacity="0.85"/>
          <polygon points="390,150 400,90 410,150" fill="${primary}" opacity="0.75"/>
          <line x1="250" y1="450" x2="550" y2="450" stroke="${primary}" stroke-width="3" stroke-opacity="0.4"/>
        `;

      case 'demon-slayer-flame':
        return `
          <!-- Ukiyo-e Swirling Fire Waves -->
          <path d="M0 680 Q150 450 280 560 T560 470 T800 580 L800 1000 L0 1000 Z" fill="${primary}" opacity="0.24"/>
          <path d="M0 730 Q180 510 340 600 T640 520 T800 640 L800 1000 L0 1000 Z" fill="${secondary}" opacity="0.22"/>
          <circle cx="400" cy="240" r="140" fill="${primary}" opacity="0.28"/>
          <path d="M120 390 C220 260 360 320 430 190 C500 290 610 240 700 370" fill="none" stroke="${secondary}" stroke-width="6" stroke-linecap="round" stroke-opacity="0.5"/>
        `;

      case 'ninja-village-moon':
        return `
          <circle cx="400" cy="220" r="145" fill="#fef3c7" opacity="0.24"/>
          <!-- Traditional Curved Pagoda Rooftops -->
          <path d="M50 560 Q220 510 360 545 L330 640 H80 Z" fill="#070912" opacity="0.94"/>
          <path d="M420 520 Q600 470 760 515 L730 640 H450 Z" fill="#070912" opacity="0.94"/>
          <!-- Flying Kunai & Wind Streaks -->
          <polygon points="200,190 250,175 215,212" fill="${primary}" opacity="0.78"/>
          <polygon points="590,260 645,245 608,282" fill="${secondary}" opacity="0.78"/>
          <path d="M100 280 Q320 220 520 260" stroke="${primary}" stroke-width="2.5" stroke-opacity="0.4" fill="none"/>
        `;

      case 'anime-dragon-spirit':
        return `
          <!-- Coiling Celestial Dragon Silhouette -->
          <path d="M120 560 C110 380 280 340 310 210 C335 105 495 100 540 195 C590 300 440 390 480 510 C520 620 680 550 710 420" fill="none" stroke="${primary}" stroke-width="28" stroke-linecap="round" stroke-opacity="0.26"/>
          <path d="M120 560 C110 380 280 340 310 210 C335 105 495 100 540 195 C590 300 440 390 480 510 C520 620 680 550 710 420" fill="none" stroke="${secondary}" stroke-width="6" stroke-linecap="round" stroke-opacity="0.58"/>
          <circle cx="515" cy="185" r="14" fill="${secondary}" opacity="0.8"/>
        `;

      case 'fox-spirit-shrine':
        return `
          <!-- Glowing Torii Gate -->
          <path d="M170 210 Q400 255 630 210" stroke="${primary}" stroke-width="24" fill="none" stroke-linecap="round" opacity="0.78"/>
          <rect x="210" y="280" width="380" height="18" fill="${primary}" opacity="0.72"/>
          <rect x="255" y="235" width="26" height="400" fill="#130816" stroke="${primary}" stroke-width="2"/>
          <rect x="519" y="235" width="26" height="400" fill="#130816" stroke="${primary}" stroke-width="2"/>
          <!-- Blue Spirit Kitsune Flames -->
          <path d="M170 430 Q190 365 210 430 Q190 455 170 430 Z" fill="${secondary}" opacity="0.7"/>
          <path d="M590 430 Q610 365 630 430 Q610 455 590 430 Z" fill="${secondary}" opacity="0.7"/>
          <circle cx="195" cy="175" r="6" fill="#fbcfe8" opacity="0.75"/>
          <circle cx="615" cy="150" r="5" fill="#fbcfe8" opacity="0.7"/>
        `;

      case 'anime-sniper-scope':
        return `
          <circle cx="400" cy="310" r="245" fill="none" stroke="${primary}" stroke-width="3" stroke-opacity="0.5"/>
          <circle cx="400" cy="310" r="170" fill="none" stroke="${secondary}" stroke-width="2" stroke-dasharray="16 8" stroke-opacity="0.55"/>
          <circle cx="400" cy="310" r="46" fill="none" stroke="${primary}" stroke-width="2.5" stroke-opacity="0.85"/>
          <line x1="70" y1="310" x2="730" y2="310" stroke="${primary}" stroke-width="1.8" stroke-opacity="0.45"/>
          <line x1="400" y1="50" x2="400" y2="570" stroke="${primary}" stroke-width="1.8" stroke-opacity="0.45"/>
          <path d="M0 780 V580 H110 V490 H210 V590 H320 V510 H480 V590 H610 V480 H720 V560 H800 V780 Z" fill="#040812" opacity="0.88"/>
        `;

      case 'cursed-energy-domain':
        return `
          <circle cx="400" cy="300" r="190" fill="#040308" stroke="${primary}" stroke-width="6" stroke-opacity="0.65"/>
          <path d="M120 420 Q280 200 400 320 T680 220" fill="none" stroke="${secondary}" stroke-width="14" stroke-opacity="0.35"/>
          <path d="M100 500 Q310 310 460 410 T710 310" fill="none" stroke="${primary}" stroke-width="8" stroke-opacity="0.48"/>
          <polygon points="400,90 420,160 380,160" fill="${secondary}" opacity="0.5"/>
          <polygon points="400,510 420,440 380,440" fill="${secondary}" opacity="0.5"/>
        `;

      case 'anime-valkyrie-sky':
        return `
          <!-- Sunlit Clouds & Golden Wings -->
          <circle cx="400" cy="210" r="130" fill="${primary}" opacity="0.3"/>
          <path d="M360 320 C260 290 150 190 60 110 C120 200 140 260 220 295 C140 285 95 245 45 220 C115 290 190 330 290 345" fill="${primary}" opacity="0.34"/>
          <path d="M440 320 C540 290 650 190 740 110 C680 200 660 260 580 295 C660 285 705 245 755 220 C685 290 610 330 510 345" fill="${primary}" opacity="0.34"/>
          <path d="M0 680 Q140 600 280 650 Q420 570 570 645 Q700 595 800 650 L800 1000 L0 1000 Z" fill="#0b1024" opacity="0.88"/>
        `;

      case 'tokyo-ghoul-crimson':
        return `
          <!-- Shattered Glass Shards -->
          <polygon points="110,120 240,180 150,270" fill="#ffffff" opacity="0.14"/>
          <polygon points="620,110 710,240 560,220" fill="${primary}" opacity="0.22"/>
          <polygon points="240,360 320,430 210,470" fill="#ffffff" opacity="0.1"/>
          <!-- Spider-Lily Silhouettes -->
          <path d="M400 320 C350 220 270 210 240 260 M400 320 C450 220 530 210 560 260 M400 320 C340 270 290 310 275 370 M400 320 C460 270 510 310 525 370" stroke="${primary}" stroke-width="5" fill="none" stroke-opacity="0.65"/>
          <line x1="400" y1="320" x2="400" y2="680" stroke="${primary}" stroke-width="4" stroke-opacity="0.55"/>
        `;

      case 'anime-thunder-god':
        return `
          <polyline points="200,0 130,230 225,230 115,520" fill="none" stroke="${primary}" stroke-width="10" stroke-opacity="0.72" stroke-linejoin="round"/>
          <polyline points="620,0 535,210 640,210 515,500" fill="none" stroke="${secondary}" stroke-width="8" stroke-opacity="0.68" stroke-linejoin="round"/>
          <circle cx="400" cy="240" r="150" fill="none" stroke="${primary}" stroke-width="3" stroke-dasharray="18 14" stroke-opacity="0.4"/>
          <path d="M0 720 Q180 620 390 690 T800 660 L800 1000 L0 1000 Z" fill="#040814" opacity="0.92"/>
        `;

      case 'chibi-squad-victory':
        return `
          <!-- Playful Anime Starburst & Confetti -->
          <polygon points="400,70 435,170 540,170 455,230 488,330 400,268 312,330 345,230 260,170 365,170" fill="${primary}" opacity="0.28"/>
          <circle cx="150" cy="180" r="14" fill="${secondary}" opacity="0.55"/>
          <circle cx="650" cy="210" r="16" fill="${primary}" opacity="0.55"/>
          <rect x="210" y="340" width="20" height="20" transform="rotate(28 220 350)" fill="${secondary}" opacity="0.5"/>
          <rect x="580" y="360" width="22" height="22" transform="rotate(-18 591 371)" fill="${primary}" opacity="0.5"/>
        `;

      case 'boomboom-comic-blast':
        return `
          <!-- Comic Halftone + Starburst -->
          <defs>
            <pattern id="dots-${uid}" width="20" height="20" patternUnits="userSpaceOnUse">
              <circle cx="10" cy="10" r="3" fill="${primary}" opacity="0.24"/>
            </pattern>
          </defs>
          <rect width="800" height="1000" fill="url(#dots-${uid})"/>
          <polygon points="400,35 468,215 675,110 560,285 770,320 570,425 715,610 505,525 435,730 385,525 190,670 275,460 60,405 265,315 130,130 335,225" fill="${primary}" opacity="0.3" stroke="#000000" stroke-width="5"/>
          <polygon points="400,130 445,260 595,190 505,320 660,350 515,425 610,550 465,485 415,630 380,485 245,585 305,435 155,395 300,330 215,205 355,265" fill="${secondary}" opacity="0.28" stroke="#000000" stroke-width="4"/>
        `;

      case 'cartoon-pirate-galleon':
        return `
          <circle cx="610" cy="180" r="95" fill="${secondary}" opacity="0.32"/>
          <!-- Treasure Island & Palm -->
          <path d="M520 640 Q650 540 800 620 L800 680 H500 Z" fill="#1b140d" opacity="0.88"/>
          <!-- Cartoon Pirate Ship Silhouette -->
          <path d="M180 560 L250 635 H510 L570 535 L430 555 L410 210 H390 L380 555 Z" fill="#170f0a" stroke="${secondary}" stroke-width="3" stroke-opacity="0.5"/>
          <path d="M410 235 Q540 330 420 500 Q375 385 410 235 Z" fill="${primary}" opacity="0.42"/>
          <path d="M380 265 Q260 365 375 495 Z" fill="${secondary}" opacity="0.35"/>
          <!-- Stylized Cartoon Ocean Waves -->
          <path d="M0 630 Q100 570 200 630 T400 630 T600 630 T800 630 L800 1000 L0 1000 Z" fill="#051c29" opacity="0.92"/>
        `;

      case 'spooky-cartoon-graveyard':
        return `
          <circle cx="610" cy="175" r="105" fill="#d1fae5" opacity="0.28"/>
          <!-- Crooked Tim-Burton Trees & Bats -->
          <path d="M60 660 Q85 480 40 360 M80 490 L140 430 M70 430 L20 390" stroke="#05070e" stroke-width="14" fill="none" stroke-linecap="round"/>
          <!-- Crooked Cartoon Tombstones -->
          <path d="M150 760 L140 530 Q180 470 225 530 L235 760 Z" fill="#0a0e18" stroke="${primary}" stroke-width="3" stroke-opacity="0.45"/>
          <path d="M580 760 L595 510 Q645 450 690 510 L680 760 Z" fill="#0a0e18" stroke="${primary}" stroke-width="3" stroke-opacity="0.45"/>
          <path d="M0 720 Q200 660 400 725 T800 700 L800 1000 L0 1000 Z" fill="#05070d"/>
        `;

      case 'santa-cartoon-sleigh':
        return `
          <!-- Northern Lights Ribbon -->
          <path d="M0 240 Q200 120 420 210 T800 160 L800 320 Q560 350 380 280 T0 330 Z" fill="#34d399" opacity="0.22"/>
          <!-- Snowy Pine Forest -->
          <path d="M0 760 L90 540 L175 740 L265 500 L365 750 L470 520 L570 740 L680 500 L800 760 L800 1000 L0 1000 Z" fill="#041f14" opacity="0.92"/>
          <!-- Sleigh Silhouette Across Moon -->
          <circle cx="560" cy="185" r="80" fill="#fef3c7" opacity="0.26"/>
          <path d="M475 210 Q540 240 610 195" stroke="${primary}" stroke-width="5" fill="none"/>
          <circle cx="150" cy="140" r="6" fill="#ffffff" opacity="0.8"/>
          <circle cx="310" cy="210" r="5" fill="#ffffff" opacity="0.75"/>
          <circle cx="690" cy="260" r="6" fill="#ffffff" opacity="0.8"/>
        `;

      case 'cartoon-lava-volcano':
        return `
          <!-- Bold-Outlined Erupting Volcano -->
          <polygon points="80,760 300,320 500,320 720,760" fill="#1c0907" stroke="#000000" stroke-width="6"/>
          <path d="M350 320 L380 480 L345 640 M445 320 L425 510 L465 680" stroke="${primary}" stroke-width="18" fill="none" stroke-linecap="round" opacity="0.75"/>
          <circle cx="400" cy="230" r="75" fill="${secondary}" opacity="0.32"/>
          <circle cx="330" cy="175" r="45" fill="${primary}" opacity="0.26"/>
          <circle cx="475" cy="165" r="52" fill="${primary}" opacity="0.26"/>
        `;

      case 'graffiti-street-skate':
        return `
          <!-- Brick Wall + Spray Splatters & Drips -->
          <circle cx="180" cy="210" r="85" fill="${primary}" opacity="0.28"/>
          <circle cx="610" cy="260" r="95" fill="${secondary}" opacity="0.25"/>
          <path d="M180 270 V420 M215 260 V380 M600 320 V470 M635 310 V430" stroke="${primary}" stroke-width="12" stroke-linecap="round" opacity="0.45"/>
          <path d="M90 610 Q280 540 480 610 T800 580 L800 1000 L0 1000 Z" fill="#0d0816" opacity="0.9"/>
        `;

      case 'cartoon-jungle-temple':
        return `
          <!-- Aztec Stepped Pyramid + Glowing Idol -->
          <polygon points="150,720 260,340 540,340 650,720" fill="#0a2417" stroke="${secondary}" stroke-width="3" stroke-opacity="0.45"/>
          <rect x="330" y="250" width="140" height="90" fill="#0d2e1e" stroke="${primary}" stroke-width="3"/>
          <circle cx="400" cy="295" r="24" fill="${primary}" opacity="0.65"/>
          <!-- Tropical Vines -->
          <path d="M0 0 Q70 160 35 320 M800 0 Q730 170 765 340" stroke="${primary}" stroke-width="8" fill="none" opacity="0.45"/>
        `;

      case 'retro-arcade-cabinet':
        return `
          <!-- 80s Synthwave Sun + Grid Mountains -->
          <circle cx="400" cy="280" r="150" fill="${primary}" opacity="0.35"/>
          <rect x="230" y="275" width="340" height="10" fill="${bgStart}"/>
          <rect x="230" y="305" width="340" height="12" fill="${bgStart}"/>
          <rect x="230" y="338" width="340" height="14" fill="${bgStart}"/>
          <polygon points="0,560 190,370 360,560 540,350 800,560 L800,1000 L0,1000" fill="#100626" opacity="0.92"/>
          <line x1="0" y1="560" x2="800" y2="560" stroke="${secondary}" stroke-width="4" stroke-opacity="0.75"/>
        `;

      case 'cartoon-monster-arena':
        return `
          <!-- Electric Slime Splatters + Comic Fang Silhouettes -->
          <path d="M0 0 H800 V130 L740 65 L680 140 L600 60 L520 145 L440 65 L360 145 L280 60 L200 140 L120 65 L60 135 L0 70 Z" fill="${primary}" opacity="0.24"/>
          <circle cx="190" cy="360" r="52" fill="${secondary}" opacity="0.28"/>
          <circle cx="620" cy="330" r="64" fill="${primary}" opacity="0.26"/>
        `;

      case 'wild-west-canyon':
        return `
          <circle cx="400" cy="230" r="125" fill="${secondary}" opacity="0.35"/>
          <!-- Red-Rock Mesas & Cactus Silhouettes -->
          <path d="M0 640 L80 460 H220 L270 640 H470 L530 430 H700 L760 640 H800 V1000 H0 Z" fill="#291206" opacity="0.9"/>
          <path d="M125 640 V490 M100 560 V520 H125 M150 545 V510 H125" stroke="#140903" stroke-width="14" stroke-linecap="round" fill="none"/>
        `;

      case 'cartoon-space-alien':
        return `
          <!-- Flying Saucer & Tractor Beam -->
          <polygon points="400,255 570,740 230,740" fill="${primary}" opacity="0.22"/>
          <ellipse cx="400" cy="245" rx="145" ry="38" fill="#141e33" stroke="${primary}" stroke-width="4"/>
          <path d="M325 235 Q400 155 475 235 Z" fill="${secondary}" opacity="0.65"/>
          <circle cx="150" cy="170" r="36" fill="${secondary}" opacity="0.35"/>
          <circle cx="660" cy="145" r="24" fill="${primary}" opacity="0.4"/>
        `;

      case 'mad-scientist-lab':
        return `
          <!-- Bubbling Potion Flasks + Lightning Coils -->
          <path d="M150 560 L215 390 V290 H265 V390 L330 560 Z" fill="${primary}" opacity="0.25" stroke="${primary}" stroke-width="4"/>
          <path d="M470 560 L535 390 V290 H585 V390 L650 560 Z" fill="${secondary}" opacity="0.22" stroke="${secondary}" stroke-width="4"/>
          <circle cx="240" cy="235" r="16" fill="${primary}" opacity="0.55"/>
          <circle cx="560" cy="220" r="18" fill="${secondary}" opacity="0.55"/>
          <polyline points="350,110 410,200 375,215 440,320" fill="none" stroke="${primary}" stroke-width="5" stroke-opacity="0.7"/>
        `;

      case 'cartoon-viking-longship':
        return `
          <!-- Icy Fjord + Aurora + Dragon-Prow Longship -->
          <path d="M0 180 Q240 90 480 180 T800 140 L800 260 Q520 290 260 220 T0 260 Z" fill="${primary}" opacity="0.26"/>
          <path d="M0 640 L170 430 L340 620 L540 410 L800 640 L800 1000 L0 1000 Z" fill="#071829" opacity="0.92"/>
          <path d="M210 610 Q400 660 590 610 L550 560 H250 Z" fill="#17100b" stroke="${secondary}" stroke-width="3"/>
          <path d="M395 360 V560 M325 395 H475 V515 H325 Z" fill="${primary}" opacity="0.35"/>
        `;

      case 'steampunk-clockwork':
        return `
          <!-- Oversized Brass Gears & Steam Clouds -->
          <circle cx="200" cy="250" r="115" fill="none" stroke="${primary}" stroke-width="18" stroke-dasharray="22 14" opacity="0.38"/>
          <circle cx="200" cy="250" r="68" fill="none" stroke="${secondary}" stroke-width="6" opacity="0.45"/>
          <circle cx="595" cy="340" r="135" fill="none" stroke="${secondary}" stroke-width="20" stroke-dasharray="24 16" opacity="0.32"/>
          <circle cx="595" cy="340" r="80" fill="none" stroke="${primary}" stroke-width="6" opacity="0.42"/>
        `;

      case 'cartoon-haunted-mansion':
        return `
          <circle cx="620" cy="170" r="95" fill="${secondary}" opacity="0.28"/>
          <!-- Spooky Manor Silhouette & Glowing Windows -->
          <path d="M160 680 V410 L240 310 L310 410 H470 L530 270 L610 410 V680 Z" fill="#0a0514" opacity="0.94"/>
          <rect x="225" y="425" width="32" height="44" rx="16" fill="${primary}" opacity="0.72"/>
          <rect x="515" y="395" width="34" height="48" rx="17" fill="${primary}" opacity="0.72"/>
          <path d="M130 220 Q155 200 180 220 Q155 235 130 220 Z" fill="#06040a"/>
          <path d="M270 165 Q295 145 320 165 Q295 180 270 165 Z" fill="#06040a"/>
        `;

      case 'sniper-ghillie-ridge':
      case 'tactical-radar-bunker':
      case 'helicopter-drop-zone':
        return `
          <!-- Tactical Mountain Ridge + Radar Rings / Aviation Reticle -->
          <circle cx="400" cy="285" r="215" fill="none" stroke="${primary}" stroke-width="2" stroke-opacity="0.35"/>
          <circle cx="400" cy="285" r="135" fill="none" stroke="${secondary}" stroke-width="2" stroke-dasharray="12 8" stroke-opacity="0.45"/>
          <line x1="120" y1="285" x2="680" y2="285" stroke="${primary}" stroke-width="1.5" stroke-opacity="0.32"/>
          <line x1="400" y1="50" x2="400" y2="520" stroke="${primary}" stroke-width="1.5" stroke-opacity="0.32"/>
          <path d="M0 720 L180 510 L350 640 L560 470 L800 660 L800 1000 L0 1000 Z" fill="#050b0e" opacity="0.92"/>
        `;

      case 'airdrop-supply-flare':
        return `
          <!-- Red Flare Smoke Plume + Parachute Supply Crate -->
          <polygon points="400,250 480,680 320,680" fill="${primary}" opacity="0.28"/>
          <path d="M280 220 Q400 120 520 220 Z" fill="${primary}" opacity="0.5"/>
          <line x1="290" y1="220" x2="365" y2="335" stroke="#ffffff" stroke-width="2" stroke-opacity="0.6"/>
          <line x1="510" y1="220" x2="435" y2="335" stroke="#ffffff" stroke-width="2" stroke-opacity="0.6"/>
          <rect x="355" y="335" width="90" height="75" rx="6" fill="#172554" stroke="${primary}" stroke-width="4"/>
          <line x1="355" y1="365" x2="445" y2="365" stroke="${primary}" stroke-width="5"/>
        `;

      case 'pochinki-midnight-squad':
      case 'crimson-reaper-hood':
      case 'neon-strike-valorant':
        return `
          <!-- Urban Combat Silhouette & Neon Slash -->
          <polygon points="0,0 240,0 120,680 0,680" fill="${primary}" opacity="0.09"/>
          <path d="M0 710 V490 H95 V430 H185 V520 H290 V390 H415 V525 H525 V440 H640 V530 H800 V710 Z" fill="#070a14" opacity="0.94"/>
          <line x1="90" y1="470" x2="720" y2="140" stroke="${primary}" stroke-width="6" stroke-opacity="0.48"/>
          <line x1="130" y1="510" x2="750" y2="185" stroke="${secondary}" stroke-width="3" stroke-opacity="0.48"/>
        `;

      case 'booyah-golden-arena':
      case 'cyber-esport-stage':
      case 'gold-squad-champions':
      case 'championship-trophy-vault':
      case 'royal-crown-velvet':
      case 'world-finals-24k':
        return `
          <!-- Stadium Floodlights + Center Championship Emblem -->
          <polygon points="70,0 250,0 440,860 120,860" fill="${primary}" opacity="0.16"/>
          <polygon points="730,0 550,0 360,860 680,860" fill="${secondary}" opacity="0.16"/>
          <circle cx="400" cy="270" r="145" fill="none" stroke="${primary}" stroke-width="4" stroke-opacity="0.35"/>
          <path d="M315 210 H485 V260 C485 315 445 350 400 356 C355 350 315 315 315 260 Z" fill="${primary}" opacity="0.24" stroke="${secondary}" stroke-width="3"/>
        `;

      case 'arctic-sniper-outpost':
      case 'glacier-ice-throne':
      case 'diamond-prism-vault':
        return `
          <!-- Crystalline Glacier Shards -->
          <polygon points="0,780 140,360 280,780" fill="${primary}" opacity="0.22"/>
          <polygon points="210,780 400,220 590,780" fill="${secondary}" opacity="0.18" stroke="${primary}" stroke-width="3"/>
          <polygon points="520,780 660,380 800,780" fill="${primary}" opacity="0.22"/>
        `;

      case 'desert-mirage-ruins':
      case 'pharaoh-pyramid-gold':
        return `
          <circle cx="400" cy="200" r="115" fill="${primary}" opacity="0.36"/>
          <polygon points="75,690 295,345 515,690" fill="#2c1907" opacity="0.9"/>
          <polygon points="365,690 565,395 765,690" fill="#1b0e04" opacity="0.94"/>
          <path d="M0 715 Q240 650 520 715 T800 695 L800 1000 L0 1000 Z" fill="#120903"/>
        `;

      case 'dragon-slayer-citadel':
      case 'inferno-phoenix-wings':
        return `
          <path d="M350 330 C240 290 120 180 40 90 C105 185 130 250 205 290 C125 275 80 235 35 205 C105 285 185 325 285 340" fill="${primary}" opacity="0.36"/>
          <path d="M450 330 C560 290 680 180 760 90 C695 185 670 250 595 290 C675 275 720 235 765 205 C695 285 615 325 515 340" fill="${secondary}" opacity="0.36"/>
          <path d="M0 740 L210 510 L390 660 L600 470 L800 660 L800 1000 L0 1000 Z" fill="#120404" opacity="0.92"/>
        `;

      case 'venom-cobra-pit':
      case 'biohazard-reactor':
        return `
          <circle cx="400" cy="285" r="160" fill="none" stroke="${primary}" stroke-width="5" stroke-dasharray="32 18" stroke-opacity="0.45"/>
          <circle cx="400" cy="285" r="78" fill="${primary}" opacity="0.2"/>
          <circle cx="400" cy="285" r="32" fill="${secondary}" opacity="0.45"/>
        `;

      case 'kraken-deep-sea':
        return `
          <path d="M90 740 Q145 410 245 385 Q185 550 220 740 M710 740 Q655 390 555 360 Q615 530 580 740 M375 740 Q400 295 450 250 Q435 470 475 740" fill="${primary}" opacity="0.28"/>
          <path d="M0 680 Q200 610 400 670 T800 650 L800 1000 L0 1000 Z" fill="#03121e" opacity="0.92"/>
        `;

      case 'blood-moon-eclipse':
        return `
          <circle cx="400" cy="255" r="165" fill="${secondary}" opacity="0.28"/>
          <circle cx="400" cy="255" r="126" fill="#060306" stroke="${primary}" stroke-width="6" stroke-opacity="0.82"/>
        `;

      case 'samurai-bushido-dojo':
        return `
          <circle cx="400" cy="260" r="155" fill="${primary}" opacity="0.34"/>
          <path d="M180 220 Q400 260 620 220" stroke="#0c0507" stroke-width="26" fill="none" stroke-linecap="round"/>
          <rect x="220" y="280" width="360" height="18" fill="#0c0507"/>
          <rect x="255" y="240" width="24" height="330" fill="#0c0507"/>
          <rect x="521" y="240" width="24" height="330" fill="#0c0507"/>
        `;

      case 'galactic-black-hole':
        return `
          <ellipse cx="400" cy="285" rx="295" ry="92" transform="rotate(-18 400 285)" fill="none" stroke="${primary}" stroke-width="5" stroke-opacity="0.52"/>
          <ellipse cx="400" cy="285" rx="215" ry="62" transform="rotate(20 400 285)" fill="none" stroke="${secondary}" stroke-width="3.5" stroke-opacity="0.45"/>
          <circle cx="400" cy="285" r="82" fill="#020308" stroke="${primary}" stroke-width="6" stroke-opacity="0.72"/>
        `;

      case 'thunderstorm-peak':
        return `
          <polyline points="210,15 130,255 225,255 110,540" fill="none" stroke="${primary}" stroke-width="9" stroke-opacity="0.65" stroke-linejoin="round"/>
          <polyline points="605,35 515,235 615,235 495,515" fill="none" stroke="${secondary}" stroke-width="7" stroke-opacity="0.6" stroke-linejoin="round"/>
          <path d="M0 760 L220 550 L410 700 L620 510 L800 730 L800 1000 L0 1000 Z" fill="#040812" opacity="0.92"/>
        `;

      case 'sakura-lantern-bridge':
        return `
          <circle cx="400" cy="220" r="130" fill="${secondary}" opacity="0.32"/>
          <path d="M70 600 Q400 460 730 600" fill="none" stroke="#0d0618" stroke-width="28"/>
          <circle cx="170" cy="170" r="8" fill="${primary}" opacity="0.7"/>
          <circle cx="620" cy="260" r="7" fill="${primary}" opacity="0.65"/>
          <circle cx="290" cy="310" r="6" fill="${secondary}" opacity="0.7"/>
          <circle cx="520" cy="160" r="7" fill="${secondary}" opacity="0.65"/>
        `;

      case 'vampire-cathedral':
        return `
          <circle cx="400" cy="195" r="120" fill="${primary}" opacity="0.25"/>
          <path d="M120 720 V380 L210 250 L300 380 V720 M500 720 V380 L590 250 L680 380 V720" fill="#08030a" opacity="0.92"/>
          <path d="M320 720 V450 Q400 310 480 450 V720 Z" fill="#10040f" stroke="${primary}" stroke-width="3" stroke-opacity="0.5"/>
        `;

      case 'grand-prix-carbon':
        return `
          <defs>
            <pattern id="carbon-${uid}" width="24" height="24" patternUnits="userSpaceOnUse">
              <rect width="12" height="12" fill="#ffffff" opacity="0.05"/>
              <rect x="12" y="12" width="12" height="12" fill="#ffffff" opacity="0.05"/>
            </pattern>
          </defs>
          <rect width="800" height="1000" fill="url(#carbon-${uid})"/>
          <path d="M0 540 L800 260 L800 315 L0 595 Z" fill="${primary}" opacity="0.26"/>
          <path d="M0 610 L800 330 L800 365 L0 645 Z" fill="${secondary}" opacity="0.2"/>
        `;

      case 'comic-speed-arena':
        return `
          <g stroke="${primary}" stroke-width="5" stroke-opacity="0.38">
            <line x1="0" y1="60" x2="290" y2="250"/><line x1="0" y1="180" x2="240" y2="310"/>
            <line x1="800" y1="60" x2="510" y2="250"/><line x1="800" y1="180" x2="560" y2="310"/>
          </g>
          <polygon points="400,110 455,235 590,195 510,305 645,355 505,405 565,535 435,465 375,585 345,465 215,525 275,405 145,350 285,300 205,190 345,235" fill="${secondary}" opacity="0.28" stroke="#000000" stroke-width="4"/>
        `;

      case 'trophy-marble-3d':
        return `
          <path d="M90 120 Q260 220 420 140 T720 260" fill="none" stroke="#9c8971" stroke-width="3" opacity="0.25"/>
          <path d="M120 440 Q320 360 540 460 T760 390" fill="none" stroke="#9c8971" stroke-width="2" opacity="0.2"/>
          <path d="M295 160 H505 V255 C505 330 455 385 400 395 C345 385 295 330 295 255 Z" fill="${primary}" opacity="0.72" stroke="${secondary}" stroke-width="4"/>
          <path d="M295 185 C235 185 225 265 280 285 M505 185 C565 185 575 265 520 285" fill="none" stroke="${secondary}" stroke-width="10" stroke-linecap="round"/>
          <rect x="378" y="392" width="44" height="58" fill="${primary}"/>
          <rect x="315" y="450" width="170" height="34" rx="6" fill="#5c4020"/>
        `;

      default:
        return `
          <polygon points="0,720 190,520 390,680 610,480 800,660 800,1000 0,1000" fill="#050810" opacity="0.88"/>
          <circle cx="400" cy="270" r="160" fill="${glow}" opacity="0.24"/>
        `;
    }
  })();

  const vignetteTop = lightSurface ? '#f5f0e6' : '#05070e';
  const vignetteBot = lightSurface ? '#e6decb' : '#03050b';
  const topOp = lightSurface ? '0.08' : '0.16';
  const midOp = lightSurface ? '0.28' : '0.48';
  const botOp = lightSurface ? '0.58' : '0.88';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 1000" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="bg-${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${bgStart}"/>
        <stop offset="100%" stop-color="${bgEnd}"/>
      </linearGradient>
      <radialGradient id="aura-${uid}" cx="50%" cy="22%" r="62%">
        <stop offset="0%" stop-color="${glow}" stop-opacity="${lightSurface ? '0.28' : '0.55'}"/>
        <stop offset="100%" stop-color="${bgEnd}" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="vignette-${uid}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${vignetteTop}" stop-opacity="${topOp}"/>
        <stop offset="48%" stop-color="${vignetteTop}" stop-opacity="${midOp}"/>
        <stop offset="100%" stop-color="${vignetteBot}" stop-opacity="${botOp}"/>
      </linearGradient>
    </defs>
    <rect width="800" height="1000" fill="url(#bg-${uid})"/>
    <rect width="800" height="1000" fill="url(#aura-${uid})"/>
    ${layer}
    <rect width="800" height="1000" fill="url(#vignette-${uid})"/>
  </svg>`;
}
