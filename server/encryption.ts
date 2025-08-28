import crypto from 'crypto';

export class DataEncryption {
  private algorithm = 'aes-256-gcm';
  private key: Buffer;
  
  constructor() {
    if (!process.env.ENCRYPTION_KEY) {
      throw new Error('ENCRYPTION_KEY must be set');
    }
    this.key = Buffer.from(process.env.ENCRYPTION_KEY, 'hex');
  }
  
  encryptPII(data: {
    email?: string;
    phone?: string;
    name?: string;
  }): any {
    const encrypted: any = {};
    
    if (data.email) {
      encrypted.email = this.encryptField(data.email);
      encrypted.emailHash = this.hash(data.email.toLowerCase());
    }
    
    if (data.phone) {
      encrypted.phone = this.encryptField(data.phone);
      encrypted.phoneHash = this.hash(data.phone);
    }
    
    if (data.name) {
      encrypted.name = this.encryptField(data.name);
    }
    
    return encrypted;
  }
  
  decryptPII(encryptedData: any): {
    email?: string;
    phone?: string;
    name?: string;
  } {
    const decrypted: any = {};
    
    if (encryptedData.email) {
      decrypted.email = this.decryptField(encryptedData.email);
    }
    
    if (encryptedData.phone) {
      decrypted.phone = this.decryptField(encryptedData.phone);
    }
    
    if (encryptedData.name) {
      decrypted.name = this.decryptField(encryptedData.name);
    }
    
    return decrypted;
  }
  
  encryptField(text: string): string {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv(this.algorithm, this.key, iv);
    
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag();
    
    return JSON.stringify({
      iv: iv.toString('hex'),
      authTag: authTag.toString('hex'),
      encrypted
    });
  }
  
  decryptField(encryptedData: string): string {
    try {
      const { iv, authTag, encrypted } = JSON.parse(encryptedData);
      const decipher = crypto.createDecipheriv(
        this.algorithm,
        this.key,
        Buffer.from(iv, 'hex')
      );
      
      decipher.setAuthTag(Buffer.from(authTag, 'hex'));
      let decrypted = decipher.update(encrypted, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      
      return decrypted;
    } catch (error) {
      console.error('Decryption failed:', error);
      throw new Error('Failed to decrypt field');
    }
  }
  
  hash(text: string): string {
    if (!process.env.HASH_SALT) {
      throw new Error('HASH_SALT must be set');
    }
    return crypto
      .createHash('sha256')
      .update(text + process.env.HASH_SALT)
      .digest('hex');
  }
  
  // Utility method to check if a hash matches
  verifyHash(text: string, hash: string): boolean {
    return this.hash(text) === hash;
  }
  
  // Generate a new encryption key (for setup)
  static generateKey(): string {
    return crypto.randomBytes(32).toString('hex');
  }
  
  // Generate a new hash salt (for setup)
  static generateSalt(): string {
    return crypto.randomBytes(32).toString('hex');
  }
}
