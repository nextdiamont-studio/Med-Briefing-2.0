// Score Display Component - Pabau visual com cores semânticas

interface ScoreDisplayProps {
  score: number;
  maxScore: number;
  rating: string;
  label?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function ScoreDisplay({
  score,
  maxScore,
  rating,
  label,
  size = 'md',
}: ScoreDisplayProps) {
  const percentage = (score / maxScore) * 100;

  const ratingPalette: Record<string, { fg: string; bg: string; bar: string }> = {
    'Crítico': { fg: 'text-[#DC2626]', bg: 'bg-[#FEE2E2]', bar: 'bg-[#EF4444]' },
    'Precisa Melhorar': { fg: 'text-[#D97706]', bg: 'bg-[#FEF3C7]', bar: 'bg-[#F59E0B]' },
    'Moderado': { fg: 'text-[#D97706]', bg: 'bg-[#FEF3C7]', bar: 'bg-[#F59E0B]' },
    'Bom': { fg: 'text-[#16A34A]', bg: 'bg-[#DCFCE7]', bar: 'bg-[#22C55E]' },
    'Excelente': { fg: 'text-[#16A34A]', bg: 'bg-[#DCFCE7]', bar: 'bg-[#22C55E]' },
  };

  const sizeMap = {
    sm: { score: 'text-[22px]', label: 'text-[12px]', badge: 'text-[10px] px-2 py-0.5' },
    md: { score: 'text-[28px]', label: 'text-[13px]', badge: 'text-[11.5px] px-2.5 py-1' },
    lg: { score: 'text-[36px]', label: 'text-[14px]', badge: 'text-[13px] px-3 py-1.5' },
  };

  const palette = ratingPalette[rating] || ratingPalette['Moderado'];
  const sizes = sizeMap[size];

  return (
    <div className="space-y-2">
      {label && (
        <div className={`font-medium text-[#414749] ${sizes.label}`}>
          {label}
        </div>
      )}

      <div className="flex items-center gap-3 flex-wrap">
        <div className={`font-bold tabular-nums leading-none text-[#414749] ${sizes.score}`}>
          {score}
          <span className="text-[#6B7A7D] font-medium">/{maxScore}</span>
        </div>

        <div className={`rounded-full font-semibold inline-flex items-center ${palette.fg} ${palette.bg} ${sizes.badge}`}>
          {rating}
        </div>
      </div>

      {/* Progress bar */}
      <div className="w-full bg-[#DCFCE7] rounded-full h-2 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${palette.bar}`}
          style={{ width: `${percentage}%` }}
        />
      </div>

      <div className="text-[11.5px] font-mono text-[#6B7A7D] tabular-nums">
        {percentage.toFixed(1)}% de aproveitamento
      </div>
    </div>
  );
}
