import {
  pgTable,
  text,
  boolean,
  numeric,
  timestamp,
  pgEnum,
  uuid,
  integer,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { relations } from "drizzle-orm";

// ── Enums ───────────────────────────────────────────────────────────────────

export const roleEnum = pgEnum("role", ["ADMIN", "STAFF"]);
export const photoFormatEnum = pgEnum("photo_format", ["SOFTCOPY", "HARDCOPY", "BOTH"]);
export const paymentStatusEnum = pgEnum("payment_status", ["PENDING", "PAID"]);
export const orderStatusEnum = pgEnum("order_status", ["PENDING", "EDITING", "READY", "DELIVERED"]);

// ── Users ───────────────────────────────────────────────────────────────────

export const usersTable = pgTable("users", {
  id:        uuid("id").primaryKey().defaultRandom(),
  name:      text("name").notNull(),
  email:     text("email").notNull().unique(),
  phone:     text("phone").notNull(),
  password:  text("password").notNull(),
  role:      roleEnum("role").notNull().default("STAFF"),
  isActive:  boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow().$onUpdate(() => new Date()),
});

export const usersRelations = relations(usersTable, ({ one, many }) => ({
  passwordReset: one(passwordResetSessionsTable, {
    fields: [usersTable.id],
    references: [passwordResetSessionsTable.userId],
  }),
  clients:   many(clientsTable),
  galleries: many(galleriesTable),
  invoices:  many(invoicesTable),
  payments:  many(paymentsTable),
}));

export const insertUserSchema = createInsertSchema(usersTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof usersTable.$inferSelect;

// ── Password Reset Sessions ─────────────────────────────────────────────────

export const passwordResetSessionsTable = pgTable("password_reset_sessions", {
  userId:              uuid("user_id").primaryKey().references(() => usersTable.id, { onDelete: "cascade" }),
  otpHash:             text("otp_hash"),
  otpExpiresAt:        timestamp("otp_expires_at"),
  attemptCount:        integer("attempt_count").notNull().default(0),
  lastSentAt:          timestamp("last_sent_at").notNull().defaultNow(),
  verifiedAt:          timestamp("verified_at"),
  resetTokenHash:      text("reset_token_hash"),
  resetTokenExpiresAt: timestamp("reset_token_expires_at"),
  consumedAt:          timestamp("consumed_at"),
});

export const passwordResetSessionsRelations = relations(passwordResetSessionsTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [passwordResetSessionsTable.userId],
    references: [usersTable.id],
  }),
}));

// ── Clients ─────────────────────────────────────────────────────────────────

export const clientsTable = pgTable("clients", {
  id:            uuid("id").primaryKey().defaultRandom(),
  clientName:    text("client_name").notNull(),
  phone:         text("phone").notNull(),
  price:         numeric("price",   { precision: 10, scale: 2 }).notNull(),
  deposit:       numeric("deposit", { precision: 10, scale: 2 }).notNull().default("0"),
  photoFormat:   photoFormatEnum("photo_format").notNull().default("SOFTCOPY"),
  orderStatus:   orderStatusEnum("order_status").notNull().default("PENDING"),
  paymentStatus: paymentStatusEnum("payment_status").notNull().default("PENDING"),
  notes:         text("notes"),
  galleryToken:  text("gallery_token").notNull().unique(),
  createdById:   uuid("created_by_id").notNull().references(() => usersTable.id, { onDelete: "restrict" }),
  createdAt:     timestamp("created_at").notNull().defaultNow(),
  updatedAt:     timestamp("updated_at").notNull().defaultNow().$onUpdate(() => new Date()),
});

export const clientsRelations = relations(clientsTable, ({ one, many }) => ({
  createdBy: one(usersTable, {
    fields: [clientsTable.createdById],
    references: [usersTable.id],
  }),
  gallery:  one(galleriesTable, {
    fields: [clientsTable.id],
    references: [galleriesTable.clientId],
  }),
  photos:   many(photosTable),
  invoices: many(invoicesTable),
  payments: many(paymentsTable),
}));

export const insertClientSchema = createInsertSchema(clientsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertClient = z.infer<typeof insertClientSchema>;
export type Client = typeof clientsTable.$inferSelect;

// ── Galleries ───────────────────────────────────────────────────────────────

export const galleriesTable = pgTable("galleries", {
  id:           uuid("id").primaryKey().defaultRandom(),
  token:        text("token").notNull().unique(),
  clientId:     uuid("client_id").notNull().unique().references(() => clientsTable.id, { onDelete: "cascade" }),
  uploadedById: uuid("uploaded_by_id").notNull().references(() => usersTable.id, { onDelete: "restrict" }),
  createdAt:    timestamp("created_at").notNull().defaultNow(),
});

export const galleriesRelations = relations(galleriesTable, ({ one, many }) => ({
  client:     one(clientsTable, {
    fields: [galleriesTable.clientId],
    references: [clientsTable.id],
  }),
  uploadedBy: one(usersTable, {
    fields: [galleriesTable.uploadedById],
    references: [usersTable.id],
  }),
  photos:     many(photosTable),
}));

// ── Photos ──────────────────────────────────────────────────────────────────

export const photosTable = pgTable("photos", {
  id:        uuid("id").primaryKey().defaultRandom(),
  fileName:  text("file_name").notNull(),
  imageUrl:  text("image_url").notNull(),
  publicId:  text("public_id"),
  clientId:  uuid("client_id").notNull().references(() => clientsTable.id, { onDelete: "cascade" }),
  galleryId: uuid("gallery_id").notNull().references(() => galleriesTable.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const photosRelations = relations(photosTable, ({ one }) => ({
  client:  one(clientsTable, {
    fields: [photosTable.clientId],
    references: [clientsTable.id],
  }),
  gallery: one(galleriesTable, {
    fields: [photosTable.galleryId],
    references: [galleriesTable.id],
  }),
}));

// ── Invoices ────────────────────────────────────────────────────────────────

export const invoicesTable = pgTable("invoices", {
  id:            uuid("id").primaryKey().defaultRandom(),
  invoiceNumber: text("invoice_number").notNull().unique(),
  amount:        numeric("amount", { precision: 10, scale: 2 }).notNull(),
  paymentStatus: paymentStatusEnum("payment_status").notNull().default("PENDING"),
  clientId:      uuid("client_id").notNull().references(() => clientsTable.id, { onDelete: "cascade" }),
  createdById:   uuid("created_by_id").notNull().references(() => usersTable.id, { onDelete: "restrict" }),
  createdAt:     timestamp("created_at").notNull().defaultNow(),
});

export const invoicesRelations = relations(invoicesTable, ({ one }) => ({
  client:    one(clientsTable, {
    fields: [invoicesTable.clientId],
    references: [clientsTable.id],
  }),
  createdBy: one(usersTable, {
    fields: [invoicesTable.createdById],
    references: [usersTable.id],
  }),
}));

// ── Payments ────────────────────────────────────────────────────────────────

export const paymentsTable = pgTable("payments", {
  id:           uuid("id").primaryKey().defaultRandom(),
  amount:       numeric("amount", { precision: 10, scale: 2 }).notNull(),
  status:       paymentStatusEnum("status").notNull().default("PAID"),
  clientId:     uuid("client_id").notNull().references(() => clientsTable.id, { onDelete: "cascade" }),
  receivedById: uuid("received_by_id").notNull().references(() => usersTable.id, { onDelete: "restrict" }),
  createdAt:    timestamp("created_at").notNull().defaultNow(),
});

export const paymentsRelations = relations(paymentsTable, ({ one }) => ({
  client:     one(clientsTable, {
    fields: [paymentsTable.clientId],
    references: [clientsTable.id],
  }),
  receivedBy: one(usersTable, {
    fields: [paymentsTable.receivedById],
    references: [usersTable.id],
  }),
}));
