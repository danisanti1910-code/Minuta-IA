import { 
  type User, type InsertUser,
  type Project, type InsertProject,
  type MeetingMinutes, type InsertMeetingMinutes,
  type Attachment, type InsertAttachment,
  users, projects, meetingMinutes, attachments
} from "@shared/schema";
import { db } from "./db";
import { eq, desc } from "drizzle-orm";
import { randomUUID } from "crypto";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  getAllProjects(): Promise<Project[]>;
  getProject(id: number): Promise<Project | undefined>;
  createProject(project: InsertProject): Promise<Project>;
  updateProject(id: number, project: Partial<InsertProject>): Promise<Project | undefined>;
  deleteProject(id: number): Promise<boolean>;
  getMinutesByProjectId(projectId: number): Promise<MeetingMinutes[]>;
  
  getAllMeetingMinutes(): Promise<MeetingMinutes[]>;
  getMeetingMinutes(id: number): Promise<MeetingMinutes | undefined>;
  createMeetingMinutes(minutes: InsertMeetingMinutes): Promise<MeetingMinutes>;
  updateMeetingMinutes(id: number, minutes: Partial<InsertMeetingMinutes>): Promise<MeetingMinutes | undefined>;
  deleteMeetingMinutes(id: number): Promise<boolean>;
  
  getAttachmentsByMeetingId(meetingMinutesId: number): Promise<Attachment[]>;
  getAttachment(id: number): Promise<Attachment | undefined>;
  createAttachment(attachment: InsertAttachment): Promise<Attachment>;
  updateAttachment(id: number, data: Partial<InsertAttachment>): Promise<Attachment | undefined>;
  deleteAttachment(id: number): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.id, id));
    return result[0];
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const result = await db.select().from(users).where(eq(users.username, username));
    return result[0];
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const result = await db.insert(users).values({ ...insertUser, id }).returning();
    return result[0];
  }

  async getAllProjects(): Promise<Project[]> {
    return db.select().from(projects).orderBy(desc(projects.createdAt));
  }

  async getProject(id: number): Promise<Project | undefined> {
    const result = await db.select().from(projects).where(eq(projects.id, id));
    return result[0];
  }

  async createProject(insertProject: InsertProject): Promise<Project> {
    const result = await db.insert(projects).values(insertProject).returning();
    return result[0];
  }

  async updateProject(id: number, updates: Partial<InsertProject>): Promise<Project | undefined> {
    const result = await db.update(projects).set(updates).where(eq(projects.id, id)).returning();
    return result[0];
  }

  async deleteProject(id: number): Promise<boolean> {
    const result = await db.delete(projects).where(eq(projects.id, id)).returning();
    return result.length > 0;
  }

  async getMinutesByProjectId(projectId: number): Promise<MeetingMinutes[]> {
    return db.select().from(meetingMinutes).where(eq(meetingMinutes.projectId, projectId)).orderBy(desc(meetingMinutes.createdAt));
  }

  async getAllMeetingMinutes(): Promise<MeetingMinutes[]> {
    return db.select().from(meetingMinutes).orderBy(desc(meetingMinutes.createdAt));
  }

  async getMeetingMinutes(id: number): Promise<MeetingMinutes | undefined> {
    const result = await db.select().from(meetingMinutes).where(eq(meetingMinutes.id, id));
    return result[0];
  }

  async createMeetingMinutes(insertMinutes: InsertMeetingMinutes): Promise<MeetingMinutes> {
    const result = await db.insert(meetingMinutes).values({
      ...insertMinutes,
      meetingDate: new Date(insertMinutes.meetingDate),
    }).returning();
    return result[0];
  }

  async updateMeetingMinutes(id: number, updates: Partial<InsertMeetingMinutes>): Promise<MeetingMinutes | undefined> {
    const updateData: Record<string, unknown> = { ...updates };
    if (updates.meetingDate) {
      updateData.meetingDate = new Date(updates.meetingDate);
    }
    const result = await db.update(meetingMinutes).set(updateData).where(eq(meetingMinutes.id, id)).returning();
    return result[0];
  }

  async deleteMeetingMinutes(id: number): Promise<boolean> {
    await db.delete(attachments).where(eq(attachments.meetingMinutesId, id));
    const result = await db.delete(meetingMinutes).where(eq(meetingMinutes.id, id)).returning();
    return result.length > 0;
  }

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
