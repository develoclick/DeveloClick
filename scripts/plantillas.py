"""Genera las plantillas de Excel de /recursos en public/plantillas.

    pip install xlsxwriter formulas
    python scripts/plantillas.py

Cada libro se arma dos veces: una versión corta, que se calcula con `formulas`
y se compara con los resultados esperados, y la completa, que guarda esos
resultados para que se vean también en el celular y en la vista protegida.
"""
import datetime as dt
import math
import sys
import tempfile
from pathlib import Path

import formulas
import xlsxwriter
from xlsxwriter.utility import xl_rowcol_to_cell as celda

SALIDA = Path(__file__).resolve().parent.parent / "public" / "plantillas"
NAVY, ROJO, FONDO, BORDE = "#0A1526", "#BD1F23", "#F1F3F6", "#C9CED6"
D = dt.date


class Libro:
    def __init__(self, ruta, valores, titulo):
        self.w = xlsxwriter.Workbook(str(ruta))
        self.w.set_properties({"title": titulo, "author": "DeveloClick", "comments": "Plantilla gratuita de develoclick.com/recursos"})
        self.v = valores
        self.f = {}

    def fmt(self, **k):
        k = {"font_name": "Calibri", "font_size": 11, "valign": "vcenter", **k}
        return self.f.setdefault(str(sorted(k.items())), self.w.add_format(k))

    def hoja(self, nombre, anchos, titulo, sub):
        h = self.w.add_worksheet(nombre)
        h.hide_gridlines(2)
        for i, a in enumerate(anchos):
            h.set_column(i, i, a)
        h.set_row(0, 26)
        h.write(0, 0, titulo, self.fmt(bold=True, font_size=16, font_color=NAVY))
        h.write(1, 0, sub, self.fmt(font_color="#5D6779"))
        h.set_paper(9)
        h.fit_to_pages(1, 0)
        return h

    def cabecera(self, h, fila, textos):
        h.set_row(fila, 32)
        for i, t in enumerate(textos):
            h.write(fila, i, t, self.fmt(bold=True, font_color="white", bg_color=NAVY, text_wrap=True, border=1, border_color=NAVY))

    def dato(self, h, r, c, x, num=None):
        f = self.fmt(border=1, border_color=BORDE, **({"num_format": num} if num else {}))
        if x is None:
            h.write_blank(r, c, None, f)
        elif isinstance(x, dt.date):
            h.write_datetime(r, c, dt.datetime(x.year, x.month, x.day), f)
        else:
            h.write(r, c, x, f)

    def formula(self, h, r, c, x, num=None, **k):
        """Celda calculada, con fondo gris para distinguirla de las que se llenan."""
        f = self.fmt(border=1, border_color=BORDE, bg_color=FONDO, **({"num_format": num} if num else {}), **k)
        h.write_formula(r, c, x, f, self.v.get((h.get_name().upper(), celda(r, c)), ""))

    def ayuda(self, pasos, notas):
        h = self.hoja("Cómo usar", [100], "Cómo usar esta plantilla", "Las celdas grises se calculan solas: no escribas en ellas.")
        for i, t in enumerate([f"{n}. {p}" for n, p in enumerate(pasos, 1)] + [""] + notas):
            h.write(3 + i, 0, t, self.fmt(text_wrap=True))
        h.write_url(4 + len(pasos) + len(notas) + 1, 0, "https://develoclick.com/recursos", self.fmt(font_color=ROJO, underline=1), "Más plantillas gratis en develoclick.com/recursos")


F2, F4, FECHA = "#,##0.00", "#,##0.0000", "dd/mm/yyyy"


def kardex(l, n):
    h = l.hoja("Kardex valorizado", [12, 14, 26] + [11] * 9, "Kardex valorizado · promedio ponderado", "Una copia de esta hoja por producto. El saldo y el costo promedio se calculan solos.")
    for i, (a, b) in enumerate([("Producto", "Martillo 16 oz"), ("Código (SKU)", "HER-001"), ("Unidad", "Unidad")]):
        h.write(3 + i, 0, a, l.fmt(bold=True))
        h.write(3 + i, 2, b, l.fmt(bottom=1, bottom_color=BORDE))
    for a, b, t in [(3, 5, "ENTRADAS"), (6, 8, "SALIDAS"), (9, 11, "SALDO")]:
        h.merge_range(7, a, 7, b, t, l.fmt(bold=True, align="center", bg_color=FONDO, border=1, border_color=BORDE))
    l.cabecera(h, 8, ["Fecha", "Documento", "Detalle", "Cantidad", "Costo unit.", "Total", "Cantidad", "Costo unit.", "Total", "Cantidad", "Costo promedio", "Total"])
    ej = [(D(2026, 12, 2), "", "Stock inicial", 20, 18, None), (D(2026, 12, 3), "B001-45", "Venta", None, None, 6), (D(2026, 12, 5), "F001-210", "Compra", 30, 19.1, None), (D(2026, 12, 9), "B001-52", "Venta", None, None, 10), (D(2026, 12, 12), "", "Ajuste por conteo", None, None, 2)]
    p = 10
    for i in range(n):
        r, x = 9 + i, 10 + i
        fe, doc, det, en, cu, sa = ej[i] if i < len(ej) else (None,) * 6
        for c, val, num in [(0, fe, FECHA), (1, doc or None, None), (2, det, None), (3, en, None), (4, cu, F2), (6, sa, None)]:
            l.dato(h, r, c, val, num)
        l.formula(h, r, 5, f'=IF(D{x}="","",ROUND(D{x}*E{x},2))', F2)
        antes = f"IFERROR((SUM(F${p}:F{x-1})-SUM(I${p}:I{x-1}))/(SUM(D${p}:D{x-1})-SUM(G${p}:G{x-1})),0)" if i else "0"
        l.formula(h, r, 7, f'=IF(G{x}="","",{antes})', F4)
        l.formula(h, r, 8, f'=IF(G{x}="","",ROUND(G{x}*H{x},2))', F2)
        l.formula(h, r, 9, f'=IF(AND(D{x}="",G{x}=""),"",SUM(D${p}:D{x})-SUM(G${p}:G{x}))')
        l.formula(h, r, 10, f'=IF(J{x}="","",IF(J{x}=0,0,L{x}/J{x}))', F4)
        l.formula(h, r, 11, f'=IF(J{x}="","",ROUND(SUM(F${p}:F{x})-SUM(I${p}:I{x}),2))', F2)
    h.conditional_format(9, 9, 8 + n, 9, {"type": "formula", "criteria": f'=AND(ISNUMBER($J{p}),$J{p}<0)', "format": l.w.add_format({"font_color": "white", "bg_color": ROJO})})
    h.freeze_panes(9, 3)
    h.set_landscape()
    h.repeat_rows(7, 8)

    u = l.hoja("Kardex en unidades", [12, 16, 30, 12, 12, 12, 20], "Kardex en unidades", "Para controlar solo cantidades, sin costos.")
    l.cabecera(u, 3, ["Fecha", "Documento", "Detalle", "Entrada", "Salida", "Saldo", "Responsable"])
    for i in range(n):
        r, x = 4 + i, 5 + i
        fe, doc, det, en, _, sa = ej[i] if i < len(ej) else (None,) * 6
        for c, val, num in [(0, fe, FECHA), (1, doc or None, None), (2, det, None), (3, en, None), (4, sa, None), (6, ["Rosa", "Luis"][i % 2] if fe else None, None)]:
            l.dato(u, r, c, val, num)
        l.formula(u, r, 5, f'=IF(AND(D{x}="",E{x}=""),"",SUM(D$5:D{x})-SUM(E$5:E{x}))')
    u.freeze_panes(4, 0)
    l.ayuda(["Borra los datos de ejemplo de las celdas blancas.", "Duplica la hoja para cada producto: clic derecho en la pestaña → Mover o copiar → Crear una copia.", "Escribe el stock inicial como primera entrada, con su costo.", "En cada compra anota cantidad y costo unitario. En cada venta, solo la cantidad: el costo sale del promedio.", "Si al contar falta o sobra mercadería, regístralo como «Ajuste por conteo»."],
            ["Un saldo en rojo significa que registraste más salidas que existencias.", "Es una plantilla de gestión. No es el formato oficial de SUNAT: si tu empresa está obligada a llevar el registro de inventario permanente, consúltalo con tu contador."])


def inventario(l, n):
    h = l.hoja("Productos", [13, 30, 16, 10, 11, 11, 11, 11, 11, 12, 12, 13], "Inventario", "Escribe tus productos aquí y cada compra o venta en la hoja «Movimientos».")
    h.write(3, 0, "Valor del inventario", l.fmt(bold=True))
    h.write(4, 0, "Productos por reponer", l.fmt(bold=True))
    l.formula(h, 3, 2, f"=SUM(L8:L{7+n})", F2, bold=True)
    l.formula(h, 4, 2, f'=COUNTIF(J8:J{7+n},"Reponer")', None, bold=True)
    l.cabecera(h, 6, ["Código", "Producto", "Categoría", "Unidad", "Stock inicial", "Entradas", "Salidas", "Stock actual", "Mínimo", "Estado", "Costo unit.", "Valor"])
    ej = [("HER-001", "Martillo 16 oz", "Herramientas", "Unidad", 24, 6, 18.5), ("OBR-001", "Cemento 42.5 kg", "Obra", "Bolsa", 40, 30, 27.4), ("ELE-014", "Cable THW 14 AWG", "Electricidad", "Metro", 100, 100, 1.2)]
    m = n * 3
    for i in range(n):
        r, x = 7 + i, 8 + i
        e = ej[i] if i < len(ej) else (None,) * 7
        for c, val, num in [(0, e[0], None), (1, e[1], None), (2, e[2], None), (3, e[3], None), (4, e[4], None), (8, e[5], None), (10, e[6], F2)]:
            l.dato(h, r, c, val, num)
        for c, t in [(5, "Entrada"), (6, "Salida")]:
            l.formula(h, r, c, f'=IF(A{x}="","",SUMIFS(Movimientos!$E$5:$E${4+m},Movimientos!$B$5:$B${4+m},A{x},Movimientos!$D$5:$D${4+m},"{t}"))')
        l.formula(h, r, 7, f'=IF(A{x}="","",E{x}+F{x}-G{x})', None, bold=True)
        l.formula(h, r, 9, f'=IF(A{x}="","",IF(H{x}<=I{x},"Reponer","OK"))')
        l.formula(h, r, 11, f'=IF(A{x}="","",ROUND(H{x}*K{x},2))', F2)
    h.conditional_format(7, 9, 6 + n, 9, {"type": "cell", "criteria": "==", "value": '"Reponer"', "format": l.w.add_format({"font_color": "white", "bg_color": ROJO})})
    h.data_validation(7, 0, 6 + n, 0, {"validate": "custom", "value": f"=COUNTIF($A$8:$A${7+n},A8)=1", "error_title": "Código repetido", "error_message": "Ese código ya está en la lista. Cada producto necesita uno distinto."})
    h.freeze_panes(7, 2)
    h.set_landscape()

    k = l.hoja("Movimientos", [12, 13, 30, 12, 11, 16, 30], "Movimientos", "Una fila por cada compra, venta o ajuste. No borres filas: corrige con otro movimiento.")
    l.cabecera(k, 3, ["Fecha", "Código", "Producto", "Tipo", "Cantidad", "Responsable", "Nota"])
    mv = [(D(2026, 12, 3), "HER-001", "Salida", 5, "Luis", "Venta"), (D(2026, 12, 4), "ELE-014", "Entrada", 300, "Rosa", "Compra"), (D(2026, 12, 5), "ELE-014", "Salida", 49.5, "Luis", "Venta por metro"), (D(2026, 12, 9), "OBR-001", "Salida", 31, "Luis", "Pedido de obra")]
    for i in range(m):
        r, x = 4 + i, 5 + i
        e = mv[i] if i < len(mv) else (None,) * 6
        for c, val, num in [(0, e[0], FECHA), (1, e[1], None), (3, e[2], None), (4, e[3], None), (5, e[4], None), (6, e[5], None)]:
            l.dato(k, r, c, val, num)
        l.formula(k, r, 2, f'=IF(B{x}="","",IFERROR(INDEX(Productos!$B$8:$B${7+n},MATCH(B{x},Productos!$A$8:$A${7+n},0)),"Código no encontrado"))')
    k.data_validation(4, 3, 3 + m, 3, {"validate": "list", "source": ["Entrada", "Salida"]})
    k.data_validation(4, 1, 3 + m, 1, {"validate": "list", "source": f"=Productos!$A$8:$A${7+n}", "error_type": "warning"})
    k.data_validation(4, 4, 3 + m, 4, {"validate": "decimal", "criteria": ">", "value": 0, "error_message": "Escribe una cantidad mayor que cero. El tipo indica si entra o sale."})
    k.freeze_panes(4, 0)
    l.ayuda(["Borra los ejemplos de las celdas blancas en las dos hojas.", "En «Productos» escribe un código distinto por producto, su stock contado, el mínimo y el costo.", "En «Movimientos» anota cada entrada y salida. Elige el código y el tipo de la lista.", "Mira en «Productos» el stock actual y lo marcado como «Reponer».", "Cuenta una parte del almacén cada semana y corrige la diferencia con un movimiento."],
            [f"Caben {n} productos y {m} movimientos.", "Para no perder datos, que lo edite una sola persona a la vez y guarda una copia cada semana."])


def cotizacion(l, n):
    h = l.hoja("Cotización", [44, 11, 11, 14, 11, 15], "COTIZACIÓN", "Nombre de tu empresa · RUC 00000000000 · Dirección · Teléfono")
    neg, lin = l.fmt(bold=True), l.fmt(bottom=1, bottom_color=BORDE)
    for r, a, b, c, d in [(3, "Cliente", "Constructora de ejemplo", "N.°", "COT-0001"), (4, "RUC o DNI", "", "Fecha", D(2026, 12, 20)), (5, "Contacto", "", "Válida hasta", D(2027, 1, 4))]:
        h.write_rich_string(r, 0, neg, f"{a}: ", l.fmt(), b or " ", lin)
        h.write(r, 3, c, neg)
        if isinstance(d, dt.date):
            h.write_datetime(r, 4, dt.datetime(d.year, d.month, d.day), l.fmt(num_format=FECHA, align="left"))
        else:
            h.write(r, 4, d)
    l.cabecera(h, 7, ["Descripción", "Unidad", "Cantidad", "Precio sin IGV", "Dscto. %", "Importe"])
    ej = [("Cable THW 14 AWG", "Metro", 200, 1.78, None), ("Tomacorriente doble", "Unidad", 24, 8.5, 0.05), ("Interruptor simple", "Unidad", 12, 6.9, None)]
    for i in range(n):
        r, x = 8 + i, 9 + i
        e = ej[i] if i < len(ej) else (None,) * 5
        for c, val, num in [(0, e[0], None), (1, e[1], None), (2, e[2], None), (3, e[3], F2), (4, e[4], "0%")]:
            l.dato(h, r, c, val, num)
        l.formula(h, r, 5, f'=IF(C{x}="","",ROUND(C{x}*D{x}*(1-E{x}),2))', F2)
    t = 8 + n
    h.write(t, 3, "Subtotal", neg)
    l.formula(h, t, 5, f"=SUM(F9:F{t})", F2)
    h.write(t + 1, 3, "IGV", neg)
    l.dato(h, t + 1, 4, 0.18, "0.0%")
    l.formula(h, t + 1, 5, f"=ROUND(F{t+1}*E{t+2},2)", F2)
    h.write(t + 2, 3, "TOTAL S/", l.fmt(bold=True, font_size=13))
    l.formula(h, t + 2, 5, f"=F{t+1}+F{t+2}", F2, bold=True, font_size=13)
    for i, x in enumerate(["Condiciones", "Forma de pago: 50 % al confirmar, 50 % contra entrega.", "Plazo de entrega: 3 días hábiles.", "Los precios de la lista no incluyen IGV; el total sí.", "Este documento no es un comprobante de pago."]):
        h.write(t + 4 + i, 0, x, neg if i == 0 else l.fmt())
    h.data_validation(8, 4, 7 + n, 4, {"validate": "decimal", "criteria": "between", "minimum": 0, "maximum": 1, "error_message": "Escribe el descuento como porcentaje, entre 0 % y 100 %."})
    h.print_area(0, 0, t + 8, 5)
    h.fit_to_pages(1, 1)
    l.ayuda(["Escribe los datos de tu empresa en la segunda fila, o inserta tu logo.", "Completa el cliente, el número, la fecha y hasta cuándo respetas el precio.", "Llena cantidad y precio sin IGV. El importe, el IGV y el total salen solos.", "Guárdala como PDF: Archivo → Guardar como → PDF. Cabe en una hoja A4.", "Para la siguiente, guarda una copia con otro número antes de cambiar nada."],
            ["La tasa del IGV está en una celda: cámbiala si a tu negocio le corresponde otra.", "Si tus precios ya incluyen IGV, divídelos entre 1.18 antes de escribirlos."])


def cobrar(l, n):
    h = l.hoja("Cuentas por cobrar", [13, 28, 14, 12, 10, 12, 12, 12, 12, 10, 12], "Cuentas por cobrar", "Una fila por venta al crédito. Los pagos se anotan en la hoja «Abonos».")
    h.write(3, 0, "Fecha de hoy", l.fmt(bold=True))
    l.formula(h, 3, 1, "=TODAY()", FECHA, align="left")
    for i, (t, f) in enumerate([("Por cobrar", f"=SUM(I8:I{7+n})"), ("Vencido", f'=SUMIF(J8:J{7+n},">0",I8:I{7+n})'), ("Vencido hace más de 30 días", f'=SUMIF(J8:J{7+n},">30",I8:I{7+n})')]):
        h.write(3 + (i > 1), [3, 7, 7][i], t, l.fmt(bold=True))
        l.formula(h, 3 + (i > 1), [5, 10, 10][i], f, F2, bold=True)
    l.cabecera(h, 6, ["Documento", "Cliente", "Teléfono", "Fecha", "Días de crédito", "Vence", "Importe", "Abonado", "Saldo", "Días de atraso", "Estado"])
    ej = [("F001-120", "Constructora de ejemplo", D(2026, 11, 5), 30, 850), ("F001-131", "Bodega de ejemplo", D(2026, 12, 1), 15, 420), ("F001-140", "Taller de ejemplo", D(2026, 12, 10), 30, 1200), ("F001-098", "Bodega de ejemplo", D(2026, 10, 20), 15, 380)]
    m = n * 2
    for i in range(n):
        r, x = 7 + i, 8 + i
        e = ej[i] if i < len(ej) else (None,) * 5
        for c, val, num in [(0, e[0], None), (1, e[1], None), (2, None, "@"), (3, e[2], FECHA), (4, e[3], None), (6, e[4], F2)]:
            l.dato(h, r, c, val, num)
        l.formula(h, r, 5, f'=IF(OR(A{x}="",D{x}=""),"",D{x}+E{x})', FECHA)
        l.formula(h, r, 7, f'=IF(A{x}="","",SUMIF(Abonos!$B$5:$B${4+m},A{x},Abonos!$D$5:$D${4+m}))', F2)
        l.formula(h, r, 8, f'=IF(A{x}="","",ROUND(G{x}-H{x},2))', F2, bold=True)
        l.formula(h, r, 9, f'=IF(OR(A{x}="",F{x}=""),"",IF(I{x}<=0,0,MAX(0,$B$4-F{x})))', "0")
        l.formula(h, r, 10, f'=IF(A{x}="","",IF(I{x}<=0,"Pagado",IF(J{x}>0,"Vencido","Al día")))')
    h.conditional_format(7, 10, 6 + n, 10, {"type": "cell", "criteria": "==", "value": '"Vencido"', "format": l.w.add_format({"font_color": "white", "bg_color": ROJO})})
    h.freeze_panes(7, 2)
    h.autofilter(6, 0, 6 + n, 10)
    h.set_landscape()

    a = l.hoja("Abonos", [12, 14, 28, 12, 18, 28], "Abonos", "Una fila por cada pago recibido, aunque sea parcial.")
    l.cabecera(a, 3, ["Fecha", "Documento", "Cliente", "Importe", "Medio de pago", "Nota"])
    ab = [(D(2026, 11, 3), "F001-098", 380, "Transferencia"), (D(2026, 11, 28), "F001-120", 300, "Yape"), (D(2026, 12, 10), "F001-140", 600, "Efectivo")]
    for i in range(m):
        r, x = 4 + i, 5 + i
        e = ab[i] if i < len(ab) else (None,) * 4
        for c, val, num in [(0, e[0], FECHA), (1, e[1], None), (3, e[2], F2), (4, e[3], None), (5, None, None)]:
            l.dato(a, r, c, val, num)
        l.formula(a, r, 2, f'=IF(B{x}="","",IFERROR(INDEX(\'Cuentas por cobrar\'!$B$8:$B${7+n},MATCH(B{x},\'Cuentas por cobrar\'!$A$8:$A${7+n},0)),"Documento no encontrado"))')
    a.data_validation(4, 1, 3 + m, 1, {"validate": "list", "source": f"='Cuentas por cobrar'!$A$8:$A${7+n}", "error_type": "warning"})
    a.freeze_panes(4, 0)
    l.ayuda(["Borra los ejemplos de las celdas blancas en las dos hojas.", "Registra cada venta al crédito con su documento, cliente, fecha, días de crédito e importe.", "Cuando te paguen, anota el pago en «Abonos» y elige el documento. El saldo baja solo.", "Filtra por «Vencido» y ordena por días de atraso: ese es el orden para llamar."],
            [f"Caben {n} documentos y {m} abonos. Cada documento debe tener un número distinto.", "La fecha de hoy se actualiza sola al abrir el archivo."])


HOY = D.today()
ESPERADO = {
    "kardex": (kardex, "Kardex valorizado", 200, {("KARDEX VALORIZADO", "L10"): 360, ("KARDEX VALORIZADO", "I11"): 108, ("KARDEX VALORIZADO", "J12"): 44, ("KARDEX VALORIZADO", "K12"): 18.75, ("KARDEX VALORIZADO", "J14"): 32, ("KARDEX VALORIZADO", "K14"): 18.75, ("KARDEX VALORIZADO", "L14"): 600, ("KARDEX VALORIZADO", "J15"): "", ("KARDEX EN UNIDADES", "F9"): 32}),
    "inventario": (inventario, "Inventario", 300, {("PRODUCTOS", "H8"): 19, ("PRODUCTOS", "H9"): 9, ("PRODUCTOS", "J9"): "Reponer", ("PRODUCTOS", "H10"): 350.5, ("PRODUCTOS", "J10"): "OK", ("PRODUCTOS", "C4"): 1018.7, ("PRODUCTOS", "C5"): 1, ("PRODUCTOS", "H11"): "", ("MOVIMIENTOS", "C8"): "Cemento 42.5 kg"}),
    "cotizacion": (cotizacion, "Cotización", 20, {("COTIZACIÓN", "F10"): 193.8, ("COTIZACIÓN", "SUBTOTAL"): 632.6, ("COTIZACIÓN", "IGV"): 113.87, ("COTIZACIÓN", "TOTAL"): 746.47}),
    "cuentas-por-cobrar": (cobrar, "Cuentas por cobrar", 200, {("CUENTAS POR COBRAR", "I8"): 550, ("CUENTAS POR COBRAR", "J8"): max(0, (HOY - D(2026, 12, 5)).days), ("CUENTAS POR COBRAR", "K8"): "Vencido", ("CUENTAS POR COBRAR", "I10"): 600, ("CUENTAS POR COBRAR", "K11"): "Pagado", ("CUENTAS POR COBRAR", "J11"): 0, ("CUENTAS POR COBRAR", "F4"): 1570, ("ABONOS", "C6"): "Constructora de ejemplo"}),
}


def simple(x):
    while hasattr(x, "tolist"):
        x = x.tolist()
    while isinstance(x, list):
        x = x[0]
    return "" if x is None or str(x) == "empty" else x


def generar(nombre):
    armar, titulo, n, esperado = ESPERADO[nombre]
    corto = 20 if nombre == "cotizacion" else 6
    with tempfile.TemporaryDirectory() as t:
        ruta = Path(t) / "corto.xlsx"
        l = Libro(ruta, {}, titulo)
        armar(l, corto)
        l.w.close()
        sol = formulas.ExcelModel().loads(str(ruta)).finish().calculate()
    val = {}
    for k, r in sol.items():
        if "!" in str(k) and ":" not in str(k) and hasattr(r, "value"):
            hoja, c = str(k).split("]")[1].split("'!")
            val[(hoja.upper(), c)] = simple(r.value)
    for i, k in enumerate(["SUBTOTAL", "IGV", "TOTAL"]):
        val[("COTIZACIÓN", k)] = val.get(("COTIZACIÓN", f"F{29+i}"))
    for k, e in esperado.items():
        v = val.get(k)
        ok = math.isclose(v, e, abs_tol=1e-6) if isinstance(e, (int, float)) and isinstance(v, (int, float)) else v == e
        if not ok:
            sys.exit(f"{nombre} {k}: esperaba {e!r} y salió {v!r}")
    malos = [(k, v) for k, v in val.items() if str(v).startswith("#")]
    if malos:
        sys.exit(f"{nombre}: errores {malos[:5]}")
    l = Libro(SALIDA / f"{nombre}.xlsx", val, titulo)
    armar(l, n)
    l.w.close()
    print(nombre, "ok:", len(esperado), "resultados comprobados,", round((SALIDA / f"{nombre}.xlsx").stat().st_size / 1024), "KB")


for x in sys.argv[1:] or ESPERADO:
    generar(x)
