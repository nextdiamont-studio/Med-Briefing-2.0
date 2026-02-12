// DISCBadge - Badge visual para perfil comportamental DISC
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
  color: string;
  bgColor: string;
  borderColor: string;
  icon: typeof Target;
  description: string;
}> = {
  Dominante: {
    label: 'Dominante',
    shortLabel: 'D',
    color: 'text-red-700 dark:text-red-400',
    bgColor: 'bg-red-100 dark:bg-red-900/30',
    borderColor: 'border-red-200 dark:border-red-800',
    icon: Target,
    description: 'Direto, focado em resultados, decisivo',
  },
  Influente: {
    label: 'Influente',
    shortLabel: 'I',
    color: 'text-yellow-700 dark:text-yellow-400',
    bgColor: 'bg-yellow-100 dark:bg-yellow-900/30',
    borderColor: 'border-yellow-200 dark:border-yellow-800',
    icon: Star,
    description: 'Entusiasmado, social, expressivo',
  },
  Estável: {
    label: 'Estável',
    shortLabel: 'S',
    color: 'text-green-700 dark:text-green-400',
    bgColor: 'bg-green-100 dark:bg-green-900/30',
    borderColor: 'border-green-200 dark:border-green-800',
    icon: Shield,
    description: 'Paciente, leal, bom ouvinte',
  },
  Analítico: {
    label: 'Analítico',
    shortLabel: 'C',
    color: 'text-blue-700 dark:text-blue-400',
    bgColor: 'bg-blue-100 dark:bg-blue-900/30',
    borderColor: 'border-blue-200 dark:border-blue-800',
    icon: BarChart3,
    description: 'Detalhista, preciso, cauteloso',
  },
};

const SIZE_CLASSES = {
  sm: {
    container: 'px-2 py-0.5 text-xs',
    icon: 'w-3 h-3',
  },
  md: {
    container: 'px-2.5 py-1 text-sm',
    icon: 'w-4 h-4',
  },
  lg: {
    container: 'px-3 py-1.5 text-base',
    icon: 'w-5 h-5',
  },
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
      <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-400">
        {profile || 'N/A'}
      </span>
    );
  }

  const Icon = config.icon;
  const sizeClasses = SIZE_CLASSES[size];

  return (
    <span
      className={`
        inline-flex items-center gap-1.5 rounded-full font-medium
        ${config.bgColor} ${config.color} ${sizeClasses.container}
      `}
      title={config.description}
    >
      {showIcon && <Icon className={sizeClasses.icon} />}
      {showLabel && <span>{config.label}</span>}
      {!showLabel && <span>{config.shortLabel}</span>}
    </span>
  );
}

// Export para uso em outros componentes
export function getDISCConfig(profile: DISCProfile | string) {
  return DISC_CONFIG[profile as DISCProfile] || {
    label: profile,
    shortLabel: '?',
    color: 'text-gray-700 dark:text-gray-400',
    bgColor: 'bg-gray-100 dark:bg-gray-700',
    borderColor: 'border-gray-200 dark:border-gray-600',
    icon: BarChart3,
    description: '',
  };
}

export default DISCBadge;
