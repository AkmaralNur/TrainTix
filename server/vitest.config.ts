import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    globalSetup: ['tests/globalSetup.ts'], // один раз: создать тестовую базу и применить миграции
    setupFiles: ['tests/setupEnv.ts'], // в каждом файле: подключаться к тестовой базе, а не к рабочей
    fileParallelism: false, // все файлы работают с одной базой — по очереди
    hookTimeout: 30_000,
    testTimeout: 30_000, // регистрация хэширует пароль bcrypt — это около секунды на пользователя
  },
})
