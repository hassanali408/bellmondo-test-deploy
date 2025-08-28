import { Request, Response, NextFunction } from 'express';

export const blockCrawlers = (req: Request, res: Response, next: NextFunction) => {
  const userAgent = req.headers['user-agent']?.toLowerCase() || '';
  const blockedBots = [
    'googlebot', 'bingbot', 'slurp', 'duckduckbot', 'baiduspider',
    'yandexbot', 'facebookexternalhit', 'twitterbot', 'linkedinbot',
    'whatsapp', 'applebot', 'semrushbot', 'dotbot', 'mj12bot',
    'gptbot', 'chatgpt-user', 'ccbot', 'anthropic-ai', 'claude-web',
    'ahrefsbot', 'rogerbot', 'exabot', 'ia_archiver', 'archive.org',
    'crawler', 'spider', 'bot', 'scraper', 'harvester'
  ];
  
  // Block known crawlers from accessing portal routes
  if (req.path.startsWith('/u/') && blockedBots.some(bot => userAgent.includes(bot))) {
    console.log(`Blocked crawler access: ${userAgent} to ${req.path}`);
    return res.status(403).json({
      error: 'Access denied for crawlers',
      message: 'This resource is not available to automated systems'
    });
  }
  
  // Block crawlers from admin routes
  if (req.path.startsWith('/admin/') && blockedBots.some(bot => userAgent.includes(bot))) {
    console.log(`Blocked crawler access to admin: ${userAgent} to ${req.path}`);
    return res.status(403).json({
      error: 'Access denied for crawlers',
      message: 'Admin resources are not available to automated systems'
    });
  }
  
  // Add noindex header for portal routes
  if (req.path.startsWith('/u/')) {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  }
  
  // Add security headers for all routes
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  
  next();
};

export const rateLimitCrawlers = (req: Request, res: Response, next: NextFunction) => {
  const userAgent = req.headers['user-agent']?.toLowerCase() || '';
  const isCrawler = userAgent.includes('bot') || userAgent.includes('crawler') || userAgent.includes('spider');
  
  if (isCrawler) {
    // Add delay for crawlers
    setTimeout(() => {
      next();
    }, 1000); // 1 second delay
  } else {
    next();
  }
};

export const validateUserAgent = (req: Request, res: Response, next: NextFunction) => {
  const userAgent = req.headers['user-agent'];
  
  if (!userAgent) {
    console.log('Request without User-Agent header:', req.ip, req.path);
    // Allow requests without User-Agent but log them
  }
  
  next();
};
