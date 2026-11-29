import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import test from "node:test";
import { downloadTicketAttachment, readTicketPayload } from "@/lib/support/attachments";
import { TICKET_FILE_LIMIT, ticketRequest } from "@/lib/support/ticket-files";

test("ticket multipart fields and file survive the request; oversized streamed bodies are rejected", async () => {
  const file = new File([Buffer.from("image")], "خطا.png", { type: "image/png" });
  const response = await readTicketPayload(new Request("http://localhost/api/me/support", {
    method: "POST",
    ...ticketRequest({ subject: "مشکل آپلود", message: "آپلود لوگو کامل نمی‌شود", category: "محصولات", priority: "urgent" }, file),
  }), ["subject", "message", "category", "priority"]);
  assert.ok(response.ok);
  assert.equal(response.fields.priority, "urgent");
  assert.equal(response.fields.category, "محصولات");
  assert.equal(response.attachment?.name, file.name);
  const huge = new File([new Uint8Array(TICKET_FILE_LIMIT + 64 * 1024)], "huge.pdf", { type: "application/pdf" });
  const tooLarge = await readTicketPayload(new Request("http://localhost/api/me/support", {
    method: "POST", ...ticketRequest({ body: "آزمایش" }, huge),
  }), ["body"]);
  assert.ok(!tooLarge.ok);
  assert.equal(tooLarge.status, 413);
});

test("user priority and attachments appear in the same thread for the owner and admin", { skip: process.env.RUN_DB_INTEGRATION_TESTS !== "1" }, async (t) => {
  const { prisma } = await import("@/lib/db/prisma");
  const { dbAddSupportMessage, dbCreateSupportTicket, dbGetTicketThread, dbReplyToSupportTicket } = await import("@/lib/data/support");
  const { getAdminCoreEntity } = await import("@/lib/admin/core-entity-query");
  const requireFromBlob = createRequire(createRequire(import.meta.url).resolve("@vercel/blob"));
  const { MockAgent, getGlobalDispatcher, setGlobalDispatcher } = requireFromBlob("undici");
  const dispatcher = getGlobalDispatcher();
  const blob = new MockAgent();
  blob.disableNetConnect();
  setGlobalDispatcher(blob);
  const oldToken = process.env.BLOB_PRIVATE_READ_WRITE_TOKEN;
  const oldApi = process.env.VERCEL_BLOB_API_URL;
  process.env.BLOB_PRIVATE_READ_WRITE_TOKEN = "vercel_blob_rw_fixture_test";
  process.env.VERCEL_BLOB_API_URL = "https://blob-api.example.test";
  t.after(async () => {
    setGlobalDispatcher(dispatcher);
    await blob.close();
    if (oldToken === undefined) delete process.env.BLOB_PRIVATE_READ_WRITE_TOKEN;
    else process.env.BLOB_PRIVATE_READ_WRITE_TOKEN = oldToken;
    if (oldApi === undefined) delete process.env.VERCEL_BLOB_API_URL;
    else process.env.VERCEL_BLOB_API_URL = oldApi;
  });
  const bytes = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const photo = new File([bytes], "تصویر خطا.png", { type: "image/png" });
  let uploadedPath = "";
  blob.get("https://blob-api.example.test").intercept({ path: /^\/\?pathname=/, method: "PUT" }).reply(200, ({ path }: { path: string }) => {
    uploadedPath = new URL(path, "https://blob-api.example.test").searchParams.get("pathname") ?? "";
    return { pathname: uploadedPath, url: `https://fixture.private.blob.vercel-storage.com/${uploadedPath}`, contentType: "image/png" };
  });
  const owner = await prisma.user.create({ data: { email: `${randomUUID()}@example.test` } });
  const stranger = await prisma.user.create({ data: { email: `${randomUUID()}@example.test` } });
  const reviewer = await prisma.adminUser.create({ data: {
    email: `${randomUUID()}@example.test`, name: "Support reviewer", passwordHash: "test-only", role: "test_reviewer", permissions: ["tickets.manage"],
  } });
  const fixture: { ticketId?: string } = {};
  t.after(async () => {
    const { ticketId } = fixture;
    if (ticketId) {
      await prisma.adminRecord.deleteMany({ where: { OR: [{ entity: "tickets", recordId: ticketId }, { entity: "supportTicketAttachments", data: { path: ["ticketId"], equals: ticketId } }] } });
      await prisma.notificationEvent.deleteMany({ where: { entityType: "support_ticket", entityId: ticketId } });
      await prisma.supportTicket.deleteMany({ where: { id: ticketId } });
    }
    await prisma.adminUser.deleteMany({ where: { id: reviewer.id } });
    await prisma.user.deleteMany({ where: { id: { in: [owner.id, stranger.id] } } });
    await prisma.$disconnect();
  });
  const input = { subject: "مشکل آپلود", message: "آپلود لوگو کامل نمی‌شود", category: "محصولات", priority: "urgent" };
  const spoofed = new File(["not a png"], "fake.png", { type: "image/png" });
  assert.equal((await dbCreateSupportTicket(owner.id, input, spoofed)).ok, false);
  const created = await dbCreateSupportTicket(owner.id, input, photo);
  assert.ok(created.ok);
  fixture.ticketId = created.id;
  const id = created.id;
  const initialId = `${id}-init`;
  assert.ok(uploadedPath.startsWith(`support-attachments/${id}/`));
  blob.get("https://fixture.private.blob.vercel-storage.com").intercept({ path: `/${uploadedPath}`, method: "GET" }).reply(200, bytes);
  const attachment = await downloadTicketAttachment(id, initialId);
  assert.equal(attachment.status, 200);
  assert.equal(attachment.headers.get("cache-control"), "private, no-store");
  assert.match(attachment.headers.get("content-disposition") ?? "", /^attachment;/);
  assert.deepEqual(Buffer.from(await attachment.arrayBuffer()), bytes);
  assert.equal((await downloadTicketAttachment(randomUUID(), initialId)).status, 404);
  assert.equal((await dbGetTicketThread(stranger.id, id)).ok, false);
  const thread = await dbGetTicketThread(owner.id, id);
  assert.ok(thread.ok);
  assert.equal(thread.ticket.priority, "urgent");
  assert.equal(thread.ticket.category, "محصولات");
  assert.equal(thread.messages[0].attachment?.name, "تصویر خطا.png");
  assert.equal(Object.hasOwn(thread.messages[0].attachment!, "path"), false);
  const adminView = await getAdminCoreEntity("tickets", id);
  assert.equal(adminView?.priority, "urgent");
  assert.equal(adminView?.category, "محصولات");
  assert.deepEqual(adminView?.messages, thread.messages);
  assert.ok((await dbReplyToSupportTicket(id, "در دست بررسی است.", null, reviewer)).ok);
  const answered = await dbGetTicketThread(owner.id, id);
  assert.ok(answered.ok);
  assert.equal(answered.ticket.status, "answered");
  assert.equal(answered.messages[1].sender, "support");
  assert.equal(await prisma.notificationEvent.count({ where: { entityId: id, type: "support.reply" } }), 1);
  assert.ok((await dbAddSupportMessage(owner.id, id, "اطلاعات تازه برای بررسی")).ok);
  const open = await getAdminCoreEntity("tickets", id);
  assert.equal(open?.status, "open");
});
