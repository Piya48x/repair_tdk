import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";

// Exercise the actual service with an in-memory Storage/DB adapter. No live API.
const bundle = await build({
  entryPoints: [
    new URL(
      "../../src/services/announcementService.js",
      import.meta.url,
    ).pathname.replace(/^\/(.:)/, "$1"),
  ],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
  plugins: [
    {
      name: "mock-supabase",
      setup(builder) {
        builder.onResolve({ filter: /lib\/supabaseClient$/ }, () => ({
          path: "client",
          namespace: "mock",
        }));
        builder.onLoad({ filter: /.*/, namespace: "mock" }, () => ({
          contents:
            "export const supabase = { from: (...args) => globalThis.announcementTestClient.from(...args), storage: { from: (...args) => globalThis.announcementTestClient.storage.from(...args) } };",
        }));
      },
    },
  ],
});
const { deleteAnnouncement, cleanupDeletedAnnouncementMedia } = await import(
  `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString("base64")}`
);
const id = "10000000-0000-4000-8000-000000000001";

function fixture({ size = 1, version = 1, legacy = null, shared = [] } = {}) {
  const state = {
    row: { id, version, media_path: legacy || `${id}/000.png` },
    files: new Set(
      Array.from(
        { length: size },
        (_, i) => `${id}/${String(i).padStart(3, "0")}.png`,
      ),
    ),
    jobs: new Map(),
    references: new Set(shared),
    calls: [],
    removeCalls: 0,
  };
  if (legacy) state.files.add(legacy);
  const client = {
    from(table) {
      const filters = {};
      let action = "get";
      let paths = [];
      let limit = Infinity;
      const query = {
        select() {
          return query;
        },
        order() {
          return query;
        },
        limit(value) {
          limit = value;
          return query;
        },
        eq(key, value) {
          filters[key] = value;
          return query;
        },
        in(key, value) {
          paths = value;
          return query;
        },
        delete() {
          action = "delete";
          return query;
        },
        single() {
          return query;
        },
        then(resolve, reject) {
          return Promise.resolve()
            .then(() => {
              state.calls.push(`${table}:${action}`);
              if (table === "it_announcements" && action === "delete") {
                if (
                  !state.row ||
                  state.row.id !== filters.id ||
                  state.row.version !== filters.version
                )
                  return { error: { code: "PGRST116" } };
                state.jobs.set(id, {
                  announcement_id: id,
                  media_path: state.row.media_path,
                });
                state.row = null;
                return { data: { id }, error: null };
              }
              if (table === "it_announcements")
                return {
                  data: paths
                    .filter((path) => state.references.has(path))
                    .map((media_path) => ({ media_path })),
                  error: null,
                };
              assert.equal(table, "it_announcement_media_cleanup");
              if (action === "delete") {
                if (state.finishError) return { error: { code: "42501" } };
                state.jobs.delete(filters.announcement_id);
                return {
                  data: { announcement_id: filters.announcement_id },
                  error: null,
                };
              }
              const jobs = [...state.jobs.values()].filter(
                (job) =>
                  !filters.announcement_id ||
                  job.announcement_id === filters.announcement_id,
              );
              return {
                data: jobs.slice(0, limit),
                count: jobs.length,
                error: null,
              };
            })
            .then(resolve, reject);
        },
      };
      return query;
    },
    storage: {
      from(bucket) {
        assert.equal(bucket, "it-announcements");
        return {
          async list(prefix, { limit, offset }) {
            state.calls.push(`list:${offset}`);
            if (state.listError)
              return { error: new Error("Storage unavailable") };
            return {
              data: [...state.files]
                .filter((file) => file.startsWith(`${prefix}/`))
                .sort()
                .slice(offset, offset + limit)
                .map((file) => ({
                  id: file,
                  name: file.slice(prefix.length + 1),
                })),
              error: null,
            };
          },
          async remove(paths) {
            state.calls.push("remove");
            state.removeCalls++;
            if (state.removeCalls === state.failRemoveAt)
              return { error: new Error("Storage unavailable") };
            paths.forEach((path) => state.files.delete(path));
            return { data: paths.map((name) => ({ name })), error: null };
          },
        };
      },
    },
  };
  globalThis.announcementTestClient = client;
  return state;
}

test("deletion cleans every page of old uploads and legacy media, preserving shared files", async () => {
  const shared = `${id}/005.png`;
  const state = fixture({ size: 250, legacy: "legacy.png", shared: [shared] });
  assert.deepEqual(await deleteAnnouncement({ id, version: 1 }), {
    pending: 0,
    cleaned: 1,
  });
  assert.equal(state.row, null);
  assert.deepEqual([...state.files], [shared]);
  assert.equal(state.jobs.size, 0);
  assert.ok(
    state.calls.indexOf("list:200") < state.calls.indexOf("remove"),
    "collect every page before deletion changes offsets",
  );
  assert.equal(state.calls[0], "it_announcements:delete");
});

test("stale version never deletes files or queues cleanup", async () => {
  const state = fixture({ version: 2 });
  await assert.rejects(deleteAnnouncement({ id, version: 1 }), {
    code: "PGRST116",
  });
  assert.equal(state.files.size, 1);
  assert.equal(state.jobs.size, 0);
  assert.equal(state.calls.length, 1);
});

test("Storage listing failure remains retryable after the row is deleted", async () => {
  const state = fixture();
  state.listError = true;
  assert.equal((await deleteAnnouncement({ id, version: 1 })).pending, 1);
  assert.equal(state.row, null);
  assert.equal(state.jobs.size, 1);
  state.listError = false;
  assert.deepEqual(await cleanupDeletedAnnouncementMedia(), {
    pending: 0,
    cleaned: 1,
  });
  assert.equal(state.files.size, 0);
});

test("partial file deletion retries without skipping files", async () => {
  const state = fixture({ size: 150 });
  state.failRemoveAt = 2;
  assert.equal((await deleteAnnouncement({ id, version: 1 })).pending, 1);
  assert.equal(state.files.size, 100);
  assert.equal(state.jobs.size, 1);
  state.failRemoveAt = 0;
  assert.equal((await cleanupDeletedAnnouncementMedia()).pending, 0);
  assert.equal(state.files.size, 0);
  assert.equal(state.jobs.size, 0);
});

test("cleanup permission failure retains its job", async () => {
  const state = fixture();
  state.finishError = true;
  assert.equal((await deleteAnnouncement({ id, version: 1 })).pending, 1);
  assert.equal(state.jobs.size, 1);
  state.finishError = false;
  assert.equal((await cleanupDeletedAnnouncementMedia()).pending, 0);
});

test("text-only announcements complete cleanup without file removal", async () => {
  const state = fixture({ size: 0 });
  state.row.media_path = null;
  assert.deepEqual(await deleteAnnouncement({ id, version: 1 }), {
    pending: 0,
    cleaned: 1,
  });
  assert.equal(state.removeCalls, 0);
});
