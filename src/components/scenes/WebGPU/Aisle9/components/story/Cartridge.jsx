import React, { memo } from 'react';

const Cartridge = memo(function Cartridge() {
  return (
    <svg
      aria-label="DumpsterFire64 game cartridge"
      className="story-cartridge"
      role="img"
      shapeRendering="crispEdges"
      viewBox="0 0 120 80"
    >
      <path d="M8 4h104v4h4v64h-4v4H8v-4H4V8h4z" fill="#6f7378" />
      <path d="M8 4h104v4H8zM4 8h4v60H4z" fill="#9aa0a6" />
      <path d="M8 68h104v4h-4v4H12v-4H8z" fill="#43464a" />
      <path
        d="M9 18h7v3H9zm0 7h7v3H9zm0 7h7v3H9zm95-14h7v3h-7zm0 7h7v3h-7zm0 7h7v3h-7z"
        fill="#43464a"
      />
      <path d="M20 10h80v54H20z" fill="#180a24" />
      <path d="M20 44h80v20H20z" fill="#3a1330" />
      <g transform="translate(0 5)">
        <path
          d="M42 36v-8h4v-6h4v4h4v-8h4v-5h4v8h4v5h4v-7h4v9h4v8z"
          fill="#ff4b1f"
        />
        <path d="M46 36v-5h4v-3h6v-6h5v6h6v4h5v4z" fill="#ffa51f" />
        <path d="M52 36v-3h6v-4h4v4h6v3z" fill="#fff0a0" />
        <path d="M38 36h44v4h-2v14H40V40h-2z" fill="#1f8a4d" />
        <path d="M38 36h44v3H38z" fill="#35b56c" />
        <path d="M46 42h3v10h-3zm12 0h3v10h-3zm12 0h3v10h-3z" fill="#146238" />
        <path d="M42 54h5v3h-5zm31 0h5v3h-5z" fill="#0b0b10" />
      </g>
      <text
        fill="#fff3c4"
        fontFamily="'Story Pixel', monospace"
        fontSize="5"
        textAnchor="middle"
        x="60"
        y="17"
      >
        DUMPSTERFIRE
      </text>
      <text
        fill="#ff4b1f"
        fontFamily="'Story Pixel', monospace"
        fontSize="8"
        textAnchor="end"
        x="98"
        y="62"
      >
        64
      </text>
    </svg>
  );
});

export default Cartridge;
