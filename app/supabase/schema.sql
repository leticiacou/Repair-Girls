-- Repair Girls App — schema Supabase (modo produção)
-- Cole no SQL Editor do Supabase ou rode com supabase db push.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text,
  role text not null default 'client' check (role in ('client', 'professional')),
  phone text,
  location text,
  photo text,
  lat double precision,
  lng double precision,
  declaration boolean not null default false,
  specialty text,
  services text[] default '{}',
  service_area text,
  neighborhoods text[] default '{}',
  experience_years integer default 0,
  services_done integer default 0,
  rating numeric(3,1) default 5.0,
  review_count integer default 0,
  availability text,
  created_at timestamptz not null default now()
);

create table if not exists public.demands (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.profiles(id) on delete cascade,
  professional_id uuid references public.profiles(id),
  service text not null,
  neighborhood text,
  address text,
  lat double precision,
  lng double precision,
  scheduled_date date,
  scheduled_time text,
  description text,
  payment text default 'pix',
  suggested_price numeric(10,2),
  proposed_price numeric(10,2),
  proposed_by uuid references public.profiles(id),
  proposed_by_name text,
  accepted_by uuid references public.profiles(id),
  declined_by uuid[] default '{}',
  status text not null default 'open' check (status in ('open','proposed','accepted','rejected','completed','cancelled','expired')),
  review jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  responded_at timestamptz,
  completed_at timestamptz
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  message text,
  demand_id uuid references public.demands(id) on delete set null,
  link text,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.course_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  course_id text not null,
  course_name text,
  amount numeric(10,2),
  status text default 'paid_simulated',
  created_at timestamptz not null default now()
);

create index if not exists demands_client_idx on public.demands(client_id);
create index if not exists demands_status_idx on public.demands(status);
create index if not exists notifications_user_idx on public.notifications(user_id);

alter table public.profiles enable row level security;
alter table public.demands enable row level security;
alter table public.notifications enable row level security;
alter table public.course_purchases enable row level security;

-- Profiles: cada usuária vê o próprio perfil; clientes veem profissionais; profissionais veem clientes das próprias demandas.
create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
create policy "profiles_select_professionals" on public.profiles for select using (role = 'professional');
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id);

-- Demands: cliente vê as próprias; profissional vê abertas/compatíveis e as que envolvem ela.
create policy "demands_select_client" on public.demands for select using (auth.uid() = client_id);
create policy "demands_select_open" on public.demands for select using (status in ('open','proposed'));
create policy "demands_select_involved" on public.demands for select using (auth.uid() = professional_id or auth.uid() = proposed_by or auth.uid() = accepted_by);
create policy "demands_insert_client" on public.demands for insert with check (auth.uid() = client_id);
create policy "demands_update_client" on public.demands for update using (auth.uid() = client_id);
create policy "demands_update_professional" on public.demands for update using (auth.uid() = proposed_by or auth.uid() = accepted_by or auth.uid() = professional_id);

-- Notificações: cada usuária vê e atualiza apenas as suas.
create policy "notifications_select_own" on public.notifications for select using (auth.uid() = user_id);
create policy "notifications_insert" on public.notifications for insert with check (auth.uid() = user_id or auth.role() = 'service_role');
create policy "notifications_update_own" on public.notifications for update using (auth.uid() = user_id);

-- Compras de cursos: cada usuária vê as próprias.
create policy "purchases_select_own" on public.course_purchases for select using (auth.uid() = user_id);
create policy "purchases_insert_own" on public.course_purchases for insert with check (auth.uid() = user_id);
