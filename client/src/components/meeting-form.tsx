import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  CalendarIcon,
  Pencil,
  Users,
  FolderOpen,
  FileText,
  Paperclip,
  X,
  Plus,
  Link as LinkIcon,
  Image,
  File,
  Loader2,
  Check,
} from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import type { Project } from "@shared/schema";
import type { FormData, AttachmentData } from "@/pages/home";

interface MeetingFormProps {
  data: FormData;
  projects: Project[];
  onChange: (data: FormData) => void;
  loadingProjects: boolean;
}

export function MeetingForm({
  data,
  projects,
  onChange,
  loadingProjects,
}: MeetingFormProps) {
  const { toast } = useToast();
  const [newAttendee, setNewAttendee] = useState("");
  const [newProjectName, setNewProjectName] = useState("");
  const [showAddProject, setShowAddProject] = useState(false);
  const [newLinkUrl, setNewLinkUrl] = useState("");
  const [showAddLink, setShowAddLink] = useState(false);
  const [editingAttachmentIndex, setEditingAttachmentIndex] = useState<
    number | null
  >(null);
  const [editingAttachmentName, setEditingAttachmentName] = useState("");

  const addProjectMutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await apiRequest("POST", "/api/projects", { name });
      return res.json() as Promise<Project>;
    },
    onSuccess: (project) => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      onChange({ ...data, projectId: project.id, projectName: project.name });
      setNewProjectName("");
      setShowAddProject(false);
    },
  });

  const handleDateChange = (date: Date | undefined) => {
    if (date) {
      onChange({ ...data, meetingDate: date });
    }
  };

  const handleAddAttendee = () => {
    if (newAttendee.trim() && !data.attendees.includes(newAttendee.trim())) {
      onChange({ ...data, attendees: [...data.attendees, newAttendee.trim()] });
      setNewAttendee("");
    }
  };

  const handleRemoveAttendee = (attendee: string) => {
    onChange({
      ...data,
      attendees: data.attendees.filter((a) => a !== attendee),
    });
  };

  const handleAttendeeKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      handleAddAttendee();
    }
  };

  const handleProjectChange = (value: string) => {
    if (value === "new") {
      setShowAddProject(true);
    } else {
      const project = projects.find((p) => p.id.toString() === value);
      if (project) {
        onChange({ ...data, projectId: project.id, projectName: project.name });
      }
    }
  };

  const handleAddProject = () => {
    if (newProjectName.trim()) {
      addProjectMutation.mutate(newProjectName.trim());
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const remaining = 10 - data.attachments.length;
    const filesToAdd = Array.from(files).slice(0, remaining);

    const newAttachments: AttachmentData[] = filesToAdd.map((file) => ({
      fileName: file.name,
      fileType: file.type.startsWith("image/") ? "image" : "file",
      fileSize: file.size,
      file,
    }));

    if (newAttachments.length > 0) {
      onChange({
        ...data,
        attachments: [...data.attachments, ...newAttachments],
      });
      newAttachments.forEach((att) => {
        toast({
          title: "Archivo agregado",
          description: `${att.fileName} listo para subir al guardar.`,
        });
      });
    }

    e.target.value = "";
  };

  const handleAddLink = () => {
    if (newLinkUrl.trim() && data.attachments.length < 10) {
      try {
        const url = new URL(
          newLinkUrl.trim().startsWith("http")
            ? newLinkUrl.trim()
            : `https://${newLinkUrl.trim()}`,
        );
        const attachment: AttachmentData = {
          fileName: url.hostname,
          fileType: "link",
          fileUrl: url.href,
        };
        onChange({ ...data, attachments: [...data.attachments, attachment] });
        setNewLinkUrl("");
        setShowAddLink(false);
      } catch {
        toast({
          title: "URL invalida",
          description:
            "Por favor ingresa una URL valida (ej: https://ejemplo.com)",
          variant: "destructive",
        });
      }
    }
  };

  const handleRemoveAttachment = (index: number) => {
    const newAttachments = data.attachments.filter((_, i) => i !== index);
    onChange({ ...data, attachments: newAttachments });
  };

  const handleStartEditAttachment = (index: number) => {
    setEditingAttachmentIndex(index);
    setEditingAttachmentName(data.attachments[index].fileName);
  };

  const handleSaveAttachmentName = () => {
    if (editingAttachmentIndex !== null && editingAttachmentName.trim()) {
      const newAttachments = [...data.attachments];
      newAttachments[editingAttachmentIndex] = {
        ...newAttachments[editingAttachmentIndex],
        fileName: editingAttachmentName.trim(),
      };
      onChange({ ...data, attachments: newAttachments });
      setEditingAttachmentIndex(null);
      setEditingAttachmentName("");
    }
  };

  const handleCancelEditAttachment = () => {
    setEditingAttachmentIndex(null);
    setEditingAttachmentName("");
  };

  const getAttachmentIcon = (type: string) => {
    switch (type) {
      case "image":
        return <Image className="h-4 w-4" />;
      case "link":
        return <LinkIcon className="h-4 w-4" />;
      default:
        return <File className="h-4 w-4" />;
    }
  };

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return "";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-medium flex items-center gap-2">
              <CalendarIcon className="h-4 w-4 text-muted-foreground" />
              Fecha de la Reunion
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className="w-full justify-start text-left font-normal"
                  data-testid="button-date-picker"
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {format(data.meetingDate, "PPP", { locale: es })}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={data.meetingDate}
                  onSelect={handleDateChange}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-medium flex items-center gap-2">
              <FolderOpen className="h-4 w-4 text-muted-foreground" />
              Proyecto Asociado
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2">
              <Select
                value={data.projectId?.toString() || ""}
                onValueChange={handleProjectChange}
              >
                <SelectTrigger data-testid="select-project">
                  <SelectValue
                    placeholder={
                      loadingProjects ? "Cargando..." : "Seleccionar proyecto"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((project) => (
                    <SelectItem key={project.id} value={project.id.toString()}>
                      {project.name}
                    </SelectItem>
                  ))}
                  <SelectItem value="new" className="text-primary">
                    <Plus className="h-4 w-4 inline mr-2" />
                    Agregar nuevo proyecto
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Dialog open={showAddProject} onOpenChange={setShowAddProject}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Agregar Nuevo Proyecto</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 pt-4">
                  <div className="space-y-2">
                    <Label htmlFor="project-name">Nombre del proyecto</Label>
                    <Input
                      id="project-name"
                      value={newProjectName}
                      onChange={(e) => setNewProjectName(e.target.value)}
                      placeholder="Ingresa el nombre del proyecto"
                      data-testid="input-new-project-name"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      onClick={() => setShowAddProject(false)}
                    >
                      Cancelar
                    </Button>
                    <Button
                      onClick={handleAddProject}
                      disabled={
                        !newProjectName.trim() || addProjectMutation.isPending
                      }
                      data-testid="button-save-project"
                    >
                      {addProjectMutation.isPending && (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      )}
                      Guardar
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-medium flex items-center gap-2">
            <Pencil className="h-4 w-4 text-muted-foreground" />
            Titulo de la Reunion
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="relative">
            <Input
              value={data.title}
              onChange={(e) => onChange({ ...data, title: e.target.value })}
              className="text-lg h-12 pr-10"
              placeholder="Titulo de la reunion"
              data-testid="input-meeting-title"
            />
            <Pencil className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            Generado automaticamente - puedes editarlo
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-medium flex items-center gap-2">
            <Users className="h-4 w-4 text-muted-foreground" />
            Asistentes
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {data.attendees.map((attendee, index) => (
              <Badge
                key={index}
                variant="secondary"
                className="pl-3 pr-1 py-1.5 gap-1"
              >
                {attendee}
                <button
                  onClick={() => handleRemoveAttendee(attendee)}
                  className="ml-1 p-0.5 rounded-full hover:bg-muted"
                  data-testid={`button-remove-attendee-${index}`}
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))}
          </div>

          <div className="flex gap-2">
            <Input
              value={newAttendee}
              onChange={(e) => setNewAttendee(e.target.value)}
              onKeyDown={handleAttendeeKeyDown}
              placeholder="Agregar asistente (Enter o coma para agregar)"
              className="flex-1"
              data-testid="input-new-attendee"
            />
            <Button
              variant="outline"
              onClick={handleAddAttendee}
              disabled={!newAttendee.trim()}
              data-testid="button-add-attendee"
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-medium flex items-center gap-2">
            <FileText className="h-4 w-4 text-muted-foreground" />
            Resumen de la Reunion
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea
            value={data.summary}
            onChange={(e) => onChange({ ...data, summary: e.target.value })}
            className="min-h-40 text-base resize-y"
            placeholder="Resumen detallado de la reunion..."
            data-testid="textarea-summary"
          />
          <div className="flex items-center justify-between mt-2">
            <p className="text-xs text-muted-foreground">
              Generado por IA - puedes editarlo
            </p>
            <p className="text-xs text-muted-foreground">
              {data.summary.length} caracteres
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-medium flex items-center gap-2">
              <Paperclip className="h-4 w-4 text-muted-foreground" />
              Archivos Adjuntos
            </CardTitle>
            <Badge variant="outline">{data.attachments.length}/10</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {data.attachments.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {data.attachments.map((attachment, index) => (
                <div
                  key={index}
                  className="flex items-center gap-3 p-3 rounded-md border bg-muted/30"
                >
                  <div className="flex items-center justify-center w-8 h-8 rounded bg-muted shrink-0">
                    {getAttachmentIcon(attachment.fileType)}
                  </div>
                  {editingAttachmentIndex === index ? (
                    <div className="flex-1 min-w-0 flex items-center gap-1">
                      <Input
                        value={editingAttachmentName}
                        onChange={(e) =>
                          setEditingAttachmentName(e.target.value)
                        }
                        className="h-7 text-sm flex-1"
                        onKeyDown={(e) =>
                          e.key === "Enter" && handleSaveAttachmentName()
                        }
                        data-testid={`input-edit-attachment-name-${index}`}
                      />
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-6 w-6 shrink-0"
                        onClick={handleSaveAttachmentName}
                      >
                        <Check className="h-3 w-3" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-6 w-6 shrink-0"
                        onClick={handleCancelEditAttachment}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  ) : (
                    <>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">
                          {attachment.fileName}
                        </p>
                        {attachment.fileSize && (
                          <p className="text-xs text-muted-foreground">
                            {formatFileSize(attachment.fileSize)}
                          </p>
                        )}
                      </div>
                      <button
                        onClick={() => handleStartEditAttachment(index)}
                        className="p-1 rounded hover:bg-muted shrink-0"
                        data-testid={`button-edit-attachment-name-${index}`}
                      >
                        <Pencil className="h-3 w-3 text-muted-foreground" />
                      </button>
                      <button
                        onClick={() => handleRemoveAttachment(index)}
                        className="p-1 rounded hover:bg-muted shrink-0"
                        data-testid={`button-remove-attachment-${index}`}
                      >
                        <X className="h-4 w-4 text-muted-foreground" />
                      </button>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="flex gap-2 flex-wrap">
            <div className="relative inline-block">
              <input
                type="file"
                multiple
                accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv"
                onChange={handleFileUpload}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                disabled={data.attachments.length >= 10}
                data-testid="input-attachment-file"
              />
              <Button
                variant="outline"
                disabled={data.attachments.length >= 10}
                type="button"
              >
                <Plus className="h-4 w-4 mr-2" />
                Agregar archivos
              </Button>
            </div>

            <Dialog open={showAddLink} onOpenChange={setShowAddLink}>
              <DialogTrigger asChild>
                <Button
                  variant="outline"
                  disabled={data.attachments.length >= 10}
                  data-testid="button-add-link"
                >
                  <LinkIcon className="h-4 w-4 mr-2" />
                  Agregar enlace
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Agregar Enlace</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 pt-4">
                  <div className="space-y-2">
                    <Label htmlFor="link-url">URL del enlace</Label>
                    <Input
                      id="link-url"
                      type="url"
                      value={newLinkUrl}
                      onChange={(e) => setNewLinkUrl(e.target.value)}
                      placeholder="https://..."
                      data-testid="input-link-url"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button
                      variant="outline"
                      onClick={() => setShowAddLink(false)}
                    >
                      Cancelar
                    </Button>
                    <Button
                      onClick={handleAddLink}
                      disabled={!newLinkUrl.trim()}
                      data-testid="button-save-link"
                    >
                      Agregar
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          </div>

          {data.attachments.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-4">
              Agrega archivos, imagenes o enlaces relacionados con la reunion
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
