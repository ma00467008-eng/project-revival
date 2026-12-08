CREATE OR REPLACE FUNCTION public.admin_decide_deposit_no_pin(
  p_token text,
  p_id text,
  p_approve boolean,
  p_reason text DEFAULT ''::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
declare
  a public.players;
  d public.deposits;
  v public.players;
  c jsonb := public._bonus_cfg();
  v_bonus numeric := 0;
  v_first numeric := 0;
  v_x numeric;
  v_total numeric;
  v_wager numeric;
  t jsonb;
begin
  a := public._admin(p_token);
  select * into d from public.deposits where id = p_id for update;
  if not found then return pg_catalog.jsonb_build_object('ok', false, 'error', 'ORDER_NOT_FOUND'); end if;
  if d.status <> 'Pending' then return pg_catalog.jsonb_build_object('ok', false, 'error', 'ALREADY_DECIDED'); end if;

  if not p_approve then
    update public.deposits
       set status = 'Rejected', reason = coalesce(nullif(p_reason, ''), 'Payment not verified'), decided_at = pg_catalog.now()
     where id = d.id;
    return pg_catalog.jsonb_build_object('ok', true);
  end if;

  select * into v from public.players where id = d.player_id for update;
  if coalesce((c->>'depositBonusEnabled')::boolean, true) then
    v_bonus := pg_catalog.round(d.amount * coalesce((c->>'depositBonusPct')::numeric, 3) / 100, 2);
  end if;
  if v.deposit_count = 0 and coalesce((c->>'firstDepositEnabled')::boolean, true) then
    for t in
      select tier_value
        from pg_catalog.jsonb_array_elements(coalesce(c->'firstDepositTiers', '[]'::jsonb)) as tiers(tier_value)
       order by (tier_value->>'amount')::numeric
    loop
      if d.amount >= (t->>'amount')::numeric then v_first := (t->>'bonus')::numeric; end if;
    end loop;
  end if;
  v_x := case v.deposit_count
    when 0 then coalesce((c->>'wagerFirstX')::numeric, 1)
    when 1 then coalesce((c->>'wagerSecondX')::numeric, 1)
    else coalesce((c->>'wagerNextX')::numeric, 1)
  end;
  v_total := d.amount + v_bonus + v_first;
  v_wager := pg_catalog.round(v_total * greatest(0, v_x), 2);

  perform public._credit(v.id, d.amount, 'Deposit', 'Deposit ' || d.id);
  if v_bonus > 0 then perform public._credit(v.id, v_bonus, 'Deposit bonus', (c->>'depositBonusPct') || '% deposit bonus'); end if;
  if v_first > 0 then perform public._credit(v.id, v_first, 'First deposit bonus', 'First deposit bonus'); end if;
  update public.players set total_deposit = total_deposit + d.amount, deposit_count = deposit_count + 1 where id = v.id;
  perform public._add_wager(
    v.id,
    v_wager,
    case v.deposit_count when 0 then '1st deposit' when 1 then '2nd deposit' else (v.deposit_count + 1) || 'th deposit' end,
    pg_catalog.format('Deposit %s: Rs %s + bonus', d.id, d.amount)
  );
  update public.deposits
     set status = 'Completed', bonus = v_bonus, first_bonus = v_first, wager_added = v_wager, decided_at = pg_catalog.now(), proof = ''
   where id = d.id;
  return pg_catalog.jsonb_build_object(
    'ok', true, 'deposit', d.amount, 'bonus', v_bonus, 'first_bonus', v_first,
    'total', v_total, 'wager', v_wager, 'deposit_no', v.deposit_count + 1
  );
end
$function$;

CREATE OR REPLACE FUNCTION public.admin_decide_withdrawal_no_pin(
  p_token text,
  p_id text,
  p_approve boolean,
  p_reason text DEFAULT ''::text,
  p_wager numeric DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
declare
  a public.players;
  w public.withdrawals;
begin
  a := public._admin(p_token);
  select * into w from public.withdrawals where id = p_id for update;
  if not found then return pg_catalog.jsonb_build_object('ok', false, 'error', 'ORDER_NOT_FOUND'); end if;
  if w.status <> 'Pending' then return pg_catalog.jsonb_build_object('ok', false, 'error', 'ALREADY_DECIDED'); end if;
  if p_approve then
    update public.withdrawals set status = 'Approved', decided_at = pg_catalog.now() where id = w.id;
    update public.players set total_withdraw = total_withdraw + w.amount where id = w.player_id;
  else
    if coalesce(nullif(pg_catalog.btrim(p_reason), ''), '') = '' then
      return pg_catalog.jsonb_build_object('ok', false, 'error', 'REASON_REQUIRED');
    end if;
    update public.withdrawals
       set status = 'Rejected', reason = p_reason,
           wager_added = wager_added + greatest(0, coalesce(p_wager, 0)), decided_at = pg_catalog.now()
     where id = w.id;
    perform public._credit(w.player_id, w.amount, 'Withdraw refund', 'Withdrawal ' || w.id || ' rejected: ' || p_reason);
    perform public._add_wager(w.player_id, p_wager, 'Admin (withdrawal rejected)', p_reason);
  end if;
  return pg_catalog.jsonb_build_object('ok', true);
end
$function$;

REVOKE ALL ON FUNCTION public.admin_decide_deposit_no_pin(text, text, boolean, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_decide_deposit_no_pin(text, text, boolean, text) TO anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.admin_decide_withdrawal_no_pin(text, text, boolean, text, numeric) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_decide_withdrawal_no_pin(text, text, boolean, text, numeric) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';