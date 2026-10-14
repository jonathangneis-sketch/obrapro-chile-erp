# -*- coding: utf-8 -*-
"""
Genera el libro Excel de auditoría ERP ObraPro Chile.
Incluye:
  - Hoja "Inventario_ERP"   → inventario maestro con CSV de ejemplo
  - Hoja "Listas"           → listas desplegables para Criticidad/Estado/etc.
  - Hoja "Dashboard"        → resumen con métricas y traffic-light
"""

from openpyxl import Workbook
from openpyxl.styles import (Font, PatternFill, Alignment, Border, Side,
                              GradientFill)
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.formatting.rule import ColorScaleRule, CellIsRule, FormulaRule
from openpyxl.styles.differential import DifferentialStyle
import os

# ── paleta ──────────────────────────────────────────────────────────────────
AZUL_PROFUNDO = "1F3864"
AZUL_MEDIO    = "2E75B6"
CELESTE       = "BDD7EE"
GRIS_CLARO    = "F2F2F2"
GRIS_MEDIO    = "D9D9D9"
BLANCO        = "FFFFFF"
NEGRO         = "000000"

# fills
FILL_HEADER   = PatternFill("solid", fgColor=AZUL_PROFUNDO)
FILL_SUBHEAD  = PatternFill("solid", fgColor=AZUL_MEDIO)
FILL_ALTROW   = PatternFill("solid", fgColor=CELESTE)
FILL_LIGHT    = PatternFill("solid", fgColor=GRIS_CLARO)
FILL_WHITE    = PatternFill("solid", fgColor=BLANCO)

# fonts
FONT_TITLE    = Font(name="Calibri", bold=True, size=14, color=BLANCO)
FONT_HEADER   = Font(name="Calibri", bold=True, size=11, color=BLANCO)
FONT_BODY     = Font(name="Calibri", size=10, color=NEGRO)
FONT_BOLD     = Font(name="Calibri", bold=True, size=10, color=NEGRO)
FONT_BLUE     = Font(name="Calibri", size=10, color="0000FF")   # inputs

# borders
THIN  = Side(style="thin",   color=GRIS_MEDIO)
MED   = Side(style="medium", color=AZUL_MEDIO)
BORDER_THIN = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
BORDER_MED  = Border(left=MED,  right=MED,  top=MED,  bottom=MED)

# alignment
ALN_CENTER   = Alignment(horizontal="center", vertical="center", wrap_text=True)
ALN_LEFT     = Alignment(horizontal="left",   vertical="center", wrap_text=True)
ALN_RIGHT    = Alignment(horizontal="right",  vertical="center")

# ── helpers ─────────────────────────────────────────────────────────────────
def style_cell(cell, font=None, fill=None, alignment=None, border=None, number_format=None):
    if font:        cell.font        = font
    if fill:        cell.fill        = fill
    if alignment:   cell.alignment   = alignment
    if border:      cell.border      = border
    if number_format: cell.number_format = number_format

def set_col_width(ws, col_letter, width):
    ws.column_dimensions[col_letter].width = width

def write_header_row(ws, row, headers, start_col=1, fill=None, font=None):
    for i, h in enumerate(headers, start=start_col):
        c = ws.cell(row=row, column=i, value=h)
        if fill: c.fill = fill
        if font: c.font = font
        c.alignment = ALN_CENTER
        c.border    = BORDER_THIN

def freeze_and_filter(ws, cell_ref):
    ws.freeze_panes = cell_ref
    ws.auto_filter.ref = ws.dimensions

def add_validation_dropdown(ws, formula1, sqref):
    dv = DataValidation(type="list", formula1=formula1, allow_blank=True,
                       showErrorMessage=True,
                       errorTitle="Valor inválido",
                       error="Seleccione un valor de la lista.")
    dv.sqref = sqref
    ws.add_data_validation(dv)

# ── datos de ejemplo ────────────────────────────────────────────────────────
HEADERS = [
    "ID", "Proyecto", "Obra", "Elemento (ruta/nombre)", "Tipo",
    "Origen", "Criticidad", "Último acceso/modificación",
    "Propietario", "Tamaño (MB)", "Checksum", "Criterio de obsolescencia",
    "Dependencias entrantes", "Dependencias salientes",
    "Impacto estimado", "Prioridad", "Backup/rollback (ubicación)",
    "Plan de pruebas (staging)", "Aprobación (nombre, fecha)",
    "Estado", "Notas"
]

EXAMPLE_ROWS = [
    [1, "Proyecto A", "Obra Norte",
     "/repos/bim/proyA/model_coord_v1.ifc", "BIM",
     "artefacto desplegado", "Alta", "2026-08-10", "model-team",
     450.00, "sha256:aa11",
     "Reemplazado por model_coord_v2.ifc",
     "svc_clash;job_sync", "svc_reporting", "Alto", 5,
     "/backups/bim/proyA_20261001.zip",
     "Correr clash detection, validar planos",
     "Ing. Morales 2026-10-05", "Pendiente",
     "No eliminar hasta validación de coordinación"],

    [2, "Proyecto A", "Obra Norte",
     "/docs/planos/plan_fundaciones_draft.dwg", "archivo",
     "código fuente", "Baja", "2024-03-12", "arquitectura",
     12.50, "sha256:bb22",
     "Borrador sin aprobación > 18 meses",
     "", "svc_design", "Bajo", 2,
     "/archive/planos/draft_20240312.zip",
     "Revisión visual en staging",
     "Arq. Perez 2026-09-30", "Staging",
     "Confirmar si existe versión aprobada"],

    [3, "Proyecto B", "Obra Sur",
     "/photos/obra_sur/2025-05-10_site1.jpg", "foto",
     "storage", "Baja", "2025-05-10", "site-team",
     3.20, "na",
     "Duplicado; sin metadatos",
     "", "", "Ninguno", 1,
     "/archive/photos/obra_sur_20250510.zip",
     "No aplica",
     "Ops 2026-10-01", "Eliminado",
     "Retener copia WORM si evidencia legal"],

    [4, "Proyecto C", "Obra Este",
     "/scripts/etl/upload_photos.sh", "script",
     "código fuente", "Media", "2026-06-01", "etl-team",
     0.05, "sha256:cc33",
     "Reemplazado por pipeline nuevo",
     "svc_mobile", "svc_storage", "Medio", 3,
     "/backups/scripts/upload_photos.sh",
     "Ejecutar pipeline nuevo en staging",
     "Carlos Gomez 2026-10-03", "Pendiente",
     "Requiere actualizar documentación"],

    [5, "Proyecto B", "Obra Sur",
     "api/v1/subcontratos", "endpoint",
     "integración externa", "Alta", "2026-09-20", "integration",
     0.00, "sha256:dd44",
     "Errores recurrentes en logs",
     "portal_subs", "svc_billing", "Alto", 5,
     "/backups/api_defs/subcontratos.json",
     "Contract tests, validar consumidores",
     "Ana Lopez 2026-10-04", "Pendiente",
     "Contactar subcontratistas antes de eliminar"],
]

# ── listas desplegables ─────────────────────────────────────────────────────
LIST_CRITICIDAD = '"Alta,Media,Baja"'
LIST_ESTADO     = '"Pendiente,Staging,Eliminado,Validado,En producción,Bloqueado"'
LIST_TIPO       = '"BIM,archivo,foto,video,script,endpoint,tabla,job,pipeline,documento"'
LIST_ORIGEN     = '"artefacto desplegado,código fuente,storage,integración externa,base de datos"'
LIST_IMPACTO    = '"Alto,Medio,Bajo,Ninguno"'
LIST_PRIORIDAD  = '"1,2,3,4,5"'

# ── construcción ─────────────────────────────────────────────────────────────
def build_inventario(wb):
    ws = wb.active
    ws.title = "Inventario_ERP"

    # ── título ──
    ws.merge_cells("A1:V1")
    t = ws["A1"]
    t.value = "INVENTARIO MAESTRO — ERP ObraPro Chile"
    t.font  = FONT_TITLE
    t.fill  = FILL_HEADER
    t.alignment = ALN_CENTER
    ws.row_dimensions[1].height = 30

    # ── metadata ──
    meta = [
        ("B2", "Lbl_Proyecto",  "Proyecto:"),
        ("C2", "Txt_Proyecto",  ""),
        ("E2", "Lbl_Fecha",     "Fecha de auditoría:"),
        ("F2", "Txt_Fecha",     ""),
        ("H2", "Lbl_Responsable","Responsable:"),
        ("I2", "Txt_Responsable",""),
    ]
    for ref, _, val in meta:
        c = ws[ref]
        c.value = val
        if "Lbl" in ref:
            c.font = FONT_BOLD
            c.fill = FILL_LIGHT
        else:
            c.font = FONT_BLUE
        c.alignment = ALN_LEFT
        c.border = BORDER_THIN
    ws.row_dimensions[2].height = 18

    # ── fila 3 vacía ──
    ws.row_dimensions[3].height = 6

    # ── headers (row 4) ──
    write_header_row(ws, 4, HEADERS, fill=FILL_HEADER, font=FONT_HEADER)
    ws.row_dimensions[4].height = 40

    # ── filas de ejemplo ──
    start_row = 5
    for r_offset, row_data in enumerate(EXAMPLE_ROWS):
        row_num = start_row + r_offset
        fill = FILL_ALTROW if r_offset % 2 == 0 else FILL_WHITE
        for c_idx, val in enumerate(row_data, start=1):
            c = ws.cell(row=row_num, column=c_idx, value=val)
            c.font      = FONT_BODY
            c.fill      = fill
            c.border    = BORDER_THIN
            c.alignment = ALN_LEFT if c_idx not in (1, 7, 10, 16) else ALN_CENTER
            if c_idx == 10:  # Tamaño (MB)
                c.number_format = "#,##0.00"
            if c_idx == 1:   # ID
                c.alignment = ALN_CENTER
        ws.row_dimensions[row_num].height = 32

    # ── Data Validations (desplegables) ──
    max_row = start_row + len(EXAMPLE_ROWS) + 200  # anticipar crecimiento
    dv_criticidad = DataValidation(type="list", formula1=LIST_CRITICIDAD,
                                   allow_blank=True, showDropDown=False)
    dv_criticidad.sqref = f"G{start_row}:G{max_row}"
    ws.add_data_validation(dv_criticidad)

    dv_estado = DataValidation(type="list", formula1=LIST_ESTADO,
                               allow_blank=True, showDropDown=False)
    dv_estado.sqref = f"T{start_row}:T{max_row}"
    ws.add_data_validation(dv_estado)

    dv_tipo = DataValidation(type="list", formula1=LIST_TIPO,
                             allow_blank=True, showDropDown=False)
    dv_tipo.sqref = f"E{start_row}:E{max_row}"
    ws.add_data_validation(dv_tipo)

    dv_origen = DataValidation(type="list", formula1=LIST_ORIGEN,
                               allow_blank=True, showDropDown=False)
    dv_origen.sqref = f"F{start_row}:F{max_row}"
    ws.add_data_validation(dv_origen)

    dv_impacto = DataValidation(type="list", formula1=LIST_IMPACTO,
                                allow_blank=True, showDropDown=False)
    dv_impacto.sqref = f"O{start_row}:O{max_row}"
    ws.add_data_validation(dv_impacto)

    dv_prioridad = DataValidation(type="list", formula1=LIST_PRIORIDAD,
                                  allow_blank=True, showDropDown=False)
    dv_prioridad.sqref = f"P{start_row}:P{max_row}"
    ws.add_data_validation(dv_prioridad)

    # ── columnas ──
    widths = [6, 14, 12, 40, 14, 18, 10, 18, 12, 10, 20, 40,
              20, 20, 12, 10, 30, 30, 22, 14, 40]
    for i, w in enumerate(widths, start=1):
        set_col_width(ws, get_column_letter(i), w)

    # ── freeze + filter ──
    freeze_and_filter(ws, "A5")

    # ── conditional formatting: traffic-light Criticidad + Estado ──
    green_fill  = PatternFill(bgColor="C6EFCE")
    yellow_fill = PatternFill(bgColor="FFEB9C")
    red_fill    = PatternFill(bgColor="FFC7CE")
    green_font  = Font(color="276221", name="Calibri", size=10)
    yellow_font = Font(color="9C6500", name="Calibri", size=10)
    red_font    = Font(color="9C0006", name="Calibri", size=10)

    # Criticidad (col G)
    for val, fill, font in [("Alta", red_fill, red_font),
                             ("Media", yellow_fill, yellow_font),
                             ("Baja", green_fill, green_font)]:
        rule = CellIsRule(operator="equal", formula=[f'"{val}"'],
                          fill=fill, font=font)
        ws.conditional_formatting.add(f"G{start_row}:G{max_row}", rule)

    # Estado (col T)
    estado_colors = {
        "Eliminado":      (red_fill, red_font),
        "Pendiente":      (yellow_fill, yellow_font),
        "Staging":        (PatternFill(bgColor="E2EFDA"), Font(color="375623", name="Calibri", size=10)),
        "Validado":       (green_fill, green_font),
        "Bloqueado":      (red_fill, red_font),
    }
    for estado, (fill, font) in estado_colors.items():
        rule = CellIsRule(operator="equal", formula=[f'"{estado}"'], fill=fill, font=font)
        ws.conditional_formatting.add(f"T{start_row}:T{max_row}", rule)

    return ws


def build_listas(wb):
    ws = wb.create_sheet("Listas")
    ws.sheet_view.showGridLines = False

    # título
    ws.merge_cells("A1:D1")
    t = ws["A1"]
    t.value = "LISTAS DE VALIDACIÓN — ERP ObraPro Chile"
    t.font  = FONT_TITLE
    t.fill  = FILL_HEADER
    t.alignment = ALN_CENTER
    ws.row_dimensions[1].height = 30

    listas = {
        "Criticidad":  ["Alta", "Media", "Baja"],
        "Estado":      ["Pendiente", "Staging", "Eliminado", "Validado",
                        "En producción", "Bloqueado"],
        "Tipo":        ["BIM", "archivo", "foto", "video", "script",
                        "endpoint", "tabla", "job", "pipeline", "documento"],
        "Origen":      ["artefacto desplegado", "código fuente", "storage",
                        "integración externa", "base de datos"],
        "Impacto":     ["Alto", "Medio", "Bajo", "Ninguno"],
        "Prioridad":   ["1 (Crítica)", "2 (Alta)", "3 (Media)",
                        "4 (Baja)", "5 (Mínima)"],
    }

    row = 3
    for lista_nombre, valores in listas.items():
        # header de lista
        ws.merge_cells(f"A{row}:D{row}")
        hc = ws[f"A{row}"]
        hc.value = lista_nombre
        hc.font  = FONT_HEADER
        hc.fill  = FILL_SUBHEAD
        hc.alignment = ALN_CENTER
        hc.border = BORDER_THIN
        ws.row_dimensions[row].height = 22
        row += 1

        # valores
        for i, val in enumerate(valores):
            c = ws.cell(row=row, column=1, value=val)
            c.font = FONT_BODY
            c.fill = FILL_ALTROW if i % 2 == 0 else FILL_WHITE
            c.border = BORDER_THIN
            c.alignment = ALN_LEFT
            ws.row_dimensions[row].height = 18
            row += 1

        row += 1  # separación entre listas

    # Named ranges para los desplegables
    from openpyxl.workbook.defined_name import DefinedName
    named = {
        "Lista_Criticidad": "Listas!$A$5:$A$7",
        "Lista_Estado":     "Listas!$A$10:$A$15",
        "Lista_Tipo":       "Listas!$A$18:$A$27",
        "Lista_Origen":     "Listas!$A$30:$A$34",
        "Lista_Impacto":    "Listas!$A$37:$A$40",
        "Lista_Prioridad":  "Listas!$A$43:$A$47",
    }
    for name, ref in named.items():
        dn = DefinedName(name, attr_text=ref)
        wb.defined_names[name] = dn

    for col, w in [("A", 30), ("B", 12), ("C", 12), ("D", 12)]:
        set_col_width(ws, col, w)

    return ws


def build_dashboard(wb):
    ws = wb.create_sheet("Dashboard")
    ws.sheet_view.showGridLines = False

    # ── título ──
    ws.merge_cells("A1:H1")
    t = ws["A1"]
    t.value = "DASHBOARD — Auditoría ERP ObraPro Chile"
    t.font  = FONT_TITLE
    t.fill  = FILL_HEADER
    t.alignment = ALN_CENTER
    ws.row_dimensions[1].height = 36

    # ── KPI cards (row 3-6) ──
    kpi_headers = ["Total ítems", "Pendiente", "En staging", "Eliminados",
                   "Validados", "Alta criticidad", "Alto impacto", "Riesgo medio-alto"]
    for i, h in enumerate(kpi_headers, start=1):
        col = get_column_letter(i)
        hc = ws.cell(row=3, column=i, value=h)
        hc.font      = FONT_HEADER
        hc.fill      = FILL_SUBHEAD
        hc.alignment = ALN_CENTER
        hc.border    = BORDER_THIN
        ws.row_dimensions[3].height = 28

        # valor con fórmula
        vc = ws.cell(row=4, column=i)
        # COUNTIF sobre Inventario_ERP
        if h == "Total ítems":
            vc.value = "=COUNTA(Inventario_ERP!A5:A1000)-COUNTBLANK(Inventario_ERP!A5:A1000)"
        elif h == "Pendiente":
            vc.value = "=COUNTIF(Inventario_ERP!T5:T1000,\"Pendiente\")"
        elif h == "En staging":
            vc.value = '=COUNTIF(Inventario_ERP!T5:T1000,"Staging")'
        elif h == "Eliminados":
            vc.value = '=COUNTIF(Inventario_ERP!T5:T1000,"Eliminado")'
        elif h == "Validados":
            vc.value = '=COUNTIF(Inventario_ERP!T5:T1000,"Validado")'
        elif h == "Alta criticidad":
            vc.value = '=COUNTIF(Inventario_ERP!G5:G1000,"Alta")'
        elif h == "Alto impacto":
            vc.value = '=COUNTIF(Inventario_ERP!O5:O1000,"Alto")'
        elif h == "Riesgo medio-alto":
            # Prioridad <= 3 AND Estado = Pendiente
            vc.value = '=COUNTIFS(Inventario_ERP!P5:P1000,"<=3",Inventario_ERP!T5:T1000,"Pendiente")'
        vc.font      = Font(name="Calibri", bold=True, size=14, color=AZUL_PROFUNDO)
        vc.alignment = ALN_CENTER
        vc.border    = BORDER_THIN
        vc.fill      = FILL_LIGHT
        ws.row_dimensions[4].height = 36

    # ── resumen por Estado (tabla) ──
    row = 7
    ws.merge_cells(f"A{row}:H{row}")
    sh = ws[f"A{row}"]
    sh.value = "RESUMEN POR ESTADO"
    sh.font  = FONT_HEADER
    sh.fill  = FILL_SUBHEAD
    sh.alignment = ALN_CENTER
    ws.row_dimensions[row].height = 24
    row += 1

    estado_labels = ["Estado", "Cantidad", "% del total"]
    for i, lbl in enumerate(estado_labels, start=1):
        c = ws.cell(row=row, column=i, value=lbl)
        c.font = FONT_BOLD
        c.fill = FILL_LIGHT
        c.border = BORDER_THIN
        c.alignment = ALN_CENTER
    ws.row_dimensions[row].height = 20
    row += 1

    for estado in ["Pendiente", "Staging", "Eliminado", "Validado",
                   "En producción", "Bloqueado"]:
        ws.cell(row=row, column=1, value=estado).font = FONT_BODY
        ws.cell(row=row, column=1).border = BORDER_THIN
        ws.cell(row=row, column=2).value = (
            f'=COUNTIF(Inventario_ERP!$T$5:$T$1000,"{estado}")')
        ws.cell(row=row, column=2).font = FONT_BODY
        ws.cell(row=row, column=2).border = BORDER_THIN
        ws.cell(row=row, column=2).alignment = ALN_CENTER
        total_ref = f"B{row-5}"
        ws.cell(row=row, column=3).value = (
            f'=IFERROR(B{row}/COUNTA(Inventario_ERP!$A$5:$A$1000),0)')
        ws.cell(row=row, column=3).number_format = "0.0%"
        ws.cell(row=row, column=3).font = FONT_BODY
        ws.cell(row=row, column=3).border = BORDER_THIN
        ws.cell(row=row, column=3).alignment = ALN_CENTER
        row += 1

    # ── resumen por Criticidad ──
    row += 1
    ws.merge_cells(f"A{row}:H{row}")
    sh = ws[f"A{row}"]
    sh.value = "RESUMEN POR CRITICIDAD"
    sh.font  = FONT_HEADER
    sh.fill  = FILL_SUBHEAD
    sh.alignment = ALN_CENTER
    ws.row_dimensions[row].height = 24
    row += 1

    for i, lbl in enumerate(["Criticidad", "Cantidad", "% del total"], start=1):
        c = ws.cell(row=row, column=i, value=lbl)
        c.font = FONT_BOLD
        c.fill = FILL_LIGHT
        c.border = BORDER_THIN
        c.alignment = ALN_CENTER
    ws.row_dimensions[row].height = 20
    row += 1

    for crit in ["Alta", "Media", "Baja"]:
        ws.cell(row=row, column=1, value=crit).font = FONT_BODY
        ws.cell(row=row, column=1).border = BORDER_THIN
        ws.cell(row=row, column=2).value = (
            f'=COUNTIF(Inventario_ERP!$G$5:$G$1000,"{crit}")')
        ws.cell(row=row, column=2).font = FONT_BODY
        ws.cell(row=row, column=2).border = BORDER_THIN
        ws.cell(row=row, column=2).alignment = ALN_CENTER
        ws.cell(row=row, column=3).value = (
            f'=IFERROR(B{row}/COUNTA(Inventario_ERP!$A$5:$A$1000),0)')
        ws.cell(row=row, column=3).number_format = "0.0%"
        ws.cell(row=row, column=3).font = FONT_BODY
        ws.cell(row=row, column=3).border = BORDER_THIN
        ws.cell(row=row, column=3).alignment = ALN_CENTER
        row += 1

    # ── ancho columnas dashboard ──
    for i in range(1, 9):
        set_col_width(ws, get_column_letter(i), 18)

    return ws


# ── main ────────────────────────────────────────────────────────────────────
def main():
    wb = Workbook()
    ws_inv = build_inventario(wb)
    build_listas(wb)
    build_dashboard(wb)

    # sheet tab colors
    ws_inv.sheet_properties.tabColor = AZUL_MEDIO

    out_path = os.path.join(os.path.dirname(__file__), "Auditoria_ERP_ObraPro_Chile.xlsx")
    wb.save(out_path)
    print(f"[OK] Guardado: {out_path}")

if __name__ == "__main__":
    main()
