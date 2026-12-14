import { describe, it, expect, vi, beforeEach } from 'vitest';

// Use vi.hoisted to create mock function before mock is hoisted
const { mockSendMail, mockCreateTransport } = vi.hoisted(() => {
  const mockSendMail = vi.fn();
  return { mockSendMail, mockCreateTransport: vi.fn(() => ({ sendMail: mockSendMail })) };
});

// Mock nodemailer before importing EmailService
vi.mock('nodemailer', () => {
  return {
    default: {
      createTransport: mockCreateTransport,
    },
  };
});

vi.mock('@/env', () => ({
  env: {
    SMTP_HOST: 'smtp.test.com',
    SMTP_PORT: 587,
    SMTP_USER: 'user@test.com',
    SMTP_PASSWORD: 'password123',
    EMAIL_FROM: 'noreply@test.com',
    EMAIL_SENDER_NAME: 'FFCAM Test',
    VERCEL_ENV: 'production',
  },
}));

vi.mock('@/lib/logger', () => ({
  logger: {
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
  },
}));

// Import after mocks
import { EmailService } from './email.service';
import { logger } from '@/lib/logger';

describe('EmailService : transport SMTP', () => {
  it('borne la durée des connexions SMTP', () => {
    // Sans timeout, un serveur SMTP qui ne répond plus bloque l'envoi jusqu'à la limite de la fonction
    const options = (mockCreateTransport.mock.calls as unknown as Array<[Record<string, number>]>)[0][0];
    for (const cle of ['connectionTimeout', 'greetingTimeout', 'socketTimeout']) {
      expect(options[cle]).toBeGreaterThan(0);
      expect(options[cle]).toBeLessThanOrEqual(60_000);
    }
  });
});

describe('EmailService : TLS du transport SMTP', () => {
  it('impose STARTTLS sur le port 587 (pas de repli en clair)', () => {
    const options = (mockCreateTransport.mock.calls as unknown as Array<[Record<string, unknown>]>)[0][0];
    expect(options.secure).toBe(false);
    expect(options.requireTLS).toBe(true);
  });

  it('utilise le TLS implicite sur le port 465', async () => {
    vi.resetModules();
    const createTransport = vi.fn(() => ({ sendMail: vi.fn() }));
    vi.doMock('nodemailer', () => ({ default: { createTransport } }));
    vi.doMock('@/env', () => ({
      env: {
        SMTP_HOST: 'smtp.test.com',
        SMTP_PORT: 465,
        SMTP_USER: 'user@test.com',
        SMTP_PASSWORD: 'password123',
        EMAIL_FROM: 'noreply@test.com',
        EMAIL_SENDER_NAME: 'FFCAM Test',
        VERCEL_ENV: 'production',
      },
    }));

    await import('./email.service');

    const options = (createTransport.mock.calls as unknown as Array<[Record<string, unknown>]>)[0][0];
    expect(options.secure).toBe(true);
    expect(options.requireTLS).toBe(false);

    vi.doUnmock('nodemailer');
    vi.doUnmock('@/env');
    vi.resetModules();
  });
});

describe('EmailService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSendMail.mockReset();
  });

  describe('sendEmail', () => {
    it('should send email with correct parameters', async () => {
      mockSendMail.mockResolvedValue({ messageId: 'test-id' });

      await EmailService.sendEmail({
        to: 'recipient@test.com',
        subject: 'Test Subject',
        html: '<p>Test content</p>',
      });

      expect(mockSendMail).toHaveBeenCalledWith({
        from: 'FFCAM Test <noreply@test.com>',
        to: 'recipient@test.com',
        subject: 'Test Subject',
        html: '<p>Test content</p>',
      });
    });

    it('should log success after sending', async () => {
      mockSendMail.mockResolvedValue({ messageId: 'test-id' });

      await EmailService.sendEmail({
        to: 'recipient@test.com',
        subject: 'Test Subject',
        html: '<p>Content</p>',
      });

      // L'adresse va dans le contexte, que le logger anonymise avant Sentry, jamais dans le message
      expect(logger.info).toHaveBeenCalledWith(
        'Email sent',
        { subject: 'Test Subject', email: 'recipient@test.com' }
      );
    });

    it('should handle array of recipients', async () => {
      mockSendMail.mockResolvedValue({ messageId: 'test-id' });

      await EmailService.sendEmail({
        to: ['user1@test.com', 'user2@test.com'],
        subject: 'Bulk Test',
        html: '<p>Content</p>',
      });

      expect(mockSendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          to: ['user1@test.com', 'user2@test.com'],
        })
      );

      expect(logger.info).toHaveBeenCalledWith(
        'Email sent',
        expect.objectContaining({ email: 'user1@test.com, user2@test.com' })
      );
    });

    it('should throw and log error on failure', async () => {
      const error = new Error('SMTP connection failed');
      mockSendMail.mockRejectedValue(error);

      await expect(
        EmailService.sendEmail({
          to: 'recipient@test.com',
          subject: 'Test',
          html: '<p>Content</p>',
        })
      ).rejects.toThrow('SMTP connection failed');

      expect(logger.error).toHaveBeenCalledWith(
        'Failed to send email',
        error,
        { subject: 'Test', email: 'recipient@test.com' }
      );
    });
  });
});

describe('EmailService in development', () => {
  beforeEach(() => {
    vi.resetModules();
    mockSendMail.mockReset();
  });

  it('should prefix subject with [DEV] in non-production', async () => {
    // Re-mock with development environment
    vi.doMock('@/env', () => ({
      env: {
        SMTP_HOST: 'smtp.test.com',
        SMTP_PORT: 587,
        SMTP_USER: 'user@test.com',
        SMTP_PASSWORD: 'password123',
        EMAIL_FROM: 'noreply@test.com',
        EMAIL_SENDER_NAME: 'FFCAM Test',
        VERCEL_ENV: 'development',
      },
    }));

    vi.doMock('nodemailer', () => ({
      default: {
        createTransport: () => ({
          sendMail: mockSendMail,
        }),
      },
    }));

    mockSendMail.mockResolvedValue({ messageId: 'test-id' });

    const { EmailService: EmailServiceDev } = await import('./email.service');

    await EmailServiceDev.sendEmail({
      to: 'recipient@test.com',
      subject: 'Test Subject',
      html: '<p>Content</p>',
    });

    expect(mockSendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: '[DEV] Test Subject',
      })
    );
  });
});
