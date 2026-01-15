import { 
  type User, type InsertUser,
  type Project, type InsertProject,
  type MeetingMinutes, type InsertMeetingMinutes,
  type Attachment, type InsertAttachment
} from "@shared/schema";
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
  createAttachment(attachment: InsertAttachment): Promise<Attachment>;
  updateAttachment(id: number, data: Partial<InsertAttachment>): Promise<Attachment | undefined>;
  deleteAttachment(id: number): Promise<void>;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private projects: Map<number, Project>;
  private meetingMinutes: Map<number, MeetingMinutes>;
  private attachments: Map<number, Attachment>;
  private projectIdCounter: number;
  private minutesIdCounter: number;
  private attachmentIdCounter: number;

  constructor() {
    this.users = new Map();
    this.projects = new Map();
    this.meetingMinutes = new Map();
    this.attachments = new Map();
    this.projectIdCounter = 1;
    this.minutesIdCounter = 1;
    this.attachmentIdCounter = 1;

    this.projects.set(1, { id: 1, name: "Proyecto General", createdAt: new Date() });
    this.projects.set(2, { id: 2, name: "Desarrollo Web", createdAt: new Date() });
    this.projects.set(3, { id: 3, name: "Marketing Digital", createdAt: new Date() });
    this.projectIdCounter = 4;
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = { ...insertUser, id };
    this.users.set(id, user);
    return user;
  }

  async getAllProjects(): Promise<Project[]> {
    return Array.from(this.projects.values()).sort((a, b) => 
      b.createdAt.getTime() - a.createdAt.getTime()
    );
  }

  async getProject(id: number): Promise<Project | undefined> {
    return this.projects.get(id);
  }

  async createProject(insertProject: InsertProject): Promise<Project> {
    const id = this.projectIdCounter++;
    const project: Project = { 
      ...insertProject, 
      id,
      createdAt: new Date()
    };
    this.projects.set(id, project);
    return project;
  }

  async updateProject(id: number, updates: Partial<InsertProject>): Promise<Project | undefined> {
    const existing = this.projects.get(id);
    if (!existing) return undefined;

    const updated: Project = {
      ...existing,
      ...updates,
    };
    this.projects.set(id, updated);
    return updated;
  }

  async deleteProject(id: number): Promise<boolean> {
    const exists = this.projects.has(id);
    if (!exists) return false;
    
    this.projects.delete(id);
    return true;
  }

  async getMinutesByProjectId(projectId: number): Promise<MeetingMinutes[]> {
    return Array.from(this.meetingMinutes.values())
      .filter(m => m.projectId === projectId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async getAllMeetingMinutes(): Promise<MeetingMinutes[]> {
    return Array.from(this.meetingMinutes.values()).sort((a, b) => 
      b.createdAt.getTime() - a.createdAt.getTime()
    );
  }

  async getMeetingMinutes(id: number): Promise<MeetingMinutes | undefined> {
    return this.meetingMinutes.get(id);
  }

  async createMeetingMinutes(insertMinutes: InsertMeetingMinutes): Promise<MeetingMinutes> {
    const id = this.minutesIdCounter++;
    const minutes: MeetingMinutes = {
      ...insertMinutes,
      id,
      createdAt: new Date(),
      meetingDate: new Date(insertMinutes.meetingDate),
      projectId: insertMinutes.projectId ?? null,
      projectName: insertMinutes.projectName ?? null,
      originalTranscript: insertMinutes.originalTranscript ?? null,
    };
    this.meetingMinutes.set(id, minutes);
    return minutes;
  }

  async updateMeetingMinutes(id: number, updates: Partial<InsertMeetingMinutes>): Promise<MeetingMinutes | undefined> {
    const existing = this.meetingMinutes.get(id);
    if (!existing) return undefined;

    const updated: MeetingMinutes = {
      ...existing,
      ...updates,
      meetingDate: updates.meetingDate ? new Date(updates.meetingDate) : existing.meetingDate,
    };
    this.meetingMinutes.set(id, updated);
    return updated;
  }

  async deleteMeetingMinutes(id: number): Promise<boolean> {
    const exists = this.meetingMinutes.has(id);
    if (!exists) return false;
    
    this.meetingMinutes.delete(id);
    for (const [attId, att] of this.attachments) {
      if (att.meetingMinutesId === id) {
        this.attachments.delete(attId);
      }
    }
    return true;
  }

  async getAttachmentsByMeetingId(meetingMinutesId: number): Promise<Attachment[]> {
    return Array.from(this.attachments.values())
      .filter(att => att.meetingMinutesId === meetingMinutesId);
  }

  async createAttachment(insertAttachment: InsertAttachment): Promise<Attachment> {
    const id = this.attachmentIdCounter++;
    const attachment: Attachment = {
      ...insertAttachment,
      id,
      createdAt: new Date(),
      fileUrl: insertAttachment.fileUrl ?? null,
      fileSize: insertAttachment.fileSize ?? null,
    };
    this.attachments.set(id, attachment);
    return attachment;
  }

  async updateAttachment(id: number, data: Partial<InsertAttachment>): Promise<Attachment | undefined> {
    const existing = this.attachments.get(id);
    if (!existing) return undefined;

    const updated: Attachment = {
      ...existing,
      ...data,
    };
    this.attachments.set(id, updated);
    return updated;
  }

  async deleteAttachment(id: number): Promise<void> {
    this.attachments.delete(id);
  }
}

export const storage = new MemStorage();
