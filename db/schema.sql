create schema if not exists meritly;
revoke all on schema meritly from public;
create table if not exists meritly.events (
 id uuid primary key, config jsonb not null, winners jsonb, created_at timestamptz not null default now()
);
create table if not exists meritly.judges (
 id uuid primary key, event uuid not null references meritly.events(id), name text not null, panel text not null, token_hash text unique, expires_at timestamptz not null default now()+ interval '30 days'
);
create table if not exists meritly.ballots (
 judge uuid not null references meritly.judges(id), team text not null, scores jsonb not null, note text not null, submitted_at timestamptz not null default now(), primary key(judge,team)
);
create table if not exists meritly.limits (bucket text primary key, count integer not null, until_at timestamptz not null);
revoke all on all tables in schema meritly from public;
