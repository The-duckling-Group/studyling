// Aussprache über die im Browser eingebaute Sprachausgabe (Web Speech API).
// Kein externer Dienst, keine Kosten, funktioniert offline.

const LANGUAGE_TAGS: Record<string, string> = {
  Spanisch: 'es-ES',
  Französisch: 'fr-FR',
  Englisch: 'en-GB',
  Türkisch: 'tr-TR',
  Japanisch: 'ja-JP',
  Deutsch: 'de-DE',
}

/** BCP-47-Sprachkürzel zu einem Kursnamen, z. B. „Japanisch“ → „ja-JP“. */
export function languageTag(language: string): string {
  return LANGUAGE_TAGS[language] ?? 'de-DE'
}

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'
}

/** Liest `text` in der Kurs-Sprache vor. Gibt false zurück, wenn der Browser das nicht kann. */
export function speak(text: string, language: string): boolean {
  if (!isSpeechSupported() || !text.trim()) return false
  const synth = window.speechSynthesis
  synth.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = languageTag(language)
  utterance.rate = 0.92
  const wanted = utterance.lang.slice(0, 2).toLowerCase()
  const voice = synth.getVoices().find((entry) => entry.lang.replace('_', '-').toLowerCase().startsWith(wanted))
  if (voice) utterance.voice = voice
  synth.speak(utterance)
  return true
}
