import { useCircuitLayouts } from '../../api/circuits'

export interface CircuitMapProps {
  layoutId: string | null | undefined
  size?: number
  className?: string
  title?: string
}

const DEFAULT_VIEW_BOX = '0 0 500 500'
const BASE_VIEW_BOX_SIZE = 500
const DEFAULT_STROKE_WIDTH = 20

function parseViewBoxMaxDimension(viewBox: string): number {
  const parts = viewBox
    .trim()
    .split(/[\s,]+/)
    .map(Number)
  if (parts.length !== 4 || parts.some((value) => !Number.isFinite(value))) {
    return BASE_VIEW_BOX_SIZE
  }
  const maxDimension = Math.max(parts[2], parts[3])
  return maxDimension > 0 ? maxDimension : BASE_VIEW_BOX_SIZE
}

function computeStrokeWidth(
  baseStrokeWidth: number,
  size: number | undefined,
  viewBox: string,
): number {
  const sizeFactor = size === undefined || size >= 48 ? 1 : size <= 24 ? 1.6 : 1.4
  const viewBoxScale = parseViewBoxMaxDimension(viewBox) / BASE_VIEW_BOX_SIZE
  return Math.round(baseStrokeWidth * sizeFactor * viewBoxScale * 100) / 100
}

export function CircuitMap({ layoutId, size, className, title }: CircuitMapProps) {
  const hasLayoutId = typeof layoutId === 'string' && layoutId.length > 0
  const layoutsQuery = useCircuitLayouts({ enabled: hasLayoutId })

  if (!hasLayoutId) {
    return null
  }

  const manifest = layoutsQuery.data
  const layouts = manifest?.layouts
  if (!layouts || !Object.prototype.hasOwnProperty.call(layouts, layoutId)) {
    return null
  }

  const pathD = layouts[layoutId]
  if (typeof pathD !== 'string' || pathD.trim().length === 0) {
    return null
  }

  const viewBoxes = manifest.viewBoxes
  const overrideViewBox =
    viewBoxes && Object.prototype.hasOwnProperty.call(viewBoxes, layoutId)
      ? viewBoxes[layoutId]
      : undefined
  const viewBox =
    typeof overrideViewBox === 'string' && overrideViewBox.trim().length > 0
      ? overrideViewBox
      : typeof manifest.viewBox === 'string' && manifest.viewBox.trim().length > 0
        ? manifest.viewBox
        : DEFAULT_VIEW_BOX
  const baseStroke =
    typeof manifest.strokeWidth === 'number' &&
    Number.isFinite(manifest.strokeWidth) &&
    manifest.strokeWidth > 0
      ? manifest.strokeWidth
      : DEFAULT_STROKE_WIDTH
  const strokeWidth = computeStrokeWidth(baseStroke, size, viewBox)

  const trimmedTitle = title?.trim() ?? ''
  const isDecorative = trimmedTitle.length === 0
  const svgClassName = className ? `shrink-0 ${className}` : 'shrink-0'

  return (
    <svg
      viewBox={viewBox}
      width={size}
      height={size}
      className={svgClassName}
      role={isDecorative ? undefined : 'img'}
      aria-label={isDecorative ? undefined : trimmedTitle}
      aria-hidden={isDecorative ? true : undefined}
      focusable="false"
    >
      <path
        d={pathD}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  )
}
