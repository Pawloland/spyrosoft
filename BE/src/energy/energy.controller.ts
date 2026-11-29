import { Controller, Get, Query, ParseIntPipe } from '@nestjs/common';
import { EnergyService, DailyMixSummary, ChargingWindowResult } from './energy.service.js';

@Controller('energy')
export class EnergyController {
  constructor(private readonly energyService: EnergyService) {}

  @Get('mix')
  async getThreeDaysMix(): Promise<DailyMixSummary[]> {
    return this.energyService.getThreeDaysMix();
  }

  @Get('best-window')
  async getBestChargingWindow(
    @Query('hours', ParseIntPipe) hours: number,
  ): Promise<ChargingWindowResult> {
    return this.energyService.getBestChargingWindow(hours);
  }
}
