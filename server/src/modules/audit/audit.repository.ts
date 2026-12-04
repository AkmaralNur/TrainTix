import type { Db } from '../../db/pool'

// Журнал действий (раздел 15.5): кто, что и с чем сделал.
// Вызывается внутри той же транзакции, что и само действие:
// если действие откатилось — записи в журнале тоже не будет.
export async function logAction(
  db: Db,
  entry: { userId: number; action: string; entity: string; entityId: number | null; details?: unknown },
) {
  await db.query(
    `INSERT INTO audit_log (user_id, action, entity, entity_id, details)
     VALUES ($1, $2, $3, $4, $5)`,
    [entry.userId, entry.action, entry.entity, entry.entityId, entry.details == null ? null : JSON.stringify(entry.details)],
  )
}
