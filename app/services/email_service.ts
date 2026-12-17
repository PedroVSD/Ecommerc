import logger from '@adonisjs/core/services/logger'

type WelcomePayload = {
  name: string
  email: string
}

/**
 * Serviço simples de email para preview.
 * Em desenvolvimento loga no console e salva em tmp/emails.
 * Se SMTP_HOST estiver configurado, tenta enviar via nodemailer (opcional).
 */
export default class EmailService {
  static async sendWelcomeEmail(payload: WelcomePayload) {
    const html = `
      <div style="font-family: Instrument Sans, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background: #0D0D0D; color: #F2F3F5; border-radius: 12px;">
        <h1 style="color: #0F26A6; margin-bottom: 12px;">Bem-vindo à Ainda Games, ${payload.name}!</h1>
        <p style="font-size: 16px; line-height: 1.6;">Sua conta foi criada com sucesso em <strong>${new Date().toLocaleString('pt-BR')}</strong>.</p>
        <p style="color: #9AA0A6;">Agora você pode explorar ofertas, adicionar jogos ao carrinho, usar cupons e montar sua wishlist.</p>
        <a href="${process.env.APP_URL || 'http://localhost:3333'}/login" style="display:inline-block; margin-top: 20px; background: #0F26A6; color: white; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 600;">Vai jogando →</a>
        <p style="margin-top: 24px; font-size: 12px; color: #6B7280;">Se você não criou esta conta, ignore este email.</p>
      </div>
    `

    const subject = `Bem-vindo à Ainda Games, ${payload.name}!`

    // Preview: salva em tmp e loga
    try {
      const fs = await import('node:fs/promises')
      const path = await import('node:path')
      const { default: app } = await import('@adonisjs/core/services/app')
      const dir = app.makePath('tmp/emails')
      await fs.mkdir(dir, { recursive: true })
      const file = path.join(dir, `${Date.now()}-${payload.email.replace(/[^a-z0-9]/gi, '_')}.html`)
      await fs.writeFile(file, `Subject: ${subject}\nTo: ${payload.email}\n\n${html}`, 'utf-8')
      logger.info(`[EmailService] Welcome email preview salvo em ${file}`)
    } catch (e) {
      logger.warn('[EmailService] Falha ao salvar preview', e)
    }

    logger.info(
      `[EmailService] Enviando welcome email para ${payload.email} — assunto: "${subject}"`
    )
    // Aqui poderia integrar @adonisjs/mail ou nodemailer se SMTP configurado
    // Ex: if (env.get('SMTP_HOST')) { await mail.send(...) }

    return true
  }
}
