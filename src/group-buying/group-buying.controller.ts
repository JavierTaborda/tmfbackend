import {
  Body,
  Controller,
  Headers,
  Param,
  ParseIntPipe,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { GroupBuyingService } from './group-buying.service.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { RequestWithUser } from '../auth/auth.types.js';
import type { ReserveLotDto } from './dtos/reserve-lot.dto.js';

@Controller('group-buying')
@UseGuards(JwtAuthGuard)
export class GroupBuyingController {
  constructor(private readonly groupBuyingService: GroupBuyingService) {}

  @Post(':lotId/reserve')
  reserve(
    @Param('lotId', ParseIntPipe) lotId: number,
    @Body() dto: ReserveLotDto,
    @Headers('idempotency-key') idempotencyKey: string,
    @Req() request: RequestWithUser,
  ) {
    if (!request.user) {
      throw new UnauthorizedException('Usuario no identificado');
    }

    return this.groupBuyingService.reserve(
      lotId,
      dto.quantity,
      request.user.id,
      idempotencyKey,
    );
  }
}
