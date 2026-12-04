import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './app.config.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app);

  const port = process.env.PORT ?? 3001;
  await app.listen(port);
  console.log(`Retail Demand API running on: http://localhost:${port}/api`);
}
await bootstrap();
