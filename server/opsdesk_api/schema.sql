-- OpsDesk schema. Money is stored as integer cents; timestamps as ISO-8601 UTC
-- strings (which sort chronologically). Enumerations are enforced with CHECK
-- constraints so bad data cannot get in even by bypassing the API.

CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY,
    email         TEXT    NOT NULL UNIQUE COLLATE NOCASE,
    name          TEXT    NOT NULL,
    password_hash TEXT    NOT NULL,
    role          TEXT    NOT NULL CHECK (role IN ('agent', 'admin')),
    created_at    TEXT    NOT NULL,
    -- Tokens issued before this moment are rejected (see auth.py).
    password_changed_at TEXT
);

CREATE TABLE IF NOT EXISTS id_sequences (
    name       TEXT    PRIMARY KEY,
    next_value INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS orders (
    id             TEXT    PRIMARY KEY,
    customer_name  TEXT    NOT NULL,
    customer_email TEXT    NOT NULL,
    status         TEXT    NOT NULL
        CHECK (status IN ('pending', 'processing', 'shipped', 'delivered', 'cancelled')),
    total_cents    INTEGER NOT NULL CHECK (total_cents >= 0),
    created_at     TEXT    NOT NULL
);

CREATE TABLE IF NOT EXISTS order_items (
    id          INTEGER PRIMARY KEY,
    order_id    TEXT    NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
    position    INTEGER NOT NULL,
    sku         TEXT    NOT NULL,
    name        TEXT    NOT NULL,
    quantity    INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 999),
    price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
    UNIQUE (order_id, position)
);

CREATE TABLE IF NOT EXISTS tickets (
    id              TEXT PRIMARY KEY,
    subject         TEXT NOT NULL,
    description     TEXT NOT NULL,
    status          TEXT NOT NULL
        CHECK (status IN ('open', 'in_progress', 'waiting', 'resolved', 'closed')),
    priority        TEXT NOT NULL CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
    assignee        TEXT,
    linked_order_id TEXT REFERENCES orders (id) ON DELETE SET NULL,
    created_at      TEXT NOT NULL,
    updated_at      TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets (status);
CREATE INDEX IF NOT EXISTS idx_tickets_priority ON tickets (priority);
CREATE INDEX IF NOT EXISTS idx_tickets_updated_at ON tickets (updated_at);
CREATE INDEX IF NOT EXISTS idx_tickets_linked_order ON tickets (linked_order_id);

CREATE TABLE IF NOT EXISTS ticket_comments (
    id         INTEGER PRIMARY KEY,
    ticket_id  TEXT    NOT NULL REFERENCES tickets (id) ON DELETE CASCADE,
    author_id  INTEGER REFERENCES users (id) ON DELETE SET NULL,
    body       TEXT    NOT NULL,
    created_at TEXT    NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_comments_ticket ON ticket_comments (ticket_id, created_at);

-- Append-only audit trail of everything that happened to a ticket.
CREATE TABLE IF NOT EXISTS ticket_events (
    id         INTEGER PRIMARY KEY,
    ticket_id  TEXT    NOT NULL REFERENCES tickets (id) ON DELETE CASCADE,
    actor_id   INTEGER REFERENCES users (id) ON DELETE SET NULL,
    kind       TEXT    NOT NULL CHECK (kind IN (
        'created', 'status_changed', 'priority_changed', 'assignee_changed', 'commented'
    )),
    from_value TEXT,
    to_value   TEXT,
    created_at TEXT    NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_events_ticket ON ticket_events (ticket_id, id);

INSERT OR IGNORE INTO id_sequences (name, next_value) VALUES ('ticket', 2000), ('order', 1000);
