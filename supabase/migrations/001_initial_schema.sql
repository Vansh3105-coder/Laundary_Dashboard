
-- ==========================================
-- LAUNDRYDESK - INITIAL DATABASE SCHEMA
-- Section 1: Extensions
-- ==========================================

-- Generate unique IDs for database records
create extension if not exists "pgcrypto";

-- ==========================================
-- Section 2: Profiles
-- ==========================================

create table public.profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    full_name text,
    created_at timestamptz not null default now()
);


-- ==========================================
-- Section 3: PGs
-- ==========================================

create table public.pgs (
    id uuid primary key default gen_random_uuid(),

    owner_id uuid not null
        references public.profiles(id) on delete cascade,

    name text not null,
    address text,
    contact_number text,

    is_active boolean not null default true,

    created_at timestamptz not null default now(),
    constraint unique_pg_owner_pair
    unique (id, owner_id)
);

-- Quickly find all PGs belonging to an admin
create index idx_pgs_owner_id
on public.pgs(owner_id);

-- ==========================================
-- Section 4: Automatic Profile Creation
-- ==========================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    insert into public.profiles (id, full_name)
    values (
        new.id,
        new.raw_user_meta_data ->> 'full_name'
    );

    return new;
end;
$$;


create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_user();

-- ==========================================
-- Section 5: Customers
-- ==========================================

create table public.customers (
    id uuid primary key default gen_random_uuid(),

    pg_id uuid not null
        references public.pgs(id) on delete restrict,

    full_name text not null,
    phone text,
    room_number text,
    email text,
    address text,

    notes text,

    is_active boolean not null default true,

    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),

    constraint unique_customer_pg_pair
        unique (id, pg_id)

);

-- Find customers belonging to a particular PG
create index idx_customers_pg_id
on public.customers(pg_id);

-- Search customers by phone number
create index idx_customers_phone
on public.customers(phone);


-- ==========================================
-- Section 6: Clothing Types
-- ==========================================

create table public.clothing_types (
    id uuid primary key default gen_random_uuid(),

    owner_id uuid not null
        references public.profiles(id) on delete cascade,

    name text not null,
    description text,

    is_active boolean not null default true,

    created_at timestamptz not null default now(),

    constraint unique_clothing_type_per_owner
        unique (owner_id, name),

    constraint unique_clothing_type_owner_pair
        unique (id, owner_id)
);

create index idx_clothing_types_owner_id
on public.clothing_types(owner_id);


-- ==========================================
-- Section 7: PG Pricing
-- ==========================================

create table public.pg_pricing (
    id uuid primary key default gen_random_uuid(),

    owner_id uuid not null,
    pg_id uuid not null,
    clothing_type_id uuid not null,

    price numeric(10,2) not null,

    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),

    constraint positive_clothing_price
        check (price >= 0),

    constraint unique_pg_clothing_type
        unique (pg_id, clothing_type_id),

    constraint fk_pricing_pg_owner
        foreign key (pg_id, owner_id)
        references public.pgs(id, owner_id)
        on delete restrict,

    constraint fk_pricing_clothing_owner
        foreign key (clothing_type_id, owner_id)
        references public.clothing_types(id, owner_id)
        on delete restrict
);

create index idx_pg_pricing_pg_id
on public.pg_pricing(pg_id);


-- ==========================================
-- Section 8: Laundry Orders
-- ==========================================

create table public.laundry_orders (
    id uuid primary key default gen_random_uuid(),

    owner_id uuid not null,
    pg_id uuid not null,
    customer_id uuid not null,

    order_number bigint generated always as identity,

    date_received date not null default current_date,
    date_delivered date,

    status text not null default 'received',

    total_items integer not null default 0,
    total_amount numeric(10,2) not null default 0,

    notes text,

    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),

    constraint valid_order_status
        check (status in ('received', 'processing', 'ready', 'delivered', 'cancelled')),

    constraint non_negative_order_totals
        check (total_items >= 0 and total_amount >= 0),

    constraint fk_order_pg_owner
        foreign key (pg_id, owner_id)
        references public.pgs(id, owner_id)
        on delete restrict,

    constraint fk_order_customer_pg
        foreign key (customer_id, pg_id)
        references public.customers(id, pg_id)
        on delete restrict,

    constraint unique_order_number_per_owner
        unique (owner_id, order_number),

    constraint unique_order_owner_pair
        unique (id, owner_id)
);

create index idx_orders_customer_id
on public.laundry_orders(customer_id);

create index idx_orders_pg_id
on public.laundry_orders(pg_id);

create index idx_orders_date_received
on public.laundry_orders(date_received);


-- ==========================================
-- Section 9: Order Items
-- ==========================================

create table public.order_items (
    id uuid primary key default gen_random_uuid(),

    owner_id uuid not null,
    order_id uuid not null,
    clothing_type_id uuid,

    item_name text not null,
    quantity integer not null,
    unit_price numeric(10,2) not null,
    line_total numeric(10,2) generated always as
        (quantity * unit_price) stored,

    created_at timestamptz not null default now(),

    constraint positive_item_quantity
        check (quantity > 0),

    constraint non_negative_item_price
        check (unit_price >= 0),

    constraint fk_item_order_owner
        foreign key (order_id, owner_id)
        references public.laundry_orders(id, owner_id)
        on delete restrict,

    constraint fk_item_clothing_type_owner
        foreign key (clothing_type_id, owner_id)
        references public.clothing_types(id, owner_id)
        on delete restrict
);

create index idx_order_items_order_id
on public.order_items(order_id);


-- ==========================================
-- Section 10: Payments
-- ==========================================

create table public.payments (
    id uuid primary key default gen_random_uuid(),

    owner_id uuid not null,
    pg_id uuid not null,
    customer_id uuid not null,

    amount numeric(10,2) not null,

    payment_method text not null default 'cash',

    payment_date date not null default current_date,

    reference text,
    notes text,

    created_at timestamptz not null default now(),

    constraint positive_payment_amount
        check (amount > 0),

    constraint valid_payment_method
        check (
            payment_method in (
                'cash',
                'upi',
                'bank_transfer',
                'other'
            )
        ),

    constraint fk_payment_pg_owner
        foreign key (pg_id, owner_id)
        references public.pgs(id, owner_id)
        on delete restrict,

    constraint fk_payment_customer_pg
        foreign key (customer_id, pg_id)
        references public.customers(id, pg_id)
        on delete restrict
);

create index idx_payments_customer_id
on public.payments(customer_id);

create index idx_payments_pg_id
on public.payments(pg_id);

create index idx_payments_payment_date
on public.payments(payment_date);


-- ==========================================
-- Section 11: Expenses
-- ==========================================

create table public.expenses (
    id uuid primary key default gen_random_uuid(),

    owner_id uuid not null,
    pg_id uuid,

    category text not null,
    description text,

    amount numeric(10,2) not null,
    expense_date date not null default current_date,

    payment_method text not null default 'cash',
    reference text,

    created_at timestamptz not null default now(),

    constraint positive_expense_amount
        check (amount > 0),

    constraint valid_expense_payment_method
        check (
            payment_method in (
                'cash',
                'upi',
                'bank_transfer',
                'other'
            )
        ),

    constraint fk_expense_pg_owner
        foreign key (pg_id, owner_id)
        references public.pgs(id, owner_id)
        on delete restrict
);

create index idx_expenses_owner_id
on public.expenses(owner_id);

create index idx_expenses_pg_id
on public.expenses(pg_id);

create index idx_expenses_expense_date
on public.expenses(expense_date);


-- ==========================================
-- Section 12: Enable Row Level Security
-- ==========================================

alter table public.profiles enable row level security;
alter table public.pgs enable row level security;
alter table public.customers enable row level security;
alter table public.clothing_types enable row level security;
alter table public.pg_pricing enable row level security;
alter table public.laundry_orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.expenses enable row level security;


-- ==========================================
-- Section 13: Security Policies
-- ==========================================

-- PROFILES
create policy "Users can view own profile"
on public.profiles
for select
using (id = (select auth.uid()));

create policy "Users can update own profile"
on public.profiles
for update
using (id = (select auth.uid()))
with check (id = (select auth.uid()));


-- PGS
create policy "Owners manage own PGs"
on public.pgs
for all
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));


-- CUSTOMERS
create policy "Owners manage own customers"
on public.customers
for all
using (
    exists (
        select 1
        from public.pgs
        where pgs.id = customers.pg_id
        and pgs.owner_id = (select auth.uid())
    )
)
with check (
    exists (
        select 1
        from public.pgs
        where pgs.id = customers.pg_id
        and pgs.owner_id = (select auth.uid())
    )
);


-- CLOTHING TYPES
create policy "Owners manage own clothing types"
on public.clothing_types
for all
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));


-- PG PRICING
create policy "Owners manage own PG pricing"
on public.pg_pricing
for all
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));


-- LAUNDRY ORDERS
create policy "Owners manage own orders"
on public.laundry_orders
for all
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));


-- ORDER ITEMS
create policy "Owners manage own order items"
on public.order_items
for all
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));


-- PAYMENTS
create policy "Owners manage own payments"
on public.payments
for all
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));


-- EXPENSES
create policy "Owners manage own expenses"
on public.expenses
for all
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));


-- ==========================================
-- Section 14: Automatic Order Total Calculation
-- ==========================================

-- Function to recalculate totals for one order
create or replace function public.refresh_order_totals(
    p_order_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    update public.laundry_orders as lo
    set
        total_items = totals.item_count,
        total_amount = totals.order_total
    from (
        select
            coalesce(sum(quantity), 0)::integer as item_count,
            coalesce(sum(line_total), 0)::numeric(10,2) as order_total
        from public.order_items
        where order_id = p_order_id
    ) as totals
    where lo.id = p_order_id;
end;
$$;


-- Trigger function
create or replace function public.handle_order_item_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if (TG_OP = 'DELETE') then

        perform public.refresh_order_totals(old.order_id);
        return old;

    elsif (TG_OP = 'UPDATE') then

        -- If an item moves to another order,
        -- recalculate both orders.
        if old.order_id is distinct from new.order_id then
            perform public.refresh_order_totals(old.order_id);
        end if;

        perform public.refresh_order_totals(new.order_id);
        return new;

    else

        perform public.refresh_order_totals(new.order_id);
        return new;

    end if;
end;
$$;


-- Create the trigger
create trigger trigger_order_item_changes
after insert or update or delete
on public.order_items
for each row
execute function public.handle_order_item_changes();


-- ==========================================
-- Section 15: Automatic updated_at Timestamps
-- ==========================================

-- Reusable function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;


-- Customers
create trigger trigger_customers_updated_at
before update on public.customers
for each row
execute function public.set_updated_at();


-- PG Pricing
create trigger trigger_pg_pricing_updated_at
before update on public.pg_pricing
for each row
execute function public.set_updated_at();


-- Laundry Orders
create trigger trigger_laundry_orders_updated_at
before update on public.laundry_orders
for each row
execute function public.set_updated_at();


-- ==========================================
-- Section 16: Security Hardening
-- ==========================================

-- Prevent direct execution of trigger/helper functions
revoke execute on function public.handle_new_user()
from public, anon, authenticated;

revoke execute on function public.refresh_order_totals(uuid)
from public, anon, authenticated;

revoke execute on function public.handle_order_item_changes()
from public, anon, authenticated;

revoke execute on function public.set_updated_at()
from public, anon, authenticated;


-- ==========================================
-- Section 17: Protect Automatic Order Totals
-- ==========================================

-- Remove broad insert/update permissions
revoke insert, update
on public.laundry_orders
from public, anon, authenticated;

-- Allow authenticated users to create orders
-- without supplying automatically calculated totals
grant insert (
    owner_id,
    pg_id,
    customer_id,
    date_received,
    status,
    notes
)
on public.laundry_orders
to authenticated;

-- Allow updates only to these columns
grant update (
    date_received,
    date_delivered,
    status,
    notes
)
on public.laundry_orders
to authenticated;


-- ==========================================
-- Section 18: Payment Allocations
-- ==========================================

-- Add unique keys to support customer-safe
-- payment and order references.

alter table public.payments
add constraint unique_payment_owner_customer
unique (id, owner_id, customer_id);

alter table public.laundry_orders
add constraint unique_order_owner_customer
unique (id, owner_id, customer_id);


-- Create allocation table

create table public.payment_allocations (
    id uuid primary key default gen_random_uuid(),

    owner_id uuid not null,
    customer_id uuid not null,

    payment_id uuid not null,
    order_id uuid not null,

    amount numeric(10,2) not null,

    created_at timestamptz not null default now(),

    constraint positive_allocation_amount
        check (amount > 0),

    constraint unique_payment_order_allocation
        unique (payment_id, order_id),

    constraint fk_allocation_payment
        foreign key (payment_id, owner_id, customer_id)
        references public.payments(id, owner_id, customer_id)
        on delete restrict,

    constraint fk_allocation_order
        foreign key (order_id, owner_id, customer_id)
        references public.laundry_orders(id, owner_id, customer_id)
        on delete restrict
);


-- Indexes for faster payment and order lookups

create index idx_allocations_payment_id
on public.payment_allocations(payment_id);

create index idx_allocations_order_id
on public.payment_allocations(order_id);

create index idx_allocations_customer_id
on public.payment_allocations(customer_id);


-- Enable RLS

alter table public.payment_allocations
enable row level security;


-- Owners can view their own allocations

create policy "Owners can view own payment allocations"
on public.payment_allocations
for select
using (owner_id = (select auth.uid()));


-- Allow owners to read allocations
grant select on public.payment_allocations
to authenticated;


-- ==========================================
-- Section 19: FIFO Payment Allocation
-- ==========================================

create or replace function public.record_customer_payment(
    p_customer_id uuid,
    p_amount numeric,
    p_payment_method text default 'cash',
    p_payment_date date default current_date,
    p_reference text default null,
    p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
    v_owner_id uuid;
    v_pg_id uuid;
    v_amount numeric(10,2);
    v_payment_id uuid;
    v_outstanding numeric(10,2);
    v_remaining numeric(10,2);
    v_allocation numeric(10,2);
    v_order record;
begin

    -- Identify the logged-in owner
    v_owner_id := auth.uid();

    if v_owner_id is null then
        raise exception 'Authentication required';
    end if;

    if p_amount is null then
        raise exception 'Payment amount is required';
    end if;

    v_amount := round(p_amount, 2);

    if v_amount <= 0 then
        raise exception 'Payment amount must be greater than zero';
    end if;

    -- Lock customer record and verify ownership
    select c.pg_id
    into v_pg_id
    from public.customers c
    join public.pgs p on p.id = c.pg_id
    where c.id = p_customer_id
      and p.owner_id = v_owner_id
    for update of c;

    if not found then
        raise exception 'Customer not found or access denied';
    end if;

    -- Lock all eligible orders for this customer
    perform o.id
    from public.laundry_orders o
    where o.customer_id = p_customer_id
      and o.owner_id = v_owner_id
      and o.status <> 'cancelled'
    order by o.id
    for update;

    -- Calculate total outstanding balance
    select coalesce(
        sum(
            greatest(
                o.total_amount - coalesce(a.paid, 0),
                0
            )
        ),
        0
    )
    into v_outstanding
    from public.laundry_orders o
    left join (
        select
            order_id,
            sum(amount) as paid
        from public.payment_allocations
        group by order_id
    ) a on a.order_id = o.id
    where o.customer_id = p_customer_id
      and o.owner_id = v_owner_id
      and o.status <> 'cancelled';

    -- Reject overpayments
    if v_amount > v_outstanding then
        raise exception
            'Payment exceeds outstanding balance of %',
            v_outstanding;
    end if;

    -- Create payment record
    insert into public.payments (
        owner_id,
        pg_id,
        customer_id,
        amount,
        payment_method,
        payment_date,
        reference,
        notes
    )
    values (
        v_owner_id,
        v_pg_id,
        p_customer_id,
        v_amount,
        p_payment_method,
        p_payment_date,
        p_reference,
        p_notes
    )
    returning id into v_payment_id;

    v_remaining := v_amount;

    -- Allocate money to oldest unpaid orders first
    for v_order in
        select
            o.id,
            (
                o.total_amount - coalesce(
                    (
                        select sum(pa.amount)
                        from public.payment_allocations pa
                        where pa.order_id = o.id
                    ),
                    0
                )
            ) as balance
        from public.laundry_orders o
        where o.customer_id = p_customer_id
          and o.owner_id = v_owner_id
          and o.status <> 'cancelled'
          and o.total_amount > coalesce(
              (
                  select sum(pa.amount)
                  from public.payment_allocations pa
                  where pa.order_id = o.id
              ),
              0
          )
        order by
            o.date_received,
            o.created_at,
            o.order_number
    loop

        exit when v_remaining <= 0;

        v_allocation := least(
            v_remaining,
            v_order.balance
        );

        insert into public.payment_allocations (
            owner_id,
            customer_id,
            payment_id,
            order_id,
            amount
        )
        values (
            v_owner_id,
            p_customer_id,
            v_payment_id,
            v_order.id,
            v_allocation
        );

        v_remaining := v_remaining - v_allocation;

    end loop;

    return v_payment_id;

end;
$$;


-- Restrict direct access to allocation records
revoke all on table public.payment_allocations
from public, anon, authenticated;

-- Owners can read their allocation history
grant select on public.payment_allocations
to authenticated;


-- Only authenticated users can invoke payment recording
revoke all on function public.record_customer_payment(
    uuid, numeric, text, date, text, text
)
from public, anon, authenticated;

grant execute on function public.record_customer_payment(
    uuid, numeric, text, date, text, text
)
to authenticated;


-- ==========================================
-- Section 20: Protect Paid Orders and Payments
-- ==========================================

-- Prevent direct payment manipulation
revoke all on table public.payments
from public, anon, authenticated;

-- Allow authenticated users to view payment history
grant select on public.payments
to authenticated;


-- Function to protect items belonging to paid orders

create or replace function public.prevent_paid_order_item_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin

    -- Lock affected orders before checking payment allocations.
    -- Lock in a consistent order to reduce deadlocks.

    if TG_OP = 'UPDATE' then

        perform o.id
        from public.laundry_orders o
        where o.id in (old.order_id, new.order_id)
        order by o.id
        for update;

    elsif TG_OP = 'DELETE' then

        perform o.id
        from public.laundry_orders o
        where o.id = old.order_id
        for update;

    else

        perform o.id
        from public.laundry_orders o
        where o.id = new.order_id
        for update;

    end if;


    -- Check the original order
    if TG_OP in ('UPDATE', 'DELETE') then

        if exists (
            select 1
            from public.payment_allocations pa
            where pa.order_id = old.order_id
        ) then
            raise exception
                'Cannot modify items of an order that has received payment';
        end if;

    end if;


    -- Check the destination order
    if TG_OP in ('INSERT', 'UPDATE') then

        if exists (
            select 1
            from public.payment_allocations pa
            where pa.order_id = new.order_id
        ) then
            raise exception
                'Cannot add or move items into an order that has received payment';
        end if;

        return new;

    end if;

    return old;

end;
$$;


-- Create protection trigger
create trigger trigger_protect_paid_order_items
before insert or update or delete
on public.order_items
for each row
execute function public.prevent_paid_order_item_changes();


-- Restrict direct execution
revoke execute on function public.prevent_paid_order_item_changes()
from public, anon, authenticated;


-- ==========================================
-- Section 21: Protect Paid Order Status
-- ==========================================

create or replace function public.prevent_paid_order_cancellation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin

    if new.status = 'cancelled'
       and old.status is distinct from new.status
       and exists (
           select 1
           from public.payment_allocations pa
           where pa.order_id = old.id
       )
    then
        raise exception
            'Cannot cancel an order that has received payment. Process a refund or adjustment instead.';
    end if;

    return new;

end;
$$;


create trigger trigger_prevent_paid_order_cancellation
before update of status
on public.laundry_orders
for each row
execute function public.prevent_paid_order_cancellation();


-- Orders should be cancelled, not deleted
revoke delete on public.laundry_orders
from public, anon, authenticated;


-- Restrict direct execution
revoke execute on function public.prevent_paid_order_cancellation()
from public, anon, authenticated;
