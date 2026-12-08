# Лабораторная работа №4

**Основы SQL. Работа с SQLite**

**Студент:** Абдуллоев Орифжон

**Группа:** ПИЖ-б-о-25-1(1)

**Направление:** 09.03.04 «Программная инженерия»

**Вариант:** 1

**СУБД:** SQLite (Node.js + better-sqlite3)

**Уровень:** продвинутый


## Цель работы

Освоить базовые операции SQL. Научиться создавать таблицы, наполнять их данными, выполнять выборку, обновление и удаление записей. Понять разницу между SQL-запросами и работой с данными в памяти. Научиться использовать SQLite в качестве локальной СУБД для прототипирования и обучения.

## Теоретическое обоснование

SQL (Structured Query Language) это декларативный язык запросов для работы с реляционными базами данных. В запросе описывается, какие данные нужны, а как их получить, решает сама СУБД. Команды делятся на группы: DDL создаёт структуру (`CREATE TABLE`), DML работает с данными (`INSERT`, `SELECT`, `UPDATE`, `DELETE`), DCL управляет доступом, TCL управляет транзакциями (`BEGIN`, `COMMIT`, `ROLLBACK`).

SQLite это встроенная реляционная СУБД, которая хранит всю базу в одном файле и не требует отдельного сервера. Она поддерживает ACID-транзакции, кроссплатформенна и удобна для обучения и прототипов. Ограничения: нет конкурентной записи, нет сетевого доступа, ограниченное масштабирование. Типы данных динамические: `INTEGER`, `REAL`, `TEXT`, `BLOB`, `NULL`. Синтаксис SQL почти не отличается от PostgreSQL и MySQL, поэтому навыки переносятся.

В ЛР №2–3 данные лежали в массивах в памяти сервера и пропадали при перезапуске. База данных хранит данные постоянно, умеет фильтровать, сортировать, группировать и объединять таблицы на своей стороне, а связи между сущностями защищает внешними ключами. В Node.js используется библиотека `better-sqlite3` с синхронным API. Значения в запросы передаются через параметры `?`, что защищает от SQL-инъекций.

## Выполнение индивидуального задания

Вариант 1, сущность Задачи (`tasks`). Поля: `id`, `title`, `done`, `priority`. Вторая сущность: Проекты (`projects`), связь `task.project_id → project.id`. Поля для сортировки: `title`, `priority`. Поля для группировки: `done`, `priority`. Выполнен продвинутый уровень, он включает базовый и средний.

Структура проекта:

```text
lab4-sql-basics/
├── README.md
├── db.js
├── init_db.sql
├── package.json
├── .gitignore
└── screenshots/
```

Запуск:

```bash
npm install
npm start
```

### Скрипт миграции `init_db.sql`

**Листинг 1.** Создание таблиц и индексов

```sql
PRAGMA foreign_keys = ON;

DROP TABLE IF EXISTS tasks;
DROP TABLE IF EXISTS projects;

CREATE TABLE projects (
  id   INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE tasks (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  title      TEXT NOT NULL,
  done       INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0, 1)),
  priority   TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  project_id INTEGER,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL
);

CREATE INDEX idx_tasks_project_id ON tasks(project_id);
CREATE INDEX idx_tasks_title ON tasks(title);
```



### Код скрипта `db.js`

Полный код находится в файле `db.js`.

**Листинг 2.** Подключение и создание таблиц

```js
const fs = require('fs');
const Database = require('better-sqlite3');

const db = new Database('lab4.db');
db.pragma('foreign_keys = ON');

db.exec(fs.readFileSync('init_db.sql', 'utf8'));
console.log('Таблицы projects и tasks созданы, индексы добавлены');
```


**Листинг 3.** INSERT, SELECT, WHERE, UPDATE, DELETE

```js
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

console.log(db.prepare('SELECT * FROM tasks').all());
console.log(db.prepare('SELECT * FROM tasks WHERE done = ?').all(0));

db.prepare('UPDATE tasks SET done = 1 WHERE id = ?').run(3);
db.prepare('DELETE FROM tasks WHERE id = ?').run(8);
```



**Листинг 4.** ORDER BY, LIMIT и OFFSET, LIKE, BETWEEN, IN

```js
db.prepare('SELECT id, title, priority FROM tasks ORDER BY title ASC').all();
db.prepare(`
  SELECT id, title, priority FROM tasks
  ORDER BY CASE priority WHEN 'high' THEN 3 WHEN 'medium' THEN 2 ELSE 1 END DESC, title ASC
`).all();

db.prepare('SELECT id, title FROM tasks ORDER BY id LIMIT 3 OFFSET 0').all();
db.prepare('SELECT id, title FROM tasks ORDER BY id LIMIT 3 OFFSET 3').all();

db.prepare('SELECT * FROM tasks WHERE title LIKE ?').all('%ЛР%');
db.prepare('SELECT * FROM tasks WHERE id BETWEEN ? AND ?').all(2, 5);
db.prepare("SELECT * FROM tasks WHERE priority IN ('high', 'medium')").all();
```



**Листинг 5.** Агрегатные функции и GROUP BY

```js
db.prepare(`
  SELECT
    COUNT(*)        AS total,
    SUM(done)       AS doneCount,
    AVG(done)       AS doneShare,
    MAX(project_id) AS maxProjectId,
    MIN(project_id) AS minProjectId
  FROM tasks
`).get();

db.prepare('SELECT done, COUNT(*) AS cnt FROM tasks GROUP BY done').all();
db.prepare('SELECT priority, COUNT(*) AS cnt FROM tasks GROUP BY priority').all();
```


**Листинг 6.** JOIN, LEFT JOIN, HAVING, подзапрос

```js
db.prepare(`
  SELECT t.id, t.title, t.priority, p.name AS project
  FROM tasks t
  INNER JOIN projects p ON p.id = t.project_id
  ORDER BY t.id
`).all();

db.prepare(`
  SELECT p.name AS project, COUNT(t.id) AS tasks
  FROM projects p
  LEFT JOIN tasks t ON t.project_id = p.id
  GROUP BY p.id
`).all();

db.prepare(`
  SELECT p.name AS project, COUNT(*) AS tasks
  FROM tasks t
  JOIN projects p ON p.id = t.project_id
  GROUP BY p.id
  HAVING COUNT(*) > 1
`).all();

db.prepare(`
  SELECT id, title, project_id FROM tasks
  WHERE project_id = (
    SELECT project_id FROM tasks
    GROUP BY project_id
    ORDER BY COUNT(*) DESC
    LIMIT 1
  )
`).all();
```



**Листинг 7.** Транзакции и индекс

```js
db.exec('BEGIN');
db.prepare('UPDATE tasks SET priority = ? WHERE id = ?').run('low', 1);
db.prepare('UPDATE tasks SET priority = ? WHERE id = ?').run('low', 2);
db.exec('COMMIT');

db.exec('BEGIN');
db.prepare('DELETE FROM tasks WHERE project_id = ?').run(1);
console.log(db.prepare('SELECT COUNT(*) AS n FROM tasks').get().n);
db.exec('ROLLBACK');
console.log(db.prepare('SELECT COUNT(*) AS n FROM tasks').get().n);

db.prepare('EXPLAIN QUERY PLAN SELECT * FROM tasks WHERE project_id = 1').all();
```



### Результат выполнения

### Скриншоты

| № | Запрос | Результат | Скриншот |
|---|---|---|---|
| 1 | `CREATE TABLE` (init_db.sql) | Таблицы и индексы созданы | ![](screenshots/create-table.png) |
| 2 | `INSERT` | 4 проекта и 8 задач | ![](screenshots/insert.png) |
| 3 | `SELECT * FROM tasks` | 8 записей | ![](screenshots/select-all.png) |
| 4 | `WHERE done = 0` | 5 невыполненных задач | ![](screenshots/select-where.png) |
| 5 | `UPDATE` | Задача 3 выполнена | ![](screenshots/update.png) |
| 6 | `DELETE` | Задача 8 удалена, осталось 7 | ![](screenshots/delete.png) |
| 7 | `ORDER BY title`, `ORDER BY priority` | Сортировка | ![](screenshots/order-by.png) |
| 8 | `LIMIT 3 OFFSET 0` и `OFFSET 3` | Две страницы | ![](screenshots/limit.png) |
| 9 | `LIKE '%ЛР%'` | Задачи 1 и 5 | ![](screenshots/like.png) |
| 10 | `BETWEEN 2 AND 5` | Задачи 2–5 | ![](screenshots/between.png) |
| 11 | `IN ('high', 'medium')` | Задачи с высоким и средним приоритетом | ![](screenshots/in.png) |
| 12 | Агрегатные функции | total 7, doneCount 3 | ![](screenshots/aggregate.png) |
| 13 | `GROUP BY done`, `GROUP BY priority` | Группировка | ![](screenshots/group-by.png) |
| 14 | `INNER JOIN` | Задачи с названием проекта | ![](screenshots/inner-join.png) |
| 15 | `LEFT JOIN` | Проект «Спорт» с 0 задач | ![](screenshots/left-join.png) |
| 16 | `GROUP BY + HAVING` | Учёба и Дом | ![](screenshots/having.png) |
| 17 | Подзапрос | Задачи проекта «Учёба» | ![](screenshots/subquery.png) |
| 18 | `COMMIT` | Приоритеты 1 и 2 изменены | ![](screenshots/commit.png) |
| 19 | `ROLLBACK` | 3 внутри, 7 после отката | ![](screenshots/rollback.png) |
| 20 | Индексы и `EXPLAIN QUERY PLAN` | Используется индекс | ![](screenshots/index.png) |

## Ответы на контрольные вопросы

**4. Как создать таблицу? Что такое PRIMARY KEY?**
Таблица создаётся командой `CREATE TABLE имя (поле тип ограничения, ...)`. `PRIMARY KEY` это первичный ключ, уникальный идентификатор строки: значения не повторяются и не равны NULL. В проекте `id INTEGER PRIMARY KEY AUTOINCREMENT` нумеруется базой автоматически.

**11. Как отсортировать данные? Что делает ORDER BY?**
`ORDER BY поле ASC|DESC` упорядочивает результат по возрастанию или убыванию. Можно указать несколько полей через запятую. Для сортировки по смыслу, как у приоритета, используется выражение `CASE`.

**12. Как ограничить количество строк? Что такое LIMIT и OFFSET?**
`LIMIT n` возвращает не больше n строк, `OFFSET m` пропускает первые m строк. Страница p при размере l получается как `LIMIT l OFFSET (p-1)*l`. Для предсказуемого результата нужен `ORDER BY`.

**13. Как реализовать поиск по подстроке? Что такое LIKE?**
`LIKE` сравнивает значение с шаблоном: `%` означает любое количество символов, `_` один символ. Запрос `WHERE title LIKE '%ЛР%'` найдёт все названия, содержащие «ЛР».

**17. Что такое GROUP BY? Для чего используется?**
`GROUP BY` объединяет строки с одинаковым значением поля в группы, к которым применяются агрегатные функции `COUNT`, `SUM`, `AVG`, `MIN`, `MAX`. В работе задачи сгруппированы по `done` и по `priority`.

**18. Чем отличается WHERE от HAVING?**
`WHERE` отбирает строки до группировки и не может использовать агрегатные функции. `HAVING` отбирает группы после группировки и работает с агрегатами, например `HAVING COUNT(*) > 1`.

**20. Как избежать SQL-инъекций? Что такое параметризованные запросы?**
Нельзя склеивать пользовательский ввод со строкой запроса. Нужно использовать параметры: `db.prepare('SELECT * FROM tasks WHERE id = ?').get(id)`. Драйвер передаёт значение отдельно от текста запроса, поэтому оно всегда трактуется как данные, а не как SQL-код.

**21. Что такое FOREIGN KEY? Зачем нужен?**
Внешний ключ это поле, которое ссылается на первичный ключ другой таблицы. Он гарантирует целостность: нельзя создать задачу с несуществующим `project_id`. В SQLite проверка включается командой `PRAGMA foreign_keys = ON`.

**22. Что такое JOIN? Какие виды JOIN вы знаете?**
`JOIN` объединяет строки двух таблиц по условию, обычно по ключу. Виды: `INNER JOIN`, `LEFT JOIN`, `RIGHT JOIN`, `FULL JOIN`, `CROSS JOIN`. В SQLite `RIGHT` и `FULL` поддерживаются в новых версиях.

**23. Чем отличается INNER JOIN от LEFT JOIN?**
`INNER JOIN` возвращает только строки, для которых нашлась пара в обеих таблицах. `LEFT JOIN` возвращает все строки левой таблицы, а недостающие значения правой заполняет NULL. Проект «Спорт» без задач виден только в `LEFT JOIN`.

**24. Что такое подзапрос? Приведите пример.**
Это запрос внутри другого запроса. Пример из работы: `WHERE project_id = (SELECT project_id FROM tasks GROUP BY project_id ORDER BY COUNT(*) DESC LIMIT 1)` выбирает задачи проекта с наибольшим числом задач.

**25. Что такое транзакция? Что делают BEGIN, COMMIT, ROLLBACK?**
Транзакция это группа операций, которая выполняется целиком или не выполняется совсем. `BEGIN` начинает её, `COMMIT` фиксирует изменения, `ROLLBACK` отменяет всё, что сделано после `BEGIN`. В работе откат вернул 7 задач после удаления.

**26. Что такое индекс? Зачем нужен? Как создать?**
Индекс это вспомогательная структура, которая ускоряет поиск по полю, чтобы не просматривать всю таблицу. Создаётся командой `CREATE INDEX idx_tasks_project_id ON tasks(project_id)`. Цена индекса: дополнительное место и более медленные вставки.

**27. Как организовать миграции БД?**
Изменения схемы хранятся в отдельных SQL-файлах и применяются по порядку. В работе это `init_db.sql`, который удаляет и заново создаёт таблицы и индексы, поэтому его можно запускать повторно.

## Вывод

В работе создана база SQLite с двумя связанными таблицами, задачами и проектами. Выполнены все операции CRUD, сортировка, пагинация, `LIKE`, `BETWEEN`, `IN`, агрегатные функции, `GROUP BY` и `HAVING`, `INNER JOIN` и `LEFT JOIN`, подзапрос, транзакции с `COMMIT` и `ROLLBACK`, индексы. Схема вынесена в скрипт миграции `init_db.sql`, а запросы выполняются из Node.js через `better-sqlite3` с параметрами.

Нового узнал, что SQLite не проверяет внешние ключи, пока не включить `PRAGMA foreign_keys`, что у `LEFT JOIN` нужно считать `COUNT(t.id)`, а не `COUNT(*)`, и что `WHERE` и `HAVING` работают на разных этапах. Основная сложность была в сортировке по приоритету, которая по алфавиту даёт неверный порядок, и в выборе подзапроса для проекта с наибольшим числом задач.

## Список использованных источников

1. SQLite, официальный сайт: https://www.sqlite.org/
2. SQLite Tutorial: https://www.sqlitetutorial.net/
3. SQLBolt, интерактивный курс SQL: https://sqlbolt.com/
4. better-sqlite3 (npm): https://www.npmjs.com/package/better-sqlite3
5. MDN, SQL: https://developer.mozilla.org/ru/docs/Glossary/SQL
