-- Сервис работает по Кыргызстану: часовой пояс Бишкека и цены в сомах
ALTER TABLE stations ALTER COLUMN timezone SET DEFAULT 'Asia/Bishkek';
ALTER TABLE routes   ALTER COLUMN timezone SET DEFAULT 'Asia/Bishkek';
ALTER TABLE fares    ALTER COLUMN currency SET DEFAULT 'KGS';
