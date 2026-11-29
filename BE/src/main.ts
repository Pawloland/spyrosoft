import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import cookieParser from 'cookie-parser';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = join(__filename, '..');

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.use(cookieParser());

  // Serve static files from public folder (can be overridden via PUBLIC_DIR env var)
  const defaultPublicPath = join(__dirname, '..', 'public');
  const publicPath = process.env.PUBLIC_DIR 
    ? resolve(process.env.PUBLIC_DIR)
    : defaultPublicPath;
  
  console.log(`Serving static files from: ${publicPath}`);
  app.use(express.static(publicPath));

  // Enable CORS for frontend (only needed if frontend is served separately)
  const frontendUrl = process.env.FRONTEND_URL || 'https://localhost:5173';
  app.enableCors({
    origin: frontendUrl,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
  });

  // Fallback to index.html for SPA routing (must be after API routes)
  app.use((req: any, res: any, next: any) => {
    if (!req.path.startsWith('/api')) {
      res.sendFile(join(publicPath, 'index.html'));
    } else {
      next();
    }
  });

  const port = parseInt(process.env.PORT || '3000', 10);
  await app.listen(port);
}
await bootstrap();
