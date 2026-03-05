import { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import {
  TrendingUp,
  TrendingDown,
  FileText,
  Target,
  BarChart3,
  Loader2,
  Filter,
  DollarSign,
  Receipt,
  AlertTriangle,
  Calculator,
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
  const { user } = useAuth();
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [filters, setFilters] = useState<DashboardFilters>({
    period: 'last30days',
    outcome: 'all',
    discProfile: 'all',
  });

  useEffect(() => {
    if (user) {
      loadDashboardData();
    }
  }, [user, filters]);

  const loadDashboardData = async () => {
    if (!user) return;

    setIsLoading(true);
    try {
      const data = await getDashboardData(user.id, filters);
      setDashboardData(data);
    } catch (error) {
      console.error('Erro ao carregar dados do dashboard:', error);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-primary-600 animate-spin mx-auto mb-4" />
          <p className="text-neutral-600">Carregando métricas...</p>
        </div>
      </div>
    );
  }

  if (!dashboardData) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center">
          <BarChart3 className="w-16 h-16 text-neutral-400 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-neutral-900 mb-2">
            Nenhum dado disponível
          </h2>
          <p className="text-neutral-600 mb-4">
            Faça sua primeira análise de performance para ver métricas aqui.
          </p>
        </div>
      </div>
    );
  }

  const { kpis } = dashboardData;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-neutral-900">Dashboard de Performance</h1>
          <p className="text-neutral-600 mt-1">
            Métricas e insights das suas análises de consultas
          </p>
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2">
          <Filter className="w-5 h-5 text-neutral-500 dark:text-neutral-400" />
          <select
            value={filters.period}
            onChange={(e) =>
              setFilters({ ...filters, period: e.target.value as DashboardFilters['period'] })
            }
            className="px-3 py-2 border border-neutral-300 dark:border-neutral-600 dark:bg-neutral-800 dark:text-white rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          >
            <option value="last7days">Últimos 7 dias</option>
            <option value="last30days">Últimos 30 dias</option>
            <option value="last3months">Últimos 3 meses</option>
            <option value="last6months">Últimos 6 meses</option>
            <option value="thisYear">Este ano</option>
          </select>
        </div>
      </div>

      {/* KPI Cards - Row 1: Consultas e Conversão */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
        <KPICard
          title="Total de Consultas"
          value={kpis.totalAnalyses}
          subtitle={`${kpis.totalWins} realizadas + ${kpis.totalLosses} perdidas`}
          trend={kpis.trendVsPreviousPeriod.totalAnalyses}
          icon={<FileText className="w-6 h-6" />}
          iconColor="text-blue-600"
          iconBg="bg-blue-100"
        />
        <KPICard
          title="Vendas Realizadas"
          value={kpis.totalWins}
          subtitle={`${kpis.totalAnalyses > 0 ? ((kpis.totalWins / kpis.totalAnalyses) * 100).toFixed(1) : '0.0'}% das consultas`}
          trend={kpis.trendVsPreviousPeriod.conversionRate}
          icon={<TrendingUp className="w-6 h-6" />}
          iconColor="text-green-600"
          iconBg="bg-green-100"
        />
        <KPICard
          title="Vendas Perdidas"
          value={kpis.totalLosses}
          subtitle={`${kpis.totalAnalyses > 0 ? ((kpis.totalLosses / kpis.totalAnalyses) * 100).toFixed(1) : '0.0'}% das consultas`}
          trend={0}
          icon={<TrendingDown className="w-6 h-6" />}
          iconColor="text-red-600"
          iconBg="bg-red-100"
        />
        <KPICard
          title="Taxa de Conversão"
          value={`${kpis.conversionRate.toFixed(1)}%`}
          subtitle={`${kpis.totalWins} de ${kpis.totalAnalyses} consultas convertidas`}
          trend={kpis.trendVsPreviousPeriod.conversionRate}
          icon={<Target className="w-6 h-6" />}
          iconColor="text-emerald-600"
          iconBg="bg-emerald-100"
        />
        <KPICard
          title="Score Médio Geral"
          value={`${kpis.averageScore.toFixed(1)}/10`}
          subtitle="Performance média das consultas"
          trend={kpis.trendVsPreviousPeriod.averageScore}
          icon={<BarChart3 className="w-6 h-6" />}
          iconColor="text-purple-600"
          iconBg="bg-purple-100"
        />
      </div>

      {/* KPI Cards - Row 2: Revenue Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <KPICard
          title="Faturamento Total"
          value={`R$ ${kpis.totalRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle={`Soma de ${kpis.totalWins} vendas realizadas`}
          trend={kpis.trendVsPreviousPeriod.totalRevenue}
          icon={<DollarSign className="w-6 h-6" />}
          iconColor="text-emerald-600"
          iconBg="bg-emerald-100"
        />
        <KPICard
          title="Ticket Médio Realizado"
          value={`R$ ${kpis.averageTicket.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle="Valor médio por venda realizada"
          trend={0}
          icon={<Receipt className="w-6 h-6" />}
          iconColor="text-primary-600"
          iconBg="bg-primary-100"
        />
      </div>

      {/* KPI Cards - Row 3: Lost Sales & Net Profit */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <KPICard
          title="Total Desperdiçado"
          value={`R$ ${kpis.totalWasted.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle={`Soma de ${kpis.totalLosses} vendas perdidas`}
          trend={kpis.trendVsPreviousPeriod.totalWasted}
          invertTrend={true}
          icon={<TrendingDown className="w-6 h-6" />}
          iconColor="text-red-600"
          iconBg="bg-red-100"
        />
        <KPICard
          title="Ticket Médio Perdido"
          value={`R$ ${kpis.averageLostTicket.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle="Valor médio por venda perdida"
          trend={0}
          icon={<AlertTriangle className="w-6 h-6" />}
          iconColor="text-orange-600"
          iconBg="bg-orange-100"
        />
        <KPICard
          title="Lucro Líquido"
          value={`R$ ${kpis.netProfit.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle="Faturamento - Desperdiçado"
          trend={0}
          icon={<Calculator className="w-6 h-6" />}
          iconColor={kpis.netProfit >= 0 ? "text-green-600" : "text-red-600"}
          iconBg={kpis.netProfit >= 0 ? "bg-green-100" : "bg-red-100"}
        />
      </div>

      {/* Conversion and Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ConversionPieChart data={dashboardData.conversion} />
        <TrendLineChart data={dashboardData.trend} />
      </div>

      {/* Stage Performance */}
      <StageRadarChart data={dashboardData.stagePerformance} />

      {/* DISC Distribution */}
      <DISCBarChart data={dashboardData.discDistribution} />

      {/* Insights and Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <TopErrorsList data={dashboardData.topErrors} />
        <CriticalStagesAlert data={dashboardData.criticalStages} />
      </div>

      {/* Footer note */}
      <div className="bg-primary-50 rounded-xl border border-primary-200 p-4 text-center">
        <p className="text-sm text-primary-800">
          💡 <strong>Dica:</strong> Use os filtros acima para analisar períodos específicos ou
          tipos de consulta. Os dados são atualizados automaticamente a cada nova análise.
        </p>
      </div>
    </div>
  );
}
