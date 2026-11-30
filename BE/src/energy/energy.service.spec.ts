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

  it('fetches generation data and returns an empty list when the response has no data', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: vi.fn().mockResolvedValue({}),
    }));

    await expect(service.fetchGenerationRange('from', 'to')).resolves.toEqual([]);
  });

  it('maps external API status and network errors to API exceptions', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockRejectedValueOnce(new Error('offline')));

    await expect(service.fetchGenerationRange('from', 'to')).rejects.toMatchObject({
      errorCode: 'EXTERNAL_API_ERROR',
    });
    await expect(service.fetchGenerationRange('from', 'to')).rejects.toMatchObject({
      errorCode: 'EXTERNAL_API_ERROR',
    });
  });

  it('syncs generation slots and records each fuel mix and actual status', async () => {
    const pastTo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const futureFrom = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const futureTo = new Date(Date.now() + 90 * 60 * 1000).toISOString();
    vi.spyOn(service, 'fetchGenerationRange').mockResolvedValue([
      {
        from: new Date(Date.now() - 90 * 60 * 1000).toISOString(),
        to: pastTo,
        generationmix: [{ fuel: 'wind', perc: 40 }, { fuel: 'gas', perc: 60 }],
      },
      {
        from: futureFrom,
        to: futureTo,
        generationmix: [{ fuel: 'solar', perc: 25 }, { fuel: 'hydro', perc: 15 }],
      },
    ]);

    await service.syncCurrentAndFutureData();

    expect(mockDb.query).toHaveBeenCalledTimes(4);
    expect(mockDb.query.mock.calls[0][1]).toEqual([
      expect.any(String), pastTo, 0, 0, 0, 60, 0, 0, 0, 0, 40, 40, true,
    ]);
    expect(mockDb.query.mock.calls[1][1][3]).toContain('"wind"');
    expect(mockDb.query.mock.calls[2][1]).toEqual([
      expect.any(String), futureTo, 0, 0, 0, 0, 0, 0, 15, 25, 0, 40, false,
    ]);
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

  it('returns zeroed summaries for days without generation slots', async () => {
    vi.spyOn(service, 'syncCurrentAndFutureData').mockResolvedValue();
    mockDb.query.mockResolvedValueOnce({ rows: [] });

    const summaries = await service.getThreeDaysMix();

    expect(summaries).toHaveLength(3);
    expect(summaries.every(({ slotCount, totalCleanShare, fuelAverages }) =>
      slotCount === 0 && totalCleanShare === 0 && Object.keys(fuelAverages).length === 0,
    )).toBe(true);
  });

  it('rejects best-window requests when there are not enough future slots', async () => {
    vi.spyOn(service, 'syncCurrentAndFutureData').mockResolvedValue();
    mockDb.query.mockResolvedValueOnce({ rows: [] });

    await expect(service.getBestChargingWindow(1)).rejects.toMatchObject({
      errorCode: 'EXTERNAL_API_ERROR',
    });
  });

  it('continues best-window selection when the upstream sync fails', async () => {
    vi.spyOn(service, 'syncCurrentAndFutureData').mockRejectedValue(new Error('upstream unavailable'));
    const from = new Date(Date.now() + 60 * 60 * 1000);
    const slots = Array.from({ length: 2 }, (_, index) => ({
      from_time: new Date(from.getTime() + index * 30 * 60 * 1000),
      to_time: new Date(from.getTime() + (index + 1) * 30 * 60 * 1000),
      clean_perc: 55,
    }));
    mockDb.query.mockResolvedValueOnce({ rows: slots });

    await expect(service.getBestChargingWindow(1)).resolves.toMatchObject({
      averageCleanShare: 55,
      slotsCount: 2,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });
});
