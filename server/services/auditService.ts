import { db } from '../db';
import { auditLogs } from '@shared/schema';
import { eq, desc, and, gte, lte } from 'drizzle-orm';

export interface AuditLogEntry {
  userId?: string;
  action: string;
  resource: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, any>;
}

export class AuditService {
  static async logSecurityEvent(entry: AuditLogEntry): Promise<void> {
    try {
      await db.insert(auditLogs).values({
        userId: entry.userId,
        action: entry.action,
        resource: entry.resource,
        ipAddress: entry.ipAddress,
        userAgent: entry.userAgent,
        metadata: {
          additionalData: {
            timestamp: new Date().toISOString(),
            ...entry.metadata
          }
        }
      });

      // Log to console for immediate visibility
      console.log(`[AUDIT-INFO] ${entry.action} on ${entry.resource} - ${entry.metadata?.additionalData?.details || 'No details'}`);
      
      // Check if this is a high-security event that needs immediate attention
      if (this.isHighSecurityEvent(entry)) {
        await this.triggerSecurityAlert(entry);
      }
    } catch (error) {
      console.error('Failed to log audit event:', error);
      // Fallback to console logging
      console.error(`[AUDIT-FALLBACK] ${entry.action} on ${entry.resource} - ${entry.metadata?.additionalData?.details || 'No details'}`);
    }
  }

  static async logAuthenticationEvent(
    userId: string,
    action: 'login' | 'logout' | 'login_failed' | 'password_change' | 'password_reset' | 'mfa_enabled' | 'mfa_disabled',
    success: boolean,
    ipAddress?: string,
    userAgent?: string,
    metadata?: Record<string, any>
  ): Promise<void> {
    const details = success ? 
      `User ${action} successful` : 
      `User ${action} failed`;

    await this.logSecurityEvent({
      userId,
      action,
      resource: 'user_account',
      ipAddress,
      userAgent,
              metadata: {
          additionalData: {
            success,
            details,
            timestamp: new Date().toISOString(),
            ...metadata
          }
        }
    });
  }

  static async logDataAccessEvent(
    userId: string,
    action: 'read' | 'export' | 'search',
    resource: string,
    resourceId?: string,
    ipAddress?: string,
    userAgent?: string,
    metadata?: Record<string, any>
  ): Promise<void> {
    await this.logSecurityEvent({
      userId,
      action,
      resource,
      ipAddress,
      userAgent,
      metadata: {
        additionalData: {
          details: `Data ${action} operation`,
          resourceId,
          timestamp: new Date().toISOString(),
          ...metadata
        }
      }
    });
  }

  static async logDataModificationEvent(
    userId: string,
    action: 'create' | 'update' | 'delete',
    resource: string,
    resourceId?: string,
    ipAddress?: string,
    userAgent?: string,
    metadata?: Record<string, any>
  ): Promise<void> {
    await this.logSecurityEvent({
      userId,
      action,
      resource,
      ipAddress,
      userAgent,
      metadata: {
        additionalData: {
          details: `Data ${action} operation`,
          resourceId,
          timestamp: new Date().toISOString(),
          ...metadata
        }
      }
    });
  }

  static async logSystemEvent(
    action: string,
    resource: string,
    details: string,
    metadata?: Record<string, any>
  ): Promise<void> {
    await this.logSecurityEvent({
      action,
      resource,
      metadata: {
        additionalData: {
          details,
          timestamp: new Date().toISOString(),
          ...metadata
        }
      }
    });
  }

  private static isHighSecurityEvent(entry: AuditLogEntry): boolean {
    const highSecurityActions = [
      'login_failed',
      'unauthorized_access',
      'data_breach',
      'admin_privilege_escalation',
      'suspicious_activity'
    ];
    
    const highSecurityResources = [
      'admin_panel',
      'user_credentials',
      'payment_data',
      'sensitive_files'
    ];
    
    return highSecurityActions.includes(entry.action) || 
           highSecurityResources.includes(entry.resource) ||
           entry.metadata?.additionalData?.success === false;
  }

  private static async triggerSecurityAlert(entry: AuditLogEntry): Promise<void> {
    try {
      // Log critical security events to console with high visibility
      console.error(`🚨 SECURITY ALERT: ${entry.action} on ${entry.resource}`);
      console.error(`Details: ${entry.metadata?.additionalData?.details || 'No details'}`);
      console.error(`User: ${entry.userId || 'Unknown'}`);
      console.error(`IP: ${entry.ipAddress || 'Unknown'}`);
      console.error(`Timestamp: ${entry.metadata?.additionalData?.timestamp || new Date().toISOString()}`);
      
      // TODO: Implement actual alerting system (email, Slack, etc.)
      // For now, we'll just log to console
      
      // Store alert in database for admin review
      await db.insert(auditLogs).values({
        userId: entry.userId,
        action: 'security_alert_triggered',
        resource: 'security_system',
        metadata: {
          additionalData: {
            originalEvent: entry,
            alertTimestamp: new Date().toISOString(),
            alertType: 'automated'
          }
        }
      });
    } catch (error) {
      console.error('Failed to trigger security alert:', error);
    }
  }

  static async getAuditLogs(
    filters?: {
      userId?: string;
      action?: string;
      resource?: string;
      startDate?: Date;
      endDate?: Date;
    },
    limit: number = 100,
    offset: number = 0
  ): Promise<any[]> {
    try {
      const conditions = [];
      
      if (filters?.userId) {
        conditions.push(eq(auditLogs.userId, filters.userId));
      }
      if (filters?.action) {
        conditions.push(eq(auditLogs.action, filters.action));
      }
      if (filters?.resource) {
        conditions.push(eq(auditLogs.resource, filters.resource));
      }
      if (filters?.startDate) {
        conditions.push(gte(auditLogs.createdAt, filters.startDate));
      }
      if (filters?.endDate) {
        conditions.push(lte(auditLogs.createdAt, filters.endDate));
      }

      const whereClause = conditions.length > 0 ? conditions.reduce((acc, condition) => acc && condition) : undefined;
      
      const logs = await db
        .select()
        .from(auditLogs)
        .where(whereClause)
        .orderBy(desc(auditLogs.createdAt))
        .limit(limit)
        .offset(offset);

      return logs;
    } catch (error) {
      console.error('Failed to fetch audit logs:', error);
      return [];
    }
  }

  static async getSecurityEvents(hours: number = 24): Promise<any[]> {
    const startDate = new Date(Date.now() - hours * 60 * 60 * 1000);
    
    return this.getAuditLogs({
      startDate
    });
  }

  static async getFailedAuthenticationAttempts(hours: number = 24): Promise<any[]> {
    const startDate = new Date(Date.now() - hours * 60 * 60 * 1000);
    
    return this.getAuditLogs({
      action: 'login_failed',
      startDate
    });
  }

  static async getDataModificationEvents(
    resource?: string,
    hours: number = 24
  ): Promise<any[]> {
    const startDate = new Date(Date.now() - hours * 60 * 60 * 1000);
    
    return this.getAuditLogs({
      resource,
      startDate
    });
  }
}
