// DISCBadge - Badge Pabau DISC color-coded

import { Target, Star, Shield, BarChart3 } from 'lucide-react';

type DISCProfile = 'Dominante' | 'Influente' | 'Estável' | 'Analítico';

interface DISCBadgeProps {
  profile: DISCProfile | string;
  size?: 'sm' | 'md' | 'lg';
  showIcon?: boolean;
  showLabel?: boolean;
}

const DISC_CONFIG: Record<DISCProfile, {
  label: string;
  shortLabel: string;
  fg: string;
  bg: string;
  icon: typeof Target;
  description: string;
}> = {
  Dominante: {
    label: 'Dominante',
    shortLabel: 'D',
    fg: 'text-[#DC2626]',
    bg: 'bg-[#FEE2E2]',
    icon: Target,
    description: 'Direto, focado em resultados, decisivo',
  },
  Influente: {
    label: 'Influente',
    shortLabel: 'I',
    fg: 'text-[#D97706]',
    bg: 'bg-[#FEF3C7]',
    icon: Star,
    description: 'Entusiasmado, social, expressivo',
  },
  Estável: {
    label: 'Estável',
    shortLabel: 'S',
    fg: 'text-[#16A34A]',
    bg: 'bg-[#DCFCE7]',
    icon: Shield,
    description: 'Paciente, leal, bom ouvinte',
  },
  Analítico: {
    label: 'Analítico',
    shortLabel: 'C',
    fg: 'text-[#16A34A]',
    bg: 'bg-[#DCFCE7]',
    icon: BarChart3,
    description: 'Detalhista, preciso, cauteloso',
  },
};

const SIZE_CLASSES = {
  sm: { container: 'px-2 py-0.5 text-[11px]', icon: 'w-3 h-3' },
  md: { container: 'px-2.5 py-1 text-[12px]', icon: 'w-3.5 h-3.5' },
  lg: { container: 'px-3.5 py-1.5 text-[14px]', icon: 'w-4 h-4' },
};

export function DISCBadge({
  profile,
  size = 'md',
  showIcon = true,
  showLabel = true,
}: DISCBadgeProps) {
  const config = DISC_CONFIG[profile as DISCProfile];

  if (!config) {
    return (
      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#F0FDF4] text-[#6B7A7D]">
        {profile || 'N/A'}
      </span>
    );
  }

  const Icon = config.icon;
  const sizeClasses = SIZE_CLASSES[size];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold ${config.bg} ${config.fg} ${sizeClasses.container}`}
      title={config.description}
    >
      {showIcon && <Icon className={sizeClasses.icon} strokeWidth={2} />}
      {showLabel && <span>{config.label}</span>}
      {!showLabel && <span>{config.shortLabel}</span>}
    </span>
  );
}

export function getDISCConfig(profile: DISCProfile | string) {
  return DISC_CONFIG[profile as DISCProfile] || {
    label: profile,
    shortLabel: '?',
    fg: 'text-[#6B7A7D]',
    bg: 'bg-[#F0FDF4]',
    icon: BarChart3,
    description: '',
  };
}

export default DISCBadge;
