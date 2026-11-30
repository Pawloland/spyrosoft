import { DatabaseService } from './database.service.js';

describe('DatabaseService transactions', () => {
  let service: DatabaseService;
  let client: { query: ReturnType<typeof vi.fn>; release: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    service = new DatabaseService();
    client = {
      query: vi.fn().mockResolvedValue({ rows: [], rowCount: 1 }),
      release: vi.fn(),
    };
    (service as any).pool = {
      connect: vi.fn().mockResolvedValue(client),
    };
  });

  it('commits successful work and releases the client', async () => {
    await expect(service.transaction(async (transaction) => {
      await transaction.query('DELETE FROM reservation WHERE user_id = $1', [4]);
      return 'deleted';
    })).resolves.toBe('deleted');

    expect(client.query.mock.calls.map(([sql]) => sql)).toEqual([
      'BEGIN',
      'DELETE FROM reservation WHERE user_id = $1',
      'COMMIT',
    ]);
    expect(client.release).toHaveBeenCalledOnce();
  });

  it('rolls back failed work, releases the client, and preserves the original error', async () => {
    const queryError = new Error('delete failed');
    client.query
      .mockResolvedValueOnce({ rows: [] })
      .mockRejectedValueOnce(queryError)
      .mockResolvedValueOnce({ rows: [] });

    await expect(service.transaction((transaction) =>
      transaction.query('DELETE FROM reservation WHERE user_id = $1', [4]),
    )).rejects.toBe(queryError);

    expect(client.query.mock.calls.map(([sql]) => sql)).toEqual([
      'BEGIN',
      'DELETE FROM reservation WHERE user_id = $1',
      'ROLLBACK',
    ]);
    expect(client.release).toHaveBeenCalledOnce();
  });

  it('reports both the transaction and rollback errors', async () => {
    const queryError = new Error('delete failed');
    const rollbackError = new Error('rollback failed');
    client.query
      .mockResolvedValueOnce({ rows: [] })
      .mockRejectedValueOnce(queryError)
      .mockRejectedValueOnce(rollbackError);

    await expect(service.transaction((transaction) =>
      transaction.query('DELETE FROM reservation WHERE user_id = $1', [4]),
    )).rejects.toMatchObject({
      message: 'Database transaction failed and could not be rolled back',
      errors: [queryError, rollbackError],
    });

    expect(client.release).toHaveBeenCalledOnce();
  });
});
