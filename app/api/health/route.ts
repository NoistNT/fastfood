import { NextResponse } from 'next/server';

import { db } from '@/db/drizzle';
import { products } from '@/db/schema';
import { errorMessage, logError } from '@/lib/log-error';

function healthBase(status: 'healthy' | 'unhealthy') {
  return {
    status,
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: process.env.npm_package_version ?? '1.0.0',
    environment: process.env.NODE_ENV ?? 'development',
  };
}

export async function GET() {
  try {
    const productCount = await db.$count(products);
    return NextResponse.json({
      ...healthBase('healthy'),
      database: {
        connected: true,
        productCount,
      },
    });
  } catch (dbError) {
    logError('health', 'Database health check failed', { cause: errorMessage(dbError) });
    return NextResponse.json(
      {
        ...healthBase('unhealthy'),
        database: { connected: false },
      },
      { status: 503 }
    );
  }
}
