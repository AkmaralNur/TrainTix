import 'dotenv/config'

function required(name: string): string {
  const value = process.env[name]
  if (!value) throw new Error(`Не задана переменная окружения ${name} (см. .env.example)`)
  return value
}

export const config = {
  port: Number(process.env.PORT ?? 3000),
  isProduction: process.env.NODE_ENV === 'production',
  databaseUrl: required('DATABASE_URL'),
  jwtSecret: required('JWT_SECRET'),
  jwtExpiresInDays: 7,
  // Адрес сайта — для ссылок в письмах
  appUrl: process.env.APP_URL ?? 'http://localhost:5173',
  // С каких сайтов принимать запросы, меняющие данные (защита от CSRF). Через запятую
  allowedOrigins: (process.env.CORS_ORIGIN ?? process.env.APP_URL ?? 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
}
