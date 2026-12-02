import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import 'dotenv/config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  //security headers
  // app.use(helmet({
  //   contentSecurityPolicy: false
  // }));

  // app.use(bodyParser.json({ limit: '5mb' }));
  // app.use(bodyParser.urlencoded({ limit: '5mb', extended: true }));

  //root uri
  app.setGlobalPrefix('api');


  // enabled cores from any dispositive
  app.enableCors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
