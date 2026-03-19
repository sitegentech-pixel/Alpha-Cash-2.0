'use client'

import { useState } from 'react'
import { Check, Copy, Heart } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'

const PIX_KEY = '593c1f93-653f-48d9-bee3-3f9cb0e2a0c5'

interface PixDonateCardProps {
  variant?: 'landing' | 'inline'
}

export function PixDonateCard({ variant = 'inline' }: PixDonateCardProps) {
  const [copied, setCopied] = useState(false)

  function copyKey() {
    navigator.clipboard.writeText(PIX_KEY)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (variant === 'landing') {
    return (
      <div className="pix-card">
        <div className="pix-card-header">
          <Heart size={18} fill="currentColor" />
          Apoie o projeto
        </div>

        <div className="pix-qr-wrap">
          <QRCodeSVG
            value={PIX_KEY}
            size={176}
            fgColor="#4f46e5"
            bgColor="transparent"
            level="M"
          />
        </div>

        <div style={{ width: '100%' }}>
          <p className="pix-copy-label">ou copie a chave PIX</p>
          <div className="pix-key-row">
            <span className="pix-key-text">{PIX_KEY}</span>
            <button
              onClick={copyKey}
              className={`pix-copy-btn${copied ? ' copied' : ''}`}
              aria-label="Copiar chave PIX"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? 'Copiado!' : 'Copiar'}
            </button>
          </div>
        </div>

        <p className="pix-footer-note">
          Qualquer valor ajuda a manter o Alpha Cash gratuito ❤️
        </p>
      </div>
    )
  }

  // Inline (dashboard)
  return (
    <div className="pix-inline">
      <span className="pix-inline-label">
        <Heart size={15} fill="currentColor" />
        Gostou? Apoie com PIX
      </span>
      <button
        onClick={copyKey}
        className={`pix-inline-btn${copied ? ' copied' : ''}`}
        aria-label="Copiar chave PIX"
      >
        {copied ? <Check size={13} /> : <Copy size={13} />}
        {copied ? 'Copiado!' : 'Copiar chave'}
      </button>
    </div>
  )
}
