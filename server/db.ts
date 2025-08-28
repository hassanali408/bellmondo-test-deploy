import 'dotenv/config';
import { Pool, neonConfig } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-serverless';
import ws from "ws";
import * as schema from "@shared/schema";

neonConfig.webSocketConstructor = ws;

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

// Enhanced database configuration with SSL and connection pooling
const dbConfig = {
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? {
    rejectUnauthorized: true,
    ca: process.env.DATABASE_CA_CERT,
    cert: process.env.DATABASE_CLIENT_CERT,
    key: process.env.DATABASE_CLIENT_KEY,
  } : false,
  max: parseInt(process.env.DB_POOL_MAX || '10'), // Maximum number of connections
  min: parseInt(process.env.DB_POOL_MIN || '2'),  // Minimum number of connections
  idle: parseInt(process.env.DB_POOL_IDLE || '30000'), // Maximum time a connection can be idle
  acquire: parseInt(process.env.DB_POOL_ACQUIRE || '60000'), // Maximum time to acquire a connection
  evict: parseInt(process.env.DB_POOL_EVICT || '30000'), // How often to run eviction checks
  handleDisconnects: true,
  connectionTimeoutMillis: parseInt(process.env.DB_CONNECTION_TIMEOUT || '10000'),
  query_timeout: parseInt(process.env.DB_QUERY_TIMEOUT || '30000'),
  statement_timeout: parseInt(process.env.DB_STATEMENT_TIMEOUT || '30000'),
};

// Create connection pool with enhanced configuration
export const pool = new Pool(dbConfig);

// Enhanced error handling for database connections
pool.on('error', (err) => {
  console.error('Unexpected error on idle client', err);
  process.exit(-1);
});

pool.on('connect', (client) => {
  console.log('🔌 New database connection established');
  
  // Enable SSL if in production
  if (process.env.NODE_ENV === 'production' && dbConfig.ssl) {
    try {
      client.query('SET ssl = on');
    } catch (error) {
      console.warn('⚠️ Could not enable SSL:', error);
    }
  }
});

pool.on('remove', (client) => {
  console.log('🔌 Database connection removed from pool');
});

// Health check function for database
export async function checkDatabaseHealth(): Promise<{
  status: 'healthy' | 'unhealthy';
  details: {
    totalConnections: number;
    idleConnections: number;
    activeConnections: number;
    waitingClients: number;
  };
}> {
  try {
    // Test connection with a simple query
    const client = await pool.connect();
    await client.query('SELECT 1');
    client.release();
    
    const poolStats = pool.totalCount;
    const idleStats = pool.idleCount;
    const activeStats = pool.waitingCount;
    
    return {
      status: 'healthy',
      details: {
        totalConnections: poolStats,
        idleConnections: idleStats,
        activeConnections: activeStats,
        waitingClients: pool.waitingCount
      }
    };
  } catch (error) {
    console.error('Database health check failed:', error);
    return {
      status: 'unhealthy',
      details: {
        totalConnections: 0,
        idleConnections: 0,
        activeConnections: 0,
        waitingClients: 0
      }
    };
  }
}

// Graceful shutdown function
export async function closeDatabaseConnections(): Promise<void> {
  try {
    console.log('🔄 Closing database connections...');
    await pool.end();
    console.log('✅ Database connections closed successfully');
  } catch (error) {
    console.error('❌ Error closing database connections:', error);
  }
}

// Create drizzle instance with enhanced configuration
export const db = drizzle(pool, { 
  schema,
  logger: process.env.NODE_ENV === 'development'
});

// Export pool for direct access if needed
export { pool as databasePool };

// Handle process termination
process.on('SIGINT', async () => {
  console.log('🛑 Received SIGINT, shutting down gracefully...');
  await closeDatabaseConnections();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('🛑 Received SIGTERM, shutting down gracefully...');
  await closeDatabaseConnections();
  process.exit(0);
});