// Frontend security service - no backend imports needed

export interface SecurityConfig {
  enableAuditLogging: boolean;
  enableInputValidation: boolean;
  enableXSSProtection: boolean;
  enableCSRFProtection: boolean;
  maxRetryAttempts: number;
  sessionTimeout: number;
}

export class FrontendSecurityService {
  private static config: SecurityConfig = {
    enableAuditLogging: true,
    enableInputValidation: true,
    enableXSSProtection: true,
    enableCSRFProtection: true,
    maxRetryAttempts: 3,
    sessionTimeout: 3600000 // 1 hour
  };

  private static retryCounts = new Map<string, number>();
  private static sessionStartTime = Date.now();

  static initialize(config?: Partial<SecurityConfig>): void {
    this.config = { ...this.config, ...config };
    
    // Set up security event listeners
    this.setupSecurityListeners();
    
    // Start session monitoring
    this.startSessionMonitoring();
    
    console.log('🔒 Frontend security service initialized');
  }

  // Input validation and sanitization
  static validateInput(input: string, type: 'text' | 'email' | 'phone' | 'url'): {
    isValid: boolean;
    sanitized: string;
    errors: string[];
  } {
    const errors: string[] = [];
    let sanitized = input.trim();

    // Basic XSS protection
    if (this.config.enableXSSProtection) {
      sanitized = this.sanitizeInput(sanitized);
    }

    // Type-specific validation
    switch (type) {
      case 'email':
        if (!this.isValidEmail(sanitized)) {
          errors.push('Invalid email format');
        }
        break;
      case 'phone':
        if (!this.isValidPhone(sanitized)) {
          errors.push('Invalid phone number format');
        }
        break;
      case 'url':
        if (!this.isValidUrl(sanitized)) {
          errors.push('Invalid URL format');
        }
        break;
      case 'text':
        if (sanitized.length < 1) {
          errors.push('Text cannot be empty');
        }
        if (sanitized.length > 1000) {
          errors.push('Text too long (max 1000 characters)');
        }
        break;
    }

    return {
      isValid: errors.length === 0,
      sanitized,
      errors
    };
  }

  // XSS protection
  private static sanitizeInput(input: string): string {
    return input
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;')
      .replace(/\//g, '&#x2F;')
      .replace(/javascript:/gi, 'javascript&#58;')
      .replace(/vbscript:/gi, 'vbscript&#58;')
      .replace(/onload\s*=/gi, 'onload&#61;')
      .replace(/onerror\s*=/gi, 'onerror&#61;')
      .replace(/onclick\s*=/gi, 'onclick&#61;')
      .replace(/onmouseover\s*=/gi, 'onmouseover&#61;');
  }

  // Validation helpers
  private static isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  private static isValidPhone(phone: string): boolean {
    const phoneRegex = /^[\+]?[1-9][\d]{0,15}$/;
    return phoneRegex.test(phone.replace(/[\s\-\(\)]/g, ''));
  }

  private static isValidUrl(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  // CSRF protection
  static generateCSRFToken(): string {
    const token = crypto.randomUUID();
    sessionStorage.setItem('csrf_token', token);
    return token;
  }

  static validateCSRFToken(token: string): boolean {
    const storedToken = sessionStorage.getItem('csrf_token');
    return token === storedToken;
  }

  // Rate limiting for client-side operations
  static checkRateLimit(operation: string): boolean {
    const now = Date.now();
    const key = `rate_limit_${operation}`;
    const attempts = this.retryCounts.get(key) || 0;
    
    if (attempts >= this.config.maxRetryAttempts) {
      const lastAttempt = sessionStorage.getItem(`last_attempt_${operation}`);
      if (lastAttempt && (now - parseInt(lastAttempt)) < 60000) { // 1 minute cooldown
        return false;
      }
      // Reset after cooldown
      this.retryCounts.set(key, 0);
    }
    
    this.retryCounts.set(key, attempts + 1);
    sessionStorage.setItem(`last_attempt_${operation}`, now.toString());
    return true;
  }

  // Session security
  private static startSessionMonitoring(): void {
    setInterval(() => {
      const elapsed = Date.now() - this.sessionStartTime;
      if (elapsed > this.config.sessionTimeout) {
        this.handleSessionTimeout();
      }
    }, 60000); // Check every minute
  }

  private static handleSessionTimeout(): void {
    console.warn('⚠️ Session timeout detected');
    
    // Clear sensitive data
    sessionStorage.clear();
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminUser');
    
    // Redirect to login
    window.location.href = '/admin/login';
  }

  // Security event logging
  static logSecurityEvent(
    event: string,
    details: any,
    severity: 'low' | 'medium' | 'high' | 'critical' = 'low'
  ): void {
    if (!this.config.enableAuditLogging) return;

    try {
      // Log to console
      const timestamp = new Date().toISOString();
      console.log(`[SECURITY-${severity.toUpperCase()}] ${timestamp}: ${event}`, details);

      // Store in session storage for debugging
      const events = JSON.parse(sessionStorage.getItem('security_events') || '[]');
      events.push({
        timestamp,
        event,
        details,
        severity,
        userAgent: navigator.userAgent,
        url: window.location.href
      });
      
      // Keep only last 50 events
      if (events.length > 50) {
        events.splice(0, events.length - 50);
      }
      
      sessionStorage.setItem('security_events', JSON.stringify(events));

      // Send to backend if available
      this.sendSecurityEventToBackend(event, details, severity);
    } catch (error) {
      console.error('Failed to log security event:', error);
    }
  }

  private static async sendSecurityEventToBackend(
    event: string,
    details: any,
    severity: string
  ): Promise<void> {
    try {
      // This would integrate with your backend audit service
      // For now, we'll just log it
      console.log('📡 Security event sent to backend:', { event, details, severity });
    } catch (error) {
      console.error('Failed to send security event to backend:', error);
    }
  }

  // Security event listeners
  private static setupSecurityListeners(): void {
    // Monitor for suspicious activities
    this.monitorFormSubmissions();
    this.monitorNavigation();
    this.monitorStorageAccess();
    this.monitorNetworkRequests();
  }

  private static monitorFormSubmissions(): void {
    document.addEventListener('submit', (event) => {
      const target = event.target as HTMLFormElement;
      if (target) {
        this.logSecurityEvent('form_submission', {
          action: target.action,
          method: target.method,
          formId: target.id || 'unknown'
        });
      }
    });
  }

  private static monitorNavigation(): void {
    let lastUrl = window.location.href;
    
    const observer = new MutationObserver(() => {
      if (window.location.href !== lastUrl) {
        this.logSecurityEvent('navigation_change', {
          from: lastUrl,
          to: window.location.href
        });
        lastUrl = window.location.href;
      }
    });
    
    observer.observe(document.body, { childList: true, subtree: true });
  }

  private static monitorStorageAccess(): void {
    // Monitor localStorage access
    const originalSetItem = localStorage.setItem;
    const originalGetItem = localStorage.getItem;
    
    localStorage.setItem = function(key: string, value: string) {
      FrontendSecurityService.logSecurityEvent('localStorage_write', { key, valueLength: value.length });
      return originalSetItem.call(localStorage, key, value);
    };
    
    localStorage.getItem = function(key: string) {
      FrontendSecurityService.logSecurityEvent('localStorage_read', { key });
      return originalGetItem.call(localStorage, key);
    };
  }

  private static monitorNetworkRequests(): void {
    // Monitor fetch requests
    const originalFetch = window.fetch;
    
    window.fetch = function(input: RequestInfo | URL, init?: RequestInit) {
      const url = typeof input === 'string' ? input : input.toString();
      
      FrontendSecurityService.logSecurityEvent('network_request', {
        url,
        method: init?.method || 'GET',
        timestamp: new Date().toISOString()
      });
      
      // Call the original fetch with proper context
      return originalFetch.call(window, input, init);
    };
  }

  // Utility methods
  static getSecurityConfig(): SecurityConfig {
    return { ...this.config };
  }

  static updateSecurityConfig(updates: Partial<SecurityConfig>): void {
    this.config = { ...this.config, ...updates };
    console.log('🔒 Security configuration updated:', this.config);
  }

  static getSecurityEvents(): any[] {
    try {
      return JSON.parse(sessionStorage.getItem('security_events') || '[]');
    } catch {
      return [];
    }
  }

  static clearSecurityEvents(): void {
    sessionStorage.removeItem('security_events');
  }

  // Security health check
  static async performSecurityHealthCheck(): Promise<{
    status: 'healthy' | 'warning' | 'critical';
    issues: string[];
    recommendations: string[];
  }> {
    const issues: string[] = [];
    const recommendations: string[] = [];

    // Check session health
    const sessionAge = Date.now() - this.sessionStartTime;
    if (sessionAge > this.config.sessionTimeout * 0.8) {
      issues.push('Session approaching timeout');
      recommendations.push('Consider refreshing the session');
    }

    // Check for suspicious patterns
    const events = this.getSecurityEvents();
    const recentEvents = events.filter(e => 
      Date.now() - new Date(e.timestamp).getTime() < 300000 // Last 5 minutes
    );

    if (recentEvents.length > 10) {
      issues.push('High number of security events');
      recommendations.push('Review recent activities for suspicious behavior');
    }

    // Check for failed operations
    const failedOperations = recentEvents.filter(e => e.severity === 'high' || e.severity === 'critical');
    if (failedOperations.length > 0) {
      issues.push('Critical security events detected');
      recommendations.push('Immediate review required');
    }

    let status: 'healthy' | 'warning' | 'critical' = 'healthy';
    if (issues.some(i => i.includes('Critical'))) {
      status = 'critical';
    } else if (issues.length > 0) {
      status = 'warning';
    }

    return { status, issues, recommendations };
  }
}

// Export default instance
export const securityService = FrontendSecurityService;

// Initialize security service when module loads
if (typeof window !== 'undefined') {
  FrontendSecurityService.initialize();
}
