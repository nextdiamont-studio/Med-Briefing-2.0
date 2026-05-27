"""
Testes de Rotacionamento de Chaves - AssemblyAI
================================================
Cobre:
  1. KeyRotator — logica de round-robin e fallback por erro
  2. TranscriptionService — simulacao de quebra de chave com fallback
  3. Integracao real — transcricao do audio arthur-silva.webm

Executar todos:
    pytest tests/test_key_rotation.py -v

Executar sem o teste real (apenas mocks):
    pytest tests/test_key_rotation.py -v -m "not integration"

Executar apenas o teste real:
    pytest tests/test_key_rotation.py -v -m integration
"""

import os
import pytest
from unittest.mock import AsyncMock, patch

import transcription as tr
from transcription import KeyRotator, TranscriptionService

AUDIO_FILE = r"c:\Users\Ideapad Gaming\Downloads\1779108060900-arthur-silva.webm"


# ============================================
# FIXTURE — reseta o rotador entre testes
# ============================================

@pytest.fixture(autouse=True)
def reset_rotator():
    """Garante que o rotador começa do indice 0 antes de cada teste."""
    original = tr._rotator._index
    tr._rotator._index = 0
    yield
    tr._rotator._index = original


# ============================================
# 1. UNIT TESTS — KeyRotator
# ============================================

class TestKeyRotator:

    def test_round_robin_sequencial(self):
        """Deve percorrer as chaves em ordem e voltar ao inicio."""
        r = KeyRotator(["k1", "k2", "k3", "k4"])
        assert r.next() == "k2"
        assert r.next() == "k3"
        assert r.next() == "k4"
        assert r.next() == "k1"   # volta ao inicio
        assert r.next() == "k2"   # continua ciclo

    def test_uma_unica_chave_sempre_retorna_ela_mesma(self):
        """Com 1 chave, next() sempre retorna a mesma."""
        r = KeyRotator(["k1"])
        assert r.next() == "k1"
        assert r.next() == "k1"

    def test_rotate_on_error_avanca_para_proxima(self):
        """rotate_on_error() deve avancar para a proxima chave."""
        r = KeyRotator(["k1", "k2", "k3"])
        r._index = 0
        resultado = r.rotate_on_error()
        assert resultado == "k2"
        assert r._index == 1

    def test_rotate_on_error_retorna_none_quando_so_ha_uma_chave(self):
        """Com 1 chave, rotate_on_error() volta ao inicio e retorna None."""
        r = KeyRotator(["k1"])
        resultado = r.rotate_on_error()
        assert resultado is None

    def test_current_e_total(self):
        """current e total devem refletir o estado atual."""
        r = KeyRotator(["k1", "k2", "k3", "k4"])
        assert r.total == 4
        assert r.current == "k1"
        assert r.current_index == 1
        r.next()
        assert r.current == "k2"
        assert r.current_index == 2

    def test_nao_aceita_lista_vazia(self):
        """KeyRotator deve falhar com lista vazia."""
        with pytest.raises((ZeroDivisionError, IndexError)):
            r = KeyRotator([])
            r.next()


# ============================================
# 2. MOCK TESTS — Simulacao de quebra de chave
# ============================================

class TestFallbackRotation:

    @pytest.mark.asyncio
    async def test_fallback_chave_1_retorna_402(self):
        """Chave 1 retorna 402 → servico deve usar chave 2 e ter sucesso."""
        service = TranscriptionService()
        chamadas = []

        async def mock_transcribe(key, audio_url, audio_data, on_progress):
            chamadas.append(key)
            if len(chamadas) == 1:
                raise Exception("AssemblyAI submit erro 402: payment required")
            return "Medico: Bom dia.\nPaciente: Bom dia, doutor."

        with patch.object(service, "_transcribe_with_key", side_effect=mock_transcribe):
            resultado = await service.transcribe_audio(audio_url="http://fake/audio.webm")

        assert len(chamadas) == 2, f"Esperado 2 chamadas, got {len(chamadas)}"
        assert chamadas[0] != chamadas[1], "Deveria ter trocado de chave"
        assert "Medico" in resultado
        print(f"\n  [OK] Fallback acionado apos 402 | Chaves usadas: {chamadas}")

    @pytest.mark.asyncio
    async def test_fallback_chaves_1_e_2_retornam_429(self):
        """Chaves 1 e 2 com rate limit → deve usar a chave 3."""
        service = TranscriptionService()
        chamadas = []

        async def mock_transcribe(key, audio_url, audio_data, on_progress):
            chamadas.append(key)
            if len(chamadas) <= 2:
                raise Exception("AssemblyAI submit erro 429: too many requests")
            return "Medico: Boa tarde.\nPaciente: Boa tarde, doutor."

        with patch.object(service, "_transcribe_with_key", side_effect=mock_transcribe):
            resultado = await service.transcribe_audio(audio_url="http://fake/audio.webm")

        assert len(chamadas) == 3, f"Esperado 3 chamadas, got {len(chamadas)}"
        assert len(set(chamadas)) == 3, "Deveria ter usado 3 chaves distintas"
        assert "Medico" in resultado
        print(f"\n  [OK] Fallback duplo | Chaves usadas: {chamadas}")

    @pytest.mark.asyncio
    async def test_todas_chaves_esgotadas_levanta_excecao(self):
        """Todas as 4 chaves com cota zerada → deve lancar excecao clara."""
        service = TranscriptionService()
        chamadas = []

        async def mock_transcribe(key, audio_url, audio_data, on_progress):
            chamadas.append(key)
            raise Exception("AssemblyAI submit erro 402: payment required")

        with patch.object(service, "_transcribe_with_key", side_effect=mock_transcribe):
            with pytest.raises(Exception, match="Todas as chaves"):
                await service.transcribe_audio(audio_url="http://fake/audio.webm")

        assert len(chamadas) == tr._rotator.total, "Deveria ter tentado todas as chaves"
        print(f"\n  [OK] Todas as chaves falharam | Total tentativas: {len(chamadas)}")

    @pytest.mark.asyncio
    async def test_erro_generico_nao_aciona_rotacao(self):
        """Erros que NAO sao 402/429 nao devem acionar o rodizio."""
        service = TranscriptionService()
        chamadas = []

        async def mock_transcribe(key, audio_url, audio_data, on_progress):
            chamadas.append(key)
            raise Exception("connection timeout: servidor indisponivel")

        with patch.object(service, "_transcribe_with_key", side_effect=mock_transcribe):
            with pytest.raises(Exception, match="connection timeout"):
                await service.transcribe_audio(audio_url="http://fake/audio.webm")

        assert len(chamadas) == 1, f"Nao deveria ter rotacionado, mas chamou {len(chamadas)}x"
        print(f"\n  [OK] Erro generico nao acionou rotacao")

    @pytest.mark.asyncio
    async def test_primeira_chave_sucesso_sem_rotacao(self):
        """Se a primeira chave funcionar, nao deve usar as demais."""
        service = TranscriptionService()
        chamadas = []

        async def mock_transcribe(key, audio_url, audio_data, on_progress):
            chamadas.append(key)
            return "Medico: Tudo bem?\nPaciente: Sim, obrigado."

        with patch.object(service, "_transcribe_with_key", side_effect=mock_transcribe):
            resultado = await service.transcribe_audio(audio_url="http://fake/audio.webm")

        assert len(chamadas) == 1, "Nao deveria ter rotacionado com sucesso na primeira"
        assert "Medico" in resultado
        print(f"\n  [OK] Primeira chave funcionou sem acionar rotacao")


# ============================================
# 3. INTEGRATION TEST — Audio real
# ============================================

@pytest.mark.integration
class TestIntegracaoReal:

    @pytest.mark.asyncio
    async def test_transcricao_audio_arthur_silva(self):
        """
        Transcricao real do audio arthur-silva.webm com rotacionamento ativo.
        Usa as chaves reais do .env (nao as fake do conftest).
        """
        import importlib

        # Recarrega o modulo com as chaves reais do .env
        os.environ.pop("ASSEMBLYAI_API_KEY_1", None)
        os.environ.pop("ASSEMBLYAI_API_KEY_2", None)
        os.environ.pop("ASSEMBLYAI_API_KEY_3", None)
        os.environ.pop("ASSEMBLYAI_API_KEY_4", None)
        importlib.reload(tr)

        assert os.path.exists(AUDIO_FILE), f"Audio nao encontrado: {AUDIO_FILE}"

        service = tr.TranscriptionService()

        with open(AUDIO_FILE, "rb") as f:
            audio_data = f.read()

        print(f"\n  Audio: {len(audio_data)/1024/1024:.1f} MB")
        print(f"  Chaves carregadas: {tr._rotator.total}")

        progress_log = []

        def on_progress(current, total, msg):
            progress_log.append(msg)

        resultado = await service.transcribe_audio(
            audio_data=audio_data,
            filename="arthur-silva.webm",
            on_progress=on_progress,
        )

        assert resultado, "Transcricao nao pode ser vazia"
        assert len(resultado) > 500, f"Muito curta: {len(resultado)} chars"
        assert "Medico:" in resultado or "Paciente:" in resultado, "Speakers nao identificados"

        linhas = [l for l in resultado.split("\n") if l.strip()]
        print(f"  Chars: {len(resultado):,}")
        print(f"  Turnos de fala: {len(linhas)}")
        print(f"  Chave usada (#): {tr._rotator.current_index}")
        print(f"  Inicio:\n    {linhas[0]}")
        print(f"  Fim:\n    {linhas[-1]}")
