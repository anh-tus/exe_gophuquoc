import { Body, Controller, Get, Headers, HttpCode, Param, Patch, Post, Query, Req } from '@nestjs/common';
import type { IncomingMessage } from 'node:http';
import { requireAdmin, requireKey } from './access';
import { savePhoto } from './photos';
import { HoldInput, SupplyService } from './supply.service';

@Controller()
export class SupplyController {
  constructor(private readonly supply: SupplyService) {}

  @Get('listings')
  listings(@Query() query: Record<string, string | undefined>) { return this.supply.listings(query); }

  @Get('listings/:id')
  listing(@Param('id') id: string) { return this.supply.listing(id); }

  /** Open to anyone, like reading the listing. Counts only; the answer has no content. */
  @Post('listings/:id/views')
  @HttpCode(204)
  recordView(@Param('id') id: string) { return this.supply.recordView(id); }

  @Post('holds')
  createHold(@Headers('x-service-key') key: string | undefined, @Body() input: HoldInput) {
    requireKey(key, process.env.SUPPLY_SERVICE_KEY);
    return this.supply.createHold(input);
  }

  @Post('holds/:id/confirm')
  confirmHold(@Headers('x-service-key') key: string | undefined, @Param('id') id: string) {
    requireKey(key, process.env.SUPPLY_SERVICE_KEY);
    return this.supply.transitionHold(id, 'confirm');
  }

  @Post('holds/:id/release')
  releaseHold(@Headers('x-service-key') key: string | undefined, @Param('id') id: string) {
    requireKey(key, process.env.SUPPLY_SERVICE_KEY);
    return this.supply.transitionHold(id, 'release');
  }

  @Post('holds/:id/extend')
  extendHold(@Headers('x-service-key') key: string | undefined, @Param('id') id: string) {
    requireKey(key, process.env.SUPPLY_SERVICE_KEY);
    return this.supply.extendHold(id);
  }

  @Get('admin/listings')
  async adminListings(@Headers('x-admin-key') key: string | undefined, @Headers('authorization') authorization: string | undefined) {
    await requireAdmin(key, authorization);
    return this.supply.adminListings();
  }

  @Get('admin/views')
  async views(@Headers('x-admin-key') key: string | undefined, @Headers('authorization') authorization: string | undefined, @Query('days') days?: string) {
    await requireAdmin(key, authorization);
    return this.supply.views(days);
  }

  @Post('admin/listings')
  async createListing(@Headers('x-admin-key') key: string | undefined, @Headers('authorization') authorization: string | undefined, @Body() input: unknown) {
    await requireAdmin(key, authorization);
    return this.supply.createListing(input);
  }

  @Patch('admin/listings/:id')
  async updateListing(@Headers('x-admin-key') key: string | undefined, @Headers('authorization') authorization: string | undefined, @Param('id') id: string, @Body() input: unknown) {
    await requireAdmin(key, authorization);
    return this.supply.updateListing(id, input);
  }

  /** The body is the photo itself; it is only read once the account is known to be an admin. */
  @Post('admin/photos')
  async addPhoto(@Headers('x-admin-key') key: string | undefined, @Headers('authorization') authorization: string | undefined, @Req() request: IncomingMessage) {
    await requireAdmin(key, authorization);
    return savePhoto(request);
  }

  @Post('admin/listings/:id/offerings')
  async createOffering(@Headers('x-admin-key') key: string | undefined, @Headers('authorization') authorization: string | undefined, @Param('id') id: string, @Body() input: unknown) {
    await requireAdmin(key, authorization);
    return this.supply.createOffering(id, input);
  }

  @Patch('admin/offerings/:id')
  async updateOffering(@Headers('x-admin-key') key: string | undefined, @Headers('authorization') authorization: string | undefined, @Param('id') id: string, @Body() input: unknown) {
    await requireAdmin(key, authorization);
    return this.supply.updateOffering(id, input);
  }

  @Post('admin/offerings/:id/slots')
  async upsertSlot(@Headers('x-admin-key') key: string | undefined, @Headers('authorization') authorization: string | undefined, @Param('id') id: string, @Body() input: unknown) {
    await requireAdmin(key, authorization);
    return this.supply.upsertSlot(id, input);
  }

  @Post('admin/offerings/:id/schedule')
  async scheduleSlots(@Headers('x-admin-key') key: string | undefined, @Headers('authorization') authorization: string | undefined, @Param('id') id: string, @Body() input: unknown) {
    await requireAdmin(key, authorization);
    return this.supply.scheduleSlots(id, input);
  }
}
