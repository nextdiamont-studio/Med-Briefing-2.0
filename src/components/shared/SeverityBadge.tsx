// SeverityBadge - Pabau severity pill

import { AlertTriangle, AlertCircle, CheckCircle } from 'lucide-react';

type SeverityLevel = 'alta' | 'alto' | 'média' | 'médio' | 'baixa' | 'baixo';

interface SeverityBadgeProps {
  level: SeverityLevel | string;
  size?: 'sm' | 'md' | 'lg';
  showIcon?: boolean;
  variant?: 'default' | 'outline' | 'subtle';
}

const SEVERITY_CONFIG: Record<string, {
  label: string;
  fg: string;
  bg: string;
  border: string;
  icon: typeof AlertTriangle;
}> = {
  alta: { label: 'Alta', fg: 'text-[#DC2626]', bg: 'bg-[#FEE2E2]', border: 'border-[#EF4444]', icon: AlertTriangle },
  alto: { label: 'Alto', fg: 'text-[#DC2626]', bg: 'bg-[#FEE2E2]', border: 'border-[#EF4444]', icon: AlertTriangle },
  média: { label: 'Média', fg: 'text-[#D97706]', bg: 'bg-[#FEF3C7]', border: 'border-[#F59E0B]', icon: AlertCircle },
  médio: { label: 'Médio', fg: 'text-[#D97706]', bg: 'bg-[#FEF3C7]', border: 'border-[#F59E0B]', icon: AlertCircle },
  baixa: { label: 'Baixa', fg: 'text-[#16A34A]', bg: 'bg-[#DCFCE7]', border: 'border-[#22C55E]', icon: CheckCircle },
  baixo: { label: 'Baixo', fg: 'text-[#16A34A]', bg: 'bg-[#DCFCE7]', border: 'border-[#22C55E]', icon: CheckCircle },
};

const SIZE_CLASSES = {
  sm: { container: 'px-2 py-0.5 text-[10.5px]', icon: 'w-3 h-3' },
  md: { container: 'px-2.5 py-1 text-[11.5px]', icon: 'w-3.5 h-3.5' },
  lg: { container: 'px-3 py-1.5 text-[13px]', icon: 'w-4 h-4' },
};

export function SeverityBadge({
  level,
  size = 'md',
  showIcon = false,
  variant = 'default',
}: SeverityBadgeProps) {
  const normalizedLevel = level?.toLowerCase();
  const config = SEVERITY_CONFIG[normalizedLevel];

  if (!config) {
    return (
      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#F0F8FA] text-[#6B7A7D]">
        {level || 'N/A'}
      </span>
    );
  }

  const Icon = config.icon;
  const sizeClasses = SIZE_CLASSES[size];

  const variantClasses = {
    default: `${config.bg} ${config.fg}`,
    outline: `bg-transparent border ${config.border} ${config.fg}`,
    subtle: `${config.bg} ${config.fg} opacity-80`,
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-semibold ${variantClasses[variant]} ${sizeClasses.container}`}
    >
      {showIcon && <Icon className={sizeClasses.icon} strokeWidth={2} />}
      <span>{config.label}</span>
    </span>
  );
}

export function getSeverityColor(level: string): string {
  const normalizedLevel = level?.toLowerCase();
  const config = SEVERITY_CONFIG[normalizedLevel];
  return config ? `${config.bg} ${config.fg}` : 'bg-[#F0F8FA] text-[#6B7A7D]';
}

export default SeverityBadge;
