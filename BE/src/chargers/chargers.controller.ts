import { Controller, Get, Param, ParseIntPipe } from '@nestjs/common';
import { ChargersService, Charger } from './chargers.service.js';

@Controller('chargers')
export class ChargersController {
  constructor(private readonly chargersService: ChargersService) {}

  @Get()
  async findAll(): Promise<Charger[]> {
    return this.chargersService.findAll();
  }

  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<Charger> {
    return this.chargersService.findOne(id);
  }
}
