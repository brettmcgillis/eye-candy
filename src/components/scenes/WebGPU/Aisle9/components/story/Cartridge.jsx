import React, { memo } from 'react';

// Authentic Nintendo 64 Game Pak silhouette (curved top arch, molded side
// shoulders, recessed grip grooves, bottom connector notch) with DumpsterFire64
// synthwave sunset cover art.
const Cartridge = memo(function Cartridge() {
  return (
    <svg
      aria-label="DumpsterFire64 game cartridge"
      className="story-cartridge"
      role="img"
      viewBox="0 0 240 166"
    >
      <defs>
        <linearGradient id="n64Shell" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9499a1" />
          <stop offset="14%" stopColor="#7c8189" />
          <stop offset="78%" stopColor="#666b73" />
          <stop offset="100%" stopColor="#52565e" />
        </linearGradient>
        <linearGradient id="n64WingL" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#585c64" />
          <stop offset="45%" stopColor="#7a7f87" />
          <stop offset="100%" stopColor="#60656d" />
        </linearGradient>
        <linearGradient id="n64WingR" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#60656d" />
          <stop offset="55%" stopColor="#737880" />
          <stop offset="100%" stopColor="#4c5058" />
        </linearGradient>
        <linearGradient id="n64Sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1b1448" />
          <stop offset="48%" stopColor="#5b286b" />
          <stop offset="82%" stopColor="#c4516c" />
          <stop offset="100%" stopColor="#f2996e" />
        </linearGradient>
        <linearGradient id="n64Sun" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff7b2" />
          <stop offset="65%" stopColor="#ffca4b" />
          <stop offset="100%" stopColor="#ff6f3c" />
        </linearGradient>
        <linearGradient id="n64Logo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff59d" />
          <stop offset="52%" stopColor="#ffb300" />
          <stop offset="100%" stopColor="#ff5722" />
        </linearGradient>
        <clipPath id="n64LabelClip">
          <rect x="44" y="28" width="152" height="98" rx="7" />
        </clipPath>
      </defs>

      {/* Outer N64 Game Pak shell with iconic curved top arch */}
      <path
        d="M14 28 C14 17 22 12 34 9 C68 1 172 1 206 9 C218 12 226 17 226 28 L226 142 C226 146 223 149 219 149 L213 149 L213 158 C213 161 210 163 206 163 L34 163 C30 163 27 161 27 158 L27 149 L21 149 C17 149 14 146 14 142 Z"
        fill="url(#n64Shell)"
        stroke="#2a2d32"
        strokeWidth="2.5"
      />

      {/* Curved side shoulder wings (left & right molded contours) */}
      <path
        d="M15.5 28 C15.5 18 23 13.5 34 10.5 L34 147.5 L21 147.5 C17.5 147.5 15.5 145.5 15.5 142 Z"
        fill="url(#n64WingL)"
      />
      <path
        d="M224.5 28 C224.5 18 217 13.5 206 10.5 L206 147.5 L219 147.5 C222.5 147.5 224.5 145.5 224.5 142 Z"
        fill="url(#n64WingR)"
      />

      {/* Molded vertical shoulder bevel lines */}
      <line
        x1="34"
        y1="10"
        x2="34"
        y2="150"
        stroke="#454950"
        strokeWidth="1.6"
      />
      <line
        x1="35.6"
        y1="10"
        x2="35.6"
        y2="150"
        stroke="#9ea3ab"
        strokeOpacity="0.55"
        strokeWidth="1"
      />
      <line
        x1="206"
        y1="10"
        x2="206"
        y2="150"
        stroke="#454950"
        strokeWidth="1.6"
      />
      <line
        x1="204.4"
        y1="10"
        x2="204.4"
        y2="150"
        stroke="#9ea3ab"
        strokeOpacity="0.45"
        strokeWidth="1"
      />

      {/* Top arch specular highlight */}
      <path
        d="M38 11 C74 3.5 166 3.5 202 11"
        fill="none"
        stroke="#c0c5cd"
        strokeOpacity="0.7"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Side grip notches (3 subtle molded ribs per wing) */}
      <g fill="#454950" opacity="0.65">
        <rect x="19" y="106" width="11" height="2" rx="1" />
        <rect x="19" y="112" width="11" height="2" rx="1" />
        <rect x="19" y="118" width="11" height="2" rx="1" />
        <rect x="210" y="106" width="11" height="2" rx="1" />
        <rect x="210" y="112" width="11" height="2" rx="1" />
        <rect x="210" y="118" width="11" height="2" rx="1" />
      </g>

      {/* Bottom connector housing & dark contact ridge */}
      <rect x="34" y="149" width="172" height="12.5" rx="2" fill="#4f535b" />
      <rect x="42" y="154" width="156" height="5" rx="1.5" fill="#32353b" />
      {/* Classic N64 recessed center grip indent under the sticker */}
      <path
        d="M96 135 L144 135 C146 135 147 136.5 146 138 L142 143 C141 144 139.5 144.5 138 144.5 L102 144.5 C100.5 144.5 99 144 98 143 L94 138 C93 136.5 94 135 96 135 Z"
        fill="#53575f"
        stroke="#41454c"
        strokeWidth="1.2"
      />

      {/* Recessed label pocket bezel */}
      <rect
        x="41.5"
        y="25.5"
        width="157"
        height="103"
        rx="9"
        fill="#3a3d44"
        stroke="#9aa0a8"
        strokeOpacity="0.45"
        strokeWidth="1.2"
      />

      {/* Front sticker artwork */}
      <g clipPath="url(#n64LabelClip)">
        {/* Synthwave sky */}
        <rect x="44" y="28" width="152" height="98" fill="url(#n64Sky)" />

        {/* Retro sunset sun */}
        <circle cx="88" cy="79" r="19" fill="url(#n64Sun)" />
        <g fill="#5b286b" opacity="0.55">
          <rect x="68" y="81" width="40" height="2" />
          <rect x="68" y="86" width="40" height="2.4" />
          <rect x="68" y="91" width="40" height="3" />
        </g>

        {/* Distant skyline silhouette */}
        <path
          d="M44 90 L44 74 L54 74 L54 80 L62 80 L62 67 L74 67 L74 78 L98 78 L98 63 L112 63 L112 75 L124 75 L124 66 L138 66 L138 77 L152 77 L152 60 L168 60 L168 74 L182 74 L182 69 L196 69 L196 90 Z"
          fill="#2d1d4d"
          opacity="0.85"
        />

        {/* Brick wall + concrete ground */}
        <rect x="44" y="88" width="152" height="17" fill="#6b2220" />
        <g stroke="#3d1212" strokeWidth="0.9" opacity="0.65">
          <line x1="44" y1="93" x2="196" y2="93" />
          <line x1="44" y1="99" x2="196" y2="99" />
          <line x1="44" y1="104" x2="196" y2="104" />
        </g>
        <rect x="44" y="104" width="152" height="22" fill="#5e6168" />
        <rect x="44" y="118" width="152" height="8" fill="#181c45" />
        <g fill="#ffca4b">
          <rect x="52" y="121" width="18" height="2" />
          <rect x="82" y="121" width="18" height="2" />
          <rect x="112" y="121" width="18" height="2" />
          <rect x="142" y="121" width="18" height="2" />
          <rect x="172" y="121" width="18" height="2" />
        </g>

        {/* Billowing smoke plume */}
        <g fill="#2b2633" opacity="0.82">
          <circle cx="130" cy="84" r="10" />
          <circle cx="141" cy="76" r="12" />
          <circle cx="154" cy="68" r="14" />
          <circle cx="169" cy="61" r="16" />
        </g>

        {/* Roaring flames */}
        <path
          d="M104 94 C105 81 114 75 119 67 C123 74 127 72 132 63 C137 73 145 76 144 94 Z"
          fill="#ff4500"
        />
        <path
          d="M109 94 C111 84 117 80 121 73 C124 79 128 78 131 71 C134 79 139 83 138 94 Z"
          fill="#ff9800"
        />
        <path
          d="M114 94 C116 88 120 84 123 80 C126 84 131 86 132 94 Z"
          fill="#fff176"
        />

        {/* Green dumpster body + open lids */}
        <polygon points="94,85 116,80 116,91 94,91" fill="#22252b" />
        <polygon points="118,83 144,86 144,91 118,91" fill="#2d3138" />
        <rect
          x="92"
          y="90"
          width="56"
          height="24"
          rx="1.5"
          fill="#1e7d46"
          stroke="#0d3d22"
          strokeWidth="1.2"
        />
        <rect x="90" y="89" width="60" height="4" rx="1" fill="#2ea860" />
        <line
          x1="94"
          y1="99"
          x2="146"
          y2="99"
          stroke="#145830"
          strokeWidth="1.5"
        />
        <rect x="103" y="94" width="10" height="3.5" fill="#38bdf8" />
        <rect x="115" y="94" width="10" height="3.5" fill="#facc15" />
        <rect x="112" y="102" width="14" height="3" fill="#ef4444" />

        {/* Classic N64-style slanted wordmark */}
        <g transform="skewX(-10)">
          <text
            x="130"
            y="49"
            textAnchor="middle"
            fontFamily="Impact, 'Arial Black', sans-serif"
            fontWeight="900"
            fontSize="17"
            fill="#140826"
            transform="translate(2 2)"
          >
            DUMPSTER
          </text>
          <text
            x="130"
            y="49"
            textAnchor="middle"
            fontFamily="Impact, 'Arial Black', sans-serif"
            fontWeight="900"
            fontSize="17"
            fill="url(#n64Logo)"
            stroke="#1b0900"
            strokeWidth="0.9"
          >
            DUMPSTER
          </text>
          <text
            x="125"
            y="64"
            textAnchor="middle"
            fontFamily="Impact, 'Arial Black', sans-serif"
            fontWeight="900"
            fontSize="16"
            fill="#140826"
            transform="translate(2 2)"
          >
            FIRE
          </text>
          <text
            x="125"
            y="64"
            textAnchor="middle"
            fontFamily="Impact, 'Arial Black', sans-serif"
            fontWeight="900"
            fontSize="16"
            fill="url(#n64Logo)"
            stroke="#1b0900"
            strokeWidth="0.9"
          >
            FIRE
          </text>
          <text
            x="152"
            y="59"
            textAnchor="middle"
            fontFamily="Impact, 'Arial Black', sans-serif"
            fontWeight="900"
            fontSize="12"
            fill="#38e8ff"
            stroke="#062136"
            strokeWidth="0.9"
          >
            64
          </text>
        </g>

        {/* Authentic N64 sticker corner badges (ESRB-style E + gold seal) */}
        <g transform="translate(48 106)">
          <rect
            width="12"
            height="15"
            rx="1"
            fill="#ffffff"
            stroke="#111111"
            strokeWidth="0.9"
          />
          <text
            x="6"
            y="11.5"
            textAnchor="middle"
            fontFamily="Impact, 'Arial Black', sans-serif"
            fontSize="10"
            fill="#111111"
          >
            E
          </text>
        </g>
        <g transform="translate(173 108)">
          <ellipse
            cx="9"
            cy="6.5"
            rx="9"
            ry="6"
            fill="#facc15"
            stroke="#854d0e"
            strokeWidth="1"
          />
          <text
            x="9"
            y="8.8"
            textAnchor="middle"
            fontFamily="Impact, 'Arial Black', sans-serif"
            fontSize="6.5"
            fill="#422006"
          >
            64
          </text>
        </g>
      </g>

      {/* Subtle glossy diagonal sheen across the sticker */}
      <path
        d="M44 35 L92 28 L124 28 L44 74 Z"
        fill="#ffffff"
        opacity="0.09"
        clipPath="url(#n64LabelClip)"
      />
    </svg>
  );
});

export default Cartridge;
