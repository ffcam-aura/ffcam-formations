import nodemailer from 'nodemailer';
import { env } from '@/env';
import { logger } from '@/lib/logger';

interface EmailOptions {
    to: string | string[];
    subject: string;
    html: string;
}

export class EmailService {
    private static transporter = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        // 465 : TLS dès la connexion. Autres ports (587) : STARTTLS obligatoire,
        // sinon nodemailer enverrait l'AUTH en clair si le serveur n'annonce pas STARTTLS.
        secure: env.SMTP_PORT === 465,
        requireTLS: env.SMTP_PORT !== 465,
        auth: {
            user: env.SMTP_USER,
            pass: env.SMTP_PASSWORD,
        },
        // Sans timeout, un serveur SMTP qui ne répond plus bloque l'envoi jusqu'à la limite de la fonction
        connectionTimeout: 15_000,
        greetingTimeout: 10_000,
        socketTimeout: 30_000,
    });
    
    static async sendEmail({ to, subject, html }: EmailOptions): Promise<void> {
        const changedSubject = env.VERCEL_ENV === 'production' ? subject : `[DEV] ${subject}`;
        const mailOptions = {
            from: `${env.EMAIL_SENDER_NAME} <${env.EMAIL_FROM}>`,
            to: to,
            subject: changedSubject,
            html: html,
          };
      
          try {
            await this.transporter.sendMail(mailOptions);
            // Adresse dans le contexte (anonymisé par le logger avant Sentry), jamais dans le message
            logger.info('Email sent', {
                subject: mailOptions.subject,
                email: Array.isArray(to) ? to.join(', ') : to
            });
          } catch (error) {
            logger.error('Failed to send email', error, {
                subject: mailOptions.subject,
                email: Array.isArray(to) ? to.join(', ') : to
            });
            throw error;
          }
      
    }
}