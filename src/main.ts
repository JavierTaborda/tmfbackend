import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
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

  if (process.env.NODE_ENV !== 'production') {
    const config = new DocumentBuilder()
      .setTitle('TMF Backend API')
      .setDescription('Documentación de la API de Tu Mercado Ferretero')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    SwaggerModule.setup('api/docs', app, () =>
      SwaggerModule.createDocument(app, config),
    );
  }

  await app.listen(process.env.PORT ?? 3000);
}
await bootstrap();
