import { useState } from 'react';
import { ScrollText, Sparkles } from 'lucide-react';
import { scriptsData } from '../components/scripts/scriptsData';
import { ScriptCard } from '../components/scripts/ScriptCard';
import { ScriptViewer } from '../components/scripts/ScriptViewer';

export default function ScriptsPage() {
  const [selectedScriptId, setSelectedScriptId] = useState<string>(scriptsData[0].id);

  const selectedScript = scriptsData.find((s) => s.id === selectedScriptId) || scriptsData[0];

  return (
    <div className="min-h-screen bg-[#F0F8FA]">
      {/* Header */}
      <div className="bg-white border-b border-[#E0F7FB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-gradient-to-br from-primary-500 to-primary-600 rounded-xl shadow-lg">
              <ScrollText className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-[#414749]">
                Scripts de Atendimento
              </h1>
              <p className="text-[#6B7A7D] mt-1">
                Guias praticos para consultas de alta conversao
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Script Selection Cards */}
        <div className="mb-8">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="w-5 h-5 text-[#1AB4D7]" />
            <h2 className="text-lg font-semibold text-[#414749]">
              Selecione um Script
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {scriptsData.map((script) => (
              <ScriptCard
                key={script.id}
                script={script}
                isSelected={selectedScriptId === script.id}
                onClick={() => setSelectedScriptId(script.id)}
              />
            ))}
          </div>
        </div>

        {/* Selected Script Viewer */}
        <div>
          <ScriptViewer script={selectedScript} />
        </div>
      </div>
    </div>
  );
}
