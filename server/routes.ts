import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import OpenAI from "openai";
import ExcelJS from "exceljs";
import multer from "multer";
import * as pdfParse from "pdf-parse";
import archiver from "archiver";
import bcrypt from "bcrypt";
import { registerSchema, loginSchema, processTranscriptRequestSchema } from "@shared/schema";
import { fromZodError } from "zod-validation-error";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const upload = multer({ storage: multer.memoryStorage() });

// Authentication middleware
const requireAuth = async (req: Request, res: Response, next: NextFunction) => {
  const userId = req.session?.userId;
  if (!userId) {
    return res.status(401).json({ error: "No autenticado" });
  }
  const user = await storage.getUser(userId);
  if (!user) {
    req.session.destroy(() => {});
    return res.status(401).json({ error: "Usuario no encontrado" });
  }
  (req as any).userId = userId;
  next();
};

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // ============ AUTH ROUTES ============

  app.post("/api/auth/register", async (req, res) => {
    try {
      const parsed = registerSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: fromZodError(parsed.error).message });
      }

      const { username, password } = parsed.data;

      const existing = await storage.getUserByUsername(username);
      if (existing) {
        return res.status(400).json({ error: "El nombre de usuario ya existe" });
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      const user = await storage.createUser({ username, password: hashedPassword });

      // Create default project for the user
      await storage.createProject({ name: "Proyecto General", userId: user.id });

      req.session.userId = user.id;

      res.status(201).json({ 
        id: user.id, 
        username: user.username 
      });
    } catch (error) {
      console.error("Error registering user:", error);
      res.status(500).json({ error: "Error al registrar usuario" });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: fromZodError(parsed.error).message });
      }

      const { username, password } = parsed.data;

      const user = await storage.getUserByUsername(username);
      if (!user) {
        return res.status(401).json({ error: "Usuario o contraseña incorrectos" });
      }

      const validPassword = await bcrypt.compare(password, user.password);
      if (!validPassword) {
        return res.status(401).json({ error: "Usuario o contraseña incorrectos" });
      }

      req.session.userId = user.id;

      res.json({ 
        id: user.id, 
        username: user.username 
      });
    } catch (error) {
      console.error("Error logging in:", error);
      res.status(500).json({ error: "Error al iniciar sesión" });
    }
  });

  app.post("/api/auth/logout", async (req, res) => {
    try {
      req.session.destroy((err) => {
        if (err) {
          return res.status(500).json({ error: "Error al cerrar sesión" });
        }
        res.json({ success: true });
      });
    } catch (error) {
      console.error("Error logging out:", error);
      res.status(500).json({ error: "Error al cerrar sesión" });
    }
  });

  app.get("/api/auth/me", async (req, res) => {
    try {
      const userId = req.session?.userId;
      if (!userId) {
        return res.status(401).json({ error: "No autenticado" });
      }

      const user = await storage.getUser(userId);
      if (!user) {
        req.session.destroy(() => {});
        return res.status(401).json({ error: "Usuario no encontrado" });
      }

      res.json({ 
        id: user.id, 
        username: user.username 
      });
    } catch (error) {
      console.error("Error getting user:", error);
      res.status(500).json({ error: "Error al obtener usuario" });
    }
  });

  // ============ PROJECT ROUTES (protected) ============

  app.get("/api/projects", requireAuth, async (req, res) => {
    try {
      const userId = (req as any).userId;
      const projects = await storage.getAllProjects(userId);
      res.json(projects);
    } catch (error) {
      console.error("Error fetching projects:", error);
      res.status(500).json({ error: "Failed to fetch projects" });
    }
  });

  app.post("/api/projects", requireAuth, async (req, res) => {
    try {
      const userId = (req as any).userId;
      const { name } = req.body;
      if (!name || typeof name !== "string") {
        return res.status(400).json({ error: "Name is required" });
      }
      const project = await storage.createProject({ name, userId });
      res.status(201).json(project);
    } catch (error) {
      console.error("Error creating project:", error);
      res.status(500).json({ error: "Failed to create project" });
    }
  });

  app.get("/api/projects/:id", requireAuth, async (req, res) => {
    try {
      const userId = (req as any).userId;
      const id = parseInt(req.params.id);
      const project = await storage.getProject(id, userId);
      
      if (!project) {
        return res.status(404).json({ error: "Project not found" });
      }

      const minutes = await storage.getMinutesByProjectId(id, userId);
      res.json({ ...project, minutes });
    } catch (error) {
      console.error("Error fetching project:", error);
      res.status(500).json({ error: "Failed to fetch project" });
    }
  });

  app.put("/api/projects/:id", requireAuth, async (req, res) => {
    try {
      const userId = (req as any).userId;
      const id = parseInt(req.params.id);
      const { name } = req.body;
      if (!name || typeof name !== "string") {
        return res.status(400).json({ error: "Name is required" });
      }
      
      const updated = await storage.updateProject(id, userId, { name, userId });
      if (!updated) {
        return res.status(404).json({ error: "Project not found" });
      }
      
      res.json(updated);
    } catch (error) {
      console.error("Error updating project:", error);
      res.status(500).json({ error: "Failed to update project" });
    }
  });

  app.delete("/api/projects/:id", requireAuth, async (req, res) => {
    try {
      const userId = (req as any).userId;
      const id = parseInt(req.params.id);
      const deleted = await storage.deleteProject(id, userId);
      
      if (!deleted) {
        return res.status(404).json({ error: "Project not found" });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting project:", error);
      res.status(500).json({ error: "Failed to delete project" });
    }
  });

  // ============ PDF PARSING (protected) ============

  app.post("/api/parse-pdf", requireAuth, upload.single("file"), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }
      
      const pdf = (pdfParse as any).default || pdfParse;
      const data = await pdf(req.file.buffer);
      res.json({ text: data.text });
    } catch (error) {
      console.error("Error parsing PDF:", error);
      res.status(500).json({ error: "Failed to parse PDF" });
    }
  });

  // ============ AI PROCESSING (protected) ============

  app.post("/api/process-transcript", requireAuth, async (req, res) => {
    try {
      const parsed = processTranscriptRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ error: fromZodError(parsed.error).message });
      }
      const { transcript, fileName } = parsed.data;

      const systemPrompt = `Eres un asistente experto en procesar transcripciones y resumenes de reuniones para generar minutas estructuradas.

Tu tarea es analizar el texto proporcionado y extraer la siguiente información en formato JSON:
- title: Un título conciso y descriptivo para la reunión (máximo 10 palabras)
- meetingDate: La fecha de la reunión en formato ISO (YYYY-MM-DD). Si no se menciona, usa la fecha actual.
- attendees: Un array con los nombres de los asistentes mencionados
- summary: Un resumen ejecutivo de los puntos clave discutidos (máximo 500 palabras)
- projectSuggestion: Una sugerencia de nombre de proyecto basada en el contenido

Responde SOLO con el JSON, sin explicaciones adicionales.`;

      const model = "gpt-4o";
      const response = await openai.chat.completions.create({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: `Procesa la siguiente transcripción${fileName ? ` del archivo "${fileName}"` : ""}:\n\n${transcript}` }
        ],
        response_format: { type: "json_object" },
        temperature: 0.3,
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error("No response from AI");
      }

      const result = JSON.parse(content);

      // Calculate cost based on token usage (GPT-4o pricing: $5/1M input, $15/1M output)
      const usage = response.usage;
      let aiUsage = null;
      if (usage) {
        const promptTokens = usage.prompt_tokens;
        const completionTokens = usage.completion_tokens;
        const totalTokens = usage.total_tokens;
        const costUsd = (promptTokens * 5 / 1000000) + (completionTokens * 15 / 1000000);
        aiUsage = {
          model,
          promptTokens,
          completionTokens,
          totalTokens,
          costUsd: Math.round(costUsd * 1000000) / 1000000, // Round to 6 decimal places
        };
      }

      res.json({ ...result, aiUsage });
    } catch (error) {
      console.error("Error processing transcript:", error);
      res.status(500).json({ error: "Failed to process transcript" });
    }
  });

  // ============ MEETING MINUTES ROUTES (protected) ============

  app.get("/api/meeting-minutes", requireAuth, async (req, res) => {
    try {
      const userId = (req as any).userId;
      const minutes = await storage.getAllMeetingMinutes(userId);
      res.json(minutes);
    } catch (error) {
      console.error("Error fetching meeting minutes:", error);
      res.status(500).json({ error: "Failed to fetch meeting minutes" });
    }
  });

  app.get("/api/meeting-minutes/:id", requireAuth, async (req, res) => {
    try {
      const userId = (req as any).userId;
      const id = parseInt(req.params.id);
      const minutes = await storage.getMeetingMinutes(id, userId);
      
      if (!minutes) {
        return res.status(404).json({ error: "Meeting minutes not found" });
      }

      const attachments = await storage.getAttachmentsByMeetingId(id);
      res.json({ ...minutes, attachments });
    } catch (error) {
      console.error("Error fetching meeting minutes:", error);
      res.status(500).json({ error: "Failed to fetch meeting minutes" });
    }
  });

  app.post("/api/meeting-minutes", requireAuth, async (req, res) => {
    try {
      const userId = (req as any).userId;
      const { 
        meetingDate, 
        title, 
        projectId, 
        projectName,
        attendees, 
        summary, 
        originalTranscript,
        attachments,
        aiUsage
      } = req.body;

      if (!title || !meetingDate || !summary) {
        return res.status(400).json({ error: "Title, meeting date, and summary are required" });
      }

      const minutes = await storage.createMeetingMinutes({
        meetingDate: new Date(meetingDate),
        title,
        projectId: projectId || null,
        projectName: projectName || null,
        attendees: attendees || [],
        summary,
        originalTranscript: originalTranscript || null,
        userId,
        aiModel: aiUsage?.model || null,
        promptTokens: aiUsage?.promptTokens || null,
        completionTokens: aiUsage?.completionTokens || null,
        totalTokens: aiUsage?.totalTokens || null,
        costUsd: aiUsage?.costUsd?.toString() || null,
      });

      if (attachments && Array.isArray(attachments)) {
        for (const att of attachments) {
          await storage.createAttachment({
            meetingMinutesId: minutes.id,
            fileName: att.fileName,
            fileType: att.fileType,
            fileUrl: att.fileUrl || null,
            fileSize: att.fileSize || null,
          });
        }
      }

      const savedAttachments = await storage.getAttachmentsByMeetingId(minutes.id);
      res.status(201).json({ ...minutes, attachments: savedAttachments });
    } catch (error) {
      console.error("Error creating meeting minutes:", error);
      res.status(500).json({ error: "Failed to create meeting minutes" });
    }
  });

  app.put("/api/meeting-minutes/:id", requireAuth, async (req, res) => {
    try {
      const userId = (req as any).userId;
      const id = parseInt(req.params.id);
      const { meetingDate, title, projectId, projectName, attendees, summary } = req.body;

      if (!title || !summary) {
        return res.status(400).json({ error: "Title and summary are required" });
      }

      const updated = await storage.updateMeetingMinutes(id, userId, {
        meetingDate: meetingDate ? new Date(meetingDate) : undefined,
        title,
        projectId: projectId || null,
        projectName: projectName || null,
        attendees: attendees || [],
        summary,
        userId,
      });

      if (!updated) {
        return res.status(404).json({ error: "Meeting minutes not found" });
      }

      res.json(updated);
    } catch (error) {
      console.error("Error updating meeting minutes:", error);
      res.status(500).json({ error: "Failed to update meeting minutes" });
    }
  });

  app.patch("/api/meeting-minutes/:id/reassign", requireAuth, async (req, res) => {
    try {
      const userId = (req as any).userId;
      const id = parseInt(req.params.id);
      const { projectId, projectName } = req.body;

      const existing = await storage.getMeetingMinutes(id, userId);
      if (!existing) {
        return res.status(404).json({ error: "Meeting minutes not found" });
      }

      const updated = await storage.updateMeetingMinutes(id, userId, {
        meetingDate: existing.meetingDate,
        title: existing.title,
        projectId: projectId !== undefined ? projectId : existing.projectId,
        projectName: projectName !== undefined ? projectName : existing.projectName,
        attendees: existing.attendees,
        summary: existing.summary,
        userId,
      });

      res.json(updated);
    } catch (error) {
      console.error("Error reassigning meeting minutes:", error);
      res.status(500).json({ error: "Failed to reassign meeting minutes" });
    }
  });

  app.delete("/api/meeting-minutes/:id", requireAuth, async (req, res) => {
    try {
      const userId = (req as any).userId;
      const id = parseInt(req.params.id);
      const deleted = await storage.deleteMeetingMinutes(id, userId);
      
      if (!deleted) {
        return res.status(404).json({ error: "Meeting minutes not found" });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting meeting minutes:", error);
      res.status(500).json({ error: "Failed to delete meeting minutes" });
    }
  });

  // ============ ATTACHMENTS ROUTES (protected) ============

  app.get("/api/attachments/:meetingMinutesId", requireAuth, async (req, res) => {
    try {
      const userId = (req as any).userId;
      const meetingMinutesId = parseInt(req.params.meetingMinutesId);
      
      const minute = await storage.getMeetingMinutes(meetingMinutesId, userId);
      if (!minute) {
        return res.status(404).json({ error: "Meeting minutes not found" });
      }
      
      const attachments = await storage.getAttachmentsByMeetingId(meetingMinutesId);
      res.json(attachments);
    } catch (error) {
      console.error("Error fetching attachments:", error);
      res.status(500).json({ error: "Failed to fetch attachments" });
    }
  });

  app.post("/api/attachments", requireAuth, async (req, res) => {
    try {
      const userId = (req as any).userId;
      const { meetingMinutesId, fileName, fileType, fileUrl, fileSize } = req.body;

      if (!meetingMinutesId || !fileName || !fileType) {
        return res.status(400).json({ error: "meetingMinutesId, fileName, and fileType are required" });
      }

      const minute = await storage.getMeetingMinutes(meetingMinutesId, userId);
      if (!minute) {
        return res.status(404).json({ error: "Meeting minutes not found" });
      }

      const attachment = await storage.createAttachment({
        meetingMinutesId,
        fileName,
        fileType,
        fileUrl: fileUrl || null,
        fileSize: fileSize || null,
      });

      res.status(201).json(attachment);
    } catch (error) {
      console.error("Error creating attachment:", error);
      res.status(500).json({ error: "Failed to create attachment" });
    }
  });

  app.post("/api/attachments/upload", requireAuth, upload.single("file"), async (req, res) => {
    try {
      const userId = (req as any).userId;
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const meetingMinutesId = parseInt(req.body.meetingMinutesId);
      if (!meetingMinutesId || isNaN(meetingMinutesId)) {
        return res.status(400).json({ error: "meetingMinutesId is required" });
      }

      const minute = await storage.getMeetingMinutes(meetingMinutesId, userId);
      if (!minute) {
        return res.status(404).json({ error: "Meeting minutes not found" });
      }

      const fileBuffer = req.file.buffer;
      const fileName = req.body.customName || req.file.originalname;
      const fileType = req.file.mimetype.startsWith("image/") ? "image" : "file";
      const base64Data = fileBuffer.toString("base64");
      const fileUrl = `data:${req.file.mimetype};base64,${base64Data}`;

      const attachment = await storage.createAttachment({
        meetingMinutesId,
        fileName,
        fileType,
        fileUrl,
        fileSize: req.file.size,
      });

      res.status(201).json(attachment);
    } catch (error) {
      console.error("Error uploading attachment:", error);
      res.status(500).json({ error: "Failed to upload attachment" });
    }
  });

  app.patch("/api/attachments/:id", requireAuth, async (req, res) => {
    try {
      const userId = (req as any).userId;
      const id = parseInt(req.params.id);
      const { fileName } = req.body;

      if (!fileName || typeof fileName !== "string") {
        return res.status(400).json({ error: "fileName is required" });
      }

      const attachment = await storage.getAttachment(id);
      if (!attachment) {
        return res.status(404).json({ error: "Attachment not found" });
      }

      const minute = await storage.getMeetingMinutes(attachment.meetingMinutesId, userId);
      if (!minute) {
        return res.status(404).json({ error: "Meeting minutes not found" });
      }

      const updated = await storage.updateAttachment(id, { fileName: fileName.trim() });
      res.json(updated);
    } catch (error) {
      console.error("Error updating attachment:", error);
      res.status(500).json({ error: "Failed to update attachment" });
    }
  });

  app.delete("/api/attachments/:id", requireAuth, async (req, res) => {
    try {
      const userId = (req as any).userId;
      const id = parseInt(req.params.id);
      
      const attachment = await storage.getAttachment(id);
      if (!attachment) {
        return res.status(404).json({ error: "Attachment not found" });
      }

      const minute = await storage.getMeetingMinutes(attachment.meetingMinutesId, userId);
      if (!minute) {
        return res.status(404).json({ error: "Meeting minutes not found" });
      }

      await storage.deleteAttachment(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting attachment:", error);
      res.status(500).json({ error: "Failed to delete attachment" });
    }
  });

  app.post("/api/attachments/download-zip", requireAuth, async (req, res) => {
    try {
      const userId = (req as any).userId;
      const { ids } = req.body;
      
      if (!ids || !Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ error: "No meeting minutes IDs provided" });
      }

      const allAttachments: { fileName: string; fileUrl: string | null; fileType: string }[] = [];
      
      for (const id of ids) {
        const minute = await storage.getMeetingMinutes(id, userId);
        if (minute) {
          const attachments = await storage.getAttachmentsByMeetingId(id);
          for (const att of attachments) {
            if (att.fileUrl && att.fileType !== "link") {
              allAttachments.push({
                fileName: att.fileName,
                fileUrl: att.fileUrl,
                fileType: att.fileType,
              });
            }
          }
        }
      }

      if (allAttachments.length === 0) {
        return res.status(404).json({ error: "No hay archivos para descargar" });
      }

      res.setHeader("Content-Type", "application/zip");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="archivos-adjuntos-${new Date().toISOString().split("T")[0]}.zip"`
      );

      const archive = archiver("zip", { zlib: { level: 9 } });
      
      archive.on("error", (err) => {
        console.error("Archiver error:", err);
        res.status(500).end();
      });

      archive.pipe(res);

      for (const att of allAttachments) {
        if (att.fileUrl) {
          try {
            if (att.fileUrl.startsWith("data:")) {
              const matches = att.fileUrl.match(/^data:[^;]+;base64,(.+)$/);
              if (matches) {
                const buffer = Buffer.from(matches[1], "base64");
                archive.append(buffer, { name: att.fileName });
              }
            } else {
              const response = await fetch(att.fileUrl);
              if (response.ok) {
                const buffer = await response.arrayBuffer();
                archive.append(Buffer.from(buffer), { name: att.fileName });
              }
            }
          } catch (err) {
            console.error(`Failed to fetch ${att.fileName}:`, err);
          }
        }
      }

      await archive.finalize();
    } catch (error) {
      console.error("Error creating ZIP:", error);
      res.status(500).json({ error: "Failed to create ZIP file" });
    }
  });

  // ============ EXCEL EXPORT (protected) ============

  app.post("/api/meeting-minutes/export/excel", requireAuth, async (req, res) => {
    try {
      const userId = (req as any).userId;
      const { ids } = req.body;
      
      if (!ids || !Array.isArray(ids) || ids.length === 0) {
        return res.status(400).json({ error: "No meeting minutes IDs provided" });
      }

      const allMinutes = await storage.getAllMeetingMinutes(userId);
      const minutesToExport = allMinutes.filter(m => ids.includes(m.id));

      if (minutesToExport.length === 0) {
        return res.status(404).json({ error: "No meeting minutes found" });
      }

      const workbook = new ExcelJS.Workbook();
      workbook.creator = "Minutas AI";
      workbook.created = new Date();

      const sheet = workbook.addWorksheet("Minutas");

      sheet.columns = [
        { header: "Fecha", key: "fecha", width: 15 },
        { header: "Titulo", key: "titulo", width: 40 },
        { header: "Proyecto", key: "proyecto", width: 20 },
        { header: "Asistentes", key: "asistentes", width: 30 },
        { header: "Resumen", key: "resumen", width: 60 },
        { header: "Costo IA (USD)", key: "costo", width: 15 },
      ];

      sheet.getRow(1).font = { bold: true };
      sheet.getRow(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF4472C4" },
      };
      sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };

      for (const minute of minutesToExport) {
        sheet.addRow({
          fecha: new Date(minute.meetingDate).toLocaleDateString("es-ES"),
          titulo: minute.title,
          proyecto: minute.projectName || "-",
          asistentes: minute.attendees?.join(", ") || "-",
          resumen: minute.summary,
          costo: minute.costUsd ? `$${parseFloat(minute.costUsd).toFixed(4)}` : "-",
        });
      }

      sheet.getColumn("resumen").alignment = { wrapText: true, vertical: "top" };
      sheet.getColumn("asistentes").alignment = { wrapText: true, vertical: "top" };

      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="minutas-${new Date().toISOString().split("T")[0]}.xlsx"`
      );

      await workbook.xlsx.write(res);
      res.end();
    } catch (error) {
      console.error("Error generating Excel:", error);
      res.status(500).json({ error: "Failed to generate Excel file" });
    }
  });

  app.get("/api/meeting-minutes/:id/excel", requireAuth, async (req, res) => {
    try {
      const userId = (req as any).userId;
      const id = parseInt(req.params.id);
      const minutes = await storage.getMeetingMinutes(id, userId);
      
      if (!minutes) {
        return res.status(404).json({ error: "Meeting minutes not found" });
      }

      const attachments = await storage.getAttachmentsByMeetingId(id);

      const workbook = new ExcelJS.Workbook();
      workbook.creator = "Minutas AI";
      workbook.created = new Date();

      const sheet = workbook.addWorksheet("Minuta");

      sheet.columns = [
        { header: "Campo", key: "field", width: 20 },
        { header: "Valor", key: "value", width: 60 },
        { header: "Tipo", key: "type", width: 15 },
      ];

      sheet.getRow(1).font = { bold: true };
      sheet.getRow(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFE0E0E0" },
      };

      const rows = [
        { 
          field: "Fecha", 
          value: new Date(minutes.meetingDate).toLocaleDateString("es-ES", { 
            weekday: "long", 
            year: "numeric", 
            month: "long", 
            day: "numeric" 
          }), 
          type: "Fecha" 
        },
        { field: "Titulo", value: minutes.title, type: "Texto" },
        { field: "Proyecto", value: minutes.projectName || "-", type: "Etiqueta" },
        { field: "Asistentes", value: minutes.attendees.join(", ") || "-", type: "Lista" },
        { field: "Resumen", value: minutes.summary, type: "Texto largo" },
        { 
          field: "Adjuntos", 
          value: attachments.map(a => a.fileName).join(", ") || "-", 
          type: "Archivos" 
        },
      ];

      rows.forEach(row => {
        sheet.addRow(row);
      });

      sheet.getColumn("field").alignment = { vertical: "top" };
      sheet.getColumn("value").alignment = { vertical: "top", wrapText: true };
      sheet.getColumn("type").alignment = { vertical: "top" };

      const summaryRow = sheet.getRow(6);
      summaryRow.height = 100;

      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="minuta-${minutes.title.replace(/\s+/g, "-")}.xlsx"`
      );

      await workbook.xlsx.write(res);
      res.end();
    } catch (error) {
      console.error("Error generating Excel:", error);
      res.status(500).json({ error: "Failed to generate Excel file" });
    }
  });

  return httpServer;
}
