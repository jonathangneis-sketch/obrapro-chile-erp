export interface PuntoTopografico {
  id: string;
  norte: number;
  este: number;
  cota: number;
  descripcion: string;
  codigo?: string;
}

export interface SuperficieTopografica {
  id: string;
  nombre: string;
  puntos: PuntoTopografico[];
  areaM2: number;
  perimetroM: number;
}

export interface MovimientoTierras {
  volumenCorteM3: number;
  volumenTerraplenM3: number;
  volumenNetoM3: number;
  esponjamientoPct: number;
  volumenTransportarM3: number;
}
