import { supabase } from './supabase';
import type {
  PerformanceAnalysisRecord,
  DashboardKPIs,
  ConversionData,
  TrendDataPoint,
  StagePerformance,
  DISCDistribution,
  TopError,
  CriticalStage,
  DashboardData,
  DashboardFilters,
} from './dashboard-types';
import type { PerformanceLostSaleAnalysis } from '../components/performance-analysis/types';

// ====================================================
// SAVE ANALYSIS
// ====================================================

export async function savePerformanceAnalysis(
  userId: string,
  recordingId: string | null,
  patientName: string,
  outcome: 'Venda Realizada' | 'Venda Perdida',
  analysis: PerformanceLostSaleAnalysis,
  ticketValue?: string | null
): Promise<PerformanceAnalysisRecord> {
  // Calculate scores
  const totalScore = analysis.stages.reduce((sum, stage) => sum + stage.score, 0);
  const maxPossibleScore = analysis.stages.length * 10;
  const averageScore = (totalScore / maxPossibleScore) * 10;

  // Extract DISC profile
  const discProfile = analysis.behavioralAnalysis.profileIdentified;

  // Parse ticket value (para Venda Realizada e Venda Perdida)
  let parsedTicketValue: number | null = null;
  if (ticketValue) {
    // Remove R$, pontos e vírgulas, converte para número
    const cleanValue = ticketValue.replace(/[R$\s.]/g, '').replace(',', '.');
    const numValue = parseFloat(cleanValue);
    if (!isNaN(numValue) && numValue > 0) {
      parsedTicketValue = numValue;
    }
  }

  // Insert into database
  const { data, error } = await supabase
    .from('performance_analyses')
    .insert({
      user_id: userId,
      recording_id: recordingId,
      patient_name: patientName,
      outcome,
      average_score: averageScore,
      total_score: totalScore,
      max_possible_score: maxPossibleScore,
      disc_profile: discProfile,
      ticket_value: parsedTicketValue,
      full_analysis: analysis,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

// ====================================================
// UPDATE TICKET VALUE
// ====================================================

export async function getTicketValue(
  userId: string,
  recordingId: string | null,
  patientName: string,
  outcome: 'Venda Realizada' | 'Venda Perdida'
): Promise<{ id: string; ticket_value: number | null } | null> {
  let query = supabase
    .from('performance_analyses')
    .select('id, ticket_value')
    .eq('user_id', userId)
    .eq('outcome', outcome)
    .eq('patient_name', patientName)
    .order('created_at', { ascending: false })
    .limit(1);

  if (recordingId) {
    query = query.eq('recording_id', recordingId);
  }

  const { data, error } = await query.maybeSingle();
  if (error) throw error;
  return data;
}

export async function getAllTicketValues(
  userId: string
): Promise<{ id: string; recording_id: string | null; patient_name: string; outcome: string; ticket_value: number | null; created_at: string }[]> {
  const { data, error } = await supabase
    .from('performance_analyses')
    .select('id, recording_id, patient_name, outcome, ticket_value, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function updateTicketValue(
  analysisId: string,
  ticketValue: string
): Promise<void> {
  let parsedTicketValue: number | null = null;
  if (ticketValue) {
    const cleanValue = ticketValue.replace(/[R$\s.]/g, '').replace(',', '.');
    const numValue = parseFloat(cleanValue);
    if (!isNaN(numValue) && numValue > 0) {
      parsedTicketValue = numValue;
    }
  }

  const { error } = await supabase
    .from('performance_analyses')
    .update({ ticket_value: parsedTicketValue })
    .eq('id', analysisId);

  if (error) throw error;
}

// ====================================================
// GET DASHBOARD DATA
// ====================================================

export async function getDashboardData(
  userId: string,
  filters: DashboardFilters
): Promise<DashboardData> {
  // Get date range based on period
  const { startDate, endDate } = getDateRange(filters.period, filters.startDate, filters.endDate);

  // Fetch all analyses for the period
  let query = supabase
    .from('performance_analyses')
    .select('*')
    .eq('user_id', userId)
    .gte('created_at', startDate.toISOString())
    .lte('created_at', endDate.toISOString());

  // Apply filters
  if (filters.outcome !== 'all') {
    query = query.eq('outcome', filters.outcome);
  }

  if (filters.discProfile !== 'all') {
    query = query.eq('disc_profile', filters.discProfile);
  }

  if (filters.minScore !== undefined) {
    query = query.gte('average_score', filters.minScore);
  }

  const { data: analyses, error } = await query.order('created_at', { ascending: false });

  if (error) throw error;

  // Get previous period data for comparison
  const previousPeriodData = await getPreviousPeriodData(userId, startDate, endDate);

  // Calculate all metrics
  const kpis = calculateKPIs(analyses, previousPeriodData);
  const conversion = calculateConversion(analyses);
  const trend = calculateTrend(analyses);
  const stagePerformance = calculateStagePerformance(analyses);
  const discDistribution = calculateDISCDistribution(analyses);
  const topErrors = calculateTopErrors(analyses);
  const criticalStages = calculateCriticalStages(analyses);

  return {
    kpis,
    conversion,
    trend,
    stagePerformance,
    discDistribution,
    topErrors,
    criticalStages,
  };
}

// ====================================================
// HELPER FUNCTIONS
// ====================================================

function getDateRange(
  period: DashboardFilters['period'],
  customStart?: Date,
  customEnd?: Date
): { startDate: Date; endDate: Date } {
  const now = new Date();
  const endDate = customEnd || now;
  let startDate: Date;

  switch (period) {
    case 'last7days':
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      break;
    case 'last30days':
      startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      break;
    case 'last3months':
      startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      break;
    case 'last6months':
      startDate = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);
      break;
    case 'thisYear':
      startDate = new Date(now.getFullYear(), 0, 1);
      break;
    case 'custom':
      startDate = customStart || new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      break;
    default:
      startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  }

  return { startDate, endDate };
}

async function getPreviousPeriodData(
  userId: string,
  currentStart: Date,
  currentEnd: Date
): Promise<PerformanceAnalysisRecord[]> {
  const periodLength = currentEnd.getTime() - currentStart.getTime();
  const previousStart = new Date(currentStart.getTime() - periodLength);
  const previousEnd = new Date(currentStart.getTime());

  const { data, error } = await supabase
    .from('performance_analyses')
    .select('*')
    .eq('user_id', userId)
    .gte('created_at', previousStart.toISOString())
    .lt('created_at', previousEnd.toISOString());

  if (error) {
    console.error('Error fetching previous period data:', error);
    return [];
  }

  return data || [];
}

function calculateKPIs(
  current: PerformanceAnalysisRecord[],
  previous: PerformanceAnalysisRecord[]
): DashboardKPIs {
  const totalAnalyses = current.length;
  const totalWins = current.filter((a) => a.outcome === 'Venda Realizada').length;
  const totalLosses = current.filter((a) => a.outcome === 'Venda Perdida').length;
  const conversionRate = totalAnalyses > 0 ? (totalWins / totalAnalyses) * 100 : 0;
  const averageScore = totalAnalyses > 0
    ? current.reduce((sum, a) => sum + a.average_score, 0) / totalAnalyses
    : 0;

  // Calculate revenue metrics (Vendas Realizadas)
  const winsWithTicket = current.filter((a) => a.outcome === 'Venda Realizada' && a.ticket_value !== null);
  const totalRevenue = winsWithTicket.reduce((sum, a) => sum + (a.ticket_value || 0), 0);
  const averageTicket = winsWithTicket.length > 0 ? totalRevenue / winsWithTicket.length : 0;

  // Calculate wasted metrics (Vendas Perdidas)
  const lossesWithTicket = current.filter((a) => a.outcome === 'Venda Perdida' && a.ticket_value !== null);
  const totalWasted = lossesWithTicket.reduce((sum, a) => sum + (a.ticket_value || 0), 0);
  const averageLostTicket = lossesWithTicket.length > 0 ? totalWasted / lossesWithTicket.length : 0;

  // Calculate net profit
  const netProfit = totalRevenue - totalWasted;

  // Calculate trends
  const prevTotalAnalyses = previous.length;
  const prevWins = previous.filter((a) => a.outcome === 'Venda Realizada').length;
  const prevConversionRate = prevTotalAnalyses > 0 ? (prevWins / prevTotalAnalyses) * 100 : 0;
  const prevAverageScore = prevTotalAnalyses > 0
    ? previous.reduce((sum, a) => sum + a.average_score, 0) / prevTotalAnalyses
    : 0;

  // Calculate previous revenue
  const prevWinsWithTicket = previous.filter((a) => a.outcome === 'Venda Realizada' && a.ticket_value !== null);
  const prevTotalRevenue = prevWinsWithTicket.reduce((sum, a) => sum + (a.ticket_value || 0), 0);

  // Calculate previous wasted
  const prevLossesWithTicket = previous.filter((a) => a.outcome === 'Venda Perdida' && a.ticket_value !== null);
  const prevTotalWasted = prevLossesWithTicket.reduce((sum, a) => sum + (a.ticket_value || 0), 0);

  const conversionRateTrend = prevConversionRate > 0
    ? ((conversionRate - prevConversionRate) / prevConversionRate) * 100
    : 0;
  const averageScoreTrend = prevAverageScore > 0
    ? ((averageScore - prevAverageScore) / prevAverageScore) * 100
    : 0;
  const totalAnalysesTrend = prevTotalAnalyses > 0
    ? ((totalAnalyses - prevTotalAnalyses) / prevTotalAnalyses) * 100
    : 0;
  const totalRevenueTrend = prevTotalRevenue > 0
    ? ((totalRevenue - prevTotalRevenue) / prevTotalRevenue) * 100
    : 0;
  const totalWastedTrend = prevTotalWasted > 0
    ? ((totalWasted - prevTotalWasted) / prevTotalWasted) * 100
    : 0;

  return {
    totalAnalyses,
    conversionRate,
    averageScore,
    totalWins,
    totalLosses,
    totalRevenue,
    averageTicket,
    totalWasted,
    averageLostTicket,
    netProfit,
    trendVsPreviousPeriod: {
      conversionRate: conversionRateTrend,
      averageScore: averageScoreTrend,
      totalAnalyses: totalAnalysesTrend,
      totalRevenue: totalRevenueTrend,
      totalWasted: totalWastedTrend,
    },
  };
}

function calculateConversion(analyses: PerformanceAnalysisRecord[]): ConversionData {
  const wins = analyses.filter((a) => a.outcome === 'Venda Realizada').length;
  const losses = analyses.filter((a) => a.outcome === 'Venda Perdida').length;
  const total = wins + losses;
  const conversionRate = total > 0 ? (wins / total) * 100 : 0;

  return { wins, losses, conversionRate };
}

function calculateTrend(analyses: PerformanceAnalysisRecord[]): TrendDataPoint[] {
  // Group by month
  const monthMap = new Map<string, TrendDataPoint>();

  analyses.forEach((analysis) => {
    const date = new Date(analysis.created_at);
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    const monthLabel = date.toLocaleDateString('pt-BR', { month: 'short' });

    if (!monthMap.has(monthKey)) {
      monthMap.set(monthKey, {
        month: monthKey,
        monthLabel,
        total: 0,
        averageScore: 0,
        conversionRate: 0,
        wins: 0,
        losses: 0,
      });
    }

    const point = monthMap.get(monthKey)!;
    point.total++;
    point.averageScore += analysis.average_score;
    if (analysis.outcome === 'Venda Realizada') {
      point.wins++;
    } else {
      point.losses++;
    }
  });

  // Calculate averages and conversion rates
  const result = Array.from(monthMap.values()).map((point) => ({
    ...point,
    averageScore: point.total > 0 ? point.averageScore / point.total : 0,
    conversionRate: point.total > 0 ? (point.wins / point.total) * 100 : 0,
  }));

  // Sort by month
  result.sort((a, b) => a.month.localeCompare(b.month));

  return result;
}

function calculateStagePerformance(analyses: PerformanceAnalysisRecord[]): StagePerformance[] {
  if (analyses.length === 0) return [];

  // Get stage count from first analysis
  const firstAnalysis = analyses[0].full_analysis;
  const stageCount = firstAnalysis.stages.length;

  const stageMap = new Map<number, { total: number; count: number; name: string }>();

  analyses.forEach((analysis) => {
    const fullAnalysis = analysis.full_analysis as PerformanceLostSaleAnalysis;
    fullAnalysis.stages.forEach((stage) => {
      if (!stageMap.has(stage.stageNumber)) {
        stageMap.set(stage.stageNumber, {
          total: 0,
          count: 0,
          name: stage.stageName,
        });
      }
      const stageData = stageMap.get(stage.stageNumber)!;
      stageData.total += stage.score;
      stageData.count++;
    });
  });

  return Array.from(stageMap.entries())
    .map(([stageNumber, data]) => ({
      stageNumber,
      stageName: data.name,
      averageScore: data.count > 0 ? data.total / data.count : 0,
    }))
    .sort((a, b) => a.stageNumber - b.stageNumber);
}

function calculateDISCDistribution(analyses: PerformanceAnalysisRecord[]): DISCDistribution[] {
  const profileMap = new Map<string, {
    count: number;
    totalScore: number;
    wins: number;
  }>();

  analyses.forEach((analysis) => {
    const profile = analysis.disc_profile || 'Não Identificado';
    if (!profileMap.has(profile)) {
      profileMap.set(profile, { count: 0, totalScore: 0, wins: 0 });
    }
    const data = profileMap.get(profile)!;
    data.count++;
    data.totalScore += analysis.average_score;
    if (analysis.outcome === 'Venda Realizada') {
      data.wins++;
    }
  });

  const total = analyses.length;

  return Array.from(profileMap.entries())
    .map(([profile, data]) => ({
      profile: profile as any,
      count: data.count,
      percentage: total > 0 ? (data.count / total) * 100 : 0,
      averageScore: data.count > 0 ? data.totalScore / data.count : 0,
      conversionRate: data.count > 0 ? (data.wins / data.count) * 100 : 0,
    }))
    .filter((d) => d.profile !== 'Não Identificado')
    .sort((a, b) => b.count - a.count);
}

function calculateTopErrors(analyses: PerformanceAnalysisRecord[]): TopError[] {
  const errorMap = new Map<string, number>();

  analyses.forEach((analysis) => {
    const fullAnalysis = analysis.full_analysis as PerformanceLostSaleAnalysis;
    fullAnalysis.criticalObservations.fatalErrors.forEach((error) => {
      errorMap.set(error, (errorMap.get(error) || 0) + 1);
    });
  });

  const total = Array.from(errorMap.values()).reduce((sum, count) => sum + count, 0);

  return Array.from(errorMap.entries())
    .map(([error, count]) => ({
      error,
      count,
      percentage: total > 0 ? (count / total) * 100 : 0,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10); // Top 10
}

function calculateCriticalStages(analyses: PerformanceAnalysisRecord[]): CriticalStage[] {
  const stagePerformance = calculateStagePerformance(analyses);
  return stagePerformance
    .filter((stage) => stage.averageScore < 5)
    .sort((a, b) => a.averageScore - b.averageScore)
    .slice(0, 5); // Top 5 worst
}
