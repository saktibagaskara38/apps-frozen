-- 0007: kunci search_path pada fungsi yang belum punya (saran pemeriksa keamanan Supabase)
alter function set_updated_at() set search_path = public;
alter function set_created_by() set search_path = public;
alter function forbid_change() set search_path = public;
alter function forbid_truncate() set search_path = public;
alter function forbid_delete() set search_path = public;
alter function forbid_update() set search_path = public;
alter function guard_issued_document() set search_path = public;
alter function guard_child_edit() set search_path = public;
alter function attach_standard_triggers(regclass) set search_path = public;
alter function pack_factor(uuid) set search_path = public;
alter function line_total(pricing_unit_t, bigint, bigint, integer, bigint) set search_path = public;
alter function resolve_price(uuid, uuid) set search_path = public;
alter function unit_amount(products, bigint, bigint, bigint) set search_path = public;
