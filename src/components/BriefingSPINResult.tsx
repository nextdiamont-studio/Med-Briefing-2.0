import {
  ArrowLeft,
  Download,
  User,
  Brain,
  Target,
  Heart,
  Zap,
  MessageSquare,
  CheckCircle,
  TrendingUp,
} from 'lucide-react';

// Mock type - substituir quando implementar backend
interface BriefingSPINResult {
  patientName: string;
  patientAge?: string;
  mainComplaint?: string;
  createdAt?: string;
  behavioralProfile: {
    primaryType: 'Influente' | 'Dominante' | 'Estável' | 'Analítico';
    secondaryType?: 'Influente' | 'Dominante' | 'Estável' | 'Analítico';
    description: string;
    characteristics: string[];
  };
  spinDiagnosis: {
    situacao: string;
    problema: string;
    implicacao: string;
    necessidade: string;
  };
  emotionalTriggers: {
    motivacoes: Array<{ text: string; color: string }>;
    medos: Array<{ text: string; color: string }>;
    palavrasGatilho: Array<{ text: string; color: string }>;
  };
  closingStrategy: {
    ancoramentoValor: string;
    ofertaPrincipal: string;
    garantia: string;
    urgencia: string;
  };
  salesScripts: Array<{
    titulo: string;
    conteudo: string;
  }>;
  conversationGuide: {
    passo1_conexao: string;
    passo2_diagnostico: string;
    passo3_solucao: string;
    passo4_fechamento: string;
  };
}

interface BriefingSPINResultProps {
  result: BriefingSPINResult;
  onBack: () => void;
}

export default function BriefingSPINResultView({
  result,
  onBack,
}: BriefingSPINResultProps) {
  const handleDownloadPDF = () => {
    // TODO: Implement PDF generation
    alert('Funcionalidade de download PDF em desenvolvimento');
  };

  const profileColors = {
    Influente: 'from-yellow-500 to-orange-500',
    Dominante: 'from-red-500 to-rose-600',
    Estável: 'from-green-500 to-emerald-600',
    Analítico: 'from-blue-500 to-indigo-600',
  };

  const profileIcons = {
    Influente: '🌟',
    Dominante: '🎯',
    Estável: '🤝',
    Analítico: '📊',
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="flex items-center gap-2 px-4 py-2 hover:bg-[#DCFCE7] rounded-lg transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
          <span className="font-medium">Voltar</span>
        </button>
        <button
          onClick={handleDownloadPDF}
          className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-primary-500 to-primary-600 text-white rounded-xl hover:from-primary-600 hover:to-primary-700 transition-all shadow-lg shadow-primary-500/40 font-semibold"
        >
          <Download className="w-5 h-5" />
          Baixar PDF
        </button>
      </div>

      {/* Patient Info */}
      <div className="bg-gradient-to-r from-primary-50 dark:from-primary-900/40 to-primary-100 dark:to-primary-800/30 border-2 border-[#DCFCE7] dark:border-[#414749] rounded-xl p-6">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 bg-gradient-to-br from-primary-500 to-primary-600 rounded-lg flex items-center justify-center flex-shrink-0">
            <User className="w-6 h-6 text-white" />
          </div>
          <div className="flex-1">
            <h2 className="text-2xl font-bold text-primary-900 dark:text-primary-100 mb-2">
              {result.patientName}
            </h2>
            <div className="flex flex-wrap gap-4 text-sm text-[#16A34A]">
              {result.patientAge && <span>Idade: {result.patientAge} anos</span>}
              {result.mainComplaint && (
                <span>Queixa: {result.mainComplaint}</span>
              )}
              <span>
                Análise: {new Date(result.createdAt!).toLocaleDateString('pt-BR')}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Behavioral Profile */}
      <div className="bg-white dark:bg-[#2E3334] rounded-xl shadow-lg border border-[#DCFCE7] dark:border-[#414749] p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-purple-600 rounded-lg flex items-center justify-center">
            <Brain className="w-6 h-6 text-white" />
          </div>
          <div>
            <h3 className="text-2xl font-bold text-[#414749]">
              Perfil Comportamental
            </h3>
            <p className="text-sm text-[#6B7A7D]">Análise DISC</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <div
            className={`bg-gradient-to-br ${
              profileColors[result.behavioralProfile.primaryType]
            } rounded-xl p-6 text-white`}
          >
            <div className="text-4xl mb-2">
              {profileIcons[result.behavioralProfile.primaryType]}
            </div>
            <div className="text-sm font-semibold opacity-90 mb-1">
              Perfil Primário
            </div>
            <div className="text-2xl font-bold">
              {result.behavioralProfile.primaryType}
            </div>
          </div>

          {result.behavioralProfile.secondaryType && (
            <div
              className={`bg-gradient-to-br ${
                profileColors[result.behavioralProfile.secondaryType]
              } rounded-xl p-6 text-white opacity-80`}
            >
              <div className="text-4xl mb-2">
                {profileIcons[result.behavioralProfile.secondaryType]}
              </div>
              <div className="text-sm font-semibold opacity-90 mb-1">
                Perfil Secundário
              </div>
              <div className="text-2xl font-bold">
                {result.behavioralProfile.secondaryType}
              </div>
            </div>
          )}
        </div>

        <div className="bg-[#F0FDF4] rounded-lg p-6 mb-4">
          <p className="text-[#414749] leading-relaxed mb-4">
            {result.behavioralProfile.description}
          </p>
          <div className="space-y-2">
            {result.behavioralProfile.characteristics.map((char, index) => (
              <div key={index} className="flex items-start gap-2">
                <CheckCircle className="w-5 h-5 text-purple-600 flex-shrink-0 mt-0.5" />
                <span className="text-sm text-[#414749]">{char}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* SPIN Diagnosis */}
      <div className="bg-white dark:bg-[#2E3334] rounded-xl shadow-lg border border-[#DCFCE7] dark:border-[#414749] p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg flex items-center justify-center">
            <Target className="w-6 h-6 text-white" />
          </div>
          <div>
            <h3 className="text-2xl font-bold text-[#414749]">
              Diagnóstico SPIN
            </h3>
            <p className="text-sm text-[#6B7A7D]">
              Situação • Problema • Implicação • Necessidade
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <SPINCard
            title="Situação"
            content={result.spinDiagnosis.situacao}
            color="blue"
            icon="📋"
          />
          <SPINCard
            title="Problema"
            content={result.spinDiagnosis.problema}
            color="orange"
            icon="⚠️"
          />
          <SPINCard
            title="Implicação"
            content={result.spinDiagnosis.implicacao}
            color="red"
            icon="💥"
          />
          <SPINCard
            title="Necessidade"
            content={result.spinDiagnosis.necessidade}
            color="green"
            icon="✨"
          />
        </div>
      </div>

      {/* Emotional Triggers */}
      <div className="bg-white dark:bg-[#2E3334] rounded-xl shadow-lg border border-[#DCFCE7] dark:border-[#414749] p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 bg-gradient-to-br from-primary-500 to-primary-600 rounded-lg flex items-center justify-center">
            <Heart className="w-6 h-6 text-white" />
          </div>
          <div>
            <h3 className="text-2xl font-bold text-[#414749]">
              Gatilhos Emocionais
            </h3>
            <p className="text-sm text-[#6B7A7D]">
              Motivações, Medos e Palavras-Gatilho
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <h4 className="font-semibold text-green-900 dark:text-green-300 mb-3 flex items-center gap-2">
              <Zap className="w-5 h-5 text-green-600" />
              Motivações
            </h4>
            <div className="space-y-2">
              {result.emotionalTriggers.motivacoes.map((item, index) => (
                <div
                  key={index}
                  className="px-4 py-2 rounded-lg text-sm dark:!bg-[#2E3334] dark:!text-[#DCFCE7] dark:border dark:border-[#414749]"
                  style={{ backgroundColor: `${item.color}20`, color: item.color }}
                >
                  {item.text}
                </div>
              ))}
            </div>
          </div>

          <div>
            <h4 className="font-semibold text-red-900 dark:text-red-300 mb-3 flex items-center gap-2">
              <Zap className="w-5 h-5 text-red-600" />
              Medos
            </h4>
            <div className="space-y-2">
              {result.emotionalTriggers.medos.map((item, index) => (
                <div
                  key={index}
                  className="px-4 py-2 rounded-lg text-sm dark:!bg-[#2E3334] dark:!text-[#DCFCE7] dark:border dark:border-[#414749]"
                  style={{ backgroundColor: `${item.color}20`, color: item.color }}
                >
                  {item.text}
                </div>
              ))}
            </div>
          </div>

          <div>
            <h4 className="font-semibold text-purple-900 dark:text-purple-300 mb-3 flex items-center gap-2">
              <Zap className="w-5 h-5 text-purple-600" />
              Palavras-Gatilho
            </h4>
            <div className="space-y-2">
              {result.emotionalTriggers.palavrasGatilho.map((item, index) => (
                <div
                  key={index}
                  className="px-4 py-2 rounded-lg text-sm dark:!bg-[#2E3334] dark:!text-[#DCFCE7] dark:border dark:border-[#414749]"
                  style={{ backgroundColor: `${item.color}20`, color: item.color }}
                >
                  {item.text}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Closing Strategy */}
      <div className="bg-white dark:bg-[#2E3334] rounded-xl shadow-lg border border-[#DCFCE7] dark:border-[#414749] p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 bg-gradient-to-br from-amber-500 to-orange-600 rounded-lg flex items-center justify-center">
            <TrendingUp className="w-6 h-6 text-white" />
          </div>
          <div>
            <h3 className="text-2xl font-bold text-[#414749]">
              Estratégia de Fechamento
            </h3>
            <p className="text-sm text-[#6B7A7D]">Scripts Personalizados</p>
          </div>
        </div>

        <div className="space-y-4">
          <StrategyCard
            title="💎 Ancoragem de Valor"
            content={result.closingStrategy.ancoramentoValor}
          />
          <StrategyCard
            title="🎯 Oferta Principal"
            content={result.closingStrategy.ofertaPrincipal}
          />
          <StrategyCard
            title="✅ Garantia"
            content={result.closingStrategy.garantia}
          />
          <StrategyCard
            title="⏰ Urgência"
            content={result.closingStrategy.urgencia}
          />
        </div>
      </div>

      {/* Sales Scripts */}
      <div className="bg-white dark:bg-[#2E3334] rounded-xl shadow-lg border border-[#DCFCE7] dark:border-[#414749] p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center">
            <MessageSquare className="w-6 h-6 text-white" />
          </div>
          <div>
            <h3 className="text-2xl font-bold text-[#414749]">
              Scripts de Venda
            </h3>
            <p className="text-sm text-[#6B7A7D]">
              Argumentos Prontos para Uso
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {result.salesScripts.map((script, index) => (
            <div
              key={index}
              className="border-2 border-[#DCFCE7] dark:border-[#414749] rounded-xl p-6 hover:border-purple-300 dark:hover:border-purple-700 transition-colors"
            >
              <h4 className="font-bold text-lg text-[#414749] mb-3 flex items-center gap-2">
                <span className="w-8 h-8 bg-gradient-to-br from-primary-500 to-primary-600 rounded-lg flex items-center justify-center text-white text-sm font-bold">
                  {index + 1}
                </span>
                {script.titulo}
              </h4>
              <p className="text-sm text-[#414749] leading-relaxed whitespace-pre-wrap">
                {script.conteudo}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Conversation Guide */}
      <div className="bg-gradient-to-br from-primary-50 dark:from-primary-900/40 to-primary-100 dark:to-primary-800/30 rounded-xl shadow-lg border-2 border-[#DCFCE7] dark:border-[#414749] p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 bg-gradient-to-br from-primary-500 to-primary-600 rounded-lg flex items-center justify-center">
            <Brain className="w-6 h-6 text-white" />
          </div>
          <div>
            <h3 className="text-2xl font-bold text-primary-900 dark:text-primary-100">
              Plano Guia Completo
            </h3>
            <p className="text-sm text-[#16A34A]">
              Passo a Passo da Consulta
            </p>
          </div>
        </div>

        <div className="space-y-6">
          <GuideStep
            number={1}
            title="Conexão Emocional"
            content={result.conversationGuide.passo1_conexao}
            color="from-blue-500 to-blue-600"
          />
          <GuideStep
            number={2}
            title="Diagnóstico Aprofundado"
            content={result.conversationGuide.passo2_diagnostico}
            color="from-purple-500 to-purple-600"
          />
          <GuideStep
            number={3}
            title="Apresentação da Solução"
            content={result.conversationGuide.passo3_solucao}
            color="from-primary-500 to-primary-600"
          />
          <GuideStep
            number={4}
            title="Fechamento Consultivo"
            content={result.conversationGuide.passo4_fechamento}
            color="from-green-500 to-emerald-600"
          />
        </div>
      </div>
    </div>
  );
}

function SPINCard({
  title,
  content,
  color,
  icon,
}: {
  title: string;
  content: string;
  color: string;
  icon: string;
}) {
  const colors = {
    blue:   'from-blue-50 dark:from-blue-950/40 to-blue-100 dark:to-blue-900/30 border-blue-300 dark:border-blue-800 text-blue-900 dark:text-blue-200',
    orange: 'from-orange-50 dark:from-orange-950/40 to-orange-100 dark:to-orange-900/30 border-orange-300 dark:border-orange-800 text-orange-900 dark:text-orange-200',
    red:    'from-red-50 dark:from-red-950/40 to-red-100 dark:to-red-900/30 border-red-300 dark:border-red-800 text-red-900 dark:text-red-200',
    green:  'from-green-50 dark:from-green-950/40 to-green-100 dark:to-green-900/30 border-green-300 dark:border-green-800 text-green-900 dark:text-green-200',
  };

  return (
    <div className={`bg-gradient-to-br ${colors[color]} border-2 rounded-xl p-6`}>
      <div className="flex items-center gap-2 mb-3">
        <span className="text-2xl">{icon}</span>
        <h4 className="font-bold text-lg">{title}</h4>
      </div>
      <p className="text-sm leading-relaxed whitespace-pre-wrap">{content}</p>
    </div>
  );
}

function StrategyCard({ title, content }: { title: string; content: string }) {
  return (
    <div className="bg-gradient-to-r from-amber-50 dark:from-amber-950/40 to-orange-50 dark:to-orange-900/30 border-2 border-amber-200 dark:border-amber-800 rounded-xl p-6">
      <h4 className="font-bold text-lg text-amber-900 dark:text-amber-200 mb-3">{title}</h4>
      <p className="text-sm text-amber-900 dark:text-amber-200 leading-relaxed whitespace-pre-wrap">
        {content}
      </p>
    </div>
  );
}

function GuideStep({
  number,
  title,
  content,
  color,
}: {
  number: number;
  title: string;
  content: string;
  color: string;
}) {
  return (
    <div className="bg-white dark:bg-[#2E3334] rounded-xl p-6 shadow-md border border-[#DCFCE7] dark:border-[#414749]">
      <div className="flex items-center gap-4 mb-4">
        <div
          className={`w-12 h-12 bg-gradient-to-br ${color} rounded-lg flex items-center justify-center text-white text-xl font-bold shadow-lg`}
        >
          {number}
        </div>
        <h4 className="font-bold text-xl text-[#414749]">{title}</h4>
      </div>
      <p className="text-sm text-[#414749] leading-relaxed whitespace-pre-wrap pl-16">
        {content}
      </p>
    </div>
  );
}
