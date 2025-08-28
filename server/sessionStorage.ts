import { db } from './db';
import { sessions } from '@shared/schema';
import crypto from 'crypto';
import { eq, gt, lt } from 'drizzle-orm';

export class SecureSessionManager {
  private algorithm = 'aes-256-gcm';
  private key: Buffer;
  
  constructor() {
    if (!process.env.ENCRYPTION_KEY) {
      throw new Error('ENCRYPTION_KEY must be set');
    }
    this.key = Buffer.from(process.env.ENCRYPTION_KEY, 'hex');
  }
  
  async createSession(sessionId: string, data: any): Promise<string> {
    const encryptedData = this.encrypt(JSON.stringify(data));
    
    await db.insert(sessions).values({
      id: sessionId,
      userId: data.userId,
      data: encryptedData,
      expiresAt: data.expiresAt || new Date(Date.now() + 3600000) // Use provided expiry or default 1 hour
    });
    
    // Set up cleanup job for expired sessions
    this.scheduleCleanup();
    
    return sessionId;
  }

  // Special method for registration OTP sessions (before user account exists)
  async createRegistrationSession(sessionId: string, data: any): Promise<string> {
    const encryptedData = this.encrypt(JSON.stringify(data));
    
    // Store registration data in memory temporarily since user doesn't exist yet
    // This avoids the UUID constraint issue in the database
    if (!(global as any).registrationSessions) {
      (global as any).registrationSessions = new Map();
    }
    
    (global as any).registrationSessions.set(sessionId, {
      data: encryptedData,
      expiresAt: data.expiresAt || new Date(Date.now() + 10 * 60 * 1000) // 10 minutes for OTP
    });
    
    return sessionId;
  }

  async getRegistrationSession(sessionId: string): Promise<any | null> {
    if (!(global as any).registrationSessions) {
      return null;
    }
    
    const session = (global as any).registrationSessions.get(sessionId);
    if (!session || new Date() > session.expiresAt) {
      if (session) {
        (global as any).registrationSessions.delete(sessionId);
      }
      return null;
    }
    
    return JSON.parse(this.decrypt(session.data));
  }

  async deleteRegistrationSession(sessionId: string): Promise<void> {
    if ((global as any).registrationSessions) {
      (global as any).registrationSessions.delete(sessionId);
    }
  }

  async getAllRegistrationSessions(): Promise<any[]> {
    if (!(global as any).registrationSessions) {
      return [];
    }
    
    const sessions: any[] = [];
    for (const [id, session] of (global as any).registrationSessions.entries()) {
      if (new Date() <= session.expiresAt) {
        sessions.push({
          id,
          ...JSON.parse(this.decrypt(session.data))
        });
      } else {
        // Clean up expired session
        (global as any).registrationSessions.delete(id);
      }
    }
    
    return sessions;
  }
  
  async getSession(sessionId: string): Promise<any | null> {
    const session = await db.select()
      .from(sessions)
      .where(eq(sessions.id, sessionId) && gt(sessions.expiresAt, new Date()));
    
    if (!session[0]) return null;
    
    return JSON.parse(this.decrypt(session[0].data));
  }
  
  async updateSession(sessionId: string, data: any): Promise<void> {
    const encryptedData = this.encrypt(JSON.stringify(data));
    
    await db.update(sessions)
      .set({
        data: encryptedData,
        expiresAt: new Date(Date.now() + 3600000) // Extend by 1 hour
      })
      .where(eq(sessions.id, sessionId));
  }
  
  async deleteSession(sessionId: string): Promise<void> {
    await db.delete(sessions)
      .where(eq(sessions.id, sessionId));
  }
  
  async getAllSessions(): Promise<any[]> {
    const allSessions = await db.select()
      .from(sessions)
      .where(gt(sessions.expiresAt, new Date()));
    
    return allSessions.map(session => ({
      id: session.id,
      expiresAt: session.expiresAt,
      ...JSON.parse(this.decrypt(session.data))
    }));
  }
  
  async refreshSession(sessionId: string): Promise<void> {
    await db.update(sessions)
      .set({
        expiresAt: new Date(Date.now() + 3600000) // Extend by 1 hour
      })
      .where(eq(sessions.id, sessionId));
  }

  async extendSession(sessionId: string, newExpiry: Date): Promise<void> {
    await db.update(sessions)
      .set({
        expiresAt: newExpiry
      })
      .where(eq(sessions.id, sessionId));
  }
  
  private encrypt(text: string): string {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(this.algorithm, this.key, iv);
    
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = (cipher as any).getAuthTag();
    
    return iv.toString('hex') + ':' + authTag.toString('hex') + ':' + encrypted;
  }
  
  private decrypt(encryptedData: string): string {
    const [iv, authTag, encrypted] = encryptedData.split(':');
    const decipher = crypto.createDecipheriv(
      this.algorithm,
      this.key,
      Buffer.from(iv, 'hex')
    );
    
    (decipher as any).setAuthTag(Buffer.from(authTag, 'hex'));
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    
    return decrypted;
  }
  
  private async scheduleCleanup() {
    // Clean up expired sessions every hour
    setInterval(async () => {
      try {
        await db.delete(sessions)
          .where(lt(sessions.expiresAt, new Date()));
      } catch (error) {
        console.error('Session cleanup failed:', error);
      }
    }, 3600000);
  }
}
