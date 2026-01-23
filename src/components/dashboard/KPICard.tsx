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
      return <Minus className="w-4 h-4 text-neutral-500" />;
    }
    const isPositive = trend > 0;
    const isGood = invertTrend ? !isPositive : isPositive;
    if (isPositive) {
      return <TrendingUp className={`w-4 h-4 ${isGood ? 'text-green-600' : 'text-red-600'}`} />;
    }
    return <TrendingDown className={`w-4 h-4 ${isGood ? 'text-green-600' : 'text-red-600'}`} />;
  };

  const getTrendColor = () => {
    if (trend === undefined || trend === 0) return 'text-neutral-600';
    const isPositive = trend > 0;
    const isGood = invertTrend ? !isPositive : isPositive;
    return isGood ? 'text-green-600' : 'text-red-600';
  };

  const formatTrend = () => {
    if (trend === undefined) return '';
    const sign = trend > 0 ? '+' : '';
    return `${sign}${trend.toFixed(1)}%`;
  };

  return (
    <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-sm border border-neutral-200 dark:border-neutral-700 p-6 hover:shadow-md transition-shadow">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className={`w-12 h-12 rounded-lg ${iconBg} flex items-center justify-center`}>
          <div className={iconColor}>{icon}</div>
        </div>
        {trend !== undefined && (
          <div className={`flex items-center gap-1 ${getTrendColor()} text-sm font-medium`}>
            {getTrendIcon()}
            <span>{formatTrend()}</span>
          </div>
        )}
      </div>

      {/* Content */}
      <div>
        <p className="text-sm font-medium text-neutral-600 dark:text-neutral-400 mb-1">{title}</p>
        <p className="text-3xl font-bold text-neutral-900 dark:text-white mb-1">{value}</p>
        {subtitle && <p className="text-xs text-neutral-500 dark:text-neutral-400">{subtitle}</p>}
      </div>
    </div>
  );
}
