// Types for Dashboard Metrics and Analytics

export interface PerformanceAnalysisRecord {
  id: string;
  user_id: string;
  recording_id: string | null;
  patient_name: string;
  outcome: 'Venda Realizada' | 'Venda Perdida';
  average_score: number; // 0-10
  total_score: number;
  max_possible_score: number;
  disc_profile: 'Estável' | 'Influente' | 'Dominante' | 'Conforme' | 'Não Identificado' | null;
  ticket_value: number | null; // Valor do ticket em reais
  full_analysis: any; // JSONB - PerformanceLostSaleAnalysis
  created_at: string;
  updated_at: string;
}

export interface DashboardKPIs {
  totalAnalyses: number;
  conversionRate: number; // 0-100
  averageScore: number; // 0-10
  totalWins: number;
  totalLosses: number;
  totalRevenue: number; // Faturamento total em reais (vendas realizadas)
  averageTicket: number; // Ticket médio em reais (vendas realizadas)
  totalWasted: number; // Total desperdiçado em reais (vendas perdidas)
  averageLostTicket: number; // Ticket médio perdido em reais
  netProfit: number; // Lucro líquido (totalRevenue - totalWasted)
  trendVsPreviousPeriod: {
    conversionRate: number; // percentage change
    averageScore: number; // percentage change
    totalAnalyses: number; // percentage change
    totalRevenue: number; // percentage change
    totalWasted: number; // percentage change
  };
}

export interface ConversionData {
  wins: number;
  losses: number;
  conversionRate: number;
}

export interface TrendDataPoint {
  month: string; // "2025-01"
  monthLabel: string; // "Jan"
  total: number;
  averageScore: number;
  conversionRate: number;
  wins: number;
  losses: number;
}

export interface StagePerformance {
  stageNumber: number;
  stageName: string;
  averageScore: number;
}

export interface DISCDistribution {
  profile: 'Estável' | 'Influente' | 'Dominante' | 'Conforme';
  count: number;
  percentage: number;
  averageScore: number;
  conversionRate: number;
}

export interface TopError {
  error: string;
  count: number;
  percentage: number;
}

export interface CriticalStage {
  stageNumber: number;
  stageName: string;
  averageScore: number;
}

export interface DashboardData {
  kpis: DashboardKPIs;
  conversion: ConversionData;
  trend: TrendDataPoint[];
  stagePerformance: StagePerformance[];
  discDistribution: DISCDistribution[];
  topErrors: TopError[];
  criticalStages: CriticalStage[];
}

export interface DashboardFilters {
  period: 'last7days' | 'last30days' | 'last3months' | 'last6months' | 'thisYear' | 'custom';
  outcome: 'all' | 'Venda Realizada' | 'Venda Perdida';
  discProfile: 'all' | 'Estável' | 'Influente' | 'Dominante' | 'Conforme';
  minScore?: number;
  startDate?: Date;
  endDate?: Date;
}
