// Задать пароль администратору (и сделать пользователя админом).
// Через сайт стать админом нельзя (раздел 4.1) — только так или вручную в базе.
//
//   npm run admin:password -- admin@traintix.local НовыйПароль1
//
// Пароль хранится в базе только как bcrypt-хэш — как при обычной регистрации.
import bcrypt from 'bcryptjs'
import { pool } from './pool'

async function main() {
  const [email, password] = process.argv.slice(2)
  if (!email || !password) {
    throw new Error('Использование: npm run admin:password -- <email> <пароль>')
  }
  // Те же правила, что при регистрации (раздел 12.4)
  if (password.length < 8 || !/[A-Za-zА-Яа-яЁё]/.test(password) || !/\d/.test(password)) {
    throw new Error('Пароль: минимум 8 символов, хотя бы одна буква и одна цифра')
  }

  const hash = await bcrypt.hash(password, 12)
  const { rowCount } = await pool.query(
    `UPDATE users SET password_hash = $2, role = 'ADMIN' WHERE email = $1`,
    [email.trim().toLowerCase(), hash],
  )
  if (!rowCount) throw new Error(`Пользователь ${email} не найден`)
  console.log(`Готово: ${email} — администратор, пароль изменён`)
}

main()
  .catch((err) => {
    console.error(err.message)
    process.exitCode = 1
  })
  .finally(() => pool.end())
