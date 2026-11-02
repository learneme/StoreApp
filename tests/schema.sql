-- done
CREATE TABLE Blocks(
    block_id INTEGER PRIMARY KEY,
    block_name TEXT,
);

CREATE TABLE SubBlocks(
    sub_block_id INTEGER PRIMARY KEY,
    sub_block_name TEXT,
    FOREIGN KEY (block_id) REFERENCES Blocks(block_id),
);

CREATE TABLE Items(
    item_id TEXT PRIMARY KEY,
    item_name TEXT UNIQUE,
    item_image TEXT,
    quantity NUMERIC,
    price NUMERIC NOT NULL,
    item_cordinate NUMERIC,

    FOREIGN KEY (sub_block_id) REFERENCES SubBlocks(sub_block_id)
);
CREATE TABLE Workers(
    worker_id INTEGER,
    worker_name TEXT,
    worker_family_name TEXT,
    worker_number INTEGER,
    role TEXT
);

CREATE TABLE Clients(
    client_id INTEGER,
    client_name TEXT,
    client_family_name TEXT,
    client_number INTEGER,
    company_name TEXT
);
CREATE TABLE Stock_Update(
    update_id INTEGER PRIMARY KEY,
    update_date NUMERIC DEFAULT CURRENT_TIMESTAMP,
    action_type TEXT NOT NULL,
    note TEXT,
    FOREIGN KEY (item_id) REFERENCES Items(item_id),
    FOREIGN KEY (worker_id) REFERENCES Workers(worker_id)
);

CREATE TABLE Sells(
    sell_id INTEGER,
    sell_date NUMERIC DEFAULT CURRENT_TIMESTAMP,
    quantity NUMERIC,
    FOREIGN KEY (client_id) REFERENCES Clients(client_id),
    FOREIGN KEY (worker_id) REFERENCES Workers(worker_id),
    FOREIGN KEY (item_id) REFERENCES Items(item_id)
);

CREATE TABLE Formations(
    formation_id INTEGER PRIMARY KEY,
    formation_name TEXT NOT NULL,
    description TEXT,
    level TEXT,
    prix NUMERIC
);

CREATE TABLE Students(
    student_id INTEGER PRIMARY KEY,
    student_name TEXT,
    student_family_name TEXT,
    education TEXT,
    number INTEGER
);

CREATE TABLE Seasons(
    season_id INTEGER PRIMARY KEY,
    season_start_date NUMERIC,
    season_end_date NUMERIC,
    FOREIGN KEY (formation_id) REFERENCES Formation(formation_id)
);

CREATE TABLE Enroll(
    enroll_id INTEGER PRIMARY KEY,
    FOREIGN KEY (season_id) REFERENCES Season(season_id),
    FOREIGN KEY (student_id) REFERENCES Student(student_id)
);
-- done