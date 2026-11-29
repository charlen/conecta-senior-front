import { useEffect, useState } from 'react'
import { LegalPageTemplate } from '../components/templates/LegalPageTemplate'
import { privacyPolicy, privacyPolicyFor } from '../content/legal'
import { interviewApi, retentionText } from '../services/interviewApi'

export default function PrivacidadePage() {
  // The voice interview retention is configurable (CS-1063): the text follows GET /interview/limits.
  const [doc, setDoc] = useState(privacyPolicy)
  useEffect(() => {
    let ativo = true
    void interviewApi.limits().then(l => {
      if (ativo) setDoc(privacyPolicyFor(l.transcript_retention_days > 0 ? retentionText(l.transcript_retention_days) : ''))
    })
    return () => {
      ativo = false
    }
  }, [])
  return <LegalPageTemplate document={doc} />
}
