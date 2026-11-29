import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { DatabaseModule } from './db/database.module.js';
import { ChargersModule } from './chargers/chargers.module.js';
import { EnergyModule } from './energy/energy.module.js';
import { ReservationsModule } from './reservations/reservations.module.js';
import { AuthModule } from './auth/auth.module.js';

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    ChargersModule,
    EnergyModule,
    ReservationsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
