import { Module } from '@nestjs/common';
import { GroupBuyingService } from './group-buying.service.js';
import { GroupBuyingController } from './group-buying.controller.js';
import { AuthModule } from '../auth/auth.module.js';
import { DatabaseModule } from '../database/database.module.js';

@Module({
  imports: [AuthModule, DatabaseModule],
  controllers: [GroupBuyingController],
  providers: [GroupBuyingService],
})
export class GroupBuyingModule {}
