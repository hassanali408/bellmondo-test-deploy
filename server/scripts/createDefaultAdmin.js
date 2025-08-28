import bcrypt from 'bcrypt';
import { databasePool } from '../db.js';
import { adminUsers } from '@shared/schema.js';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/neon-serverless';
import * as schema from '@shared/schema.js';

async function createDefaultAdmin() {
  let client;
  try {
    console.log('🔧 Creating default admin user...');
    
    // Get a client from the pool and create drizzle instance
    client = await databasePool.connect();
    const db = drizzle(client, { schema });
    
    // Check if admin already exists
    const existingAdmin = await db.select().from(adminUsers).where(eq(adminUsers.username, 'admin')).limit(1);
    
    if (existingAdmin.length > 0) {
      console.log('✅ Admin user already exists');
      return;
    }
    
    // Use a strong, static password that meets security requirements
    const strongPassword = 'Admin@2024#Secure!';
    
    // Hash the strong password
    const hashedPassword = await bcrypt.hash(strongPassword, 12);
    
    // Create default admin user
    const [newAdmin] = await db.insert(adminUsers).values({
      username: 'admin',
      password: hashedPassword,
      role: 'admin'
    }).returning();
    
    console.log('✅ Default admin user created successfully!');
    console.log('📋 Login credentials:');
    console.log('   Username: admin');
    console.log('   Password: Admin@2024#Secure!');
    console.log('   Role: admin');
    console.log('');
    console.log('⚠️  IMPORTANT: Change the default password after first login!');
    
  } catch (error) {
    console.error('❌ Error creating default admin:', error);
  } finally {
    if (client) {
      client.release();
    }
    await databasePool.end();
    process.exit(0);
  }
}

createDefaultAdmin();
