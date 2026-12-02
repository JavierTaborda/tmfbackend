import { Module } from '@nestjs/common';
import { GroupBuyingService } from './group-buying.service.js';
import { GroupBuyingController } from './group-buying.controller.js';

@Module({
  controllers: [GroupBuyingController],
  providers: [GroupBuyingService],
})
export class GroupBuyingModule {}
