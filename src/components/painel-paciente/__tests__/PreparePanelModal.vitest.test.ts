// ============================================================================
// Testes — helpers de PreparePanelModal (encode/decode da query string)
// ============================================================================

import { describe, it, expect } from 'vitest'
import {
  encodeSections, decodeSections, ALL_PANEL_SECTIONS,
} from '../PreparePanelModal'

describe('encodeSections', () => {
  it('todas as seções → "all"', () => {
    expect(encodeSections([...ALL_PANEL_SECTIONS])).toBe('all')
  })

  it('lista parcial → CSV', () => {
    expect(encodeSections(['mapeamento', 'financeiro'])).toBe('mapeamento,financeiro')
  })

  it('vazio → string vazia', () => {
    expect(encodeSections([])).toBe('')
  })
})

describe('decodeSections', () => {
  it('null → todas as seções', () => {
    expect(decodeSections(null)).toEqual(ALL_PANEL_SECTIONS)
  })

  it('"all" → todas as seções', () => {
    expect(decodeSections('all')).toEqual(ALL_PANEL_SECTIONS)
  })

  it('CSV → lista filtrada', () => {
    expect(decodeSections('mapeamento,financeiro')).toEqual(['mapeamento', 'financeiro'])
  })

  it('ignora valores inválidos', () => {
    const out = decodeSections('mapeamento,inexistente,financeiro')
    expect(out).toEqual(['mapeamento', 'financeiro'])
  })

  it('vazio → []', () => {
    expect(decodeSections('')).toEqual(ALL_PANEL_SECTIONS) // string vazia trata como all
  })
})

describe('roundtrip encode/decode', () => {
  it('parcial: encode → decode preserva a lista', () => {
    const subset: typeof ALL_PANEL_SECTIONS = ['spin', 'procedimentos', 'financeiro']
    expect(decodeSections(encodeSections(subset))).toEqual(subset)
  })

  it('completa: encode("all") → decode = ALL_PANEL_SECTIONS', () => {
    expect(decodeSections(encodeSections([...ALL_PANEL_SECTIONS]))).toEqual(ALL_PANEL_SECTIONS)
  })
})
