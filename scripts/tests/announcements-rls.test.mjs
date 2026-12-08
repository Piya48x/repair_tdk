import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

// Optional isolated PostgreSQL runtime: install @electric-sql/pglite in a temporary
// directory and point REPAIR_QA_NODE_MODULES at its node_modules. No live DB is used.
const modules = process.env.REPAIR_QA_NODE_MODULES;
test(
  "migration and RLS enforce Admin/IT Support management, audience, media access and versioned receipts",
  { skip: !modules },
  async () => {
    const require = createRequire(path.join(modules, "..", "package.json"));
    const { PGlite } = require("@electric-sql/pglite");
    const db = new PGlite();
    const ids = Object.fromEntries(
      [
        "admin",
        "user",
        "it_support",
        "it_manager",
        "executive",
        "auditor",
        "security",
      ].map((role, index) => [
        role,
        `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
      ]),
    );
    const all = "10000000-0000-4000-8000-000000000001";
    const targeted = "10000000-0000-4000-8000-000000000002";
    const draft = "10000000-0000-4000-8000-000000000003";
    const future = "10000000-0000-4000-8000-000000000004";
    const expired = "10000000-0000-4000-8000-000000000005";
    const login = async (role) => {
      await db.exec(
        `reset role; select set_config('request.jwt.claim.sub','${ids[role]}',false); set role authenticated;`,
      );
    };
    try {
      await db.exec(`create role anon; create role authenticated; create schema auth; create schema storage;
      create table auth.users(id uuid primary key);
      create table public.profiles(id uuid primary key references auth.users, role text, is_active boolean default true);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(id uuid default gen_random_uuid(), bucket_id text, name text);
      alter table storage.objects enable row level security;
      grant usage on schema auth,storage,public to authenticated,anon;
      grant select,insert,update,delete on storage.objects to authenticated;
      create publication supabase_realtime;`);
      for (const [role, id] of Object.entries(ids))
        await db
          .query("insert into auth.users values ($1);", [id])
          .then(() =>
            db.query("insert into public.profiles(id,role) values ($1,$2)", [
              id,
              role,
            ]),
          );
      const migration = await readFile(
        new URL(
          "../../database/20261208_it_announcements.sql",
          import.meta.url,
        ),
        "utf8",
      );
      await db.exec(migration);
      await db.exec(migration); // Safe to rerun in SQL Editor.
      const supportMigration = await readFile(
        new URL(
          "../../database/20261208_it_announcements_support_access.sql",
          import.meta.url,
        ),
        "utf8",
      );
      await db.exec(supportMigration);
      await db.exec(supportMigration);
      const deleteMigration = await readFile(
        new URL(
          "../../database/20261208_it_announcements_delete.sql",
          import.meta.url,
        ),
        "utf8",
      );
      await db.exec(deleteMigration);
      await db.exec(deleteMigration);
      await login("admin");
      await db.query(
        `insert into public.it_announcements(id,title,status,starts_at,media_path,media_type,action_url) values ($1,'General','published',now()-interval '1 hour','all/image.png','image','/dashboard')`,
        [all],
      );
      await db.query(
        `insert into public.it_announcements(id,title,status,starts_at,target_roles) values ($1,'User-only','published',now()-interval '1 hour',array['user'])`,
        [targeted],
      );
      await db.query(
        `insert into public.it_announcements(id,title,status,media_path,media_type) values ($1,'Draft','draft','draft/image.png','image')`,
        [draft],
      );
      await db.query(
        `insert into public.it_announcements(id,title,status,starts_at) values ($1,'Future','published',now()+interval '1 hour')`,
        [future],
      );
      await assert.rejects(
        db.query(
          `insert into public.it_announcements(title,action_url) values ('bad','javascript:alert(1)')`,
        ),
      );
      await assert.rejects(
        db.query(
          `insert into public.it_announcements(title,action_url) values ('bad','//evil.example')`,
        ),
      );
      await db.query(
        `insert into public.it_announcements(id,title,status,starts_at,ends_at) values ($1,'Expired','published',now()-interval '2 hour',now()-interval '1 hour')`,
        [expired],
      );
      await db.exec(
        `insert into storage.objects(bucket_id,name) values ('it-announcements','all/image.png'),('it-announcements','draft/image.png');`,
      );
      const queued = (
        await db.query(
          "insert into public.it_announcements(title) values ('Delete queue fixture') returning id",
        )
      ).rows[0].id;
      await db.query("delete from public.it_announcements where id=$1", [
        queued,
      ]);
      assert.equal(
        (await db.query("select * from public.it_announcements")).rows.length,
        5,
      );
      for (const role of Object.keys(ids).filter(
        (role) => !["admin", "it_support"].includes(role),
      )) {
        await login(role);
        const rows = (await db.query("select * from public.it_announcements"))
          .rows;
        assert.equal(rows.length, role === "user" ? 3 : 2, `${role} audience`);
        assert.equal(
          (
            await db.query(
              `select * from storage.objects where bucket_id='it-announcements'`,
            )
          ).rows.length,
          1,
          `${role} private media`,
        );
        await assert.rejects(
          db.query(
            `insert into public.it_announcements(title) values ('unauthorized')`,
          ),
        );
        const changed = await db.query(
          `update public.it_announcements set title='hacked' where id=$1 returning id`,
          [all],
        );
        assert.equal(changed.rows.length, 0, `${role} cannot edit`);
        assert.equal(
          (
            await db.query(
              "delete from public.it_announcements where id=$1 returning id",
              [all],
            )
          ).rows.length,
          0,
          `${role} cannot delete`,
        );
        assert.equal(
          (await db.query("select * from public.it_announcement_media_cleanup"))
            .rows.length,
          0,
        );
        assert.equal(
          (
            await db.query(
              "delete from public.it_announcement_media_cleanup where announcement_id=$1 returning announcement_id",
              [queued],
            )
          ).rows.length,
          0,
          `${role} cannot discard cleanup jobs`,
        );
        assert.equal(
          (
            await db.query(
              "delete from storage.objects where bucket_id='it-announcements' returning name",
            )
          ).rows.length,
          0,
          `${role} cannot delete media`,
        );
        await assert.rejects(
          db.query(
            "insert into public.it_announcement_media_cleanup(announcement_id) values ($1)",
            [all],
          ),
        );
        await assert.rejects(
          db.query(
            `insert into storage.objects(bucket_id,name) values ('it-announcements','forbidden.png')`,
          ),
        );
        await assert.rejects(
          db.query("select * from public.get_it_announcement_stats()"),
        );
      }
      await login("it_support");
      assert.equal(
        (await db.query("select public.is_it_announcement_admin() as allowed"))
          .rows[0].allowed,
        true,
      );
      assert.equal(
        (await db.query("select * from public.it_announcements")).rows.length,
        5,
        "IT Support sees drafts and all audiences for management",
      );
      assert.equal(
        (await db.query("select * from storage.objects")).rows.length,
        2,
        "IT Support can preview draft media",
      );
      const supportPost = (
        await db.query(
          `insert into public.it_announcements(title,status) values ('Support announcement','draft') returning id,version,created_by`,
        )
      ).rows[0];
      assert.equal(supportPost.created_by, ids.it_support);
      await db.query(
        `update public.it_announcements set status='published',title='Support published' where id=$1`,
        [supportPost.id],
      );
      assert.equal(
        (
          await db.query(
            "select version from public.it_announcements where id=$1",
            [supportPost.id],
          )
        ).rows[0].version,
        2,
      );
      await db.query(
        `update public.it_announcements set title='Support edited admin draft' where id=$1`,
        [draft],
      );
      await db.exec(
        `insert into storage.objects(bucket_id,name) values ('it-announcements','support/image.png'); delete from storage.objects where name='support/image.png';`,
      );
      await db.query("select * from public.get_it_announcement_stats()");
      await db.query("select public.record_it_announcement($1,2,true)", [
        supportPost.id,
      ]);
      await db.query(
        `update public.it_announcements set status='archived' where id=$1`,
        [supportPost.id],
      );
      assert.equal(
        (
          await db.query(
            "delete from public.it_announcements where id=$1 returning id",
            [supportPost.id],
          )
        ).rows.length,
        1,
        "IT Support deletes archived announcements",
      );
      assert.equal(
        (
          await db.query(
            "select * from public.it_announcement_receipts where announcement_id=$1",
            [supportPost.id],
          )
        ).rows.length,
        0,
        "receipts cascade on deletion",
      );
      assert.equal(
        (
          await db.query(
            "select * from public.it_announcement_media_cleanup where announcement_id=$1",
            [supportPost.id],
          )
        ).rows.length,
        1,
        "cleanup job survives deletion",
      );
      await assert.rejects(
        db.query(
          "insert into public.it_announcement_media_cleanup(announcement_id) values ($1)",
          [supportPost.id],
        ),
      );
      assert.equal(
        (
          await db.query(
            "delete from public.it_announcement_media_cleanup where announcement_id=$1 returning announcement_id",
            [supportPost.id],
          )
        ).rows.length,
        1,
      );
      await db.exec(
        `reset role; update public.profiles set is_active=false where id='${ids.it_support}';`,
      );
      await login("it_support");
      assert.equal(
        (await db.query("select public.is_it_announcement_admin() as allowed"))
          .rows[0].allowed,
        false,
      );
      await assert.rejects(
        db.query(
          `insert into public.it_announcements(title) values ('inactive support')`,
        ),
      );
      await assert.rejects(
        db.query("select * from public.get_it_announcement_stats()"),
      );
      assert.equal(
        (
          await db.query(
            "delete from public.it_announcements where id=$1 returning id",
            [all],
          )
        ).rows.length,
        0,
        "inactive support cannot delete",
      );
      await login("user");
      await assert.rejects(
        db.query("select public.record_it_announcement($1,1,true)", [draft]),
      );
      await assert.rejects(
        db.query("select public.record_it_announcement($1,1,true)", [future]),
      );
      await db.query("select public.record_it_announcement($1,1,false)", [all]);
      await db.query("select public.record_it_announcement($1,1,true)", [all]);
      await db.query("select public.record_it_announcement($1,1,false)", [all]);
      const receipt = (
        await db.query("select * from public.it_announcement_receipts")
      ).rows[0];
      assert.equal(receipt.user_id, ids.user);
      assert.ok(
        receipt.acknowledged_at,
        "seen call never clears acknowledgment",
      );
      await assert.rejects(
        db.query(
          "insert into public.it_announcement_receipts(announcement_id,user_id,version) values ($1,$2,2)",
          [all, ids.admin],
        ),
      );
      await login("security");
      assert.equal(
        (await db.query("select * from public.it_announcement_receipts")).rows
          .length,
        0,
      );
      await assert.rejects(
        db.query("select public.record_it_announcement($1,1,true)", [targeted]),
      );
      await login("admin");
      assert.equal(
        (
          await db.query(
            "delete from public.it_announcements where id=$1 returning id",
            [expired],
          )
        ).rows.length,
        1,
        "Admin deletes expired announcements",
      );
      assert.equal(
        (
          await db.query(
            "select * from public.it_announcement_media_cleanup where announcement_id=$1",
            [expired],
          )
        ).rows.length,
        1,
      );
      assert.equal(
        Number(
          (await db.query("select * from public.get_it_announcement_stats()"))
            .rows[0].ack_count,
        ),
        1,
      );
      await db.query(
        `update public.it_announcements set title='General v2',version=99 where id=$1`,
        [all],
      );
      assert.equal(
        (
          await db.query(
            "select version from public.it_announcements where id=$1",
            [all],
          )
        ).rows[0].version,
        2,
      );
      await login("user");
      await assert.rejects(
        db.query("select public.record_it_announcement($1,1,true)", [all]),
      );
      await db.query("select public.record_it_announcement($1,2,true)", [all]);
      assert.equal(
        (await db.query("select * from public.it_announcement_receipts")).rows
          .length,
        2,
      );
      await db.exec(
        `reset role; update public.profiles set is_active=false where id='${ids.user}';`,
      );
      await login("user");
      assert.equal(
        (await db.query("select * from public.it_announcements")).rows.length,
        0,
      );
      await assert.rejects(
        db.query("select public.record_it_announcement($1,2,true)", [all]),
      );
      await db.exec("reset role; set role anon;");
      await assert.rejects(db.query("select * from public.it_announcements"));
    } finally {
      await db.close();
    }
  },
);
