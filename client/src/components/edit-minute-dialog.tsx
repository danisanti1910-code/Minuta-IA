import { useState, useEffect, useRef } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CalendarIcon, X, Loader2, Plus, File, Image, Link as LinkIcon, Pencil, Trash2, Check, Upload } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { cn } from "@/lib/utils";
import type { MeetingMinutes, Project, Attachment } from "@shared/schema";

interface EditMinuteDialogProps {
  minute: MeetingMinutes | null;
  isOpen: boolean;
  onClose: () => void;
  projects: Project[];
}

export function EditMinuteDialog({ minute, isOpen, onClose, projects }: EditMinuteDialogProps) {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [meetingDate, setMeetingDate] = useState<Date>(new Date());
  const [title, setTitle] = useState("");
  const [projectId, setProjectId] = useState<number | null>(null);
  const [projectName, setProjectName] = useState<string | null>("");
  const [attendees, setAttendees] = useState<string[]>([]);
  const [summary, setSummary] = useState("");
  const [attendeeInput, setAttendeeInput] = useState("");
  const [editingAttachmentId, setEditingAttachmentId] = useState<number | null>(null);
  const [editingAttachmentName, setEditingAttachmentName] = useState("");
  const [showAddLink, setShowAddLink] = useState(false);
  const [newLinkUrl, setNewLinkUrl] = useState("");
  const [isUploading, setIsUploading] = useState(false);

  const { data: attachments = [], refetch: refetchAttachments } = useQuery<Attachment[]>({
    queryKey: ["/api/attachments", minute?.id],
    queryFn: async () => {
      if (!minute?.id) return [];
      const res = await fetch(`/api/attachments/${minute.id}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!minute?.id && isOpen,
  });

  useEffect(() => {
    if (minute) {
      setMeetingDate(new Date(minute.meetingDate));
      setTitle(minute.title);
      setProjectId(minute.projectId);
      setProjectName(minute.projectName || "");
      setAttendees(minute.attendees || []);
      setSummary(minute.summary);
    }
  }, [minute]);

  const updateMutation = useMutation({
    mutationFn: async (data: Partial<MeetingMinutes>) => {
      if (!minute) return;
      const res = await apiRequest("PUT", `/api/meeting-minutes/${minute.id}`, data);
      return res.json() as Promise<MeetingMinutes>;
    },
    onSuccess: () => {
      toast({ title: "Minuta actualizada", description: "Los cambios se han guardado correctamente." });
      queryClient.invalidateQueries({ queryKey: ["/api/meeting-minutes"] });
      onClose();
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const updateAttachmentMutation = useMutation({
    mutationFn: async ({ id, fileName }: { id: number; fileName: string }) => {
      const res = await apiRequest("PATCH", `/api/attachments/${id}`, { fileName });
      return res.json() as Promise<Attachment>;
    },
    onSuccess: () => {
      toast({ title: "Archivo actualizado", description: "El nombre del archivo se ha actualizado." });
      refetchAttachments();
      setEditingAttachmentId(null);
      setEditingAttachmentName("");
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deleteAttachmentMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/attachments/${id}`);
    },
    onSuccess: () => {
      toast({ title: "Archivo eliminado", description: "El archivo adjunto se ha eliminado." });
      refetchAttachments();
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const addAttachmentMutation = useMutation({
    mutationFn: async (data: { meetingMinutesId: number; fileName: string; fileType: string; fileUrl?: string; fileSize?: number }) => {
      const res = await apiRequest("POST", "/api/attachments", data);
      return res.json() as Promise<Attachment>;
    },
    onSuccess: () => {
      toast({ title: "Archivo agregado", description: "El archivo adjunto se ha agregado." });
      refetchAttachments();
      setShowAddLink(false);
      setNewLinkUrl("");
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const handleSave = () => {
    updateMutation.mutate({
      meetingDate: meetingDate.toISOString(),
      title,
      projectId,
      projectName: projectName || null,
      attendees,
      summary,
    } as any);
  };

  const handleAddAttendee = () => {
    if (attendeeInput.trim() && !attendees.includes(attendeeInput.trim())) {
      setAttendees([...attendees, attendeeInput.trim()]);
      setAttendeeInput("");
    }
  };

  const handleRemoveAttendee = (index: number) => {
    setAttendees(attendees.filter((_, i) => i !== index));
  };

  const handleProjectChange = (value: string) => {
    if (value === "none") {
      setProjectId(null);
      setProjectName(null);
    } else {
      const id = parseInt(value);
      setProjectId(id);
      const project = projects.find(p => p.id === id);
      if (project) {
        setProjectName(project.name);
      }
    }
  };

  const getAttachmentIcon = (type: string) => {
    switch (type) {
      case "image": return <Image className="h-4 w-4 text-muted-foreground" />;
      case "link": return <LinkIcon className="h-4 w-4 text-muted-foreground" />;
      default: return <File className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const handleStartEditAttachment = (attachment: Attachment) => {
    setEditingAttachmentId(attachment.id);
    setEditingAttachmentName(attachment.fileName);
  };

  const handleSaveAttachmentName = () => {
    if (editingAttachmentId && editingAttachmentName.trim()) {
      updateAttachmentMutation.mutate({ id: editingAttachmentId, fileName: editingAttachmentName.trim() });
    }
  };

  const handleCancelEditAttachment = () => {
    setEditingAttachmentId(null);
    setEditingAttachmentName("");
  };

  const handleAddLink = () => {
    if (!minute || !newLinkUrl.trim()) return;
    
    try {
      const url = new URL(newLinkUrl.trim().startsWith("http") ? newLinkUrl.trim() : `https://${newLinkUrl.trim()}`);
      addAttachmentMutation.mutate({
        meetingMinutesId: minute.id,
        fileName: url.hostname,
        fileType: "link",
        fileUrl: url.href,
      });
    } catch {
      toast({
        title: "URL invalida",
        description: "Por favor ingresa una URL valida (ej: https://ejemplo.com)",
        variant: "destructive",
      });
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!minute || !e.target.files?.length) return;
    
    const file = e.target.files[0];
    setIsUploading(true);
    
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("meetingMinutesId", minute.id.toString());
      
      const res = await fetch("/api/attachments/upload", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      
      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Error al subir archivo");
      }
      
      toast({ title: "Archivo subido", description: `${file.name} se ha agregado correctamente.` });
      refetchAttachments();
    } catch (error: any) {
      toast({
        title: "Error al subir archivo",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar Minuta</DialogTitle>
          <DialogDescription>
            Modifica los detalles de la minuta.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="edit-date">Fecha de la Reunion</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn("w-full justify-start text-left font-normal")}
                  data-testid="button-edit-date"
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {format(meetingDate, "PPP", { locale: es })}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={meetingDate}
                  onSelect={(date) => date && setMeetingDate(date)}
                  locale={es}
                />
              </PopoverContent>
            </Popover>
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-title">Titulo</Label>
            <Input
              id="edit-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              data-testid="input-edit-title"
            />
          </div>

          <div className="space-y-2">
            <Label>Proyecto</Label>
            <Select value={projectId?.toString() || "none"} onValueChange={handleProjectChange}>
              <SelectTrigger data-testid="select-edit-project">
                <SelectValue placeholder="Seleccionar proyecto" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Sin proyecto</SelectItem>
                {projects.map((project) => (
                  <SelectItem key={project.id} value={project.id.toString()}>
                    {project.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Asistentes</Label>
            <div className="flex gap-2">
              <Input
                value={attendeeInput}
                onChange={(e) => setAttendeeInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAddAttendee())}
                placeholder="Agregar asistente"
                data-testid="input-edit-attendee"
              />
              <Button type="button" variant="outline" size="icon" onClick={handleAddAttendee}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            {attendees.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {attendees.map((attendee, index) => (
                  <Badge key={index} variant="secondary" className="pl-2 pr-1">
                    {attendee}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-4 w-4 ml-1 hover:bg-transparent"
                      onClick={() => handleRemoveAttendee(index)}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </Badge>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="edit-summary">Resumen</Label>
            <Textarea
              id="edit-summary"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              rows={6}
              data-testid="textarea-edit-summary"
            />
          </div>

          <div className="space-y-2">
            <Label>Archivos Adjuntos</Label>
            {attachments.length > 0 && (
              <div className="space-y-2">
                {attachments.map((attachment) => (
                  <div 
                    key={attachment.id} 
                    className="flex items-center gap-2 p-2 rounded-md bg-muted/50 border"
                  >
                    {getAttachmentIcon(attachment.fileType)}
                    {editingAttachmentId === attachment.id ? (
                      <div className="flex-1 flex items-center gap-2">
                        <Input
                          value={editingAttachmentName}
                          onChange={(e) => setEditingAttachmentName(e.target.value)}
                          className="h-8 flex-1"
                          onKeyDown={(e) => e.key === "Enter" && handleSaveAttachmentName()}
                          data-testid={`input-edit-attachment-${attachment.id}`}
                        />
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          onClick={handleSaveAttachmentName}
                          disabled={updateAttachmentMutation.isPending}
                        >
                          {updateAttachmentMutation.isPending ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Check className="h-3 w-3" />
                          )}
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          onClick={handleCancelEditAttachment}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    ) : (
                      <>
                        <span className="flex-1 text-sm truncate">{attachment.fileName}</span>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          onClick={() => handleStartEditAttachment(attachment)}
                          data-testid={`button-edit-attachment-${attachment.id}`}
                        >
                          <Pencil className="h-3 w-3" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-destructive hover:text-destructive"
                          onClick={() => deleteAttachmentMutation.mutate(attachment.id)}
                          disabled={deleteAttachmentMutation.isPending}
                          data-testid={`button-delete-attachment-${attachment.id}`}
                        >
                          {deleteAttachmentMutation.isPending ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Trash2 className="h-3 w-3" />
                          )}
                        </Button>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                className="hidden"
                accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
                data-testid="input-file-upload-edit"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                data-testid="button-upload-file-edit"
              >
                {isUploading ? (
                  <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                ) : (
                  <Upload className="h-3 w-3 mr-1" />
                )}
                Subir archivo
              </Button>
              {!showAddLink ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowAddLink(true)}
                  data-testid="button-add-link-edit"
                >
                  <Plus className="h-3 w-3 mr-1" />
                  Agregar enlace
                </Button>
              ) : (
                <div className="flex-1 flex items-center gap-2">
                  <Input
                    value={newLinkUrl}
                    onChange={(e) => setNewLinkUrl(e.target.value)}
                    placeholder="https://ejemplo.com"
                    className="h-8 flex-1"
                    onKeyDown={(e) => e.key === "Enter" && handleAddLink()}
                    data-testid="input-new-link-url-edit"
                  />
                  <Button
                    size="sm"
                    onClick={handleAddLink}
                    disabled={addAttachmentMutation.isPending || !newLinkUrl.trim()}
                    data-testid="button-confirm-add-link"
                  >
                    {addAttachmentMutation.isPending ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Check className="h-3 w-3" />
                    )}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => { setShowAddLink(false); setNewLinkUrl(""); }}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button 
            onClick={handleSave}
            disabled={updateMutation.isPending || !title.trim() || !summary.trim()}
            data-testid="button-save-edit"
          >
            {updateMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Guardar Cambios
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
