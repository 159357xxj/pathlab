// AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R2
import { DemoTag } from '../ui'

export function HeroIllustration() {
  return (
    <div className="relative overflow-hidden rounded-card border border-line bg-panel shadow-card">
      <DemoTag className="absolute left-4 top-4 z-10" />
      <svg
        viewBox="0 0 560 420"
        role="img"
        aria-label="教学示意：一条黄色盲道上停着一辆自行车，被红色检测框标出"
        className="block h-full w-full"
      >
        <rect width="560" height="420" fill="var(--surface-2)" />
        <path d="M0 330 H560" stroke="var(--border)" strokeWidth="2" />
        <path d="M0 90 H560" stroke="var(--border)" strokeWidth="2" strokeDasharray="3 10" />

        <polygon
          points="150,420 410,420 340,180 230,180"
          fill="var(--brand)"
          fillOpacity="0.24"
          stroke="var(--brand)"
          strokeWidth="3"
        />
        <g stroke="var(--brand)" strokeWidth="3" strokeDasharray="2 12" opacity="0.9">
          <path d="M178 380 H382" />
          <path d="M195 330 H360" />
          <path d="M212 280 H339" />
          <path d="M228 230 H315" />
        </g>

        <g stroke="var(--text)" strokeWidth="6" strokeLinecap="round" fill="none">
          <circle cx="300" cy="318" r="38" />
          <circle cx="414" cy="318" r="38" />
          <path d="M300 318 L342 254 L390 254 L414 318" />
          <path d="M342 254 L362 318 L300 318" />
          <path d="M390 254 L378 220 L408 210" />
          <path d="M336 250 L354 238" />
        </g>
        <circle cx="300" cy="318" r="4" fill="var(--text)" />
        <circle cx="414" cy="318" r="4" fill="var(--text)" />

        <g>
          <rect
            x="246"
            y="196"
            width="226"
            height="164"
            rx="10"
            fill="var(--st-suspected)"
            fillOpacity="0.05"
            stroke="var(--st-suspected)"
            strokeWidth="3"
            strokeDasharray="10 7"
          />
          <rect x="246" y="168" width="118" height="28" rx="7" fill="var(--st-suspected)" />
          <text
            x="258"
            y="187"
            fill="#ffffff"
            fontSize="15"
            fontWeight="600"
            fontFamily="Microsoft YaHei, sans-serif"
          >
            自行车 87%
          </text>
        </g>

        <g>
          <rect x="404" y="34" width="122" height="30" rx="15" fill="var(--surface)" stroke="var(--border)" />
          <circle cx="420" cy="49" r="4" fill="var(--st-suspected)" />
          <text
            x="430"
            y="54"
            fill="var(--text-2)"
            fontSize="13"
            fontFamily="Microsoft YaHei, sans-serif"
          >
            疑似占用
          </text>
        </g>
      </svg>
    </div>
  )
}
