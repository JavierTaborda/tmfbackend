import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { QuotesModule } from './quotes/quotes.module.js';
import { GroupBuyingModule } from './group-buying/group-buying.module.js';
import { DatabaseModule } from './database/database.module.js';
import { CatalogModule } from './catalog/catalog.module.js';


@Module({
  imports: [ AuthModule, CatalogModule, QuotesModule, GroupBuyingModule, DatabaseModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
