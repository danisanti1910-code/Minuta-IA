import { 
  type User, type InsertUser,
  type Project, type InsertProject,
  type MeetingMinutes, type InsertMeetingMinutes,
  type Attachment, type InsertAttachment,
  type Session,
  users, projects, meetingMinutes, attachments, sessions
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and } from "drizzle-orm";
import { randomUUID } from "crypto";

export interface IStorage {
  // User methods
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  // Session methods
  createSession(userId: string): Promise<Session>;
  getSession(sessionId: string): Promise<Session | undefined>;
  deleteSession(sessionId: string): Promise<void>;
  deleteUserSessions(userId: string): Promise<void>;
  
  // Project methods (user-scoped)
  getAllProjects(userId: string): Promise<Project[]>;
  getProject(id: number, userId: string): Promise<Project | undefined>;
  createProject(project: InsertProject): Promise<Project>;
  updateProject(id: number, userId: string, project: Partial<InsertProject>): Promise<Project | undefined>;
  deleteProject(id: number, userId: string): Promise<boolean>;
  getMinutesByProjectId(projectId: number, userId: string): Promise<MeetingMinutes[]>;
  
  // Meeting minutes methods (user-scoped)
  getAllMeetingMinutes(userId: string): Promise<MeetingMinutes[]>;
  getMeetingMinutes(id: number, userId: string): Promise<MeetingMinutes | undefined>;
  createMeetingMinutes(minutes: InsertMeetingMinutes): Promise<MeetingMinutes>;
  updateMeetingMinutes(id: number, userId: string, minutes: Partial<InsertMeetingMinutes>): Promise<MeetingMinutes | undefined>;
  deleteMeetingMinutes(id: number, userId: string): Promise<boolean>;
  
  // Attachment methods
  getAttachmentsByMeetingId(meetingMinutesId: number): Promise<Attachment[]>;
  getAttachment(id: number): Promise<Attachment | undefined>;
  createAttachment(attachment: InsertAttachment): Promise<Attachment>;
  updateAttachment(id: number, data: Partial<InsertAttachment>): Promise<Attachment | undefined>;
  deleteAttachment(id: number): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  // User methods
  async getUser(id: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.id, id));
    return result[0];
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.username, username));
    return result[0];
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const result = await db.insert(users).values(insertUser).returning();
    return result[0];
  }

  // Session methods
  async createSession(userId: string): Promise<Session> {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7); // 7 days expiry
    const result = await db.insert(sessions).values({ userId, expiresAt }).returning();
    return result[0];
  }

  async getSession(sessionId: string): Promise<Session | undefined> {
    const result = await db.select().from(sessions).where(eq(sessions.id, sessionId));
    const session = result[0];
    if (session && session.expiresAt < new Date()) {
      await this.deleteSession(sessionId);
      return undefined;
    }
    return session;
  }

  async deleteSession(sessionId: string): Promise<void> {
    await db.delete(sessions).where(eq(sessions.id, sessionId));
  }

  async deleteUserSessions(userId: string): Promise<void> {
    await db.delete(sessions).where(eq(sessions.userId, userId));
  }

  // Project methods (user-scoped)
  async getAllProjects(userId: string): Promise<Project[]> {
    return db.select().from(projects).where(eq(projects.userId, userId)).orderBy(desc(projects.createdAt));
  }

  async getProject(id: number, userId: string): Promise<Project | undefined> {
    const result = await db.select().from(projects).where(and(eq(projects.id, id), eq(projects.userId, userId)));
    return result[0];
  }

  async createProject(insertProject: InsertProject): Promise<Project> {
    const result = await db.insert(projects).values(insertProject).returning();
    return result[0];
  }

  async updateProject(id: number, userId: string, updates: Partial<InsertProject>): Promise<Project | undefined> {
    const result = await db.update(projects).set(updates).where(and(eq(projects.id, id), eq(projects.userId, userId))).returning();
    return result[0];
  }

  async deleteProject(id: number, userId: string): Promise<boolean> {
    const result = await db.delete(projects).where(and(eq(projects.id, id), eq(projects.userId, userId))).returning();
    return result.length > 0;
  }

  async getMinutesByProjectId(projectId: number, userId: string): Promise<MeetingMinutes[]> {
    return db.select().from(meetingMinutes).where(and(eq(meetingMinutes.projectId, projectId), eq(meetingMinutes.userId, userId))).orderBy(desc(meetingMinutes.createdAt));
  }

  // Meeting minutes methods (user-scoped)
  async getAllMeetingMinutes(userId: string): Promise<MeetingMinutes[]> {
    return db.select().from(meetingMinutes).where(eq(meetingMinutes.userId, userId)).orderBy(desc(meetingMinutes.createdAt));
  }

  async getMeetingMinutes(id: number, userId: string): Promise<MeetingMinutes | undefined> {
    const result = await db.select().from(meetingMinutes).where(and(eq(meetingMinutes.id, id), eq(meetingMinutes.userId, userId)));
    return result[0];
  }

  async createMeetingMinutes(insertMinutes: InsertMeetingMinutes): Promise<MeetingMinutes> {
    const result = await db.insert(meetingMinutes).values({
      ...insertMinutes,
      meetingDate: new Date(insertMinutes.meetingDate),
    }).returning();
    return result[0];
  }

  async updateMeetingMinutes(id: number, userId: string, updates: Partial<InsertMeetingMinutes>): Promise<MeetingMinutes | undefined> {
    const updateData: Record<string, unknown> = { ...updates };
    if (updates.meetingDate) {
      updateData.meetingDate = new Date(updates.meetingDate);
    }
    const result = await db.update(meetingMinutes).set(updateData).where(and(eq(meetingMinutes.id, id), eq(meetingMinutes.userId, userId))).returning();
    return result[0];
  }

  async deleteMeetingMinutes(id: number, userId: string): Promise<boolean> {
    await db.delete(attachments).where(eq(attachments.meetingMinutesId, id));
    const result = await db.delete(meetingMinutes).where(and(eq(meetingMinutes.id, id), eq(meetingMinutes.userId, userId))).returning();
    return result.length > 0;
  }

  // Attachment methods (not user-scoped, but accessed through user-scoped minutes)
  async getAttachmentsByMeetingId(meetingMinutesId: number): Promise<Attachment[]> {
    return db.select().from(attachments).where(eq(attachments.meetingMinutesId, meetingMinutesId));
  }

  async getAttachment(id: number): Promise<Attachment | undefined> {
    const result = await db.select().from(attachments).where(eq(attachments.id, id));
    return result[0];
  }

  async createAttachment(insertAttachment: InsertAttachment): Promise<Attachment> {
    const result = await db.insert(attachments).values(insertAttachment).returning();
    return result[0];
  }

  async updateAttachment(id: number, data: Partial<InsertAttachment>): Promise<Attachment | undefined> {
    const result = await db.update(attachments).set(data).where(eq(attachments.id, id)).returning();
    return result[0];
  }

  async deleteAttachment(id: number): Promise<void> {
    await db.delete(attachments).where(eq(attachments.id, id));
  }
}

export const storage = new DatabaseStorage();
