CREATE TABLE IF NOT EXISTS workflow_spaces (
    id TEXT PRIMARY KEY,
    active_config TEXT,
    active_run TEXT
);
CREATE TABLE IF NOT EXISTS workflow_configs (
    space_id TEXT NOT NULL REFERENCES workflow_spaces(id),
    id TEXT NOT NULL,
    definition TEXT NOT NULL,
    PRIMARY KEY (space_id, id)
);
CREATE TABLE IF NOT EXISTS workflow_instances (
    id TEXT PRIMARY KEY,
    space_id TEXT NOT NULL,
    config_id TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('waiting','completed','rejected','withdrawn')),
    version INTEGER NOT NULL,
    state TEXT NOT NULL,
    FOREIGN KEY (space_id, config_id) REFERENCES workflow_configs(space_id, id)
);
CREATE INDEX IF NOT EXISTS workflow_instances_space ON workflow_instances(space_id);
CREATE TABLE IF NOT EXISTS workflow_decisions (
    instance_id TEXT NOT NULL REFERENCES workflow_instances(id),
    version INTEGER NOT NULL,
    node_id INTEGER NOT NULL,
    role_id TEXT NOT NULL,
    action TEXT NOT NULL CHECK (action IN ('approve','reject','withdraw','transfer')),
    to_role_id TEXT,
    decided_at INTEGER NOT NULL,
    PRIMARY KEY (instance_id, version)
);

-- 接管已有工作流时确认旧表包含所需列。
SELECT id, active_config, active_run FROM workflow_spaces LIMIT 0;
SELECT space_id, id, definition FROM workflow_configs LIMIT 0;
SELECT id, space_id, config_id, status, version, state FROM workflow_instances LIMIT 0;
SELECT instance_id, version, node_id, role_id, action, to_role_id, decided_at FROM workflow_decisions LIMIT 0;
