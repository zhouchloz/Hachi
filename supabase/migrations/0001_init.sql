-- Hachi v2 schema. Run once in the Supabase SQL editor, or with `supabase db push`.
-- Every table has row level security enabled and NO policies: the browser's anon key can read and write
-- nothing. Only the server (service-role key, held in Vercel environment variables) touches these tables.
-- No birth dates, birth times or birthplaces are stored anywhere in this schema.

create table if not exists readings (                 -- one pet profile + its calculated chart + its one compatibility pairing
  id uuid primary key,
  species text not null check (species in ('dog','cat','other')),
  pet_name text not null default '',
  owner_name text not null default '',
  pet_chart jsonb,                                     -- calculated pillars only: {"year":{"status":"ok","ganzhi":"壬寅"},...}
  owner_chart jsonb,                                   -- the owner's calculated pillars, used for the compatibility reading
  compat_score int check (compat_score between 0 and 100),   -- Hachi's symbolic compatibility index, shown as a percentage
  compat_archetype text,   -- id of one of the ten archetypes in server/content/compatibility.json
  method_version text,                                 -- compatibility method that produced the score
  library_version text,                                -- content versions the reading was served from
  pet_corrections int not null default 0,
  owner_corrections int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists reading_sessions (         -- anonymous sessions; the token itself is never stored
  token_hash text primary key,                         -- sha-256 of the bearer token
  reading_id uuid not null references readings(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists reading_sessions_reading on reading_sessions(reading_id);

create table if not exists payments (                 -- one row per checkout attempt
  id uuid primary key,
  reading_id uuid not null references readings(id),
  provider text not null,                              -- 'stripe' | 'mock'
  provider_session_id text not null unique,            -- Stripe Checkout Session id
  provider_payment_ref text,                           -- Stripe payment_intent, used to match refunds
  status text not null check (status in ('pending','paid','failed','expired','refunded')),
  amount int not null,                                 -- minor units, set by the server (288)
  currency text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists payments_reading on payments(reading_id);
create index if not exists payments_ref on payments(provider_payment_ref);

create table if not exists webhook_events (           -- idempotency: each provider event is applied once
  event_id text primary key,
  processed_at timestamptz not null default now()
);

create table if not exists entitlements (             -- premium access; written only by verified webhooks
  reading_id uuid primary key references readings(id),
  status text not null check (status in ('active','revoked')),
  payment_id uuid not null references payments(id),
  recovery_hash text not null unique,                  -- sha-256 of the recovery code
  granted_at timestamptz not null default now(),
  revoked_at timestamptz
);

alter table readings enable row level security;
alter table reading_sessions enable row level security;
alter table payments enable row level security;
alter table webhook_events enable row level security;
alter table entitlements enable row level security;

-- Belt and braces: besides row level security with no policies, the public roles hold no privileges at all on these
-- tables. Only the server's secret key (service_role) can reach them.
revoke all on table readings, reading_sessions, payments, webhook_events, entitlements from anon, authenticated;
