-- ============================================================================
-- CHIPÁ MAGNA · ESQUEMA DE BASE DE DATOS PARA SUPABASE (PostgreSQL)
-- Ejecutar una sola vez en Supabase > SQL Editor
-- ============================================================================

-- 1. Base de comercios / compradores mayoristas registrados (+10 kg)
create table if not exists public.wholesale_leads (
  id text primary key,                        -- Ej: WL-261210-3B9C
  first_name text not null,
  last_name text not null,
  business_name text not null,
  business_type text not null,
  phone text not null,
  email text not null,
  barrio text not null,
  cuit text not null default '',
  social_or_address text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_wholesale_leads_created_at on public.wholesale_leads (created_at desc);
create index if not exists idx_wholesale_leads_email on public.wholesale_leads (email);

alter table public.wholesale_leads enable row level security;

-- 2. Pedidos (minoristas y mayoristas) con trazabilidad completa de Mercado Pago
create table if not exists public.orders (
  id text primary key,                        -- Ej: CM-261210-4F8A
  order_type text not null default 'retail'
    check (order_type in ('retail', 'wholesale')),
  lead_id text references public.wholesale_leads(id) on delete set null,
  status text not null default 'pending'      -- pending | pending_payment | paid | rejected
    check (status in ('pending', 'pending_payment', 'paid', 'rejected')),
  status_token text not null,                 -- Token opaco por orden para /api/order-status
  items jsonb not null,                       -- Snapshot inmutable de ítems y precios cobrados
  total_ars integer not null check (total_ars > 0),
  total_units integer not null check (total_units > 0),
  has_wholesale boolean not null default false,
  delivery_mode text not null check (delivery_mode in ('envio', 'retiro')),
  barrio text not null default '',
  format text not null,
  note text not null default '',
  customer_name text not null,
  customer_lastname text not null default '',
  customer_phone text not null,
  customer_email text not null default '',
  business_name text not null default '',
  business_type text not null default '',
  business_cuit text not null default '',
  business_social text not null default '',
  mp_preference_id text,
  mp_payment_id text,
  mp_payment_status text,
  paid_at timestamptz,
  owner_notified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_orders_type on public.orders (order_type);
create index if not exists idx_orders_status on public.orders (status);
create index if not exists idx_orders_created_at on public.orders (created_at desc);
create unique index if not exists idx_orders_mp_payment_id
  on public.orders (mp_payment_id)
  where mp_payment_id is not null;

-- Seguridad: habilitar RLS sin políticas públicas (solo accede el backend con service_role)
alter table public.orders enable row level security;
