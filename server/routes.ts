import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import OpenAI from "openai";
import ExcelJS from "exceljs";
import multer from "multer";
import * as pdfParse from "pdf-parse";
import archiver from "archiver";
import {
  insertProjectSchema,
  insertMeetingMinutesSchema,
  processTranscriptRequestSchema,
} from "@shared/schema";
import { fromZodError } from "zod-validation-error";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

const upload = multer({ storage: multer.memoryStorage() });

export async function registerRoutes(
  httpServer: Server,
  app: Express,
): Promise<Server> {
  app.get("/api/projects", async (req, res) => {
    try {
      const projects = await storage.getAllProjects();
      res.json(projects);
    } catch (error) {
      console.error("Error fetching projects:", error);
      res.status(500).json({ error: "Failed to fetch projects" });
    }
  });

  app.post("/api/projects", async (req, res) => {
    try {
      const parsed = insertProjectSchema.safeParse(req.body);
      if (!parsed.success) {
        return res
          .status(400)
          .json({ error: fromZodError(parsed.error).message });
      }
      const project = await storage.createProject(parsed.data);
      res.status(201).json(project);
    } catch (error) {
      console.error("Error creating project:", error);
      res.status(500).json({ error: "Failed to create project" });
    }
  });

  app.get("/api/projects/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const project = await storage.getProject(id);

      if (!project) {
        return res.status(404).json({ error: "Project not found" });
      }

      const minutes = await storage.getMinutesByProjectId(id);
      res.json({ ...project, minutes });
    } catch (error) {
      console.error("Error fetching project:", error);
      res.status(500).json({ error: "Failed to fetch project" });
    }
  });

  app.put("/api/projects/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const parsed = insertProjectSchema.safeParse(req.body);
      if (!parsed.success) {
        return res
          .status(400)
          .json({ error: fromZodError(parsed.error).message });
      }

      const updated = await storage.updateProject(id, parsed.data);
      if (!updated) {
        return res.status(404).json({ error: "Project not found" });
      }

      res.json(updated);
    } catch (error) {
      console.error("Error updating project:", error);
      res.status(500).json({ error: "Failed to update project" });
    }
  });

  app.delete("/api/projects/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const deleted = await storage.deleteProject(id);

      if (!deleted) {
        return res.status(404).json({ error: "Project not found" });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting project:", error);
      res.status(500).json({ error: "Failed to delete project" });
    }
  });

  app.post("/api/parse-pdf", upload.single("file"), async (req, res) => {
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

  app.post("/api/process-transcript", async (req, res) => {
    try {
      const parsed = processTranscriptRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res
          .status(400)
          .json({ error: fromZodError(parsed.error).message });
      }
      const { transcript, fileName } = parsed.data;

      const systemPrompt = `Eres un asistente experto en procesar transcripciones y resumenes de reuniones para generar minutas estructuradas.

Analiza el texto proporcionado y extrae la siguiente informacion en formato JSON:
- title: Un titulo conciso y descriptivo para la reunion (maximo 100 caracteres)
- meetingDate: La fecha de la reunion en formato ISO (YYYY-MM-DD). Si no se menciona, usa la fecha actual.
- attendees: Un array con los nombres de los asistentes mencionados. Si no se identifican, devuelve un array vacio.
- summary: Un resumen detallado de los puntos principales discutidos, decisiones tomadas y proximos pasos. Debe ser profesional y bien estructurado.
- projectSuggestion: Si identificas un proyecto o tema principal, sugiérelo. Si no, deja vacio.

Responde UNICAMENTE con el JSON, sin explicaciones adicionales.`;

      const response = await openai.chat.completions.create({
        model: "gpt-5",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: transcript },
        ],
        response_format: { type: "json_object" },
        max_completion_tokens: 2048,
      });

      const content = response.choices[0]?.message?.content || "{}";
      const result = JSON.parse(content);

      if (!result.meetingDate || result.meetingDate === "") {
        result.meetingDate = new Date().toISOString().split("T")[0];
      }

      res.json(result);
    } catch (error) {
      console.error("Error processing transcript:", error);
      res.status(500).json({ error: "Failed to process transcript" });
    }
  });

  app.get("/api/meeting-minutes", async (req, res) => {
    try {
      const minutes = await storage.getAllMeetingMinutes();
      res.json(minutes);
    } catch (error) {
      console.error("Error fetching meeting minutes:", error);
      res.status(500).json({ error: "Failed to fetch meeting minutes" });
    }
  });

  app.get("/api/meeting-minutes/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const minutes = await storage.getMeetingMinutes(id);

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

  app.post("/api/meeting-minutes", async (req, res) => {
    try {
      const {
        meetingDate,
        title,
        projectId,
        projectName,
        attendees,
        summary,
        originalTranscript,
        attachments,
      } = req.body;

      if (!title || !meetingDate || !summary) {
        return res
          .status(400)
          .json({ error: "Title, meeting date, and summary are required" });
      }

      const minutes = await storage.createMeetingMinutes({
        meetingDate: new Date(meetingDate),
        title,
        projectId: projectId || null,
        projectName: projectName || null,
        attendees: attendees || [],
        summary,
        originalTranscript: originalTranscript || null,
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

      const savedAttachments = await storage.getAttachmentsByMeetingId(
        minutes.id,
      );
      res.status(201).json({ ...minutes, attachments: savedAttachments });
    } catch (error) {
      console.error("Error creating meeting minutes:", error);
      res.status(500).json({ error: "Failed to create meeting minutes" });
    }
  });

  app.put("/api/meeting-minutes/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { meetingDate, title, projectId, projectName, attendees, summary } =
        req.body;

      if (!title || !summary) {
        return res
          .status(400)
          .json({ error: "Title and summary are required" });
      }

      const updated = await storage.updateMeetingMinutes(id, {
        meetingDate: meetingDate ? new Date(meetingDate) : undefined,
        title,
        projectId: projectId || null,
        projectName: projectName || null,
        attendees: attendees || [],
        summary,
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

  app.patch("/api/meeting-minutes/:id/reassign", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { projectId, projectName } = req.body;

      const existing = await storage.getMeetingMinutes(id);
      if (!existing) {
        return res.status(404).json({ error: "Meeting minutes not found" });
      }

      const updated = await storage.updateMeetingMinutes(id, {
        meetingDate: existing.meetingDate,
        title: existing.title,
        projectId: projectId !== undefined ? projectId : existing.projectId,
        projectName:
          projectName !== undefined ? projectName : existing.projectName,
        attendees: existing.attendees,
        summary: existing.summary,
      });

      res.json(updated);
    } catch (error) {
      console.error("Error reassigning meeting minutes:", error);
      res.status(500).json({ error: "Failed to reassign meeting minutes" });
    }
  });

  app.delete("/api/meeting-minutes/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const deleted = await storage.deleteMeetingMinutes(id);

      if (!deleted) {
        return res.status(404).json({ error: "Meeting minutes not found" });
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting meeting minutes:", error);
      res.status(500).json({ error: "Failed to delete meeting minutes" });
    }
  });

  // Attachments API
  app.get("/api/attachments/:meetingMinutesId", async (req, res) => {
    try {
      const meetingMinutesId = parseInt(req.params.meetingMinutesId);
      const attachments =
        await storage.getAttachmentsByMeetingId(meetingMinutesId);
      res.json(attachments);
    } catch (error) {
      console.error("Error fetching attachments:", error);
      res.status(500).json({ error: "Failed to fetch attachments" });
    }
  });

  app.post("/api/attachments", async (req, res) => {
    try {
      const { meetingMinutesId, fileName, fileType, fileUrl, fileSize } =
        req.body;

      if (!meetingMinutesId || !fileName || !fileType) {
        return res.status(400).json({
          error: "meetingMinutesId, fileName, and fileType are required",
        });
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

  app.post(
    "/api/attachments/upload",
    upload.single("file"),
    async (req: any, res) => {
      try {
        const file = req.file;
        const meetingMinutesId = parseInt(req.body.meetingMinutesId);

        if (!file || !meetingMinutesId) {
          return res
            .status(400)
            .json({ error: "Se requiere un archivo y meetingMinutesId" });
        }

        const minute = await storage.getMeetingMinutes(meetingMinutesId);
        if (!minute) {
          return res.status(404).json({ error: "Minuta no encontrada" });
        }

        const isImage = file.mimetype.startsWith("image/");
        const fileType = isImage ? "image" : "file";

        const base64Data = file.buffer.toString("base64");
        const dataUrl = `data:${file.mimetype};base64,${base64Data}`;

        const attachment = await storage.createAttachment({
          meetingMinutesId,
          fileName: file.originalname,
          fileType,
          fileUrl: dataUrl,
          fileSize: file.size,
        });

        res.status(201).json(attachment);
      } catch (error) {
        console.error("Error uploading attachment:", error);
        res.status(500).json({ error: "Error al subir el archivo" });
      }
    },
  );

  app.post(
    "/api/attachments/upload-multi",
    upload.array("files", 10),
    async (req: any, res) => {
      try {
        const files = req.files as any[] | undefined;
        const meetingMinutesIdRaw = req.body?.meetingMinutesId;
        const meetingMinutesId =
          typeof meetingMinutesIdRaw === "string"
            ? Number.parseInt(meetingMinutesIdRaw, 10)
            : Number(meetingMinutesIdRaw);

        if (!files || files.length === 0) {
          return res.status(400).json({ error: "Se requieren archivos" });
        }

        if (!Number.isFinite(meetingMinutesId) || meetingMinutesId <= 0) {
          return res.status(400).json({ error: "meetingMinutesId invalido" });
        }

        const minute = await storage.getMeetingMinutes(meetingMinutesId);
        if (!minute) {
          return res.status(404).json({ error: "Minuta no encontrada" });
        }

        const createdAttachments = [];

        for (const file of files) {
          const isImage =
            typeof file.mimetype === "string" &&
            file.mimetype.startsWith("image/");
          const fileType = isImage ? "image" : "file";

          const base64Data = Buffer.from(file.buffer).toString("base64");
          const dataUrl = `data:${file.mimetype};base64,${base64Data}`;

          const attachment = await storage.createAttachment({
            meetingMinutesId,
            fileName: file.originalname,
            fileType,
            fileUrl: dataUrl,
            fileSize: file.size,
          });

          createdAttachments.push(attachment);
        }

        res.status(201).json(createdAttachments);
      } catch (error) {
        console.error("Error uploading attachments (multi):", error);
        res.status(500).json({ error: "Error al subir los archivos" });
      }
    },
  );

  app.patch("/api/attachments/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { fileName } = req.body;

      if (!fileName || typeof fileName !== "string") {
        return res.status(400).json({ error: "fileName is required" });
      }

      const updated = await storage.updateAttachment(id, {
        fileName: fileName.trim(),
      });

      if (!updated) {
        return res.status(404).json({ error: "Attachment not found" });
      }

      res.json(updated);
    } catch (error) {
      console.error("Error updating attachment:", error);
      res.status(500).json({ error: "Failed to update attachment" });
    }
  });

  app.delete("/api/attachments/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteAttachment(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting attachment:", error);
      res.status(500).json({ error: "Failed to delete attachment" });
    }
  });

  app.post("/api/attachments/download-zip", async (req, res) => {
    try {
      const { ids } = req.body;

      if (!ids || !Array.isArray(ids) || ids.length === 0) {
        return res
          .status(400)
          .json({ error: "No meeting minutes IDs provided" });
      }

      const allAttachments: {
        fileName: string;
        fileUrl: string | null;
        fileType: string;
      }[] = [];

      for (const id of ids) {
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

      if (allAttachments.length === 0) {
        return res
          .status(404)
          .json({ error: "No hay archivos para descargar" });
      }

      res.setHeader("Content-Type", "application/zip");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="archivos-adjuntos-${new Date().toISOString().split("T")[0]}.zip"`,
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
              const matches = att.fileUrl.match(/^data:([^;]+);base64,(.+)$/);
              if (matches) {
                const base64Data = matches[2];
                const buffer = Buffer.from(base64Data, "base64");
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
            console.error(`Failed to process ${att.fileName}:`, err);
          }
        }
      }

      await archive.finalize();
    } catch (error) {
      console.error("Error creating ZIP:", error);
      res.status(500).json({ error: "Failed to create ZIP file" });
    }
  });

  app.post("/api/meeting-minutes/export/excel", async (req, res) => {
    try {
      const { ids } = req.body;

      if (!ids || !Array.isArray(ids) || ids.length === 0) {
        return res
          .status(400)
          .json({ error: "No meeting minutes IDs provided" });
      }

      const allMinutes = await storage.getAllMeetingMinutes();
      const minutesToExport = allMinutes.filter((m) => ids.includes(m.id));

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
        });
      }

      sheet.getColumn("resumen").alignment = {
        wrapText: true,
        vertical: "top",
      };
      sheet.getColumn("asistentes").alignment = {
        wrapText: true,
        vertical: "top",
      };

      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      );
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="minutas-${new Date().toISOString().split("T")[0]}.xlsx"`,
      );

      await workbook.xlsx.write(res);
      res.end();
    } catch (error) {
      console.error("Error generating Excel:", error);
      res.status(500).json({ error: "Failed to generate Excel file" });
    }
  });

  app.get("/api/meeting-minutes/:id/excel", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const minutes = await storage.getMeetingMinutes(id);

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
            day: "numeric",
          }),
          type: "Fecha",
        },
        { field: "Titulo", value: minutes.title, type: "Texto" },
        {
          field: "Proyecto",
          value: minutes.projectName || "-",
          type: "Etiqueta",
        },
        {
          field: "Asistentes",
          value: minutes.attendees.join(", ") || "-",
          type: "Lista",
        },
        { field: "Resumen", value: minutes.summary, type: "Texto largo" },
        {
          field: "Adjuntos",
          value: attachments.map((a) => a.fileName).join(", ") || "-",
          type: "Archivos",
        },
      ];

      rows.forEach((row) => {
        sheet.addRow(row);
      });

      sheet.getColumn("field").alignment = { vertical: "top" };
      sheet.getColumn("value").alignment = { vertical: "top", wrapText: true };
      sheet.getColumn("type").alignment = { vertical: "top" };

      const summaryRow = sheet.getRow(6);
      summaryRow.height = 100;

      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      );
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="minuta-${minutes.title.replace(/\s+/g, "-")}.xlsx"`,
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
