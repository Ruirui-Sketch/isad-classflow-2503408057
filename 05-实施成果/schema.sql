-- ClassFlow D4 | SQLite 3.38+ with JSON | 仅供全新的本地演示库
PRAGMA foreign_keys = ON;
BEGIN;

CREATE TABLE cf_classroom (
    room        TEXT PRIMARY KEY CHECK(length(trim(room)) BETWEEN 1 AND 48),
    teacher_key TEXT NOT NULL CHECK(length(trim(teacher_key)) > 0),
    opened_ms   INTEGER NOT NULL CHECK(opened_ms >= 0),
    closed_ms   INTEGER CHECK(closed_ms IS NULL OR closed_ms >= opened_ms)
) STRICT;
CREATE INDEX ix_room_teacher ON cf_classroom(teacher_key, opened_ms);

CREATE TABLE cf_danmaku (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room TEXT NOT NULL REFERENCES cf_classroom(room) ON DELETE RESTRICT,
    actor_key TEXT NOT NULL, request_id TEXT NOT NULL,
    nickname TEXT NOT NULL, content TEXT NOT NULL CHECK(length(trim(content)) BETWEEN 1 AND 200),
    epoch INTEGER NOT NULL DEFAULT 0,
    decision TEXT NOT NULL DEFAULT 'live' CHECK(decision IN ('live','hidden')),
    visible INTEGER NOT NULL DEFAULT 1 CHECK(visible IN (0,1) AND visible=(decision='live')),
    created_ms INTEGER NOT NULL CHECK(created_ms >= 0),
    UNIQUE(room, actor_key, request_id)
) STRICT;
CREATE INDEX ix_danmaku_cursor ON cf_danmaku(room, id);

-- 私下提问和公开投稿没有相互转换的接口。
CREATE TABLE cf_private_note (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room TEXT NOT NULL REFERENCES cf_classroom(room),
    actor_key TEXT NOT NULL, request_id TEXT NOT NULL,
    nickname TEXT NOT NULL, content TEXT NOT NULL CHECK(length(content) BETWEEN 1 AND 200),
    reply TEXT CHECK(length(reply) BETWEEN 1 AND 300), created_ms INTEGER NOT NULL,
    UNIQUE(room,actor_key,request_id)
) STRICT;
CREATE INDEX ix_note_owner ON cf_private_note(room,actor_key,id);

CREATE TABLE cf_questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room TEXT NOT NULL REFERENCES cf_classroom(room) ON DELETE RESTRICT,
    request_id TEXT NOT NULL,
    stem TEXT NOT NULL CHECK(length(trim(stem)) BETWEEN 1 AND 500),
    options TEXT NOT NULL CHECK(json_valid(options) AND json_type(options)='array'
                              AND json_array_length(options) BETWEEN 2 AND 4),
    answer_index INTEGER CHECK(answer_index IS NULL OR
                               answer_index BETWEEN 0 AND json_array_length(options)-1),
    explanation TEXT, seats INTEGER NOT NULL DEFAULT 0 CHECK(seats BETWEEN 0 AND 5000), published INTEGER NOT NULL DEFAULT 1 CHECK(published IN (0,1)),
    created_ms INTEGER NOT NULL CHECK(created_ms >= 0),
    deadline_ms INTEGER NOT NULL CHECK(deadline_ms >= created_ms),
    UNIQUE(room, id), UNIQUE(room, request_id)
) STRICT;
CREATE INDEX ix_question_cursor ON cf_questions(room, published, id);

CREATE TABLE cf_answers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room TEXT NOT NULL, question_id INTEGER NOT NULL,
    actor_key TEXT NOT NULL, request_id TEXT NOT NULL,
    participant_key TEXT, display_name TEXT NOT NULL,
    choice INTEGER NOT NULL CHECK(choice BETWEEN 0 AND 3),
    created_ms INTEGER NOT NULL CHECK(created_ms >= 0),
    FOREIGN KEY(room, question_id) REFERENCES cf_questions(room, id) ON DELETE RESTRICT,
    UNIQUE(room, question_id, actor_key, request_id)
) STRICT;
CREATE INDEX ix_answer_last
    ON cf_answers(room, question_id, participant_key, created_ms DESC, id DESC);

CREATE TABLE cf_stats_snapshot (
    snapshot_id TEXT PRIMARY KEY CHECK(length(trim(snapshot_id)) > 0),
    room TEXT NOT NULL,
    question_id INTEGER NOT NULL,
    owner_key TEXT NOT NULL CHECK(length(trim(owner_key)) > 0),
    as_of_ms INTEGER NOT NULL CHECK(as_of_ms >= 0),
    expires_ms INTEGER NOT NULL CHECK(expires_ms > as_of_ms),
    unit TEXT NOT NULL CHECK(unit IN ('人','份')),
    total INTEGER NOT NULL CHECK(total > 0),
    counts TEXT NOT NULL CHECK(json_valid(counts) AND json_type(counts)='array'
                              AND json_array_length(counts) BETWEEN 2 AND 4),
    correct_count INTEGER CHECK(correct_count IS NULL OR correct_count BETWEEN 0 AND total),
    excluded INTEGER NOT NULL DEFAULT 0 CHECK(excluded >= 0),
    FOREIGN KEY(room, question_id) REFERENCES cf_questions(room, id) ON DELETE RESTRICT
) STRICT;
CREATE INDEX ix_snapshot_lookup
    ON cf_stats_snapshot(owner_key, room, question_id, as_of_ms DESC);
CREATE INDEX ix_snapshot_expiry ON cf_stats_snapshot(expires_ms);

CREATE TRIGGER check_snapshot BEFORE INSERT ON cf_stats_snapshot
BEGIN
    SELECT CASE WHEN
      EXISTS (SELECT 1 FROM json_each(NEW.counts) WHERE type <> 'integer' OR value < 0)
      OR (SELECT sum(value) FROM json_each(NEW.counts)) <> NEW.total
      OR json_array_length(NEW.counts) <> (
          SELECT json_array_length(options) FROM cf_questions
          WHERE room = NEW.room AND id = NEW.question_id)
      THEN RAISE(ABORT, 'invalid option counts') END;
END;

CREATE TRIGGER freeze_snapshot BEFORE UPDATE ON cf_stats_snapshot
BEGIN
    SELECT RAISE(ABORT, 'create a new snapshot instead');
END;

CREATE VIEW v_student_questions AS
    SELECT id, room, stem, options, published, seats, created_ms, deadline_ms
    FROM cf_questions WHERE published=1;
COMMIT;
