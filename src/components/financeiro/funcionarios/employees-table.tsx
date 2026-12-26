"use client";

import Link from "next/link";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmployeeActiveToggle } from "./employee-active-toggle";

type EmployeeRow = {
  id: string;
  nome: string;
  cargo: string | null;
  telefone: string | null;
  documento: string | null;
  ativo: boolean;
};

export function EmployeesTable({ employees }: { employees: EmployeeRow[] }) {
  if (employees.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
        Nenhum funcionário cadastrado ainda.
      </p>
    );
  }

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Nome</TableHead>
            <TableHead>Cargo</TableHead>
            <TableHead>Telefone</TableHead>
            <TableHead>CPF</TableHead>
            <TableHead>Ativo</TableHead>
            <TableHead className="text-right">Ações</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {employees.map((employee) => (
            <TableRow key={employee.id}>
              <TableCell className="font-medium">{employee.nome}</TableCell>
              <TableCell>{employee.cargo ?? <span className="text-xs text-muted-foreground">—</span>}</TableCell>
              <TableCell>{employee.telefone ?? <span className="text-xs text-muted-foreground">—</span>}</TableCell>
              <TableCell>{employee.documento ?? <span className="text-xs text-muted-foreground">—</span>}</TableCell>
              <TableCell>
                <EmployeeActiveToggle employeeId={employee.id} ativo={employee.ativo} />
              </TableCell>
              <TableCell>
                <div className="flex items-center justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    title="Editar"
                    render={<Link href={`/financeiro/funcionarios/${employee.id}/editar`} />}
                    nativeButton={false}
                  >
                    <Pencil className="size-4" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
