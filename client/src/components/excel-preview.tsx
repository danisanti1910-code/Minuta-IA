import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { TableIcon, ChevronDown, ChevronUp } from "lucide-react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { useState } from "react";
import type { FormData } from "@/pages/home";

interface ExcelPreviewProps {
  data: FormData;
}

export function ExcelPreview({ data }: ExcelPreviewProps) {
  const [isOpen, setIsOpen] = useState(true);

  return (
    <Card>
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CardHeader className="pb-3">
          <CollapsibleTrigger asChild>
            <Button variant="ghost" className="w-full justify-between p-0 h-auto hover:bg-transparent">
              <CardTitle className="text-base font-medium flex items-center gap-2">
                <TableIcon className="h-4 w-4 text-muted-foreground" />
                Vista Previa del Excel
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
                      <TableHead className="font-semibold min-w-32">Campo</TableHead>
                      <TableHead className="font-semibold">Valor</TableHead>
                      <TableHead className="font-semibold min-w-24">Tipo</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    <TableRow>
                      <TableCell className="font-medium">Fecha</TableCell>
                      <TableCell>{format(data.meetingDate, "PPP", { locale: es })}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">Fecha</Badge>
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="font-medium">Titulo</TableCell>
                      <TableCell>{data.title || "-"}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">Texto</Badge>
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="font-medium">Proyecto</TableCell>
                      <TableCell>
                        {data.projectName ? (
                          <Badge variant="secondary">{data.projectName}</Badge>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">Etiqueta</Badge>
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="font-medium">Asistentes</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {data.attendees.length > 0 ? (
                            data.attendees.map((attendee, index) => (
                              <Badge key={index} variant="secondary" className="text-xs">
                                {attendee}
                              </Badge>
                            ))
                          ) : (
                            "-"
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">Lista</Badge>
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="font-medium align-top">Resumen</TableCell>
                      <TableCell>
                        <p className="text-sm line-clamp-3">
                          {data.summary || "-"}
                        </p>
                      </TableCell>
                      <TableCell className="align-top">
                        <Badge variant="outline" className="text-xs">Texto largo</Badge>
                      </TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="font-medium">Adjuntos</TableCell>
                      <TableCell>
                        {data.attachments.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {data.attachments.map((att, index) => (
                              <Badge key={index} variant="secondary" className="text-xs">
                                {att.fileName}
                              </Badge>
                            ))}
                          </div>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">Archivos</Badge>
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>
            </div>
            
            <p className="text-xs text-muted-foreground mt-3 text-center">
              Esta es una vista previa de como se organizaran los datos en el archivo Excel
            </p>
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}
