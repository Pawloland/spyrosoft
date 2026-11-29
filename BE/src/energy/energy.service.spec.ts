import { Test, TestingModule } from '@nestjs/testing';
import { EnergyService } from './energy.service.js';
import { DatabaseService } from '../db/database.service.js';

describe('EnergyService', () => {
  let service: EnergyService;
  let mockDb: { query: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    mockDb = {
      query: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EnergyService,
        {
          provide: DatabaseService,
          useValue: mockDb,
        },
      ],
    }).compile();

    service = module.get<EnergyService>(EnergyService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should validate charging duration hours between 1 and 6', async () => {
    await expect(service.getBestChargingWindow(0)).rejects.toThrow();
    await expect(service.getBestChargingWindow(7)).rejects.toThrow();
    await expect(service.getBestChargingWindow(2.5)).rejects.toThrow();
  });

  it('should correctly find the window with highest clean energy share', async () => {
    vi.spyOn(service, 'syncCurrentAndFutureData').mockResolvedValue();

    const now = new Date();
    const t0 = new Date(now.getTime() + 3600 * 1000);
    const t1 = new Date(now.getTime() + 2 * 3600 * 1000);
    const t2 = new Date(now.getTime() + 3 * 3600 * 1000);
    const t3 = new Date(now.getTime() + 4 * 3600 * 1000);

    mockDb.query.mockResolvedValueOnce({
      rows: [
        { from_time: t0, to_time: t1, clean_perc: 40.0 },
        { from_time: t1, to_time: t2, clean_perc: 80.0 },
        { from_time: t2, to_time: t3, clean_perc: 90.0 },
      ],
    });

    const result = await service.getBestChargingWindow(1);

    expect(result.durationHours).toBe(1);
    expect(result.slotsCount).toBe(2);
    expect(result.averageCleanShare).toBe(85.0);
    expect(result.startsAt).toBe(t1.toISOString());
    expect(result.endsAt).toBe(t3.toISOString());
  });

  it('should compute 3-day energy mix averages correctly', async () => {
    vi.spyOn(service, 'syncCurrentAndFutureData').mockResolvedValue();

    const today = new Date();
    const todayStr = today.toISOString().slice(0, 10);
    const tomorrow = new Date(today.getTime() + 24 * 3600 * 1000);
    const tomorrowStr = tomorrow.toISOString().slice(0, 10);

    mockDb.query.mockResolvedValueOnce({
      rows: [
        {
          from_time: today,
          to_time: new Date(today.getTime() + 1800 * 1000),
          biomass: 10,
          coal: 0,
          imports: 0,
          gas: 30,
          nuclear: 20,
          other: 0,
          hydro: 5,
          solar: 10,
          wind: 25,
          clean_perc: 70,
        },
        {
          from_time: tomorrow,
          to_time: new Date(tomorrow.getTime() + 1800 * 1000),
          biomass: 15,
          coal: 0,
          imports: 0,
          gas: 25,
          nuclear: 20,
          other: 0,
          hydro: 5,
          solar: 15,
          wind: 20,
          clean_perc: 75,
        },
      ],
    });

    const mix = await service.getThreeDaysMix();

    expect(mix).toHaveLength(3);
    const todayMix = mix.find((d) => d.date === todayStr);
    expect(todayMix).toBeDefined();
    expect(todayMix?.totalCleanShare).toBe(70);
    expect(todayMix?.fuelAverages.wind).toBe(25);

    const tomorrowMix = mix.find((d) => d.date === tomorrowStr);
    expect(tomorrowMix).toBeDefined();
    expect(tomorrowMix?.totalCleanShare).toBe(75);
  });
});
