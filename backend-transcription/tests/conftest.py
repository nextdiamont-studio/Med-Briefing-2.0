"""
Configuracao global de testes.
Define variaveis de ambiente ANTES de qualquer import dos modulos do projeto.
"""
import os

# Chaves fake para testes unitarios e de mock
os.environ.setdefault("ASSEMBLYAI_API_KEY_1", "fake-key-1")
os.environ.setdefault("ASSEMBLYAI_API_KEY_2", "fake-key-2")
os.environ.setdefault("ASSEMBLYAI_API_KEY_3", "fake-key-3")
os.environ.setdefault("ASSEMBLYAI_API_KEY_4", "fake-key-4")
os.environ.setdefault("DEEPGRAM_API_KEY", "test-deepgram-key-fake")
os.environ.setdefault("GEMINI_API_KEY", "test-gemini-key-fake")
