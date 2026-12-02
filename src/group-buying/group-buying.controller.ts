import { Controller } from '@nestjs/common';
import { GroupBuyingService } from './group-buying.service.js';

@Controller('group-buying')
export class GroupBuyingController {
  constructor(private readonly groupBuyingService: GroupBuyingService) {}
}
