import { testDatabaseUrl } from './testDb'

// Выполняется до импорта приложения: config.ts прочитает уже эти значения
// (dotenv не перезаписывает переменные, которые уже заданы)
process.env.DATABASE_URL = testDatabaseUrl()
process.env.JWT_SECRET ??= 'test-secret'
process.env.NODE_ENV = 'test'
