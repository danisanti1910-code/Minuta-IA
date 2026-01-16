import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { TableIcon, ChevronDown, ChevronUp, Trash2, Pencil } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { useState } from "react";
import type { MeetingMinutes } from "@shared/schema";

interface ExcelPreviewProps {
  minutes: MeetingMinutes[];
  selectedIds: number[];
  onSelectionChange: (ids: number[]) => void;
  onDelete: (id: number) => void;
  onEdit: (minute: MeetingMinutes) => void;
}

export function ExcelPreview({ minutes, selectedIds, onSelectionChange, onDelete, onEdit }: ExcelPreviewProps) {
  const [isOpen, setIsOpen] = useState(true);

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      onSelectionChange(minutes.map(m => m.id));
    } else {
      onSelectionChange([]);
    }
  };

  const handleSelectOne = (id: number, checked: boolean) => {
    if (checked) {
      onSelectionChange([...selectedIds, id]);
    } else {
      onSelectionChange(selectedIds.filter(i => i !== id));
    }
  };

  const allSelected = minutes.length > 0 && selectedIds.length === minutes.length;
  const someSelected = selectedIds.length > 0 && selectedIds.length < minutes.length;

  if (minutes.length === 0) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-medium flex items-center gap-2">
            <TableIcon className="h-4 w-4 text-muted-foreground" />
            Vista Previa del Excel
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground text-center py-8">
            Las minutas guardadas apareceran aqui como filas de la tabla.
            Guarda tu primera minuta para comenzar.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CardHeader className="pb-3">
          <CollapsibleTrigger asChild>
            <Button variant="ghost" className="w-full justify-between p-0 h-auto hover:bg-transparent">
              <CardTitle className="text-base font-medium flex items-center gap-2">
                <TableIcon className="h-4 w-4 text-muted-foreground" />
                Vista Previa del Excel
                <Badge variant="secondary" className="ml-2">
                  {minutes.length} {minutes.length === 1 ? "entrada" : "entradas"}
                </Badge>
                {selectedIds.length > 0 && (
                  <Badge variant="default" className="ml-1">
                    {selectedIds.length} seleccionadas
                  </Badge>
                )}
              </CardTitle>
              {isOpen ? (
                <ChevronUp className="h-4 w-4 text-muted-foreground" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              )}
            </Button>
          </CollapsibleTrigger>
        </CardHeader>
        
        <CollapsibleContent>
          <CardContent className="pt-0">
            <div className="rounded-md border overflow-hidden">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50">
                      <TableHead className="w-12">
                        <Checkbox 
                          checked={allSelected}
                          onCheckedChange={handleSelectAll}
                          aria-label="Seleccionar todas"
                          data-testid="checkbox-select-all"
                          className={someSelected ? "data-[state=checked]:bg-primary/50" : ""}
                        />
                      </TableHead>
                      <TableHead className="font-semibold min-w-28">Fecha</TableHead>
                      <TableHead className="font-semibold min-w-48">Titulo</TableHead>
                      <TableHead className="font-semibold min-w-32">Proyecto</TableHead>
                      <TableHead className="font-semibold min-w-40">Asistentes</TableHead>
                      <TableHead className="font-semibold min-w-64">Resumen</TableHead>
                      <TableHead className="font-semibold min-w-20">Costo IA</TableHead>
                      <TableHead className="font-semibold w-20">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {minutes.map((minute) => (
                      <TableRow 
                        key={minute.id}
                        className={selectedIds.includes(minute.id) ? "bg-primary/5" : ""}
                        data-testid={`row-minute-${minute.id}`}
                      >
                        <TableCell>
                          <Checkbox 
                            checked={selectedIds.includes(minute.id)}
                            onCheckedChange={(checked) => handleSelectOne(minute.id, !!checked)}
                            aria-label={`Seleccionar ${minute.title}`}
                            data-testid={`checkbox-minute-${minute.id}`}
                          />
                        </TableCell>
                        <TableCell className="font-medium whitespace-nowrap">
                          {format(new Date(minute.meetingDate), "dd/MM/yyyy", { locale: es })}
                        </TableCell>
                        <TableCell className="font-medium">
                          {minute.title}
                        </TableCell>
                        <TableCell>
                          {minute.projectName ? (
                            <Badge variant="secondary">{minute.projectName}</Badge>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {minute.attendees && minute.attendees.length > 0 ? (
                              minute.attendees.slice(0, 3).map((attendee, idx) => (
                                <Badge key={idx} variant="outline" className="text-xs">
                                  {attendee}
                                </Badge>
                              ))
                            ) : (
                              <span className="text-muted-foreground">-</span>
                            )}
                            {minute.attendees && minute.attendees.length > 3 && (
                              <Badge variant="outline" className="text-xs">
                                +{minute.attendees.length - 3}
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <p className="text-sm line-clamp-2 max-w-xs">
                            {minute.summary || "-"}
                          </p>
                        </TableCell>
                        <TableCell>
                          {minute.costUsd ? (
                            <span className="text-sm font-medium text-green-600 dark:text-green-400" data-testid={`text-cost-${minute.id}`}>
                              ${parseFloat(minute.costUsd).toFixed(4)}
                            </span>
                          ) : (
                            <span className="text-muted-foreground text-sm">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => onEdit(minute)}
                              className="h-8 w-8"
                              data-testid={`button-edit-minute-${minute.id}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => onDelete(minute.id)}
                              className="h-8 w-8 text-muted-foreground hover:text-destructive"
                              data-testid={`button-delete-minute-${minute.id}`}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
            
            <p className="text-xs text-muted-foreground mt-3 text-center">
              Selecciona las minutas que deseas incluir en el archivo Excel
            </p>
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}
