import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import type { DISCDistribution } from '../../lib/dashboard-types';

interface DISCBarChartProps {
  data: DISCDistribution[];
}

const DISC_COLORS: Record<string, string> = {
  Dominante: '#EF4444',
  Influente: '#F59E0B',
  Estável: '#22C55E',
  Conforme: '#1AB4D7',
  Analítico: '#1AB4D7',
};

export function DISCBarChart({ data }: DISCBarChartProps) {
  if (data.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-[#E0F7FB] p-6">
        <h3 className="text-lg font-semibold text-[#414749] mb-4">
          Distribuição de Perfis DISC
        </h3>
        <div className="flex items-center justify-center h-[300px] text-[#6B7A7D]">
          Nenhum dado disponível
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-[#E0F7FB] p-6">
      <h3 className="text-lg font-semibold text-[#414749] mb-4">
        Distribuição de Perfis DISC
      </h3>
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E0F7FB" />
          <XAxis
            dataKey="profile"
            stroke="#6B7A7D"
            style={{ fontSize: '12px' }}
          />
          <YAxis
            stroke="#6B7A7D"
            style={{ fontSize: '12px' }}
            label={{ value: 'Nº de Consultas', angle: -90, position: 'insideLeft' }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'white',
              border: '1px solid #E0F7FB',
              borderRadius: '14px',
              boxShadow: '0 4px 6px rgba(65,71,73,0.07)',
            }}
            formatter={(value: number, name: string, props: any) => {
              if (name === 'count') {
                return [`${value} consultas (${props.payload.percentage.toFixed(1)}%)`, 'Total'];
              }
              return [value, name];
            }}
          />
          <Bar dataKey="count" radius={[8, 8, 0, 0]}>
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={DISC_COLORS[entry.profile] || '#6B7A7D'} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
        {data.map((item) => (
          <div key={item.profile} className="flex items-center gap-2">
            <span
              className="inline-block w-3 h-3 rounded-full"
              style={{ backgroundColor: DISC_COLORS[item.profile] }}
            ></span>
            <span className="text-[#414749]">
              {item.profile}: {item.count} ({item.percentage.toFixed(1)}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
