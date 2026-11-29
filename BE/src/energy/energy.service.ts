import { Injectable, HttpStatus, OnModuleInit } from '@nestjs/common';
import { DatabaseService } from '../db/database.service.js';
import { ApiException, ErrorCode } from '../common/api-exception.js';

export interface GenerationMixItem {
  fuel: string;
  perc: number;
}

export interface GenerationSlot {
  from: string;
  to: string;
  generationmix: GenerationMixItem[];
  intensity?: {
    forecast?: number;
    actual?: number;
    index?: string;
  };
}

export interface DailyMixSummary {
  date: string; // YYYY-MM-DD
  fuelAverages: Record<string, number>;
  totalCleanShare: number;
  slotCount: number;
}

export interface ChargingWindowResult {
  startsAt: string;
  endsAt: string;
  durationHours: number;
  averageCleanShare: number;
  slotsCount: number;
}

@Injectable()
export class EnergyService implements OnModuleInit {
  private readonly cleanFuels = new Set(['biomass', 'nuclear', 'hydro', 'wind', 'solar']);
  private readonly baseUrl = process.env.CARBON_INTENSITY_API_URL || 'https://api.carbonintensity.org.uk';

  constructor(private readonly db: DatabaseService) {}

  async onModuleInit() {
    this.syncCurrentAndFutureData().catch((err) => {
      console.error('Failed initial energy data sync:', err.message);
    });
  }

  private formatUtcIso(date: Date): string {
    return date.toISOString().slice(0, 16) + 'Z';
  }

  async fetchGenerationRange(fromStr: string, toStr: string): Promise<GenerationSlot[]> {
    const url = `${this.baseUrl}/generation/${fromStr}/${toStr}`;
    try {
      const response = await fetch(url, {
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) {
        throw new ApiException(
          ErrorCode.EXTERNAL_API_ERROR,
          `Carbon Intensity API returned status ${response.status}`,
          HttpStatus.BAD_GATEWAY,
        );
      }
      const data = (await response.json()) as { data?: GenerationSlot[] };
      return data.data || [];
    } catch (error: any) {
      if (error instanceof ApiException) throw error;
      throw new ApiException(
        ErrorCode.EXTERNAL_API_ERROR,
        `Failed to fetch generation data from Carbon Intensity API: ${error.message}`,
        HttpStatus.BAD_GATEWAY,
      );
    }
  }

  async syncCurrentAndFutureData(): Promise<void> {
    const now = new Date();
    const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0));
    const targetEndUtc = new Date(todayUtc.getTime() + 4 * 24 * 3600 * 1000);

    const slots = await this.fetchGenerationRange(this.formatUtcIso(todayUtc), this.formatUtcIso(targetEndUtc));

    for (const slot of slots) {
      const toTime = new Date(slot.to);
      const isActual = toTime.getTime() <= now.getTime();

      const fuelMap: Record<string, number> = {};
      let cleanSum = 0;

      for (const mix of slot.generationmix) {
        fuelMap[mix.fuel] = mix.perc;
        if (this.cleanFuels.has(mix.fuel)) {
          cleanSum += mix.perc;
        }
      }

      const biomass = fuelMap['biomass'] || 0;
      const coal = fuelMap['coal'] || 0;
      const imports = fuelMap['imports'] || 0;
      const gas = fuelMap['gas'] || 0;
      const nuclear = fuelMap['nuclear'] || 0;
      const other = fuelMap['other'] || 0;
      const hydro = fuelMap['hydro'] || 0;
      const solar = fuelMap['solar'] || 0;
      const wind = fuelMap['wind'] || 0;
      const cleanPerc = Number(cleanSum.toFixed(2));

      const upsertQuery = `
        INSERT INTO generation_interval (
          from_time, to_time, biomass, coal, imports, gas, nuclear, other, hydro, solar, wind, clean_perc, is_actual, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, CURRENT_TIMESTAMP)
        ON CONFLICT (from_time, to_time) DO UPDATE SET
          biomass = EXCLUDED.biomass,
          coal = EXCLUDED.coal,
          imports = EXCLUDED.imports,
          gas = EXCLUDED.gas,
          nuclear = EXCLUDED.nuclear,
          other = EXCLUDED.other,
          hydro = EXCLUDED.hydro,
          solar = EXCLUDED.solar,
          wind = EXCLUDED.wind,
          clean_perc = EXCLUDED.clean_perc,
          is_actual = EXCLUDED.is_actual,
          updated_at = CURRENT_TIMESTAMP
      `;

      await this.db.query(upsertQuery, [
        slot.from,
        slot.to,
        biomass,
        coal,
        imports,
        gas,
        nuclear,
        other,
        hydro,
        solar,
        wind,
        cleanPerc,
        isActual,
      ]);

      const historyQuery = `
        INSERT INTO generation_prediction_history (from_time, to_time, clean_perc, generation_mix, is_actual)
        VALUES ($1, $2, $3, $4, $5)
      `;
      await this.db.query(historyQuery, [
        slot.from,
        slot.to,
        cleanPerc,
        JSON.stringify(slot.generationmix),
        isActual,
      ]);
    }
  }

  async getThreeDaysMix(): Promise<DailyMixSummary[]> {
    this.syncCurrentAndFutureData().catch(() => {});

    const now = new Date();
    const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0));
    const day3EndUtc = new Date(todayUtc.getTime() + 3 * 24 * 3600 * 1000);

    const query = `
      SELECT from_time, to_time, biomass, coal, imports, gas, nuclear, other, hydro, solar, wind, clean_perc
      FROM generation_interval
      WHERE from_time >= $1 AND from_time < $2
      ORDER BY from_time ASC
    `;

    const result = await this.db.query(query, [todayUtc.toISOString(), day3EndUtc.toISOString()]);
    const slots = result.rows;

    const dayGroups: Record<string, any[]> = {};
    for (const slot of slots) {
      const dayKey = slot.from_time.toISOString().slice(0, 10);
      if (!dayGroups[dayKey]) {
        dayGroups[dayKey] = [];
      }
      dayGroups[dayKey].push(slot);
    }

    const summaries: DailyMixSummary[] = [];
    const targetDays = [0, 1, 2].map((offset) => {
      const d = new Date(todayUtc.getTime() + offset * 24 * 3600 * 1000);
      return d.toISOString().slice(0, 10);
    });

    for (const dayKey of targetDays) {
      const daySlots = dayGroups[dayKey] || [];
      const fuelSums: Record<string, number> = {
        biomass: 0,
        coal: 0,
        imports: 0,
        gas: 0,
        nuclear: 0,
        other: 0,
        hydro: 0,
        solar: 0,
        wind: 0,
      };
      let cleanSum = 0;
      const count = daySlots.length;

      if (count > 0) {
        for (const slot of daySlots) {
          fuelSums.biomass += Number(slot.biomass);
          fuelSums.coal += Number(slot.coal);
          fuelSums.imports += Number(slot.imports);
          fuelSums.gas += Number(slot.gas);
          fuelSums.nuclear += Number(slot.nuclear);
          fuelSums.other += Number(slot.other);
          fuelSums.hydro += Number(slot.hydro);
          fuelSums.solar += Number(slot.solar);
          fuelSums.wind += Number(slot.wind);
          cleanSum += Number(slot.clean_perc);
        }

        const fuelAverages: Record<string, number> = {};
        for (const [fuel, sum] of Object.entries(fuelSums)) {
          fuelAverages[fuel] = Number((sum / count).toFixed(2));
        }

        summaries.push({
          date: dayKey,
          fuelAverages,
          totalCleanShare: Number((cleanSum / count).toFixed(2)),
          slotCount: count,
        });
      } else {
        summaries.push({
          date: dayKey,
          fuelAverages: {},
          totalCleanShare: 0,
          slotCount: 0,
        });
      }
    }

    return summaries;
  }

  async getBestChargingWindow(durationHours: number): Promise<ChargingWindowResult> {
    if (!Number.isInteger(durationHours) || durationHours < 1 || durationHours > 6) {
      throw new ApiException(
        ErrorCode.INVALID_DURATION,
        'Charging duration must be an integer between 1 and 6 hours',
        HttpStatus.BAD_REQUEST,
      );
    }

    await this.syncCurrentAndFutureData().catch(() => {});

    const slotsNeeded = durationHours * 2;
    const now = new Date();

    const query = `
      SELECT from_time, to_time, clean_perc
      FROM generation_interval
      WHERE to_time >= $1
      ORDER BY from_time ASC
    `;

    const result = await this.db.query(query, [now.toISOString()]);
    const futureSlots = result.rows;

    if (futureSlots.length < slotsNeeded) {
      throw new ApiException(
        ErrorCode.EXTERNAL_API_ERROR,
        'Not enough future generation data slots available for the requested duration',
        HttpStatus.BAD_REQUEST,
      );
    }

    let bestWindowStartIdx = 0;
    let maxAvgClean = -1;

    for (let i = 0; i <= futureSlots.length - slotsNeeded; i++) {
      let windowCleanSum = 0;
      for (let j = 0; j < slotsNeeded; j++) {
        windowCleanSum += Number(futureSlots[i + j].clean_perc);
      }
      const avgClean = windowCleanSum / slotsNeeded;
      if (avgClean > maxAvgClean) {
        maxAvgClean = avgClean;
        bestWindowStartIdx = i;
      }
    }

    const bestSlots = futureSlots.slice(bestWindowStartIdx, bestWindowStartIdx + slotsNeeded);
    const startsAt = new Date(bestSlots[0].from_time).toISOString();
    const endsAt = new Date(bestSlots[bestSlots.length - 1].to_time).toISOString();

    return {
      startsAt,
      endsAt,
      durationHours,
      averageCleanShare: Number(maxAvgClean.toFixed(2)),
      slotsCount: slotsNeeded,
    };
  }
}
