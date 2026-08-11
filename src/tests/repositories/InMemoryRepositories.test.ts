import { describe, it, expect } from 'vitest';
import { InMemoryCostCenterRepository } from '../../lib/finance/infrastructure/repositories/InMemoryCostCenterRepository';
import { CostCenter } from '../../lib/finance/domain/entities/CostCenter';

describe('InMemory Repositories', () => {
  it('CostCenterRepository guarda y recupera por ID', async () => {
    const repo = new InMemoryCostCenterRepository();
    const cc = new CostCenter('cc1', 'org1', 'proj1', 'Gastos Generales', '001', 'ADMINISTRATION');
    
    await repo.save(cc);
    const result = await repo.findById('cc1');
    
    expect(result).not.toBeNull();
    expect(result?.name).toBe('Gastos Generales');
  });

  it('CostCenterRepository recupera por organization y project', async () => {
    const repo = new InMemoryCostCenterRepository();
    await repo.save(new CostCenter('cc1', 'org1', 'proj1', 'G1', '001', 'PROJECT'));
    await repo.save(new CostCenter('cc2', 'org1', 'proj2', 'G2', '002', 'PROJECT'));
    await repo.save(new CostCenter('cc3', 'org2', 'proj1', 'G3', '003', 'PROJECT'));

    const byOrg = await repo.findByOrganization('org1');
    expect(byOrg.length).toBe(2);

    const byProj = await repo.findByProject('proj1');
    expect(byProj.length).toBe(2);
  });
});
