/**
 * ObraPro Chile — Cost Ledger · IdempotencyKey Value Object
 *
 * Garantiza que un mismo evento financiero no pueda registrarse dos veces.
 *
 * Composición de la clave:
 *   `{origenTipo}:{origenId}:{tipo}:{obraId}:{partidaId|"_"}:{categoria}`
 *
 * Ejemplos:
 *   OC:oc123:COMPROMETIDO:obra456:partida789:MATERIALES
 *   SALIDA_BODEGA:movBodega001:INCURRIDO:obra456:partida789:MATERIALES
 *   LIQUIDACION:liq2026-07:INCURRIDO:obra456:_:MANO_OBRA
 *   USO_EQUIPO:uso-maq-x:INCURRIDO:obra456:partida789:EQUIPOS
 *   REVERSA:entry-original-id:INCURRIDO:obra456:partida789:MATERIALES
 *
 * La clave es determinística: dado el mismo evento de negocio,
 * siempre produce la misma clave, permitiendo detectar duplicados
 * via Firestore transaction getDoc().
 */
export class IdempotencyKey {
  private readonly _value: string;

  constructor(value: string) {
    if (!value || value.trim().length === 0) {
      throw new Error('IdempotencyKey cannot be empty');
    }
    if (value.length > 500) {
      throw new Error('IdempotencyKey exceeds maximum length of 500 characters');
    }
    this._value = value.trim();
  }

  get value(): string {
    return this._value;
  }

  /**
   * Construye la clave estándar a partir de sus componentes.
   */
  static build(params: {
    origenTipo: string;
    origenId: string;
    tipo: string;
    obraId: string;
    partidaId?: string;
    categoria: string;
  }): IdempotencyKey {
    const partidaSeg = params.partidaId ?? '_';
    const raw = [
      params.origenTipo,
      params.origenId,
      params.tipo,
      params.obraId,
      partidaSeg,
      params.categoria,
    ].join(':');
    return new IdempotencyKey(raw);
  }

  /**
   * Clave para una reversa — siempre apunta al entry original por su ID.
   */
  static reversa(originalEntryId: string, obraId: string): IdempotencyKey {
    return new IdempotencyKey(`REVERSA:${originalEntryId}:${obraId}`);
  }

  equals(other: IdempotencyKey): boolean {
    return this._value === other._value;
  }

  toString(): string {
    return this._value;
  }
}
