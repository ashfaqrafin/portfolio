/* SVG turbulence filters for the hand-drawn borders on the blog's cards, chips and
   buttons, and the site's one ink as a filter: a full-colour picture printed in
   ink, thread and paper by how light it is, as the education scene's shader does
   (study/orbit.ts, ONE_INK). Rendered once in the root layout; the hero keeps its
   own copies. */
export default function RoughDefs() {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" style={{ position: "absolute", width: 0, height: 0, overflow: "hidden" }}>
      <defs>
        <filter id="tb-rough-a" x="-4%" y="-4%" width="108%" height="108%">
          <feTurbulence type="fractalNoise" baseFrequency="0.016 0.02" numOctaves="2" seed="4" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="tb-rough-b" x="-4%" y="-4%" width="108%" height="108%">
          <feTurbulence type="fractalNoise" baseFrequency="0.026 0.03" numOctaves="2" seed="11" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="4" xChannelSelector="G" yChannelSelector="R" />
        </filter>
        <filter id="tb-rough-s" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.06" numOctaves="2" seed="2" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.4" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="one-ink" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
          <feColorMatrix values="0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0 0 0 1 0" />
          <feComponentTransfer>
            <feFuncR type="table" tableValues="0.291 0.339 0.427 0.511 0.549 0.558 0.590 0.638 0.698 0.763 0.829 0.888 0.935 0.965 0.973 0.973 0.973" />
            <feFuncG type="table" tableValues="0.048 0.073 0.120 0.164 0.184 0.201 0.258 0.346 0.455 0.573 0.692 0.799 0.885 0.939 0.953 0.953 0.953" />
            <feFuncB type="table" tableValues="0.095 0.126 0.183 0.238 0.263 0.277 0.326 0.401 0.493 0.594 0.695 0.786 0.860 0.906 0.918 0.918 0.918" />
          </feComponentTransfer>
        </filter>
      </defs>
    </svg>
  );
}
