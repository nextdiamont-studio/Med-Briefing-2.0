import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface KPICardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: number; // percentage change
  invertTrend?: boolean; // if true, positive trend is bad (red) and negative is good (green)
  icon: React.ReactNode;
  iconColor: string;
  iconBg: string;
}

export function KPICard({ title, value, subtitle, trend, invertTrend = false, icon, iconColor, iconBg }: KPICardProps) {
  const getTrendIcon = () => {
    if (trend === undefined || trend === 0) {
      return <Minus className="w-3.5 h-3.5 text-[#6B7A7D]" />;
    }
    const isPositive = trend > 0;
    const isGood = invertTrend ? !isPositive : isPositive;
    if (isPositive) {
      return <TrendingUp className={`w-3.5 h-3.5 ${isGood ? 'text-[#22C55E]' : 'text-[#EF4444]'}`} />;
    }
    return <TrendingDown className={`w-3.5 h-3.5 ${isGood ? 'text-[#22C55E]' : 'text-[#EF4444]'}`} />;
  };

  const getTrendColor = () => {
    if (trend === undefined || trend === 0) return 'text-[#6B7A7D]';
    const isPositive = trend > 0;
    const isGood = invertTrend ? !isPositive : isPositive;
    return isGood ? 'text-[#22C55E]' : 'text-[#EF4444]';
  };

  const formatTrend = () => {
    if (trend === undefined) return '';
    const sign = trend > 0 ? '+' : '';
    return `${sign}${trend.toFixed(1)}%`;
  };

  return (
    <div className="bg-white rounded-[14px] shadow-sm p-5 flex flex-col gap-3 transition-shadow duration-200 hover:shadow-md">
      <div className="flex items-start justify-between">
        <div
          className={`w-11 h-11 rounded-[4px] ${iconBg} flex items-center justify-center flex-shrink-0`}
        >
          <div className={`${iconColor} flex items-center justify-center [&>svg]:w-[22px] [&>svg]:h-[22px]`}>
            {icon}
          </div>
        </div>
        {trend !== undefined && trend !== 0 && (
          <div className={`flex items-center gap-1 ${getTrendColor()} text-[12px] font-mono font-medium`}>
            {getTrendIcon()}
            <span>{formatTrend()}</span>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <p className="text-[30px] font-bold text-[#414749] tabular-nums leading-none tracking-tight">
          {value}
        </p>
        <p className="text-[13px] font-medium text-[#6B7A7D] mt-1">{title}</p>
        {subtitle && (
          <p className="text-[12px] text-[#6B7A7D] mt-0.5 line-clamp-1">{subtitle}</p>
        )}
      </div>
    </div>
  );
}
