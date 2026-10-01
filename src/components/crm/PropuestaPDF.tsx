"use client";

import React from 'react';
import { Document, Page, Text, View, StyleSheet, Font } from '@react-pdf/renderer';
import { PropuestaComercial } from '@/lib/domain/crm/models';
import { formatFechaCL } from "@/lib/utils/fechaChile";

// Configuración de Estilos del PDF
const styles = StyleSheet.create({
  page: {
    flexDirection: 'column',
    backgroundColor: '#FFFFFF',
    padding: 40,
    fontFamily: 'Helvetica',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 30,
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
    paddingBottom: 20,
  },
  logo: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#8B5CF6', // Purple-500
  },
  title: {
    fontSize: 16,
    color: '#333333',
    fontWeight: 'bold',
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: 'bold',
    backgroundColor: '#F4F4F5',
    padding: 6,
    marginBottom: 10,
    color: '#18181B',
  },
  text: {
    fontSize: 10,
    color: '#52525B',
    marginBottom: 4,
    lineHeight: 1.5,
  },
  table: {
    display: 'flex',
    flexDirection: 'column',
    marginTop: 10,
    marginBottom: 10,
  },
  tableHeader: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#000000',
    paddingBottom: 5,
    marginBottom: 5,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#EEEEEE',
    paddingBottom: 5,
    paddingTop: 5,
  },
  colCodigo: { width: '10%' },
  colDesc: { width: '45%' },
  colUnidad: { width: '10%', textAlign: 'center' },
  colCant: { width: '10%', textAlign: 'right' },
  colPU: { width: '12%', textAlign: 'right' },
  colTotal: { width: '13%', textAlign: 'right' },
  cellText: {
    fontSize: 9,
    color: '#3f3f46',
  },
  headerText: {
    fontSize: 9,
    fontWeight: 'bold',
    color: '#000000',
  },
  totalsSection: {
    marginTop: 20,
    alignItems: 'flex-end',
  },
  totalRow: {
    flexDirection: 'row',
    width: '40%',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  totalLabel: {
    fontSize: 10,
    color: '#52525B',
  },
  totalValue: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#18181B',
  },
  grandTotal: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#10B981', // Emerald-500
    marginTop: 5,
    paddingTop: 5,
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
  },
  footer: {
    position: 'absolute',
    bottom: 30,
    left: 40,
    right: 40,
    textAlign: 'center',
    color: '#A1A1AA',
    fontSize: 8,
    borderTopWidth: 1,
    borderTopColor: '#EEEEEE',
    paddingTop: 10,
  }
});

interface PropuestaPDFProps {
  data: Partial<PropuestaComercial>;
}

export const PropuestaPDF: React.FC<PropuestaPDFProps> = ({ data }) => {
  const tasaIva: number = (data.impuestos ?? 0) > 0 ? (data.impuestos as number) : 19;
  const formatMoney = (amount: number = 0) => 
    new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(amount);

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        
        {/* ENCABEZADO */}
        <View style={styles.header}>
          <View>
            <Text style={styles.logo}>OBRAPRO</Text>
            <Text style={{ fontSize: 9, color: '#71717A', marginTop: 4 }}>Ingeniería & Construcción</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.title}>PROPUESTA COMERCIAL</Text>
            <Text style={{ fontSize: 10, color: '#71717A', marginTop: 4 }}>
              Fecha: {formatFechaCL(new Date())}
            </Text>
          </View>
        </View>

        {/* DATOS DEL CLIENTE */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>INFORMACIÓN DEL CLIENTE</Text>
          <Text style={styles.text}>Razón Social: {data.cliente?.nombre || 'N/A'}</Text>
          <Text style={styles.text}>Atención a: {data.cliente?.contacto || 'N/A'}</Text>
          <Text style={styles.text}>RUT: {data.cliente?.rut || 'N/A'}</Text>
          <Text style={styles.text}>Email: {data.cliente?.email || 'N/A'}</Text>
        </View>

        {/* DESCRIPCIÓN DEL PROYECTO */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>DESCRIPCIÓN DEL PROYECTO</Text>
          <Text style={styles.text}>{data.descripcion || 'Sin descripción'}</Text>
        </View>

        {/* DETALLE ECONOMICO (APU) */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>PRESUPUESTO DETALLADO</Text>
          
          <View style={styles.table}>
            <View style={styles.tableHeader}>
              <View style={styles.colCodigo}><Text style={styles.headerText}>Cód.</Text></View>
              <View style={styles.colDesc}><Text style={styles.headerText}>Descripción de la Partida</Text></View>
              <View style={styles.colUnidad}><Text style={styles.headerText}>Unid.</Text></View>
              <View style={styles.colCant}><Text style={styles.headerText}>Cant.</Text></View>
              <View style={styles.colPU}><Text style={styles.headerText}>P.Unitario</Text></View>
              <View style={styles.colTotal}><Text style={styles.headerText}>Subtotal</Text></View>
            </View>

            {data.items?.map((item, idx) => (
              <View style={styles.tableRow} key={idx}>
                <View style={styles.colCodigo}><Text style={styles.cellText}>{item.codigo}</Text></View>
                <View style={styles.colDesc}><Text style={styles.cellText}>{item.descripcion}</Text></View>
                <View style={styles.colUnidad}><Text style={styles.cellText}>{item.unidad}</Text></View>
                <View style={styles.colCant}><Text style={styles.cellText}>{item.cantidad}</Text></View>
                <View style={styles.colPU}><Text style={styles.cellText}>{formatMoney(item.precioUnitario)}</Text></View>
                <View style={styles.colTotal}><Text style={styles.cellText}>{formatMoney(item.subtotal)}</Text></View>
              </View>
            ))}
          </View>
        </View>

        {/* TOTALES — `impuestos` es un PORCENTAJE (19), no un monto: antes se imprimía "$19" como IVA. */}
        <View style={styles.totalsSection}>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Costo Directo:</Text>
            <Text style={styles.totalValue}>{formatMoney(data.costoDirecto)}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Gastos Generales ({data.gastosGenerales}%):</Text>
            <Text style={styles.totalValue}>{formatMoney((data.costoDirecto || 0) * ((data.gastosGenerales || 0) / 100))}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Utilidad ({data.utilidad}%):</Text>
            <Text style={styles.totalValue}>{formatMoney((data.costoDirecto || 0) * ((data.utilidad || 0) / 100))}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Subtotal Neto:</Text>
            <Text style={styles.totalValue}>{formatMoney((data.precioVenta || 0) / (1 + tasaIva / 100))}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>I.V.A ({tasaIva}%):</Text>
            <Text style={styles.totalValue}>{formatMoney((data.precioVenta || 0) - (data.precioVenta || 0) / (1 + tasaIva / 100))}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>TOTAL A PAGAR:</Text>
            <Text style={styles.grandTotal}>{formatMoney(data.precioVenta)}</Text>
          </View>
        </View>

        {/* PIE DE PÁGINA (Términos legales) */}
        <Text style={styles.footer}>
          Propuesta válida por 15 días desde su emisión. Los valores están expresados en pesos chilenos (CLP). 
          Esta propuesta no incluye permisos municipales, empalmes eléctricos definitivos ni obras extraordinarias no detalladas expresamente.
        </Text>

      </Page>
    </Document>
  );
};
