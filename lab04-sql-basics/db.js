const fs = require('fs');
const Database = require('better-sqlite3');

const db = new Database('lab4.db');
db.pragma('foreign_keys = ON');

// ============ СОЗДАНИЕ ТАБЛИЦ (скрипт миграции init_db.sql) ============
db.exec(fs.readFileSync('init_db.sql', 'utf8'));
console.log('Таблицы projects и tasks созданы, индексы добавлены');

// ============ INSERT - ВСТАВКА ============
const insertProject = db.prepare('INSERT INTO projects (name) VALUES (?)');
['Учёба', 'Дом', 'Работа', 'Спорт'].forEach(name => insertProject.run(name));

const insertTask = db.prepare(
  'INSERT INTO tasks (title, done, priority, project_id) VALUES (?, ?, ?, ?)'
);
insertTask.run('Сделать ЛР №2', 1, 'high', 1);
insertTask.run('Изучить HTTP-методы', 1, 'medium', 1);
insertTask.run('Оформить отчёт', 0, 'high', 1);
insertTask.run('Купить продукты', 0, 'low', 2);
insertTask.run('Сделать ЛР №3', 0, 'high', 1);
insertTask.run('Убраться в комнате', 0, 'medium', 2);
insertTask.run('Подготовить презентацию', 0, 'medium', 3);
insertTask.run('Ответить на письма', 1, 'low', 3);
console.log('Данные вставлены');

// ============ SELECT - ВЫБОРКА ============
console.log('\n--- Все задачи ---');
console.log(db.prepare('SELECT * FROM tasks').all());

// ============ WHERE - ФИЛЬТРАЦИЯ ============
console.log('\n--- Невыполненные задачи (done = 0) ---');
console.log(db.prepare('SELECT * FROM tasks WHERE done = ?').all(0));

// ============ UPDATE - ОБНОВЛЕНИЕ ============
db.prepare('UPDATE tasks SET done = 1 WHERE id = ?').run(3);
console.log('\nЗадача id=3 отмечена выполненной');
console.log(db.prepare('SELECT * FROM tasks WHERE id = ?').get(3));

// ============ DELETE - УДАЛЕНИЕ ============
db.prepare('DELETE FROM tasks WHERE id = ?').run(8);
console.log('\nЗадача id=8 удалена');
console.log('Осталось задач:', db.prepare('SELECT COUNT(*) AS n FROM tasks').get().n);

// ============ ORDER BY - СОРТИРОВКА ============
console.log('\n--- Сортировка по title (возрастание) ---');
console.log(db.prepare('SELECT id, title, priority FROM tasks ORDER BY title ASC').all());

console.log('\n--- Сортировка по priority (убывание по смыслу), затем title ---');
console.log(db.prepare(`
  SELECT id, title, priority FROM tasks
  ORDER BY CASE priority WHEN 'high' THEN 3 WHEN 'medium' THEN 2 ELSE 1 END DESC, title ASC
`).all());

// ============ LIMIT / OFFSET - ПАГИНАЦИЯ ============
console.log('\n--- Страница 1 (LIMIT 3 OFFSET 0) ---');
console.log(db.prepare('SELECT id, title FROM tasks ORDER BY id LIMIT 3 OFFSET 0').all());
console.log('\n--- Страница 2 (LIMIT 3 OFFSET 3) ---');
console.log(db.prepare('SELECT id, title FROM tasks ORDER BY id LIMIT 3 OFFSET 3').all());

// ============ LIKE - ПОИСК ============
console.log('\n--- Поиск по подстроке "ЛР" (LIKE) ---');
console.log(db.prepare('SELECT * FROM tasks WHERE title LIKE ?').all('%ЛР%'));

// ============ BETWEEN - ДИАПАЗОН ============
console.log('\n--- Задачи с id от 2 до 5 (BETWEEN) ---');
console.log(db.prepare('SELECT * FROM tasks WHERE id BETWEEN ? AND ?').all(2, 5));

// ============ IN - СПИСОК ЗНАЧЕНИЙ ============
console.log("\n--- Приоритет high или medium (IN) ---");
console.log(db.prepare("SELECT * FROM tasks WHERE priority IN ('high', 'medium')").all());

// ============ АГРЕГАТНЫЕ ФУНКЦИИ ============
console.log('\n--- Агрегатные функции ---');
console.log(db.prepare(`
  SELECT
    COUNT(*)        AS total,
    SUM(done)       AS doneCount,
    AVG(done)       AS doneShare,
    MAX(project_id) AS maxProjectId,
    MIN(project_id) AS minProjectId
  FROM tasks
`).get());

// ============ GROUP BY ============
console.log('\n--- GROUP BY done ---');
console.log(db.prepare('SELECT done, COUNT(*) AS cnt FROM tasks GROUP BY done').all());
console.log('\n--- GROUP BY priority ---');
console.log(db.prepare('SELECT priority, COUNT(*) AS cnt FROM tasks GROUP BY priority').all());

// ============ INNER JOIN ============
console.log('\n--- INNER JOIN: задачи с названием проекта ---');
console.log(db.prepare(`
  SELECT t.id, t.title, t.priority, p.name AS project
  FROM tasks t
  INNER JOIN projects p ON p.id = t.project_id
  ORDER BY t.id
`).all());

// ============ LEFT JOIN ============
console.log('\n--- LEFT JOIN: все проекты, включая пустые ---');
console.log(db.prepare(`
  SELECT p.name AS project, COUNT(t.id) AS tasks
  FROM projects p
  LEFT JOIN tasks t ON t.project_id = p.id
  GROUP BY p.id
`).all());

// ============ GROUP BY + HAVING ============
console.log('\n--- GROUP BY + HAVING: проекты, где больше 1 задачи ---');
console.log(db.prepare(`
  SELECT p.name AS project, COUNT(*) AS tasks
  FROM tasks t
  JOIN projects p ON p.id = t.project_id
  GROUP BY p.id
  HAVING COUNT(*) > 1
`).all());

// ============ ПОДЗАПРОС ============
console.log('\n--- Подзапрос: задачи проекта с наибольшим числом задач ---');
console.log(db.prepare(`
  SELECT id, title, project_id FROM tasks
  WHERE project_id = (
    SELECT project_id FROM tasks
    GROUP BY project_id
    ORDER BY COUNT(*) DESC
    LIMIT 1
  )
`).all());

// ============ ТРАНЗАКЦИЯ: COMMIT ============
console.log('\n--- Транзакция: COMMIT ---');
db.exec('BEGIN');
db.prepare('UPDATE tasks SET priority = ? WHERE id = ?').run('low', 1);
db.prepare('UPDATE tasks SET priority = ? WHERE id = ?').run('low', 2);
db.exec('COMMIT');
console.log('После COMMIT:', db.prepare('SELECT id, priority FROM tasks WHERE id IN (1, 2)').all());

// ============ ТРАНЗАКЦИЯ: ROLLBACK ============
console.log('\n--- Транзакция: ROLLBACK ---');
db.exec('BEGIN');
db.prepare('DELETE FROM tasks WHERE project_id = ?').run(1);
console.log('Внутри транзакции задач:', db.prepare('SELECT COUNT(*) AS n FROM tasks').get().n);
db.exec('ROLLBACK');
console.log('После ROLLBACK задач:', db.prepare('SELECT COUNT(*) AS n FROM tasks').get().n);

// ============ ИНДЕКС ============
console.log('\n--- Индексы таблицы tasks ---');
console.log(db.prepare("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'tasks'").all());
console.log('\n--- EXPLAIN QUERY PLAN: поиск по project_id использует индекс ---');
console.log(db.prepare('EXPLAIN QUERY PLAN SELECT * FROM tasks WHERE project_id = 1').all());

db.close();
