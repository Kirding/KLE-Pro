import { describe, expect, it } from 'vitest'
import { setLocale, t } from './i18n'

describe('interface translations', () => {
  it('covers the same button and setting labels in every language', () => {
    setLocale('en')
    const english = t('addKey')
    for (const language of ['zh', 'ja', 'ko'] as const) {
      setLocale(language)
      expect(t('addKey')).not.toBe(english)
      expect(t('keyCount', { count: 104 })).toContain('104')
      expect(t('selectionHint', { count: 2 })).toContain('2')
    }
    setLocale('en')
    expect(t('addKey')).toBe('Add key')
  })
})
