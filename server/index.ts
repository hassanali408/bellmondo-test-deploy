import 'dotenv/config';
import express, { type Request, Response, NextFunction } from "express";
import cors from 'cors';
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { 
  securityHeaders, 
  generalRateLimit, 
  corsOptions, 
  trustProxy, 
  httpsRedirect,
  requestLimits,
  extractIP,
  sanitizeRequest,
  validateInput
} from "./middleware/security";
import { SecureSessionManager } from "./sessionStorage";

// Extend Request interface to include session
declare global {
  namespace Express {
    interface Request {
      session?: any;
    }
  }
}

const app = express();

// Trust proxy for accurate IP addresses
app.set('trust proxy', 1);

// Security middleware - order matters!
app.use(trustProxy);
app.use(extractIP);
app.use(securityHeaders);
app.use(cors(corsOptions));
app.use(generalRateLimit);
app.use(sanitizeRequest);
app.use(validateInput);
app.use(express.json(requestLimits.json));
app.use(express.urlencoded(requestLimits.urlencoded));

// Initialize secure session manager
const sessionManager = new SecureSessionManager();

// Session middleware
app.use(async (req, res, next) => {
  const sessionId = req.headers['x-session-id'] as string;
  if (sessionId) {
    try {
      req.session = await sessionManager.getSession(sessionId);
    } catch (error) {
      console.error('Session retrieval failed:', error);
    }
  }
  next();
});

// HTTPS redirect in production
if (process.env.NODE_ENV === 'production') {
  app.use(httpsRedirect);
}

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  const server = await registerRoutes(app);

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    res.status(status).json({ message });
    throw err;
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || '5000', 10);
  server.listen({
    port,
    host: "localhost",
  }, () => {
    log(`serving on port ${port}`);
  });
})();
