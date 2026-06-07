import { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import {
  TrendingUp,
  TrendingDown,
  Users,
  Target,
  Star,
  Loader2,
  DollarSign,
  Receipt,
  AlertTriangle,
  Calculator,
  Lightbulb,
  Percent,
  BarChart2,
} from 'lucide-react';
import { getDashboardData } from '../lib/dashboard-service';
import type { DashboardData, DashboardFilters } from '../lib/dashboard-types';
import { KPICard } from '../components/dashboard/KPICard';
import { ConversionPieChart } from '../components/dashboard/ConversionPieChart';
import { TrendLineChart } from '../components/dashboard/TrendLineChart';
import { StageRadarChart } from '../components/dashboard/StageRadarChart';
import { DISCBarChart } from '../components/dashboard/DISCBarChart';
import { TopErrorsList } from '../components/dashboard/TopErrorsList';
import { CriticalStagesAlert } from '../components/dashboard/CriticalStagesAlert';

export default function DashboardPage() {
  const { effectiveUserId } = useAuth();
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [filters, setFilters] = useState<DashboardFilters>({
    period: 'last30days',
    outcome: 'all',
    discProfile: 'all',
  });

  useEffect(() => {
    if (effectiveUserId) {
      loadDashboardData();
    }
  }, [effectiveUserId, filters]);

  const loadDashboardData = async () => {
    if (!effectiveUserId) return;

    setIsLoading(true);
    try {
      const data = await getDashboardData(effectiveUserId, filters);
      setDashboardData(data);
    } catch (error) {
      console.error('Erro ao carregar dados do dashboard:', error);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full min-h-[60vh]">
        <div className="text-center">
          <Loader2 className="w-10 h-10 text-[#22C55E] animate-spin mx-auto mb-4" strokeWidth={1.75} />
          <p className="text-[14px] text-[#6B7A7D]">Carregando métricas...</p>
        </div>
      </div>
    );
  }

  if (!dashboardData) {
    return (
      <div className="flex items-center justify-center h-full min-h-[60vh]">
        <div className="text-center max-w-md">
          <BarChart2 className="w-14 h-14 text-[#6B7A7D] mx-auto mb-4" strokeWidth={1.5} />
          <h2 className="text-[20px] font-bold text-[#414749] mb-2">
            Nenhum dado disponível
          </h2>
          <p className="text-[14px] text-[#6B7A7D]">
            Faça sua primeira análise de performance para ver métricas aqui.
          </p>
        </div>
      </div>
    );
  }

  const { kpis } = dashboardData;

  return (
    <div className="space-y-6">
      {/* Header — padrão ph-row */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[30px] font-bold text-[#414749] tracking-tight leading-tight">
            Dashboard
          </h1>
          <p className="text-[15px] text-[#6B7A7D] mt-1">
            Métricas e insights das suas análises de consultas
          </p>
        </div>

        <select
          value={filters.period}
          onChange={(e) =>
            setFilters({ ...filters, period: e.target.value as DashboardFilters['period'] })
          }
          className="w-full sm:w-[200px] px-4 py-3 rounded-[14px] border-[1.5px] border-[#DCFCE7] dark:border-[#414749] bg-white dark:bg-[#1B2820] dark:text-[#DCFCE7] text-[14.5px] text-[#414749] shadow-xs outline-none transition-colors focus:border-[#22C55E] focus:ring-[3px] focus:ring-[#22C55E]/[0.12]"
        >
          <option value="last7days">Últimos 7 dias</option>
          <option value="last30days">Últimos 30 dias</option>
          <option value="last3months">Últimos 3 meses</option>
          <option value="last6months">Últimos 6 meses</option>
          <option value="thisYear">Este ano</option>
        </select>
      </div>

      {/* KPI Row 1: 5 cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        <KPICard
          title="Total Consultas"
          value={kpis.totalAnalyses}
          subtitle={`${kpis.totalWins} realizadas + ${kpis.totalLosses} perdidas`}
          trend={kpis.trendVsPreviousPeriod.totalAnalyses}
          icon={<Users strokeWidth={1.75} />}
          iconColor="text-[#22C55E]"
          iconBg="bg-[#DCFCE7]"
        />
        <KPICard
          title="Vendas Realizadas"
          value={kpis.totalWins}
          subtitle={`${kpis.totalAnalyses > 0 ? ((kpis.totalWins / kpis.totalAnalyses) * 100).toFixed(1) : '0.0'}% das consultas`}
          trend={kpis.trendVsPreviousPeriod.conversionRate}
          icon={<TrendingUp strokeWidth={1.75} />}
          iconColor="text-[#22C55E]"
          iconBg="bg-[#DCFCE7]"
        />
        <KPICard
          title="Vendas Perdidas"
          value={kpis.totalLosses}
          subtitle={`${kpis.totalAnalyses > 0 ? ((kpis.totalLosses / kpis.totalAnalyses) * 100).toFixed(1) : '0.0'}% das consultas`}
          trend={0}
          icon={<TrendingDown strokeWidth={1.75} />}
          iconColor="text-[#EF4444]"
          iconBg="bg-[#FEE2E2]"
        />
        <KPICard
          title="Taxa de Conversão"
          value={`${kpis.conversionRate.toFixed(1)}%`}
          subtitle={`${kpis.totalWins} de ${kpis.totalAnalyses} convertidas`}
          trend={kpis.trendVsPreviousPeriod.conversionRate}
          icon={<Percent strokeWidth={1.75} />}
          iconColor="text-[#16A34A]"
          iconBg="bg-[#DCFCE7]"
        />
        <KPICard
          title="Score Médio"
          value={`${kpis.averageScore.toFixed(1)}`}
          subtitle="Performance média"
          trend={kpis.trendVsPreviousPeriod.averageScore}
          icon={<Star strokeWidth={1.75} />}
          iconColor="text-[#8B5CF6]"
          iconBg="bg-[#EDE9FE]"
        />
      </div>

      {/* KPI Row 2: Revenue (2 cards) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <KPICard
          title="Faturamento Total"
          value={`R$ ${kpis.totalRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle={`Soma de ${kpis.totalWins} vendas realizadas`}
          trend={kpis.trendVsPreviousPeriod.totalRevenue}
          icon={<DollarSign strokeWidth={1.75} />}
          iconColor="text-[#22C55E]"
          iconBg="bg-[#DCFCE7]"
        />
        <KPICard
          title="Ticket Médio Realizado"
          value={`R$ ${kpis.averageTicket.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle="Valor médio por venda realizada"
          trend={0}
          icon={<Receipt strokeWidth={1.75} />}
          iconColor="text-[#22C55E]"
          iconBg="bg-[#DCFCE7]"
        />
      </div>

      {/* KPI Row 3: Lost Sales & Net Profit (3 cards) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <KPICard
          title="Receita Desperdiçada"
          value={`R$ ${kpis.totalWasted.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle={`Soma de ${kpis.totalLosses} vendas perdidas`}
          trend={kpis.trendVsPreviousPeriod.totalWasted}
          invertTrend={true}
          icon={<TrendingDown strokeWidth={1.75} />}
          iconColor="text-[#EF4444]"
          iconBg="bg-[#FEE2E2]"
        />
        <KPICard
          title="Ticket Médio Perdido"
          value={`R$ ${kpis.averageLostTicket.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle="Valor médio por venda perdida"
          trend={0}
          icon={<AlertTriangle strokeWidth={1.75} />}
          iconColor="text-[#F59E0B]"
          iconBg="bg-[#FEF3C7]"
        />
        <KPICard
          title="Lucro Líquido"
          value={`R$ ${kpis.netProfit.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle="Faturamento - Desperdiçado"
          trend={0}
          icon={<Calculator strokeWidth={1.75} />}
          iconColor={kpis.netProfit >= 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'}
          iconBg={kpis.netProfit >= 0 ? 'bg-[#DCFCE7]' : 'bg-[#FEE2E2]'}
        />
      </div>

      {/* Conversion and Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ConversionPieChart data={dashboardData.conversion} />
        <TrendLineChart data={dashboardData.trend} />
      </div>

      {/* Stage Performance */}
      <StageRadarChart data={dashboardData.stagePerformance} />

      {/* DISC Distribution */}
      <DISCBarChart data={dashboardData.discDistribution} />

      {/* Insights and Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <TopErrorsList data={dashboardData.topErrors} />
        <CriticalStagesAlert data={dashboardData.criticalStages} />
      </div>

      {/* Alert info — Pabau a-info */}
      <div className="bg-[#DCFCE7] border-l-[3px] border-[#22C55E] rounded-[14px] p-[14px] flex items-start gap-2 text-[#16A34A]">
        <Lightbulb className="w-[15px] h-[15px] flex-shrink-0 mt-0.5" strokeWidth={1.75} />
        <p className="text-[13px] leading-relaxed">
          <strong className="font-semibold">Dica:</strong> Use os filtros acima para analisar
          períodos específicos. Pacientes com score acima de 9 convertem 3× mais. Foque em
          consultas com score 6–8 para treinar seu time.
        </p>
      </div>
    </div>
  );
}
