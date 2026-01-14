import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer, serial } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Projects table - for the dropdown list
export const projects = pgTable("projects", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertProjectSchema = createInsertSchema(projects).omit({
  id: true,
  createdAt: true,
});

export type InsertProject = z.infer<typeof insertProjectSchema>;
export type Project = typeof projects.$inferSelect;

// Meeting minutes table
export const meetingMinutes = pgTable("meeting_minutes", {
  id: serial("id").primaryKey(),
  meetingDate: timestamp("meeting_date").notNull(),
  title: text("title").notNull(),
  projectId: integer("project_id").references(() => projects.id),
  projectName: text("project_name"),
  attendees: text("attendees").array().notNull(),
  summary: text("summary").notNull(),
  originalTranscript: text("original_transcript"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertMeetingMinutesSchema = createInsertSchema(meetingMinutes).omit({
  id: true,
  createdAt: true,
});

export type InsertMeetingMinutes = z.infer<typeof insertMeetingMinutesSchema>;
export type MeetingMinutes = typeof meetingMinutes.$inferSelect;

// Attachments for meeting minutes
export const attachments = pgTable("attachments", {
  id: serial("id").primaryKey(),
  meetingMinutesId: integer("meeting_minutes_id").references(() => meetingMinutes.id, { onDelete: "cascade" }).notNull(),
  fileName: text("file_name").notNull(),
  fileType: text("file_type").notNull(), // 'file', 'link', 'image'
  fileUrl: text("file_url"),
  fileSize: integer("file_size"),
  createdAt: timestamp("created_at").default(sql`CURRENT_TIMESTAMP`).notNull(),
});

export const insertAttachmentSchema = createInsertSchema(attachments).omit({
  id: true,
  createdAt: true,
});

export type InsertAttachment = z.infer<typeof insertAttachmentSchema>;
export type Attachment = typeof attachments.$inferSelect;

// Users table (kept for compatibility)
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// API request/response types
export const processTranscriptRequestSchema = z.object({
  transcript: z.string().min(1, "Transcript is required"),
  fileName: z.string().optional(),
});

export type ProcessTranscriptRequest = z.infer<typeof processTranscriptRequestSchema>;

export const meetingMinutesResponseSchema = z.object({
  title: z.string(),
  meetingDate: z.string(),
  attendees: z.array(z.string()),
  summary: z.string(),
  projectSuggestion: z.string().optional(),
});

export type MeetingMinutesResponse = z.infer<typeof meetingMinutesResponseSchema>;
