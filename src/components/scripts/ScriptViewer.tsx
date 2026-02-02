import { useState } from 'react';
import {
  Clock,
  Lightbulb,
  MessageCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  ChevronDown,
  ChevronRight,
  Sparkles
} from 'lucide-react';
import type { Script, ScriptSection, ScriptTip } from './scriptsData';
import { getPhaseForStep } from './scriptsData';

interface ScriptViewerProps {
  script: Script;
}

const colorMap = {
  rose: {
    header: 'from-primary-500 to-primary-600',
    step: 'bg-primary-100 text-primary-700 dark:bg-primary-900/50 dark:text-primary-300',
    stepBorder: 'border-primary-300 dark:border-primary-700',
  },
  violet: {
    header: 'from-secondary-500 to-secondary-600',
    step: 'bg-secondary-100 text-secondary-700 dark:bg-secondary-900/50 dark:text-secondary-300',
    stepBorder: 'border-secondary-300 dark:border-secondary-700',
  },
  emerald: {
    header: 'from-primary-600 to-primary-700',
    step: 'bg-primary-100 text-primary-800 dark:bg-primary-900/50 dark:text-primary-300',
    stepBorder: 'border-primary-300 dark:border-primary-700',
  },
};

const phaseColors: Record<string, string> = {
  blue: 'bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300 border-blue-300',
  purple: 'bg-purple-100 text-purple-700 dark:bg-purple-900/50 dark:text-purple-300 border-purple-300',
  amber: 'bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300 border-amber-300',
  emerald: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300 border-emerald-300',
};

function TipIcon({ type }: { type: ScriptTip['type'] }) {
  switch (type) {
    case 'question':
      return <MessageCircle className="w-4 h-4 text-blue-500" />;
    case 'response':
      return <Sparkles className="w-4 h-4 text-purple-500" />;
    case 'warning':
      return <AlertTriangle className="w-4 h-4 text-amber-500" />;
    case 'success':
      return <CheckCircle2 className="w-4 h-4 text-green-500" />;
    case 'info':
    default:
      return <Info className="w-4 h-4 text-neutral-500" />;
  }
}

function TipItem({ tip }: { tip: ScriptTip }) {
  const bgColors = {
    question: 'bg-blue-50 dark:bg-blue-900/20 border-l-4 border-blue-400',
    response: 'bg-purple-50 dark:bg-purple-900/20 border-l-4 border-purple-400',
    warning: 'bg-amber-50 dark:bg-amber-900/20 border-l-4 border-amber-400',
    success: 'bg-green-50 dark:bg-green-900/20 border-l-4 border-green-400',
    info: 'bg-neutral-50 dark:bg-neutral-800 border-l-4 border-neutral-300',
  };

  return (
    <div className={`p-3 rounded-r-lg ${bgColors[tip.type]}`}>
      <div className="flex items-start gap-2">
        <TipIcon type={tip.type} />
        <p className="text-sm text-neutral-700 dark:text-neutral-300 flex-1">
          {tip.text}
        </p>
      </div>
    </div>
  );
}

function SectionContent({ section, scriptId }: { section: ScriptSection; scriptId: string }) {
  const [isExpanded, setIsExpanded] = useState(true);
  const isGuia15 = scriptId === 'guia-15-etapas';
  const phase = isGuia15 ? getPhaseForStep(section.step) : null;

  return (
    <div className="border border-neutral-200 dark:border-neutral-700 rounded-xl overflow-hidden bg-white dark:bg-neutral-800">
      {/* Section Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full px-5 py-4 flex items-center gap-4 hover:bg-neutral-50 dark:hover:bg-neutral-700/50 transition-colors"
      >
        {/* Step Number */}
        <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-lg ${
          phase ? phaseColors[phase.color] : 'bg-primary-100 text-primary-700 dark:bg-primary-900/50 dark:text-primary-300'
        }`}>
          {section.step}
        </div>

        {/* Title & Subtitle */}
        <div className="flex-1 text-left">
          {section.subtitle && (
            <p className={`text-xs font-semibold uppercase tracking-wider mb-1 ${
              phase ? phaseColors[phase.color].replace('bg-', 'text-').split(' ')[0] : 'text-primary-500'
            }`}>
              {section.subtitle}
            </p>
          )}
          <h3 className="font-bold text-neutral-900 dark:text-white">
            {section.title}
          </h3>
        </div>

        {/* Duration Badge */}
        {section.duration && (
          <div className="flex items-center gap-1 px-2 py-1 bg-neutral-100 dark:bg-neutral-700 rounded-full">
            <Clock className="w-3 h-3 text-neutral-500" />
            <span className="text-xs text-neutral-600 dark:text-neutral-400">
              {section.duration}
            </span>
          </div>
        )}

        {/* Expand Icon */}
        {isExpanded ? (
          <ChevronDown className="w-5 h-5 text-neutral-400" />
        ) : (
          <ChevronRight className="w-5 h-5 text-neutral-400" />
        )}
      </button>

      {/* Section Content */}
      {isExpanded && (
        <div className="px-5 pb-5 space-y-4">
          {/* Insight */}
          {section.insight && (
            <div className="flex items-start gap-3 p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
              <Lightbulb className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase mb-1">
                  Insight
                </p>
                <p className="text-sm text-amber-800 dark:text-amber-300">
                  {section.insight}
                </p>
              </div>
            </div>
          )}

          {/* Main Content */}
          {section.content.length > 0 && (
            <div className="space-y-2">
              {section.content.map((text, idx) => (
                <p key={idx} className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
                  {text.startsWith('"') ? (
                    <span className="italic text-neutral-600 dark:text-neutral-400">{text}</span>
                  ) : (
                    text
                  )}
                </p>
              ))}
            </div>
          )}

          {/* Subsections */}
          {section.subsections && section.subsections.length > 0 && (
            <div className="space-y-4">
              {section.subsections.map((sub, idx) => (
                <div key={idx} className="pl-4 border-l-2 border-neutral-200 dark:border-neutral-600">
                  <h4 className="font-semibold text-neutral-800 dark:text-neutral-200 mb-2">
                    {sub.title}
                  </h4>
                  <div className="space-y-2">
                    {sub.content.map((text, textIdx) => (
                      <p key={textIdx} className="text-sm text-neutral-600 dark:text-neutral-400">
                        {text.startsWith('"') ? (
                          <span className="italic bg-neutral-100 dark:bg-neutral-700 px-2 py-1 rounded inline-block">
                            {text}
                          </span>
                        ) : (
                          text
                        )}
                      </p>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Tips */}
          {section.tips && section.tips.length > 0 && (
            <div className="space-y-2 mt-4">
              {section.tips.map((tip, idx) => (
                <TipItem key={idx} tip={tip} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function ScriptViewer({ script }: ScriptViewerProps) {
  const colors = colorMap[script.color];

  return (
    <div className="bg-white dark:bg-neutral-800 rounded-2xl shadow-xl overflow-hidden border border-neutral-200 dark:border-neutral-700">
      {/* Header */}
      <div className={`bg-gradient-to-r ${colors.header} px-6 py-5`}>
        <h2 className="text-xl font-bold text-white mb-1">
          {script.title}
        </h2>
        <p className="text-white/80 text-sm">
          {script.description}
        </p>
      </div>

      {/* Quick Navigation - for 15 steps guide */}
      {script.id === 'guia-15-etapas' && (
        <div className="px-6 py-4 bg-neutral-50 dark:bg-neutral-900/50 border-b border-neutral-200 dark:border-neutral-700">
          <p className="text-xs font-semibold text-neutral-500 uppercase tracking-wider mb-3">
            Navegacao por Fases
          </p>
          <div className="flex flex-wrap gap-2">
            {[
              { phase: 1, name: 'Preparacao', color: 'blue' },
              { phase: 2, name: 'Mapeamento', color: 'purple' },
              { phase: 3, name: 'Direcionamento', color: 'amber' },
              { phase: 4, name: 'Fechamento', color: 'emerald' },
            ].map((p) => (
              <span
                key={p.phase}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border ${phaseColors[p.color]}`}
              >
                Fase {p.phase}: {p.name}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Sections */}
      <div className="p-6 space-y-4">
        {script.sections.map((section) => (
          <SectionContent
            key={section.step}
            section={section}
            scriptId={script.id}
          />
        ))}
      </div>

      {/* Footer - Errors & Tips for 15 steps */}
      {script.id === 'guia-15-etapas' && (
        <div className="px-6 pb-6">
          <div className="grid md:grid-cols-2 gap-4">
            {/* Errors */}
            <div className="p-4 bg-red-50 dark:bg-red-900/20 rounded-xl border border-red-200 dark:border-red-800">
              <h4 className="font-bold text-red-700 dark:text-red-400 mb-3 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5" />
                Erros Fatais - NAO Faca
              </h4>
              <ul className="space-y-2">
                {[
                  'Pular para procedimento sem conexao',
                  'Nao aprofundar dores emocionais',
                  'Apresentar preco antes de quebrar objecoes',
                  'Deixar paciente "pensar melhor"',
                  'Negociar como "Casas Bahia"',
                ].map((error, idx) => (
                  <li key={idx} className="flex items-center gap-2 text-sm text-red-600 dark:text-red-400">
                    <span className="text-red-400">x</span>
                    {error}
                  </li>
                ))}
              </ul>
            </div>

            {/* Success Tips */}
            <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-xl border border-green-200 dark:border-green-800">
              <h4 className="font-bold text-green-700 dark:text-green-400 mb-3 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5" />
                Pontos de Controle
              </h4>
              <ul className="space-y-2">
                {[
                  'Venda 100% emocional, nao racional',
                  'Frequencia sobe/desce (drama/alegria)',
                  'Sempre protocolo, nunca isolado',
                  'Quebre objecoes ANTES do preco',
                  'Voce controla a negociacao',
                ].map((tip, idx) => (
                  <li key={idx} className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400">
                    <CheckCircle2 className="w-3 h-3" />
                    {tip}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
