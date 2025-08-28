import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { Request, Response, NextFunction } from 'express';
// Simple HTML sanitization function (fallback when DOMPurify is not available)
function sanitizeHtml(input: string): string {
  if (!input || typeof input !== 'string') return input;
  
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

// Security headers
export const securityHeaders = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: [
        "'self'",
        "'unsafe-inline'", // Required for development, consider removing in production
        "https://cdn.jsdelivr.net",
        "https://replit.com",
        "https://unpkg.com"
      ],
      styleSrc: [
        "'self'",
        "'unsafe-inline'", // Required for Tailwind CSS
        "https://fonts.googleapis.com",
        "https://cdn.jsdelivr.net"
      ],
      fontSrc: [
        "'self'",
        "https://fonts.gstatic.com",
        "https://cdn.jsdelivr.net"
      ],
      imgSrc: [
        "'self'",
        "data:",
        "https:",
        "blob:"
      ],
      connectSrc: [
        "'self'",
        "wss:",
        "ws:",
        "https:",
        "http://localhost:5000",
        "http://localhost:5001",
        "https://api.openai.com",
        "https://api.elevenlabs.io"
      ],
      frameSrc: ["'none'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'", "https:"],
      workerSrc: ["'self'", "blob:"],
      manifestSrc: ["'self'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
      upgradeInsecureRequests: process.env.NODE_ENV === 'production' ? [] : null
    },
    reportOnly: false
  },
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  },
  noSniff: true,
  xssFilter: true,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  crossOriginEmbedderPolicy: false, // Disable for development
  crossOriginOpenerPolicy: { policy: 'same-origin' },
  crossOriginResourcePolicy: { policy: 'cross-origin' }
});

// Rate limiting configurations
export const generalRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: process.env.NODE_ENV === 'production' ? 100 : 1000, // Higher limit for development
  message: 'Too many requests from this IP',
  standardHeaders: true,
  legacyHeaders: false,
});

export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // limit each IP to 5 auth attempts per windowMs
  message: 'Too many authentication attempts',
  skipSuccessfulRequests: true,
});

export const otpRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3, // limit each IP to 3 OTP requests per hour
  message: 'Too many verification attempts',
});

export const apiRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 200, // limit each IP to 200 API requests per windowMs
  message: 'Too many API requests from this IP',
  standardHeaders: true,
  legacyHeaders: false,
});

// CORS configuration for production
export const corsOptions = {
  origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:5000', 'https://localhost:5001'],
  credentials: true,
  optionsSuccessStatus: 200,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Session-Id', 'X-Requested-With'],
  exposedHeaders: ['X-Total-Count']
};

// Trust proxy middleware for accurate IP addresses
export const trustProxy = (req: Request, res: Response, next: NextFunction) => {
  // Note: trust proxy is set at app level, not request level
  next();
};

// HTTPS redirect in production
export const httpsRedirect = (req: Request, res: Response, next: NextFunction) => {
  if (process.env.NODE_ENV === 'production' && req.header('x-forwarded-proto') !== 'https') {
    return res.redirect(`https://${req.header('host')}${req.url}`);
  }
  next();
};

// Request size limits
export const requestLimits = {
  json: { limit: '10mb' },
  urlencoded: { extended: true, limit: '10mb' }
};

// IP address extraction middleware
export const extractIP = (req: Request, res: Response, next: NextFunction) => {
  req.realIP = req.ip || 
               (req.socket as any)?.remoteAddress || 
               (req.connection as any)?.remoteAddress;
  next();
};

// Request sanitization middleware to prevent XSS attacks
export const sanitizeRequest = (req: Request, res: Response, next: NextFunction) => {
  try {
    // Sanitize query parameters
    if (req.query) {
      Object.keys(req.query).forEach(key => {
        if (typeof req.query[key] === 'string') {
          req.query[key] = sanitizeHtml(req.query[key] as string);
        }
      });
    }

    // Sanitize body parameters
    if (req.body && typeof req.body === 'object') {
      sanitizeObject(req.body);
    }

    // Sanitize URL parameters
    if (req.params) {
      Object.keys(req.params).forEach(key => {
        if (typeof req.params[key] === 'string') {
          req.params[key] = sanitizeHtml(req.params[key]);
        }
      });
    }

    next();
  } catch (error) {
    console.error('Request sanitization failed:', error);
    // Continue with unsanitized request rather than blocking
    next();
  }
};

// Recursively sanitize nested objects
function sanitizeObject(obj: any): void {
  if (obj && typeof obj === 'object') {
    Object.keys(obj).forEach(key => {
      if (typeof obj[key] === 'string') {
        // Sanitize string values
        obj[key] = sanitizeHtml(obj[key]);
      } else if (Array.isArray(obj[key])) {
        // Sanitize array elements
        obj[key].forEach((item: any) => {
                  if (typeof item === 'string') {
          item = sanitizeHtml(item);
        } else if (typeof item === 'object') {
            sanitizeObject(item);
          }
        });
      } else if (typeof obj[key] === 'object') {
        // Recursively sanitize nested objects
        sanitizeObject(obj[key]);
      }
    });
  }
}

// Input validation middleware
export const validateInput = (req: Request, res: Response, next: NextFunction) => {
  try {
    // Check for suspicious patterns in request
    const suspiciousPatterns = [
      /<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi,
      /javascript:/gi,
      /vbscript:/gi,
      /onload\s*=/gi,
      /onerror\s*=/gi,
      /onclick\s*=/gi,
      /onmouseover\s*=/gi,
      /<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi,
      /<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi,
      /<embed\b[^<]*(?:(?!<\/embed>)<[^<]*)*<\/embed>/gi
    ];

    const requestString = JSON.stringify({
      query: req.query,
      body: req.body,
      params: req.params,
      headers: req.headers
    });

    for (const pattern of suspiciousPatterns) {
      if (pattern.test(requestString)) {
        console.warn(`Suspicious input detected from IP: ${req.realIP || req.ip}`);
        return res.status(400).json({
          error: 'Invalid input detected',
          message: 'Request contains potentially malicious content'
        });
      }
    }

    next();
  } catch (error) {
    console.error('Input validation failed:', error);
    next();
  }
};

// Extend Request interface to include realIP
declare global {
  namespace Express {
    interface Request {
      realIP?: string;
    }
  }
}
