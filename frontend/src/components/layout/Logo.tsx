/**
 * AlterF1 logo (PLAN.md §6, Dilim 8 kararları, B5·2): "ALTERF1" in Chakra Petch 700 italic
 * (SIL OFL, converted to outlines so the font is never loaded), "F1" in the accent colour and
 * a little heavier, over two slanted roads that leave from the same point. The red road (the
 * alternative result) drops away through a chicane at 35 % and both end together.
 * The outlines were generated once from the font with opentype.js (size 58, letter-spacing -0.5).
 */

const ALTER = 'M-2.26 45.24L19.72 4.64L26.91 4.64L34.63 45.24L26.62 45.24L25.00 36.25L10.73 36.25L5.74 45.24L-2.26 45.24ZM13.51 29.75L24.24 29.75L21.63 14.33L21.52 14.33L13.51 29.75ZM38.24 45.24L45.38 4.64L53.27 4.64L47.29 38.57L67.53 38.57L66.37 45.24L38.24 45.24ZM73.12 45.24L79.10 11.31L66.98 11.31L68.14 4.64L100.27 4.64L99.05 11.31L86.99 11.31L81.01 45.24L73.12 45.24ZM97.27 45.24L104.41 4.64L133.70 4.64L132.54 11.31L111.14 11.31L109.34 21.58L129.06 21.58L127.90 28.13L108.18 28.13L106.32 38.57L127.72 38.57L126.56 45.24L97.27 45.24ZM169.51 11.37L167.36 23.66L162.95 27.43L166.14 31.78L163.76 45.24L155.88 45.24L157.96 33.23L155.41 29.70L142.54 29.70L139.81 45.24L131.92 45.24L139.06 4.64L164.00 4.64L169.51 11.37ZM145.78 11.25L143.70 23.20L157.62 23.20L159.99 21.17L161.39 13.28L159.70 11.25L145.78 11.25Z'
const F1 = 'M170.57 45.24L177.71 4.64L206.42 4.64L205.26 11.31L184.43 11.31L182.46 22.56L200.50 22.56L199.34 29.23L181.30 29.23L178.46 45.24L170.57 45.24ZM209.86 45.24L215.54 13.05L205.97 17.57L207.25 10.32L218.56 4.64L224.88 4.64L217.75 45.24L209.86 45.24Z'
const ROAD_REAL = 'M0 54.52H247.86'
const ROAD_ALT = 'M0 54.52H78.35L86.47 68.44H247.86'

interface LogoProps {
  className?: string
  /** Accessible name; omit when a visible or sr-only label already names the link. */
  title?: string
}

export function Logo({ className, title }: LogoProps) {
  return (
    <svg
      viewBox="-4 0 282 76"
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <path d={ALTER} fill="currentColor" />
      <path
        d={F1}
        fill="var(--color-accent)"
        stroke="var(--color-accent)"
        strokeWidth={2.2}
        strokeLinejoin="round"
      />
      <g transform="translate(13.59 0) skewX(-14)" fill="none" strokeWidth={5.8}>
        <path d={ROAD_REAL} stroke="currentColor" />
        <path d={ROAD_ALT} stroke="var(--color-accent)" />
      </g>
    </svg>
  )
}

/** The two roads alone: favicon, compact header, loading states. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false">
      <g transform="translate(4.2 0) skewX(-14)" fill="none" strokeWidth={4.6}>
        <path d="M2 11H29" stroke="currentColor" />
        <path d="M2 11H9L15.4 22H29" stroke="var(--color-accent)" />
      </g>
    </svg>
  )
}
