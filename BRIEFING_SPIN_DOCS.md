# 📋 Documentação - Briefing SPIN (Pré-Consulta)

## ✅ Status da Implementação

### Criado:
1. ✅ **Edge Function** (`supabase/functions/generate-briefing-spin/index.ts`)
   - Integração com Gemini 1.5 Pro
   - Prompt completo baseado no modelo fornecido
   - Geração de JSON estruturado

2. ✅ **Types TypeScript** (`src/lib/types.ts`)
   - Interface `BriefingSpin` completa
   - Todas as 8 seções mapeadas

3. ✅ **Componente de Visualização** (`src/components/briefing-spin/BriefingSpinViewer.tsx`)
   - Componente principal para exibir o briefing
   - 4 primeiras seções implementadas:
     - Perfil Comportamental
     - Diagnóstico SPIN
     - Gatilhos Emocionais
     - Estratégia de Fechamento

---

## 📡 Edge Function - Como Usar

### Endpoint
```
POST /functions/v1/generate-briefing-spin
```

### Request Body
```json
{
  "patientName": "Maria Silva",
  "patientAge": 42,
  "patientConcern": "Bigode chinês marcado e flacidez no rosto",
  "additionalInfo": "Trabalha como executiva"
}
```

### Response
```json
{
  "success": true,
  "data": {
    "perfilComportamental": { ... },
    "diagnosticoSpin": { ... },
    "gatilhosEmocionais": { ... },
    "estrategiaFechamento": { ... },
    "argumentosVenda": { ... },
    "guiaConversa": { ... },
    "estrategiaReativacao": { ... },
    "checklistFinal": { ... }
  }
}
```

---

## 🎯 Estrutura do Briefing Gerado

### 1. Perfil Comportamental
- **Perfil Primário**: Dominante | Influente | Estável | Analítico
- **Perfil Híbrido**: Combinação de perfis
- **Descrição Completa**: Análise detalhada
- **Sinais Identificados**: Linguagem e comportamentos

### 2. Diagnóstico SPIN
Tabela com 4 colunas:
- **Situação**: Contexto atual do paciente
- **Problemas**: Problemas identificados
- **Implicação**: Implicações emocionais
- **Necessidade**: Necessidades de solução

### 3. Gatilhos Emocionais
- **Motivações Profundas**: Texto completo
- **Medos e Dores**: Texto completo
- **Palavras-Gatilho**: Array de palavras-chave

### 4. Estratégia de Fechamento
- **Script de Ancoragem**: Preços e pergunta de fechamento
- **Variações de Resposta**: 4 cenários de objeção

### 5. Argumentos de Venda (6 scripts)
1. Individualização
2. Posicionamento de Resultado
3. Educação sobre Tratamento
4. Antes e Depois
5. Comparação (Barato que sai caro)
6. Apresentação do Protocolo

### 6. Guia de Conversa (4 passos - 45 min)
1. **Passo 1**: Boas-vindas (5 min)
2. **Passo 2**: Aprofundamento da Dor (15 min)
3. **Passo 3**: Solução Personalizada (15 min)
4. **Passo 4**: Fechamento (10 min)

### 7. Estratégia de Reativação
- **Quando Usar**: Critérios
- **Script WhatsApp**: 5 passos
- **Variações**: 3 cenários

### 8. Checklist Final
- Antes da Consulta
- Durante - Conexão
- Durante - Mapeamento
- Durante - Direcionamento
- Durante - Fechamento
- Pós-Consulta

---

## 🎨 Componente de Visualização

### Uso
```tsx
import { BriefingSpinViewer } from './components/briefing-spin/BriefingSpinViewer';

<BriefingSpinViewer briefing={briefingData} />
```

### Características
- ✅ Design responsivo
- ✅ Dark mode
- ✅ Print-friendly
- ✅ Botões de copiar scripts
- ✅ Cores por perfil comportamental
- ✅ Tabela SPIN visual
- ✅ Cards organizados por seção

---

## 🔧 Deploy da Edge Function

### 1. Configurar Gemini API Key
No Supabase Dashboard > Edge Functions > Secrets:
```
GEMINI_API_KEY=sua_chave_aqui
```

### 2. Deploy
```bash
supabase functions deploy generate-briefing-spin
```

### 3. Testar
```bash
curl -X POST https://seu-projeto.supabase.co/functions/v1/generate-briefing-spin \
  -H "Authorization: Bearer SUA_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "patientName": "Maria",
    "patientConcern": "Rugas"
  }'
```

---

## 📱 Integração no Frontend

### Exemplo de Chamada
```typescript
const generateBriefing = async (data: {
  patientName: string;
  patientAge?: number;
  patientConcern: string;
  additionalInfo?: string;
}) => {
  const response = await fetch(
    `${SUPABASE_URL}/functions/v1/generate-briefing-spin`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
      },
      body: JSON.stringify(data),
    }
  );

  const result = await response.json();

  if (result.success) {
    return result.data;
  } else {
    throw new Error(result.error.message);
  }
};
```

---

## 🎯 Próximos Passos (Sugestões)

### Frontend
1. **Completar Componente de Visualização**
   - Adicionar seções restantes (5-8)
   - Implementar funcionalidade de copiar individual
   - Adicionar botão de exportar PDF

2. **Criar Modal de Geração**
   - Formulário para inputs
   - Estado de loading
   - Tratamento de erros
   - Integração com a edge function

3. **Navegação**
   - Criar rota para visualização
   - Adicionar no menu/sidebar
   - Link da página de análises

### Backend
1. **Persistência (Opcional)**
   - Criar tabela `briefings_spin`
   - Salvar briefings gerados
   - Listar histórico

2. **Melhorias na IA**
   - Ajustar temperatura
   - Adicionar exemplos ao prompt
   - Validação de resposta

---

## 📊 Estrutura de Arquivos

```
src/
  lib/
    types.ts                              # Interface BriefingSpin
  components/
    briefing-spin/
      BriefingSpinViewer.tsx             # Componente principal

supabase/
  functions/
    generate-briefing-spin/
      index.ts                            # Edge function
```

---

## ⚠️ Observações Importantes

1. **Tamanho da Resposta**
   - A IA gera ~16.000 tokens
   - Tempo estimado: 10-30 segundos
   - Configurar timeout adequado no frontend

2. **Custos**
   - Gemini 1.5 Pro tem custo por token
   - Monitorar uso no console da Google Cloud
   - Considerar cache para briefings similares

3. **Qualidade**
   - A IA personaliza baseado na queixa
   - Scripts são palavra-por-palavra
   - Usa o nome do paciente em todos os scripts

4. **Frontend Existente**
   - Não foi alterado nenhum componente existente
   - A integração é opcional
   - Funciona independentemente

---

## ✅ Checklist de Implementação

- [x] Edge function criada
- [x] Types TypeScript definidos
- [x] Componente de visualização (parcial)
- [ ] Componente completamente finalizado (seções 5-8)
- [ ] Modal de geração integrado
- [ ] Roteamento configurado
- [ ] Deploy da edge function
- [ ] Testes end-to-end

---

## 🎓 Como o Sistema Funciona

1. **Usuário preenche** formulário com dados do paciente
2. **Frontend chama** edge function
3. **Edge function** monta prompt detalhado
4. **Gemini gera** briefing completo em JSON
5. **Frontend recebe** e valida resposta
6. **Componente renderiza** briefing formatado
7. **Usuário visualiza** e copia scripts necessários
8. **Opcional**: Salvar no banco para histórico

---

**Documentação criada em: Janeiro 2025**
**Versão do Sistema: Med Briefing 2.0**
